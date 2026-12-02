/** Simula aprendiz rápido, medio y lento durante 180 días (PLAN §10.2). */
import { LEARNERS, simulate } from '../src/core/sim/index.ts';

for (const l of LEARNERS) {
  const r = simulate(l);
  console.log(
    `${r.learner.padEnd(7)} aprendidos ${String(r.learned).padStart(3)}/440 · máx. repasos/día ${r.maxReviewsPerDay} · retención ${(r.meanRetention * 100).toFixed(0)} %`,
  );
}
