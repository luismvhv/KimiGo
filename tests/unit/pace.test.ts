import { describe, expect, it } from 'vitest';
import { daysAhead, newToday, requiredRate, retentionFactor, weeklyLight } from '../../src/core/pace/index.ts';

describe('ritmo adaptativo', () => {
  it('factor de retención por tramos', () => {
    expect(retentionFactor(0.7)).toBe(0.5);
    expect(retentionFactor(0.85)).toBe(0.8);
    expect(retentionFactor(0.9)).toBe(1);
    expect(retentionFactor(0.95)).toBe(1.2);
    expect(retentionFactor(undefined)).toBe(1);
  });
  it('ritmo necesario', () => {
    expect(requiredRate(440, 180, 7)).toBeCloseTo(2.44, 2);
    expect(requiredRate(0, 10, 6)).toBe(0);
  });
  const base = {
    remaining: 440,
    daysLeft: 180,
    studyDaysPerWeek: 6,
    retention7d: 0.9,
    reviewBudget: 120,
    reviewsTomorrow: 80,
    mode: 'normal' as const,
  };
  it('normal', () => expect(newToday(base).count).toBe(3));
  it('calma −40 %', () => expect(newToday({ ...base, mode: 'calm' }).count).toBe(2));
  it('turbo solo con retención ≥ 0,90', () => {
    expect(newToday({ ...base, mode: 'turbo', retention7d: 0.92 }).count).toBe(4);
    expect(newToday({ ...base, mode: 'turbo', retention7d: 0.88 }).count).toBe(
      newToday({ ...base, retention7d: 0.88 }).count,
    );
  });
  it('atasco de repasos reduce los nuevos (mínimo 0,3)', () => {
    const r = newToday({ ...base, reviewsTomorrow: 1000 });
    expect(r.fLoad).toBe(0.3);
    expect(r.count).toBe(1);
  });
  it('tope de 15', () => expect(newToday({ ...base, remaining: 5000, daysLeft: 10 }).count).toBe(15));
  it('días de adelanto', () => {
    const now = new Date('2027-01-01T00:00:00Z');
    expect(daysAhead(100, 440, '2026-12-02', '2027-06-01', now)).toBeGreaterThan(0);
    expect(daysAhead(10, 440, '2026-12-02', '2027-06-01', now)).toBeLessThan(0);
  });
});

describe('semáforo semanal', () => {
  const ok = {
    kanjiLearned: 20,
    kanjiExpected: 20,
    wordsLearned: 60,
    wordsExpected: 60,
    retention: 0.9,
    minutes: 900,
    minutesGoal: 900,
  };
  it('verde', () => expect(weeklyLight(ok)).toEqual({ light: 'green', advice: 'keep' }));
  it('amarillo y +1 kanji', () =>
    expect(weeklyLight({ ...ok, kanjiLearned: 17 })).toEqual({ light: 'yellow', advice: 'plusOneKanji' }));
  it('rojo por retención y pausar nuevos', () =>
    expect(weeklyLight({ ...ok, retention: 0.7 })).toEqual({ light: 'red', advice: 'pauseNew' }));
  it('pocos minutos', () => expect(weeklyLight({ ...ok, minutes: 700 }).advice).toBe('moreMinutes'));
});

import { planningDaysLeft } from '../../src/core/pace/index.ts';
describe('margen final', () => {
  it('planifica los nuevos para terminar 14 días antes', () => {
    expect(planningDaysLeft(100)).toBe(86);
    expect(planningDaysLeft(5)).toBe(1);
  });
});
