/**
 * Simulador de aprendices (PLAN §10.2): 180 días con el ritmo adaptativo y FSRS.
 * Cada día: repasa todo lo vencido (recuerda con probabilidad = retención estimada × habilidad)
 * y aprende `nuevosHoy` ítems. Devuelve la carga diaria y lo aprendido.
 */
import { dueQueue, newCard, retrievability, review, Rating, type CardRow } from '../srs/index.ts';
import { newToday, planningDaysLeft, type Mode } from '../pace/index.ts';
import { rng } from '../exercises/index.ts';

export interface Learner {
  name: string;
  /** multiplica la probabilidad de recordar (1 = el modelo acierta) */
  skill: number;
  /** probabilidad de estudiar un día cualquiera */
  attendance: number;
}

export const LEARNERS: Learner[] = [
  { name: 'rápido', skill: 1.05, attendance: 0.95 },
  { name: 'medio', skill: 0.97, attendance: 0.86 },
  { name: 'lento', skill: 0.85, attendance: 0.75 },
];

export interface SimResult {
  learner: string;
  learned: number;
  maxReviewsPerDay: number;
  meanRetention: number;
}

export function simulate(
  l: Learner,
  opts: { target?: number; days?: number; dailyMinutes?: number; mode?: Mode; seed?: number } = {},
): SimResult {
  const target = opts.target ?? 440;
  const days = opts.days ?? 180;
  const r = rng(opts.seed ?? 11);
  const start = new Date('2026-12-02T08:00:00Z').getTime();
  let rows: CardRow[] = [];
  let learned = 0;
  let maxReviews = 0;
  const hist: { ok: number; n: number }[] = [];
  for (let d = 0; d < days; d++) {
    const now = new Date(start + d * 86400000);
    if (r() > l.attendance) {
      hist.push({ ok: 0, n: 0 });
      continue;
    }
    const due = dueQueue(rows, now);
    maxReviews = Math.max(maxReviews, due.length);
    let ok = 0;
    const byId = new Map(rows.map((x) => [x.id, x]));
    for (const c of due) {
      const p = Math.min(0.99, retrievability(c, now) * l.skill);
      const good = r() < p;
      if (good) ok++;
      byId.set(c.id, review(c, good ? Rating.Good : Rating.Again, now));
    }
    rows = [...byId.values()];
    hist.push({ ok, n: due.length });
    const last7 = hist.slice(-7).reduce((a, h) => ({ ok: a.ok + h.ok, n: a.n + h.n }), { ok: 0, n: 0 });
    const tomorrow = new Date(now.getTime() + 86400000);
    const { count } = newToday({
      remaining: target - learned,
      daysLeft: planningDaysLeft(days - d),
      studyDaysPerWeek: 7 * l.attendance,
      retention7d: last7.n >= 10 ? last7.ok / last7.n : undefined,
      reviewBudget: Math.round(((opts.dailyMinutes ?? 60) * 0.35 * 60) / 12) * 2, // dos facetas por kanji
      reviewsTomorrow: dueQueue(rows, tomorrow).length,
      mode: opts.mode ?? 'normal',
    });
    for (let i = 0; i < count && learned < target; i++, learned++) {
      for (const f of ['meaning', 'write'] as const) {
        let c = newCard(`kanji.${learned}`, f, 'sim', now);
        c = review(c, Rating.Good, now);
        c = review(c, Rating.Good, new Date(now.getTime() + 11 * 60000));
        rows.push(c);
      }
    }
  }
  const tot = hist.reduce((a, h) => ({ ok: a.ok + h.ok, n: a.n + h.n }), { ok: 0, n: 0 });
  return { learner: l.name, learned, maxReviewsPerDay: maxReviews, meanRetention: tot.n ? tot.ok / tot.n : 0 };
}
