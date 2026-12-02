/**
 * Evaluación de un carácter dibujado entero, sin corrección trazo a trazo (escritura libre y 空書き).
 * Normaliza posición y tamaño de lo dibujado y de la plantilla, compara cada trazo en orden y da
 * un porcentaje de parecido con un diagnóstico por trazo. Puro.
 */
import { BOX, features, length, resample, type Pt } from './index.ts';

export type StrokeVerdict = 'ok' | 'shape' | 'direction' | 'order' | 'missing';

export interface StrokeScore {
  index: number;
  verdict: StrokeVerdict;
  score: number;
}

export interface DrawingScore {
  /** 0–1: parecido global */
  score: number;
  strokes: StrokeScore[];
  /** trazos de más (+) o de menos (−) respecto a la plantilla */
  countDiff: number;
  passed: boolean;
}

/** Umbral de aprobado por defecto: el dibujo se parece al menos un 75 %. */
export const PASS = 0.75;

/** Escala y centra un conjunto de trazos en la caja (conservando proporciones). */
export function normalizeSet(strokes: Pt[][], target = 84): Pt[][] {
  const pts = strokes.flat();
  if (!pts.length) return strokes;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const size = Math.max(maxX - minX, maxY - minY, 12);
  const k = target / size;
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return strokes.map((s) => s.map(([x, y]) => [BOX / 2 + (x - cx) * k, BOX / 2 + (y - cy) * k] as Pt));
}

/** Parecido de un trazo con su plantilla (0–1) a partir de forma, extremos y dirección. */
export function strokeSimilarity(user: Pt[], tpl: Pt[]): { score: number; dirCos: number; shape: number } {
  const f = features(user, tpl);
  const tLen = length(tpl);
  const shape = Math.max(0, Math.min(1, 1 - (f.shape - 5) / 20));
  const ends = Math.max(0, Math.min(1, 1 - (Math.max(f.dStart, f.dEnd) - 8) / 30));
  const dir = tLen < 12 ? 1 : Math.max(0, f.dirCos);
  const seg = tLen < 12 ? 1 : Math.max(0, f.segCos);
  const score = shape * 0.5 + ends * 0.2 + dir * 0.15 + seg * 0.15;
  return { score: f.dirCos < 0 && tLen >= 12 ? Math.min(score, 0.35) : score, dirCos: f.dirCos, shape: f.shape };
}

/**
 * Puntúa lo dibujado frente a la plantilla.
 * @param normalize true en escritura libre y 空書き (se perdona dónde y a qué tamaño se dibuja).
 */
export function scoreDrawing(
  user: Pt[][],
  template: Pt[][],
  opts: { normalize?: boolean; pass?: number } = {},
): DrawingScore {
  const drawn = user.filter((s) => s.length > 0);
  const U = (opts.normalize ?? true) ? normalizeSet(drawn) : drawn;
  const T = (opts.normalize ?? true) ? normalizeSet(template) : template;
  const strokes: StrokeScore[] = T.map((t, i) => {
    const u = U[i];
    if (!u) return { index: i, verdict: 'missing', score: 0 };
    const s = u.length < 2 ? { score: length(t) < 10 ? 0.8 : 0, dirCos: 1, shape: 0 } : strokeSimilarity(u, t);
    let verdict: StrokeVerdict = s.score >= 0.6 ? 'ok' : 'shape';
    if (length(t) >= 12 && s.dirCos < 0 && u.length >= 2) {
      const rev = strokeSimilarity([...u].reverse(), t);
      if (rev.score >= 0.6) verdict = 'direction';
    }
    if (verdict !== 'ok' && u.length >= 2) {
      // ¿coincide claramente con otro trazo del carácter? → orden incorrecto
      const other = T.findIndex((t2, j) => j !== i && strokeSimilarity(u, t2).score >= 0.7);
      if (other >= 0) verdict = 'order';
    }
    return { index: i, verdict, score: s.score };
  });
  const countDiff = drawn.length - template.length;
  const mean = strokes.reduce((a, s) => a + s.score, 0) / Math.max(1, strokes.length);
  // trazos de más penalizan en proporción
  const extra = Math.max(0, countDiff) / Math.max(1, template.length);
  const score = Math.max(0, Math.min(1, mean * (1 - 0.5 * extra)));
  return { score, strokes, countDiff, passed: score >= (opts.pass ?? PASS) && countDiff === 0 };
}

/** Remuestreo barato para pintar la plantilla normalizada encima de lo dibujado. */
export const toPolyline = (s: Pt[]): string =>
  resample(s, 24)
    .map((p) => p.map((v) => v.toFixed(1)).join(','))
    .join(' ');
