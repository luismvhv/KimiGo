/**
 * Motor de trazos (PLAN §9): compara el trazo del usuario con el esperado (KanjiVG, caja 109×109).
 * Detecta trazo correcto, orden incorrecto, dirección incorrecta o trazo incorrecto. Puro y rápido.
 */
export type Pt = [number, number];

export const N = 32;
export const BOX = 109;

export function fromFlat(pts: number[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) out.push([pts[i]!, pts[i + 1]!]);
  return out;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function length(pts: Pt[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1]!, pts[i]!);
  return l;
}

/** Remuestrea a n puntos equidistantes sobre la polilínea. */
export function resample(pts: Pt[], n = N): Pt[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => [...pts[0]!] as Pt);
  const total = length(pts);
  if (total === 0) return Array.from({ length: n }, () => [...pts[0]!] as Pt);
  const step = total / (n - 1);
  const out: Pt[] = [[...pts[0]!] as Pt];
  let acc = 0;
  let prev = pts[0]!;
  let i = 1;
  while (i < pts.length && out.length < n) {
    const cur = pts[i]!;
    const d = dist(prev, cur);
    if (acc + d >= step && d > 0) {
      const t = (step - acc) / d;
      const q: Pt = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
      out.push(q);
      prev = q;
      acc = 0;
    } else {
      acc += d;
      prev = cur;
      i++;
    }
  }
  while (out.length < n) out.push([...pts[pts.length - 1]!] as Pt);
  return out;
}

function direction(p: Pt[]): Pt {
  const a = p[0]!;
  const b = p[p.length - 1]!;
  const l = dist(a, b) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}

/** Coseno medio entre segmentos (cuartos) de ambos trazos: forma de la trayectoria. */
function segmentCos(u: Pt[], t: Pt[]): number {
  const k = 4;
  let s = 0;
  for (let i = 0; i < k; i++) {
    const a = Math.floor((i * (N - 1)) / k);
    const b = Math.floor(((i + 1) * (N - 1)) / k);
    const du = [u[b]![0] - u[a]![0], u[b]![1] - u[a]![1]];
    const dt = [t[b]![0] - t[a]![0], t[b]![1] - t[a]![1]];
    const lu = Math.hypot(du[0]!, du[1]!);
    const lt = Math.hypot(dt[0]!, dt[1]!);
    s += lu < 1 || lt < 1 ? 1 : (du[0]! * dt[0]! + du[1]! * dt[1]!) / (lu * lt);
  }
  return s / k;
}

export interface Tolerance {
  /** distancia media máxima de forma, en unidades de la caja */
  shape: number;
  /** distancia máxima de los extremos */
  ends: number;
  /** coseno mínimo de dirección global */
  dirCos: number;
  /** razón de longitudes aceptada [min, max] */
  lenRatio: [number, number];
}

/** Umbrales por etapa: なぞり tolera más la forma; orden y dirección son estrictos siempre. */
export const TOLERANCE: Record<'trace' | 'free', Tolerance> = {
  trace: { shape: 15, ends: 22, dirCos: 0.5, lenRatio: [0.4, 2.2] },
  free: { shape: 19, ends: 28, dirCos: 0.45, lenRatio: [0.35, 2.6] },
};

export interface Features {
  shape: number;
  dStart: number;
  dEnd: number;
  dirCos: number;
  segCos: number;
  lenRatio: number;
}

/** Media móvil de 5 puntos: quita el temblor antes de medir longitudes. */
export function smooth(p: Pt[]): Pt[] {
  if (p.length < 5) return p;
  return p.map((_, i) => {
    const w = p.slice(Math.max(0, i - 2), Math.min(p.length, i + 3));
    return [w.reduce((s, q) => s + q[0], 0) / w.length, w.reduce((s, q) => s + q[1], 0) / w.length] as Pt;
  });
}

export function features(user: Pt[], target: Pt[]): Features {
  const u = resample(user);
  const t = resample(target);
  let s = 0;
  for (let i = 0; i < N; i++) s += dist(u[i]!, t[i]!);
  const du = direction(u);
  const dt = direction(t);
  return {
    shape: s / N,
    dStart: dist(u[0]!, t[0]!),
    dEnd: dist(u[N - 1]!, t[N - 1]!),
    dirCos: du[0] * dt[0] + du[1] * dt[1],
    segCos: segmentCos(u, t),
    lenRatio: length(resample(smooth(u), 12)) / (length(resample(t, 12)) || 1),
  };
}

/** ¿Corresponde el trazo a la plantilla? Para trazos muy cortos (puntos) la dirección pesa menos. */
export function matches(f: Features, tol: Tolerance, targetLen: number): boolean {
  const short = targetLen < 12;
  return (
    f.shape <= tol.shape &&
    f.dStart <= tol.ends &&
    f.dEnd <= tol.ends &&
    (short || f.dirCos >= tol.dirCos) &&
    (short || f.segCos >= 0.3) &&
    (short || (f.lenRatio >= tol.lenRatio[0] && f.lenRatio <= tol.lenRatio[1]))
  );
}

export type StrokeResult =
  | { kind: 'ok'; index: number }
  | { kind: 'order'; expected: number; matched: number }
  | { kind: 'direction'; expected: number }
  | { kind: 'wrong'; expected: number };

/**
 * Evalúa el trazo `user` (coordenadas en la caja 109) como el trazo número `expected`
 * de `strokes` (cada uno ya muestreado en N puntos).
 */
export function judgeStroke(
  user: Pt[],
  strokes: Pt[][],
  expected: number,
  mode: 'trace' | 'free' = 'free',
): StrokeResult {
  const tol = TOLERANCE[mode];
  const target = strokes[expected]!;
  const tLen = length(target);
  if (user.length < 2) {
    // un toque: solo vale para trazos muy cortos
    return tLen < 8 && user[0] && dist(user[0], target[0]!) < tol.ends
      ? { kind: 'ok', index: expected }
      : { kind: 'wrong', expected };
  }
  const fe = features(user, target);
  if (matches(fe, tol, tLen)) {
    // trazos paralelos cercanos (三, 目…): si otro trazo posterior encaja claramente mejor, es orden incorrecto
    for (let j = expected + 1; j < strokes.length; j++) {
      const fj = features(user, strokes[j]!);
      if (fj.shape < fe.shape * 0.5 && matches(fj, tol, length(strokes[j]!)))
        return { kind: 'order', expected, matched: j };
    }
    return { kind: 'ok', index: expected };
  }
  const reversed = [...user].reverse();
  if (matches(features(reversed, target), tol, tLen) && tLen >= 12) return { kind: 'direction', expected };
  for (let j = expected + 1; j < strokes.length; j++) {
    if (matches(features(user, strokes[j]!), tol, length(strokes[j]!))) return { kind: 'order', expected, matched: j };
  }
  return { kind: 'wrong', expected };
}

/** Nota del carácter: trazos correctos al primer intento / total (PLAN §9.3). */
export const charScore = (firstTryOk: number, total: number): number => (total ? firstTryOk / total : 0);

/** Conversión a nota FSRS de la faceta write: ≥ 0,9 Good, ≥ 0,6 Hard, si no Again. */
export function writeGrade(score: number, hintsUsed: number): 'again' | 'hard' | 'good' {
  if (score < 0.6) return 'again';
  if (score < 0.9 || hintsUsed > 0) return 'hard';
  return 'good';
}
