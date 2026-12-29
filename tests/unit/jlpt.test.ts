/** KG-09 · Exámenes oficiales: formato JLPT, puntuación del simulacro, ruta N5 y prueba de nivel. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import type { JlptPack } from '../../src/core/content/schema.ts';
import {
  JLPT,
  JLPT_LEVELS,
  KANJI_READY,
  N5_MONDAI,
  mockShapeErrors,
  optionOrder,
  placeLevel,
  routeState,
  scoreMock,
  totalMinutes,
  type MockAnswer,
} from '../../src/core/jlpt/index.ts';

const pack = JSON.parse(fs.readFileSync('public/data/jlpt-n5.json', 'utf8')) as JlptPack;

describe('formato oficial', () => {
  it('tiempos y puntuaciones de cada nivel', () => {
    expect(totalMinutes('N5')).toBe(90);
    expect(totalMinutes('N4')).toBe(115);
    expect(totalMinutes('N3')).toBe(140);
    expect(totalMinutes('N2')).toBe(155);
    expect(totalMinutes('N1')).toBe(165);
    for (const l of JLPT_LEVELS) expect(JLPT[l].scores.reduce((a, s) => a + s.max, 0)).toBe(180);
    expect(JLPT.N5.pass).toBe(80);
    expect(JLPT.N1.pass).toBe(100);
  });

  it('el simulacro N5 tiene la forma del examen real (67 preguntas)', () => {
    expect(mockShapeErrors(pack.mock.questions)).toEqual([]);
    const n = Object.values(N5_MONDAI)
      .flat()
      .reduce((a, m) => a + m.n, 0);
    expect(pack.mock.questions).toHaveLength(n);
    expect(pack.kanji).toHaveLength(103);
  });
});

const answers = (rate: (i: number, m: string) => boolean): MockAnswer[] =>
  pack.mock.questions.map((q, i) => ({ id: q.id, mondai: q.mondai, correct: rate(i, q.mondai) }));

describe('scoreMock', () => {
  it('todo bien → 180 y aprobado; todo mal → 0', () => {
    const all = scoreMock(
      'N5',
      answers(() => true),
    );
    expect(all.total).toBe(180);
    expect(all.passed).toBe(true);
    expect(all.weak).toEqual([]);
    const none = scoreMock(
      'N5',
      answers(() => false),
    );
    expect(none.total).toBe(0);
    expect(none.passed).toBe(false);
  });

  it('suspende si una sección no llega al mínimo aunque el total sí', () => {
    const r = scoreMock(
      'N5',
      answers((_, m) => !['kadai', 'point', 'hatsuwa', 'sokuji'].includes(m)),
    );
    expect(r.total).toBeGreaterThanOrEqual(80);
    expect(r.sections.find((s) => s.id === 'listen')?.ok).toBe(false);
    expect(r.passed).toBe(false);
    expect(r.weak).toContain('kadai');
  });
});

describe('optionOrder', () => {
  it('ordena cantidades y horas de menor a mayor', () => {
    const opts = ['3じはん', '2じ', '3じ', '2じはん'];
    const half = ['3時半', '2時', '3時', '2時半'];
    expect(optionOrder(half, 1).map((i) => half[i])).toEqual(['2時', '2時半', '3時', '3時半']);
    // sin cifras: se barajan de forma estable con la semilla y no se pierde ninguna
    const o = optionOrder(opts, 7);
    expect([...o].sort()).toEqual([0, 1, 2, 3]);
    expect(optionOrder(opts, 7)).toEqual(o);
  });
});

describe('routeState', () => {
  const base = { hiraPassed: true, kataPassed: true, kanjiKnown: 0, kanjiTotal: 103, lessonsDone: 0, lessonsTotal: 8 };
  it('avanza kana → kanji → lecciones → simulacro', () => {
    expect(routeState({ ...base, hiraPassed: false }).current).toBe('kana');
    expect(routeState(base).current).toBe('kanji');
    const k = Math.ceil(103 * KANJI_READY);
    expect(routeState({ ...base, kanjiKnown: k }).current).toBe('lessons');
    const ready = routeState({ ...base, kanjiKnown: k, lessonsDone: 8 });
    expect(ready.mockUnlocked).toBe(true);
    expect(ready.progress).toBeCloseTo(1);
  });
});

describe('placeLevel', () => {
  const ans = (kana: number, n5: number, n4: number) => [
    ...Array.from({ length: 5 }, (_, i) => ({ band: 'kana' as const, correct: i < kana })),
    ...Array.from({ length: 6 }, (_, i) => ({ band: 'n5' as const, correct: i < n5 })),
    ...Array.from({ length: 4 }, (_, i) => ({ band: 'n4' as const, correct: i < n4 })),
  ];
  it('coloca según los aciertos por franja', () => {
    expect(placeLevel(ans(2, 0, 0)).placement).toBe('start');
    expect(placeLevel(ans(5, 2, 0)).placement).toBe('kanaDone');
    expect(placeLevel(ans(5, 4, 0)).placement).toBe('n5Review');
    expect(placeLevel(ans(5, 6, 1)).placement).toBe('n5Ready');
    expect(placeLevel(ans(5, 6, 3)).placement).toBe('aboveN5');
  });
  it('la prueba real tiene al menos 4 preguntas por franja', () => {
    for (const b of ['kana', 'n5', 'n4'])
      expect(pack.diagnostic.filter((q) => q.band === b).length).toBeGreaterThanOrEqual(4);
  });
});
