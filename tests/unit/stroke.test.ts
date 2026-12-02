/**
 * Tests sintéticos del matcher (PLAN §9.4): plantillas con ruido, escala y traslación se aceptan
 * en ≥ 95 %; trazos invertidos y permutados se rechazan en ≥ 95 %. Rendimiento < 50 ms por trazo.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fromFlat, judgeStroke, resample, charScore, writeGrade, type Pt } from '../../src/core/stroke/index.ts';
import { rng } from '../../src/core/exercises/index.ts';

type Ch = { char: string; strokes: { pts: number[] }[] };
const load = (f: string) =>
  JSON.parse(fs.readFileSync(new URL('../../public/data/' + f, import.meta.url), 'utf8')) as Ch[];
const chars: Ch[] = [...load('kana.json'), ...load('kanji/grade-1.json')];

function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
}
/** Simula un trazo humano: escala y traslación globales del carácter + ruido gaussiano + muestreo irregular. */
function humanize(pts: Pt[], r: () => number, scale: number, dx: number, dy: number, sigma = 1.6): Pt[] {
  const cx = 54.5;
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (i % 3 === 1 && r() < 0.4) continue; // eventos perdidos
    const [x, y] = pts[i]!;
    out.push([cx + (x - cx) * scale + dx + gauss(r) * sigma, cx + (y - cx) * scale + dy + gauss(r) * sigma]);
  }
  return out;
}

describe('matcher de trazos', () => {
  const r = rng(42);
  it('acepta plantillas con ruido, escala y traslación (≥ 95 %)', () => {
    let ok = 0;
    let total = 0;
    for (const c of chars) {
      const strokes = c.strokes.map((s) => fromFlat(s.pts));
      const scale = 0.85 + r() * 0.3;
      const dx = (r() - 0.5) * 12;
      const dy = (r() - 0.5) * 12;
      strokes.forEach((s, i) => {
        total++;
        if (judgeStroke(humanize(s, r, scale, dx, dy), strokes, i, 'free').kind === 'ok') ok++;
      });
    }
    expect(ok / total).toBeGreaterThanOrEqual(0.95);
  });

  it('rechaza trazos invertidos (≥ 95 %, trazos con longitud suficiente)', () => {
    let rej = 0;
    let total = 0;
    for (const c of chars) {
      const strokes = c.strokes.map((s) => fromFlat(s.pts));
      strokes.forEach((s, i) => {
        const len = s.reduce((acc, p, j) => (j ? acc + Math.hypot(p[0] - s[j - 1]![0], p[1] - s[j - 1]![1]) : 0), 0);
        if (len < 20) return; // puntos y trazos mínimos: la dirección no es fiable
        total++;
        const res = judgeStroke(humanize([...s].reverse(), r, 1, 0, 0, 1), strokes, i, 'free');
        if (res.kind !== 'ok') rej++;
      });
    }
    expect(rej / total).toBeGreaterThanOrEqual(0.95);
  });

  it('rechaza trazos permutados y detecta el orden incorrecto', () => {
    let rej = 0;
    let orderDetected = 0;
    let total = 0;
    for (const c of chars) {
      const strokes = c.strokes.map((s) => fromFlat(s.pts));
      if (strokes.length < 2) continue;
      for (let i = 0; i < strokes.length - 1; i++) {
        const later = strokes[i + 1]!;
        const own = strokes[i]!;
        // si dos trazos son casi idénticos en posición, no es un error distinguible
        const same = resample(own).every(
          (p, k) => Math.hypot(p[0] - resample(later)[k]![0], p[1] - resample(later)[k]![1]) < 12,
        );
        if (same) continue;
        total++;
        const res = judgeStroke(humanize(later, r, 1, 0, 0, 1), strokes, i, 'free');
        if (res.kind !== 'ok') rej++;
        if (res.kind === 'order') orderDetected++;
      }
    }
    expect(rej / total).toBeGreaterThanOrEqual(0.95);
    expect(orderDetected / total).toBeGreaterThan(0.8);
  });

  it('responde en < 50 ms por trazo', () => {
    const c = chars.reduce((a, b) => (b.strokes.length > a.strokes.length ? b : a));
    const strokes = c.strokes.map((s) => fromFlat(s.pts));
    const t0 = performance.now();
    for (let k = 0; k < 20; k++) judgeStroke(humanize(strokes[0]!, r, 1, 0, 0), strokes, strokes.length - 1);
    expect((performance.now() - t0) / 20).toBeLessThan(50);
  });

  it('toque único solo vale para trazos muy cortos', () => {
    const strokes = [fromFlat(chars[0]!.strokes[0]!.pts)];
    expect(judgeStroke([[0, 0]], strokes, 0).kind).toBe('wrong');
  });

  it('nota del carácter', () => {
    expect(charScore(3, 4)).toBe(0.75);
    expect(charScore(0, 0)).toBe(0);
    expect(writeGrade(1, 0)).toBe('good');
    expect(writeGrade(1, 1)).toBe('hard');
    expect(writeGrade(0.7, 0)).toBe('hard');
    expect(writeGrade(0.5, 0)).toBe('again');
  });
});
