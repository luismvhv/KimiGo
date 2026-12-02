import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  buildLesson,
  estimateMinutes,
  exerciseForCard,
  rng,
  shuffle,
  type LessonPool,
} from '../../src/core/exercises/index.ts';
import type { KanaItem, KanjiItem, Theme } from '../../src/core/content/schema.ts';

const json = <T>(f: string): T =>
  JSON.parse(fs.readFileSync(new URL('../../public/data/' + f, import.meta.url), 'utf8')) as T;
const themes = ['T01', 'T02', 'T03', 'T13'].map((t) => json<Theme>(`themes/${t}.json`));

const poolOf = (t: Theme): LessonPool => ({
  words: t.stars.flatMap((s) => s.words),
  phrases: t.stars.flatMap((s) => s.phrases),
  pairs: t.stars.flatMap((s) => s.pairs),
});

describe('motor de ejercicios', () => {
  it('rng determinista y shuffle conserva elementos', () => {
    expect(rng(1)()).toBe(rng(1)());
    expect(shuffle([1, 2, 3, 4], rng(3)).sort()).toEqual([1, 2, 3, 4]);
  });

  for (const t of themes)
    for (const star of t.stars)
      for (const lesson of star.lessons)
        it(`${lesson.id}: dura ≤ 25 min y cubre las 4 destrezas`, () => {
          const ex = buildLesson(lesson, poolOf(t), { seed: 1, speaking: true });
          expect(estimateMinutes(ex)).toBeLessThanOrEqual(25);
          const skills = new Set(ex.map((e) => e.skill));
          expect([...skills].sort()).toEqual(['listening', 'reading', 'speaking', 'writing']);
          // opciones válidas
          for (const e of ex) {
            if ('options' in e && typeof e.answer === 'number') expect(e.options[e.answer]).toBeDefined();
            if (e.type === 'W1') expect([...e.tiles].sort()).toEqual(expect.arrayContaining([...e.answer].sort()));
          }
        });

  it('sin micrófono no hay ejercicios S y sí dictado', () => {
    const t = themes[0]!;
    const ex = buildLesson(t.stars[0]!.lessons[0]!, poolOf(t), { seed: 2, speaking: false });
    expect(ex.some((e) => e.skill === 'speaking')).toBe(false);
    expect(ex.some((e) => e.type === 'W3')).toBe(true);
  });

  it('L5 con números al oído', () => {
    const t = themes.find((x) => x.id === 'T03')!;
    const lesson = t.stars[0]!.lessons.find((l) => l.numbers)!;
    const l5 = buildLesson(lesson, poolOf(t), { seed: 3, speaking: false }).filter((e) => e.type === 'L5');
    expect(l5).toHaveLength(3);
  });

  it('ítem inexistente → error', () => {
    const t = themes[0]!;
    expect(() =>
      buildLesson({ id: 'L.x', title: { es: 'x', en: 'x' }, items: ['w.nope'] }, poolOf(t), {
        seed: 1,
        speaking: false,
      }),
    ).toThrow();
  });

  it('ejercicio de repaso por tarjeta', () => {
    const kana = new Map(json<KanaItem[]>('kana.json').map((k) => [k.id, k]));
    const kanji = new Map(json<KanjiItem[]>('kanji/grade-1.json').map((k) => [k.id, k]));
    const ctx = { kana, kanji, pool: poolOf(themes[0]!), speaking: false, seed: 5 };
    expect(exerciseForCard('kana.あ', 'read', ctx)?.type).toBe('KR');
    expect(exerciseForCard('kana.あ', 'write', ctx)?.type).toBe('TRACE');
    expect(exerciseForCard('kanji.山', 'meaning', ctx)?.type).toBe('KM');
    expect(exerciseForCard('kanji.山', 'write', ctx)?.type).toBe('TRACE');
    expect(exerciseForCard('w.hai', 'recognize', ctx)?.type).toBe('R1');
    expect(exerciseForCard('p.t01.ohayou', 'listen', ctx)?.facet).toBe('listen');
    expect(exerciseForCard('w.none', 'recognize', ctx)).toBeUndefined();
  });
});
