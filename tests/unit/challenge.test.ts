/** KG-09 · Reto personal: ¿llego a mi meta en el plazo con el tiempo que tengo? */
import { describe, expect, it } from 'vitest';
import { GOALS, GOAL_SPEC, monthsFrom, planChallenge } from '../../src/core/challenge/index.ts';

const now = new Date('2027-01-01T00:00:00Z');

describe('planChallenge', () => {
  it('6 meses a 2,5 h/día los 7 días alcanzan la meta de viaje (PLAN §1)', () => {
    const p = planChallenge({ goal: 'travel', now, targetDate: '2027-07-01', dailyMinutes: 150, studyDaysPerWeek: 7 });
    expect(p.days).toBe(181);
    expect(p.hoursAvailable).toBe(453);
    expect(['realistic', 'comfortable']).toContain(p.verdict);
  });

  it('el veredicto empeora al reducir tiempo o plazo', () => {
    const base = { goal: 'travel' as const, now, studyDaysPerWeek: 7 };
    const order = ['comfortable', 'realistic', 'demanding', 'tooAmbitious'];
    const v = (m: number, d: string) =>
      order.indexOf(planChallenge({ ...base, dailyMinutes: m, targetDate: d }).verdict);
    expect(v(180, '2027-12-31')).toBe(0);
    expect(v(30, '2027-03-01')).toBe(3);
    expect(v(60, '2027-07-01')).toBeGreaterThan(v(150, '2027-07-01'));
    expect(v(150, '2027-04-01')).toBeGreaterThan(v(150, '2027-07-01'));
  });

  it('propone los minutos y la fecha que harían falta (llegan al punto medio)', () => {
    const p = planChallenge({
      goal: 'conversation',
      now,
      targetDate: '2027-04-01',
      dailyMinutes: 30,
      studyDaysPerWeek: 5,
    });
    const mid = (GOAL_SPEC.conversation.hours[0] + GOAL_SPEC.conversation.hours[1]) / 2;
    expect(p.minutesNeeded % 5).toBe(0);
    expect((p.minutesNeeded * p.studyDays) / 60).toBeGreaterThanOrEqual(mid);
    const withFix = planChallenge({
      goal: 'conversation',
      now,
      targetDate: '2027-04-01',
      dailyMinutes: p.minutesNeeded,
      studyDaysPerWeek: 5,
    });
    expect(['realistic', 'comfortable']).toContain(withFix.verdict);
    const later = planChallenge({
      goal: 'conversation',
      now,
      targetDate: p.dateNeeded,
      dailyMinutes: 30,
      studyDaysPerWeek: 5,
    });
    expect(['realistic', 'comfortable']).toContain(later.verdict);
  });

  it('las horas ya estudiadas cuentan', () => {
    const a = planChallenge({ goal: 'travel', now, targetDate: '2027-04-01', dailyMinutes: 60, studyDaysPerWeek: 7 });
    const b = planChallenge({
      goal: 'travel',
      now,
      targetDate: '2027-04-01',
      dailyMinutes: 60,
      studyDaysPerWeek: 7,
      hoursDone: 200,
    });
    expect(b.hoursAvailable - a.hoursAvailable).toBe(200);
    expect(b.minutesNeeded).toBeLessThan(a.minutesNeeded);
  });

  it('cada meta tiene un rango de horas creciente con su nivel y temas en orden', () => {
    for (const g of GOALS) {
      const s = GOAL_SPEC[g];
      expect(s.hours[0]).toBeLessThan(s.hours[1]);
      expect(s.themes.length).toBeGreaterThan(0);
    }
    expect(GOAL_SPEC.work.hours[0]).toBeGreaterThan(GOAL_SPEC.travel.hours[1]);
  });

  it('monthsFrom', () => {
    expect(monthsFrom(now, 6)).toBe('2027-07-01');
  });
});
