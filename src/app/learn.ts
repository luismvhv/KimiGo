/**
 * Capa de aprendizaje: conecta los ejercicios con el SRS y los registros (sin lógica de evaluación,
 * que vive en src/core).
 */
import { db } from '../db/index.ts';
import {
  FACETS,
  implicitGrade,
  newCard,
  review,
  itemKind,
  Rating,
  type CardRow,
  type Facet,
  type Outcome,
} from '../core/srs/index.ts';
import type { Skill } from '../core/content/schema.ts';
import { cards, refresh, today } from './store.ts';

/** p75 aproximado del tiempo por tipo de ejercicio (ms), a partir de los intentos guardados. */
const p75Cache = new Map<string, number>();
export async function p75(type: string): Promise<number | undefined> {
  if (p75Cache.has(type)) return p75Cache.get(type);
  const ms = (await db.attempts.where('exerciseType').equals(type).reverse().limit(200).toArray())
    .filter((a) => a.correct)
    .map((a) => a.ms);
  if (ms.length < 10) return undefined;
  ms.sort((a, b) => a - b);
  const v = ms[Math.floor(ms.length * 0.75)]!;
  p75Cache.set(type, v);
  return v;
}

async function addMinutes(ms: number, reviews = 0, newItems = 0) {
  const date = today();
  const d = (await db.days.get(date)) ?? { date, minutes: 0, reviews: 0, newItems: 0 };
  d.minutes += ms / 60000;
  d.reviews += reviews;
  d.newItems += newItems;
  await db.days.put(d);
}

/** Registra el resultado de un ejercicio y, si califica una tarjeta, la programa con FSRS. */
export async function recordOutcome(args: {
  itemId?: string;
  facet?: Facet;
  exerciseType: string;
  skill: Skill;
  outcome: Outcome;
  score?: number;
  deck?: string;
  detail?: unknown;
}): Promise<void> {
  const { itemId, facet, exerciseType, skill, outcome } = args;
  const now = new Date();
  let cardId: string | undefined;
  let wasReview = false;
  if (itemId && facet) {
    cardId = `${itemId}#${facet}`;
    const existing = (await db.cards.get(cardId)) ?? newCard(itemId, facet, args.deck ?? itemKind(itemId), now);
    wasReview = existing.fsrs.reps > 0;
    const o = { ...outcome, p75Ms: outcome.p75Ms ?? (await p75(exerciseType)) };
    const { grade, fastStreak } = implicitGrade(o, facet, existing.fastStreak);
    await db.cards.put(review(existing, grade, now, fastStreak));
  }
  await db.attempts.add({
    cardId,
    itemId,
    exerciseType,
    skill,
    correct: outcome.correct,
    score: args.score ?? (outcome.correct ? 1 : 0),
    ms: outcome.ms,
    hints: outcome.hints,
    at: now.getTime(),
    detail: args.detail,
  });
  await addMinutes(Math.min(outcome.ms, 120000), wasReview ? 1 : 0, wasReview ? 0 : 1);
}

/** Crea las tarjetas de todas las facetas de un ítem recién aprendido (sin calificar). */
export async function introduce(itemId: string, deck: string): Promise<void> {
  const kind = itemKind(itemId);
  const facets = FACETS[kind] ?? [];
  const now = new Date();
  const rows: CardRow[] = [];
  for (const f of facets) {
    const id = `${itemId}#${f}`;
    if (!cards.value.has(id) && !(await db.cards.get(id))) rows.push(newCard(itemId, f, deck, now));
  }
  if (rows.length) await db.cards.bulkPut(rows);
}

/** Un carácter superado en Fude entra en el SRS con un primer Good en sus dos facetas. */
export async function graduateChar(itemId: string, deck: string, writeGrade: 'again' | 'hard' | 'good'): Promise<void> {
  await introduce(itemId, deck);
  const now = new Date();
  const facets = FACETS[itemKind(itemId)] ?? [];
  for (const f of facets) {
    const c = await db.cards.get(`${itemId}#${f}`);
    if (!c || c.fsrs.reps > 0) continue;
    const grade =
      f === 'write'
        ? writeGrade === 'good'
          ? Rating.Good
          : writeGrade === 'hard'
            ? Rating.Hard
            : Rating.Again
        : Rating.Good;
    await db.cards.put(review(c, grade, now));
  }
  await refresh();
}

export async function logTime(ms: number): Promise<void> {
  await addMinutes(ms);
}
