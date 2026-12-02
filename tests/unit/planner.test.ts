import { describe, expect, it } from 'vitest';
import { planDay } from '../../src/core/planner/index.ts';

const base = {
  dueReviews: 40,
  secPerReview: 12,
  dailyMinutes: 60,
  newWriting: 4,
  nextLessons: [{ theme: 'T01', lesson: 'L.T01.1', minutes: 20 }],
  hasScene: false,
};

describe('plan del día', () => {
  it('repasos + escritura + lección', () => {
    const p = planDay(base);
    expect(p.jam).toBe(false);
    expect(p.blocks.map((b) => b.kind)).toEqual(['review', 'write', 'lesson']);
    expect(p.minutes).toBeLessThanOrEqual(60);
  });
  it('atasco: solo repasos', () => {
    const p = planDay({ ...base, dueReviews: 400 });
    expect(p.jam).toBe(true);
    expect(p.blocks.map((b) => b.kind)).toEqual(['review']);
  });
  it('recorta de abajo arriba hasta caber', () => {
    const p = planDay({
      ...base,
      dailyMinutes: 20,
      nextLessons: [
        { theme: 'T01', lesson: 'a', minutes: 20 },
        { theme: 'T02', lesson: 'b', minutes: 20 },
      ],
      hasScene: true,
      dormantTheme: 'T03',
    });
    expect(p.minutes).toBeLessThanOrEqual(20);
    expect(p.blocks[0]!.kind).toBe('review');
  });
  it('sin repasos ni nuevos', () => {
    const p = planDay({ ...base, dueReviews: 0, newWriting: 0, nextLessons: [] });
    expect(p.blocks).toEqual([]);
  });
});
