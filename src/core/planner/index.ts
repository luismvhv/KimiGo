/**
 * Generador del plan del día (PLAN §10.5). Puro: recibe el estado resumido y devuelve bloques.
 */
export type BlockKind = 'review' | 'write' | 'lesson' | 'scene' | 'interleave' | 'dormant';

export interface Block {
  kind: BlockKind;
  minutes: number;
  /** nº de ítems (repasos, kana/kanji nuevos…) */
  count?: number;
  /** tema/lección/carácter de destino */
  ref?: string;
}

export interface PlanInput {
  dueReviews: number;
  /** segundos medios por repaso */
  secPerReview: number;
  dailyMinutes: number;
  newWriting: number;
  /** siguiente lección de cada tema activo (máx. 2) */
  nextLessons: { theme: string; lesson: string; minutes: number }[];
  hasScene: boolean;
  dormantTheme?: string;
}

/** Si los repasos vencidos superan el 70 % del tiempo, hay atasco: solo repasos. */
export function planDay(p: PlanInput): { blocks: Block[]; jam: boolean; minutes: number } {
  const reviewMin = Math.ceil((p.dueReviews * p.secPerReview) / 60);
  const jam = reviewMin > p.dailyMinutes * 0.7;
  const blocks: Block[] = [];
  if (p.dueReviews > 0) {
    const cap = Math.max(1, Math.floor((Math.min(reviewMin, p.dailyMinutes) * 60) / p.secPerReview));
    blocks.push({ kind: 'review', minutes: Math.min(reviewMin, p.dailyMinutes), count: Math.min(p.dueReviews, cap) });
  }
  if (!jam) {
    if (p.newWriting > 0)
      blocks.push({ kind: 'write', minutes: Math.min(15, 2 + p.newWriting * 2), count: p.newWriting });
    for (const l of p.nextLessons.slice(0, 2))
      blocks.push({ kind: 'lesson', minutes: l.minutes, ref: `${l.theme}/${l.lesson}` });
    if (p.hasScene) blocks.push({ kind: 'scene', minutes: 10 });
    if (p.dormantTheme) blocks.push({ kind: 'dormant', minutes: 3, ref: p.dormantTheme });
  }
  // recortar de abajo arriba hasta caber en dailyMinutes (el repaso nunca se recorta)
  let total = blocks.reduce((s, b) => s + b.minutes, 0);
  while (total > p.dailyMinutes && blocks.length > 1) {
    const b = blocks.pop()!;
    total -= b.minutes;
  }
  return { blocks, jam, minutes: total };
}
