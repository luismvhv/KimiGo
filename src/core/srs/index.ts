/**
 * SRS (PLAN §5.4, §10.1): envoltorio de ts-fsrs con facetas y calificación implícita.
 */
import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs';

export { Rating, State };
export type { Card, Grade };

export type Facet = 'read' | 'write' | 'meaning' | 'recognize' | 'produce' | 'listen' | 'speak' | 'cloze';

export interface CardRow {
  /** `${itemId}#${facet}` */
  id: string;
  itemId: string;
  facet: Facet;
  fsrs: Card;
  lapses: number;
  leech: boolean;
  /** cola: tema (Txx), kana, kanji-gN, mined */
  deck: string;
  /** Easy consecutivos rápidos (para la regla de 3 seguidas) */
  fastStreak: number;
}

export const LEECH_LAPSES = 8;

export const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 365,
    enable_fuzz: true,
    enable_short_term: true,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
  }),
);

/** Facetas por tipo de ítem (PLAN §5.4). */
export const FACETS: Record<string, Facet[]> = {
  kana: ['read', 'write'],
  kanji: ['meaning', 'write'],
  word: ['recognize', 'produce', 'listen'],
  phrase: ['listen', 'speak'],
  pattern: ['cloze'],
  mined: ['recognize', 'listen'],
};

export const itemKind = (itemId: string): string =>
  itemId.split('.')[0]!.replace(/^w$/, 'word').replace(/^p$/, 'phrase').replace(/^g$/, 'pattern');

export function newCard(itemId: string, facet: Facet, deck: string, now: Date): CardRow {
  return {
    id: `${itemId}#${facet}`,
    itemId,
    facet,
    fsrs: createEmptyCard(now),
    lapses: 0,
    leech: false,
    deck,
    fastStreak: 0,
  };
}

const RECOGNITION: Facet[] = ['read', 'meaning', 'recognize', 'listen'];

export interface Outcome {
  correct: boolean;
  /** intentos usados (1 = a la primera) */
  attempts: number;
  hints: number;
  ms: number;
  /** p75 del tiempo para ese tipo de ejercicio (si se conoce) */
  p75Ms?: number;
}

/**
 * Calificación implícita (PLAN §10.1):
 * fallo o aprobado tras 3 intentos → Again; con pista/reintento/lento → Hard; normal → Good;
 * muy rápido 3 veces seguidas en facetas de reconocimiento → Easy.
 */
export function implicitGrade(o: Outcome, facet: Facet, fastStreak: number): { grade: Grade; fastStreak: number } {
  if (!o.correct || o.attempts >= 3) return { grade: Rating.Again, fastStreak: 0 };
  const slow = o.p75Ms !== undefined && o.ms > o.p75Ms;
  if (o.hints > 0 || o.attempts > 1 || slow) return { grade: Rating.Hard, fastStreak: 0 };
  const veryFast = o.p75Ms !== undefined && o.ms < o.p75Ms * 0.5;
  if (veryFast && RECOGNITION.includes(facet)) {
    const s = fastStreak + 1;
    if (s >= 3) return { grade: Rating.Easy, fastStreak: 0 };
    return { grade: Rating.Good, fastStreak: s };
  }
  return { grade: Rating.Good, fastStreak: 0 };
}

/** Aplica una nota a una tarjeta y devuelve la nueva fila. */
export function review(row: CardRow, grade: Grade, now: Date, fastStreak = row.fastStreak): CardRow {
  const { card } = scheduler.next(row.fsrs, now, grade);
  const lapses = grade === Rating.Again && row.fsrs.state !== State.New ? row.lapses + 1 : row.lapses;
  return { ...row, fsrs: card, lapses, leech: row.leech || lapses >= LEECH_LAPSES, fastStreak };
}

export const retrievability = (row: CardRow, now: Date): number =>
  row.fsrs.state === State.New ? 0 : scheduler.get_retrievability(row.fsrs, now, false);

export const isDue = (row: CardRow, now: Date): boolean =>
  row.fsrs.state !== State.New && new Date(row.fsrs.due).getTime() <= now.getTime();

/** Ordena los vencidos por menor retención estimada (PLAN §10.5). */
export function dueQueue(rows: CardRow[], now: Date, limit = Infinity): CardRow[] {
  return rows
    .filter((r) => isDue(r, now) && !r.leech)
    .map((r) => ({ r, R: retrievability(r, now) }))
    .sort((a, b) => a.R - b.R)
    .slice(0, limit)
    .map((x) => x.r);
}

/**
 * ¿Se sabe leer este kanji? Estabilidad de la faceta de lectura/significado ≥ 7 días
 * (furigana dinámica, PLAN §4.1).
 */
export const knowsKanji = (row: CardRow | undefined): boolean =>
  !!row && row.fsrs.state !== State.New && row.fsrs.stability >= 7;

/** Siembra una tarjeta como ya conocida (colocación): estabilidad inicial con un Good diferido. */
export function seedKnown(row: CardRow, now: Date): CardRow {
  const past = new Date(now.getTime() - 3 * 86400000);
  let r = review(row, Rating.Good, past);
  r = review(r, Rating.Good, new Date(past.getTime() + 600000));
  return r;
}
