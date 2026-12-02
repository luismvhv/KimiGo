/**
 * Colocación adaptativa (PLAN §10.3): actualización tipo Elo/Rasch de la habilidad θ.
 */
import type { Star } from '../content/schema.ts';

export const STAR_DIFFICULTY: Record<Star, number> = { 1: -1.5, 2: -0.5, 3: 0.5, 4: 1.5 };

export interface BankItem {
  id: string;
  b: number;
  skill: string;
}

export interface PlacementState {
  theta: number;
  history: { id: string; y: 0 | 1; theta: number }[];
}

export const initialPlacement = (): PlacementState => ({ theta: 0, history: [] });

/**
 * Probabilidad de acierto. Se usa la constante de escala D = 1,7 de la TRI clásica (aproxima la ojiva
 * normal); con D = 1 el plan daba ~76 % de acierto de escalón en la simulación (ver docs/decisions.md).
 */
export const D = 1.7;
export const pCorrect = (theta: number, b: number): number => 1 / (1 + Math.exp(-D * (theta - b)));

/** K baja de 0,6 a 0,2 a lo largo de 20 ítems. */
export const kFactor = (n: number): number => Math.max(0.2, 0.6 - (0.4 * n) / 19);

export function update(s: PlacementState, item: BankItem, y: 0 | 1): PlacementState {
  const p = pCorrect(s.theta, item.b);
  const theta = s.theta + kFactor(s.history.length) * (y - p);
  return { theta, history: [...s.history, { id: item.id, y, theta }] };
}

/** Siguiente ítem: b más cercano a θ, rotando destrezas y sin repetir. */
export function nextItem(s: PlacementState, bank: BankItem[]): BankItem | undefined {
  const used = new Set(s.history.map((h) => h.id));
  const lastSkill = bank.find((b) => b.id === s.history[s.history.length - 1]?.id)?.skill;
  const pool = bank.filter((b) => !used.has(b.id));
  const rotated = pool.filter((b) => b.skill !== lastSkill);
  const cands = rotated.length ? rotated : pool;
  return cands.sort((a, b) => Math.abs(a.b - s.theta) - Math.abs(b.b - s.theta))[0];
}

/** Parada: 20 ítems, o variación de θ en los últimos 5 < 0,15 (con al menos 12). */
export function shouldStop(s: PlacementState, max = 20): boolean {
  const h = s.history;
  if (h.length >= max) return true;
  if (h.length < 12) return false;
  const last = h.slice(-5).map((x) => x.theta);
  return Math.max(...last) - Math.min(...last) < 0.15;
}

/**
 * Estimación final EAP (media a posteriori con prior N(0, 1,2²)) sobre las respuestas dadas.
 * Más estable que el último θ de Elo cuando la prueba es corta.
 */
export function finalTheta(s: PlacementState, bank: BankItem[]): number {
  const b = new Map(bank.map((x) => [x.id, x.b]));
  let num = 0;
  let den = 0;
  for (let t = -4; t <= 4; t += 0.05) {
    let logL = -(t * t) / (2 * 1.44);
    for (const h of s.history) {
      const p = pCorrect(t, b.get(h.id) ?? 0);
      logL += Math.log(h.y ? p : 1 - p);
    }
    const w = Math.exp(logL);
    num += t * w;
    den += w;
  }
  return den ? num / den : s.theta;
}

export function thetaToStar(theta: number): Star {
  if (theta < -1) return 1;
  if (theta < 0) return 2;
  if (theta < 1) return 3;
  return 4;
}

/** Actualización Elo de la dificultad de un ítem con los intentos reales. */
export const updateDifficulty = (b: number, theta: number, y: 0 | 1, k = 0.05): number =>
  b - k * (y - pCorrect(theta, b));

/** Escritura: se para en el primer curso con < 70 % de acierto. */
export function writingLevel(gradeScores: { grade: number; correct: number; total: number }[]): number {
  let level = 0;
  for (const g of [...gradeScores].sort((a, b) => a.grade - b.grade)) {
    if (g.total === 0 || g.correct / g.total < 0.7) break;
    level = g.grade;
  }
  return level;
}
