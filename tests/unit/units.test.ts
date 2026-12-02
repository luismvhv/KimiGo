import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  graphsOf,
  baseGraph,
  maxFails,
  QUESTIONS,
  roadmap,
  unitExercises,
  unitPassed,
  unitsOf,
} from '../../src/core/units/index.ts';
import { explain, hintFor } from '../../src/core/exercises/feedback.ts';
import type { Particle, Theme } from '../../src/core/content/schema.ts';
import type { LessonPool } from '../../src/core/exercises/index.ts';

const json = <T>(f: string): T =>
  JSON.parse(fs.readFileSync(new URL('../../public/data/' + f, import.meta.url), 'utf8')) as T;
const themes = ['T01', 'T02', 'T03', 'T13'].map((t) => json<Theme>(`themes/${t}.json`));
const poolOf = (t: Theme): LessonPool => ({
  words: t.stars.flatMap((s) => s.words),
  phrases: t.stars.flatMap((s) => s.phrases),
  pairs: t.stars.flatMap((s) => s.pairs),
});
const particles = new Map(json<Particle[]>('particles.json').map((p) => [p.p, p]));

describe('unidades cortas', () => {
  for (const t of themes)
    for (const l of t.stars.flatMap((s) => s.lessons))
      it(`${l.id}: unidades de ≤ ${QUESTIONS} preguntas y tipos variados`, () => {
        const units = unitsOf(l, poolOf(t));
        expect(units.length).toBeGreaterThanOrEqual(3);
        expect(units[0]!.kind).toBe('vocab');
        for (const speaking of [true, false])
          for (const u of units) {
            const ex = unitExercises(u, poolOf(t), { seed: 3, speaking });
            const qs = ex.filter((e) => e.type !== 'present');
            expect(qs.length).toBeGreaterThanOrEqual(3);
            expect(qs.length).toBeLessThanOrEqual(QUESTIONS);
            if (u.kind !== 'vocab') expect(ex.some((e) => e.type === 'present')).toBe(false);
            if (u.kind === 'listening') expect(qs.every((e) => e.skill === 'listening')).toBe(true);
            if (u.kind === 'speaking' && speaking) expect(qs.every((e) => e.skill === 'speaking')).toBe(true);
            for (const q of qs) expect(hintFor(q)).toBeDefined();
          }
      });

  it('se supera con menos de 3 fallos de 10', () => {
    expect(maxFails(10)).toBe(3);
    expect(unitPassed(2, 10)).toBe(true);
    expect(unitPassed(3, 10)).toBe(false);
    expect(unitPassed(0, 3)).toBe(true);
    expect(unitPassed(1, 3)).toBe(false);
  });

  it('ruta: se desbloquean en orden', () => {
    const m = roadmap(['a', 'b', 'c'], new Set(['a']));
    expect([...m.values()]).toEqual(['done', 'current', 'locked']);
    expect([...roadmap(['a'], new Set(['a'])).values()]).toEqual(['done']);
  });

  it('grafías base para Fude', () => {
    expect(baseGraph('が')).toBe('か');
    expect(baseGraph('ぱ')).toBe('は');
    expect(baseGraph('っ')).toBe('つ');
    expect(baseGraph('ー')).toBeUndefined();
    expect(baseGraph('ジ')).toBe('シ');
    expect(graphsOf(['先生', 'ちょっと'])).toEqual(['先', '生', 'ち', 'よ', 'つ', 'と']);
  });
});

describe('pistas y explicaciones', () => {
  const t = themes.find((x) => x.id === 'T03')!;
  const u = unitsOf(t.stars[0]!.lessons[2]!, poolOf(t));
  const all = u.flatMap((x) => unitExercises(x, poolOf(t), { seed: 9, speaking: true }));
  const ctx = { particles, native: 'es' as const };

  it('elimina 2 opciones incorrectas de 4', () => {
    const r1 = all.find((e) => e.type === 'R1')!;
    const h = hintFor(r1)!;
    expect(h.kind).toBe('eliminate');
    if (h.kind === 'eliminate' && 'answer' in r1 && typeof r1.answer === 'number') {
      expect(h.indices).toHaveLength(2);
      expect(h.indices).not.toContain(r1.answer);
    }
  });

  it('explica el significado y a qué corresponde la opción elegida', () => {
    const r1 = all.find((e) => e.type === 'R1')!;
    if (r1.type !== 'R1') return;
    const wrong = r1.options.findIndex((_, i) => i !== r1.answer && r1.optionJa[i]);
    const e = explain(r1, wrong, ctx);
    expect(e.lines[0]!.key).toBe('why.meaning');
    expect(e.lines[1]!.key).toBe('why.picked');
  });

  it('partícula: explica la correcta y la elegida', () => {
    const w5 = all.find((e) => e.type === 'W5')!;
    if (w5.type !== 'W5') return;
    const bad = w5.options.find((o) => o !== w5.answer)!;
    const e = explain(w5, bad, ctx);
    expect(e.lines.map((l) => l.key)).toEqual(['why.answer', 'why.particle', 'why.particleWrong']);
  });

  it('escritura: diff por moras y consejo', () => {
    const e = explain(
      { type: 'W2', skill: 'writing', star: 1, gloss: { es: 'sello', en: 'stamp' }, accepted: ['きって'], hint: 'き' },
      'きて',
      ctx,
    );
    expect(e.tips).toContain('sokuon');
    expect(e.diff?.some((d) => d.op === 'del')).toBe(true);
    expect(
      hintFor({ type: 'W2', skill: 'writing', star: 1, gloss: { es: 'x', en: 'x' }, accepted: ['きって'], hint: 'き' }),
    ).toEqual({ kind: 'text', text: 'き＿＿' });
  });

  it('fichas: primera posición distinta', () => {
    const w1 = all.find((e) => e.type === 'W1')!;
    if (w1.type !== 'W1') return;
    const e = explain(w1, [...w1.answer].reverse(), ctx);
    expect(e.lines[1]!.key).toBe('why.orderAt');
    const h = hintFor(w1)!;
    expect(h.kind === 'firstTile' && w1.tiles[h.index]).toBe(w1.answer[0]);
  });

  it('precio y pares mínimos', () => {
    const e = explain({ type: 'L5', skill: 'listening', star: 1, say: 'せんごひゃくえん', answer: 1500 }, 150, ctx);
    expect(e.lines[0]!.vars!.yen).toBe('1,500円');
    const p = explain(
      {
        type: 'L2',
        skill: 'listening',
        star: 1,
        pair: { a: 'きて', b: 'きって', glossA: { es: 'a', en: 'a' }, glossB: { es: 'b', en: 'b' } },
        say: 'きって',
        answer: 'b',
      },
      0,
      ctx,
    );
    expect(p.tips).toContain('sokuon');
  });
});
