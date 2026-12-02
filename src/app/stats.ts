/** Métricas derivadas del estado (retención, previsión, ritmo) para Hoy y Progreso. */
import { db } from '../db/index.ts';
import { State, type CardRow } from '../core/srs/index.ts';
import { newToday, daysAhead, planningDaysLeft } from '../core/pace/index.ts';
import type { Profile } from '../db/index.ts';

const DAY = 86400000;

export async function retention7d(now = Date.now()): Promise<number | undefined> {
  const as = await db.attempts
    .where('at')
    .above(now - 7 * DAY)
    .toArray();
  const rev = as.filter((a) => a.cardId);
  if (rev.length < 10) return undefined;
  return rev.filter((a) => a.correct).length / rev.length;
}

export function forecast(cards: CardRow[], days = 7, now = new Date()): number[] {
  const out = Array.from({ length: days }, () => 0);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  for (const c of cards) {
    if (c.fsrs.state === State.New || c.leech) continue;
    const d = Math.floor((new Date(c.fsrs.due).getTime() - start.getTime()) / DAY);
    out[Math.max(0, Math.min(days - 1, d))]! += d < days ? 1 : 0;
  }
  return out;
}

export const learnedKanji = (cards: CardRow[], facet: 'meaning' | 'write') =>
  cards.filter((c) => c.itemId.startsWith('kanji.') && c.facet === facet && c.fsrs.state === State.Review).length;
/** Palabras ya practicadas (con al menos un repaso calificado), como en la pantalla de vocabulario. */
export const learnedWords = (cards: CardRow[]) =>
  new Set(cards.filter((c) => c.itemId.startsWith('w.') && c.fsrs.reps > 0).map((c) => c.itemId)).size;
export const learnedKana = (cards: CardRow[]) =>
  cards.filter((c) => c.itemId.startsWith('kana.') && c.facet === 'read' && c.fsrs.state !== State.New).length;

export async function paceToday(p: Profile, cards: CardRow[], now = new Date()) {
  const ret = await retention7d(now.getTime());
  const fc = forecast(cards, 2, now);
  const known = learnedKanji(cards, 'meaning');
  const kanaLeft = Math.max(0, 92 - learnedKana(cards));
  const daysLeft = planningDaysLeft(Math.round((new Date(p.targetDate).getTime() - now.getTime()) / DAY));
  const reviewBudget = Math.round((p.dailyMinutes * 0.35 * 60) / 12);
  const r = newToday({
    remaining: p.targets.kanjiRead - known + kanaLeft,
    daysLeft,
    studyDaysPerWeek: p.studyDaysPerWeek,
    retention7d: ret,
    reviewBudget,
    reviewsTomorrow: fc[1] ?? 0,
    mode: p.mode,
  });
  // durante el mes de kana el «objetivo» incluye los 92 kana: la línea de ritmo usa kanji + kana
  const ahead = daysAhead(known + learnedKana(cards), p.targets.kanjiRead + 92, p.startDate, p.targetDate, now);
  return { ...r, ret, ahead, known };
}
