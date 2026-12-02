/**
 * Evaluación de un carácter dibujado entero (escritura libre y 空書き): un dibujo correcto con
 * temblor, desplazado o a otro tamaño aprueba; trazos invertidos, desordenados, de menos o
 * garabatos no.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fromFlat, type Pt } from '../../src/core/stroke/index.ts';
import { normalizeSet, PASS, scoreDrawing } from '../../src/core/stroke/drawing.ts';
import { rng } from '../../src/core/exercises/index.ts';

type Ch = { char: string; strokes: { pts: number[] }[] };
const load = (f: string) =>
  JSON.parse(fs.readFileSync(new URL('../../public/data/' + f, import.meta.url), 'utf8')) as Ch[];
const chars: Ch[] = [...load('kana.json'), ...load('kanji/grade-1.json')];
const r = rng(5);
const gauss = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const tpl = (c: Ch) => c.strokes.map((s) => fromFlat(s.pts));
/** Dibujo humano: escala y desplazamiento globales + temblor + puntos perdidos. */
const human = (strokes: Pt[][], scale: number, dx: number, dy: number, sigma = 1.6): Pt[][] =>
  strokes.map((s) =>
    s
      .filter((_, i) => i % 3 !== 1 || r() > 0.4)
      .map(
        ([x, y]) =>
          [54.5 + (x - 54.5) * scale + dx + gauss() * sigma, 54.5 + (y - 54.5) * scale + dy + gauss() * sigma] as Pt,
      ),
  );

describe('dibujo completo', () => {
  it('aprueba ≥ 95 % de dibujos correctos con temblor, otra posición y otro tamaño', () => {
    let ok = 0;
    for (const c of chars) {
      const scale = 0.6 + r() * 0.5;
      if (scoreDrawing(human(tpl(c), scale, (r() - 0.5) * 30, (r() - 0.5) * 30), tpl(c)).passed) ok++;
    }
    expect(ok / chars.length).toBeGreaterThanOrEqual(0.95);
  });

  it('un dibujo limpio puntúa ≥ 90 %', () => {
    for (const c of chars.slice(0, 40)) expect(scoreDrawing(tpl(c), tpl(c)).score).toBeGreaterThan(0.9);
  });

  it('suspende si falta un trazo y lo marca', () => {
    let fails = 0;
    const multi = chars.filter((c) => c.strokes.length >= 3);
    for (const c of multi) {
      const t = tpl(c);
      const res = scoreDrawing(human(t.slice(0, -1), 1, 0, 0), t);
      if (!res.passed) fails++;
      expect(res.strokes.at(-1)!.verdict).toBe('missing');
    }
    expect(fails).toBe(multi.length);
  });

  it('suspende con un trazo largo invertido y lo identifica como dirección', () => {
    let fails = 0;
    let dir = 0;
    let n = 0;
    for (const c of chars) {
      const t = tpl(c);
      const i = t.findIndex((s) => Math.hypot(s[0]![0] - s.at(-1)![0], s[0]![1] - s.at(-1)![1]) > 40);
      if (i < 0 || t.length < 2) continue;
      n++;
      const u = human(t, 1, 0, 0, 1);
      u[i] = [...u[i]!].reverse();
      const res = scoreDrawing(u, t, { pass: 0.92 });
      if (res.strokes[i]!.verdict !== 'ok') fails++;
      if (res.strokes[i]!.verdict === 'direction') dir++;
    }
    expect(fails / n).toBeGreaterThanOrEqual(0.95);
    expect(dir / n).toBeGreaterThanOrEqual(0.8);
  });

  it('detecta el orden de trazos cambiado', () => {
    let flagged = 0;
    let n = 0;
    for (const c of chars) {
      const t = tpl(c);
      if (t.length < 3) continue;
      // intercambia dos trazos claramente distintos
      const i = 0;
      const j = t.findIndex((s, k) => k > 0 && Math.hypot(s[0]![0] - t[0]![0]![0], s[0]![1] - t[0]![0]![1]) > 30);
      if (j < 0) continue;
      n++;
      const u = human(t, 1, 0, 0, 1);
      [u[i], u[j]] = [u[j]!, u[i]!];
      const res = scoreDrawing(u, t);
      if (res.strokes[i]!.verdict === 'order' || res.strokes[j]!.verdict === 'order') flagged++;
    }
    expect(flagged / n).toBeGreaterThanOrEqual(0.85);
  });

  it('un garabato no se parece', () => {
    for (const c of chars.slice(0, 60)) {
      const scribble: Pt[][] = c.strokes.map(() => Array.from({ length: 12 }, () => [r() * 109, r() * 109] as Pt));
      expect(scoreDrawing(scribble, tpl(c)).score).toBeLessThan(PASS);
    }
  });

  it('trazos de más penalizan y no aprueban', () => {
    const c = chars.find((x) => x.char === '山')!;
    const u = [...tpl(c), tpl(c)[0]!];
    const res = scoreDrawing(u, tpl(c));
    expect(res.countDiff).toBe(1);
    expect(res.passed).toBe(false);
  });

  it('normalizar conserva proporciones y centra', () => {
    const n = normalizeSet([
      [
        [10, 10],
        [30, 10],
      ],
    ]);
    expect(n[0]![0]![1]).toBeCloseTo(54.5);
    expect(normalizeSet([])).toEqual([]);
  });
});
