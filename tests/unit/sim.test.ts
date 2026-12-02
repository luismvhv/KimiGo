import { describe, expect, it } from 'vitest';
import { LEARNERS, simulate } from '../../src/core/sim/index.ts';

describe('simulate-learner (PLAN §10.2)', () => {
  const res = LEARNERS.map((l) => simulate(l));
  it('ningún aprendiz supera 200 repasos diarios', () => {
    for (const r of res) expect(r.maxReviewsPerDay).toBeLessThanOrEqual(200);
  });
  it('el aprendiz medio cumple el objetivo', () => {
    expect(res.find((r) => r.learner === 'medio')!.learned).toBeGreaterThanOrEqual(440);
  });
});
