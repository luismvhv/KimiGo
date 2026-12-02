import { describe, expect, it } from 'vitest';
import {
  dueQueue,
  implicitGrade,
  isDue,
  knowsKanji,
  newCard,
  Rating,
  review,
  seedKnown,
  State,
  retrievability,
  FACETS,
  itemKind,
} from '../../src/core/srs/index.ts';

const DAY = 86400000;

describe('calificación implícita', () => {
  it('fallo → Again', () =>
    expect(implicitGrade({ correct: false, attempts: 1, hints: 0, ms: 1000 }, 'recognize', 0).grade).toBe(
      Rating.Again,
    ));
  it('3 intentos → Again', () =>
    expect(implicitGrade({ correct: true, attempts: 3, hints: 0, ms: 1000 }, 'recognize', 0).grade).toBe(Rating.Again));
  it('pista → Hard', () =>
    expect(implicitGrade({ correct: true, attempts: 1, hints: 1, ms: 1000 }, 'produce', 0).grade).toBe(Rating.Hard));
  it('lento → Hard', () =>
    expect(implicitGrade({ correct: true, attempts: 1, hints: 0, ms: 9000, p75Ms: 5000 }, 'produce', 0).grade).toBe(
      Rating.Hard,
    ));
  it('normal → Good', () =>
    expect(implicitGrade({ correct: true, attempts: 1, hints: 0, ms: 4000, p75Ms: 5000 }, 'produce', 0).grade).toBe(
      Rating.Good,
    ));
  it('muy rápido 3 veces seguidas en reconocimiento → Easy', () => {
    let s = 0;
    const o = { correct: true, attempts: 1, hints: 0, ms: 1000, p75Ms: 5000 };
    const g1 = implicitGrade(o, 'recognize', s);
    s = g1.fastStreak;
    const g2 = implicitGrade(o, 'recognize', s);
    s = g2.fastStreak;
    const g3 = implicitGrade(o, 'recognize', s);
    expect([g1.grade, g2.grade, g3.grade]).toEqual([Rating.Good, Rating.Good, Rating.Easy]);
  });
  it('rápido en producción nunca da Easy', () => {
    let s = 0;
    for (let i = 0; i < 5; i++) {
      const g = implicitGrade({ correct: true, attempts: 1, hints: 0, ms: 1000, p75Ms: 5000 }, 'produce', s);
      expect(g.grade).toBe(Rating.Good);
      s = g.fastStreak;
    }
  });
});

describe('FSRS', () => {
  it('facetas por tipo e id', () => {
    expect(FACETS.kana).toEqual(['read', 'write']);
    expect(itemKind('w.hai')).toBe('word');
    expect(itemKind('p.t01.x')).toBe('phrase');
    expect(itemKind('kanji.山')).toBe('kanji');
  });

  it('simula 100 días de repasos con intervalos razonables', () => {
    const start = new Date('2026-12-02T09:00:00Z');
    let row = newCard('kanji.山', 'meaning', 'kanji-g1', start);
    let now: Date;
    const intervals: number[] = [];
    let reviews = 0;
    // aprendiz que acierta casi siempre, con un fallo en el 4º repaso
    for (let day = 0; day <= 100; day++) {
      now = new Date(start.getTime() + day * DAY);
      let guard = 0;
      while ((row.fsrs.state === State.New || new Date(row.fsrs.due) <= now) && guard++ < 5) {
        reviews++;
        const grade = reviews === 4 ? Rating.Again : Rating.Good;
        const prevDue = new Date(row.fsrs.due).getTime();
        row = review(row, grade, now);
        intervals.push((new Date(row.fsrs.due).getTime() - Math.max(prevDue, now.getTime())) / DAY);
        now = new Date(now.getTime() + 11 * 60000);
      }
    }
    expect(reviews).toBeGreaterThanOrEqual(5);
    expect(reviews).toBeLessThan(40);
    expect(row.fsrs.stability).toBeGreaterThan(10);
    expect(Math.max(...intervals)).toBeLessThanOrEqual(366);
    expect(row.lapses).toBeGreaterThanOrEqual(1);
  });

  it('sanguijuela a los 8 fallos', () => {
    let row = newCard('w.x', 'recognize', 'T01', new Date());
    let t = Date.now();
    row = review(row, Rating.Good, new Date(t));
    for (let i = 0; i < 8; i++) {
      t += 30 * DAY;
      row = review(row, Rating.Good, new Date(t));
      t += 30 * DAY;
      row = review(row, Rating.Again, new Date(t));
    }
    expect(row.leech).toBe(true);
    expect(dueQueue([row], new Date(t + 365 * DAY))).toHaveLength(0);
  });

  it('cola de vencidos ordenada por menor retención', () => {
    const now = new Date('2027-01-10T00:00:00Z');
    const a = seedKnown(newCard('kana.あ', 'read', 'kana', new Date('2026-12-01')), new Date('2026-12-01'));
    const b = seedKnown(newCard('kana.い', 'read', 'kana', new Date('2026-12-20')), new Date('2026-12-20'));
    const q = dueQueue([b, a], now);
    expect(q.length).toBe(2);
    expect(retrievability(q[0]!, now)).toBeLessThanOrEqual(retrievability(q[1]!, now));
    expect(isDue(newCard('x', 'read', 'kana', now), now)).toBe(false);
  });

  it('furigana dinámica: se sabe leer con estabilidad ≥ 7 días', () => {
    expect(knowsKanji(undefined)).toBe(false);
    let row = newCard('kanji.日', 'meaning', 'kanji-g1', new Date('2026-12-01'));
    expect(knowsKanji(row)).toBe(false);
    let t = new Date('2026-12-01').getTime();
    for (let i = 0; i < 4; i++) {
      row = review(row, Rating.Good, new Date(t));
      t = new Date(row.fsrs.due).getTime();
    }
    expect(knowsKanji(row)).toBe(true);
  });
});
