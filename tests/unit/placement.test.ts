import { describe, expect, it } from 'vitest';
import {
  finalTheta,
  initialPlacement,
  nextItem,
  pCorrect,
  shouldStop,
  STAR_DIFFICULTY,
  thetaToStar,
  update,
  updateDifficulty,
  writingLevel,
  type BankItem,
} from '../../src/core/placement/index.ts';
import { rng } from '../../src/core/exercises/index.ts';

const skills = ['reading', 'writing', 'listening', 'speaking'];
const bank: BankItem[] = [];
for (const star of [1, 2, 3, 4] as const)
  for (let i = 0; i < 20; i++)
    bank.push({ id: `s${star}.${i}`, b: STAR_DIFFICULTY[star] + ((i % 5) - 2) * 0.15, skill: skills[i % 4]! });

describe('colocación adaptativa', () => {
  it('modelo y estrellas', () => {
    expect(pCorrect(0, 0)).toBe(0.5);
    expect(thetaToStar(-2)).toBe(1);
    expect(thetaToStar(-0.5)).toBe(2);
    expect(thetaToStar(0.5)).toBe(3);
    expect(thetaToStar(2)).toBe(4);
  });

  it('acierta el escalón en ≥ 80 % de aprendices simulados de habilidad conocida', () => {
    const r = rng(7);
    let hits = 0;
    const N = 400;
    for (let k = 0; k < N; k++) {
      const star = ((k % 4) + 1) as 1 | 2 | 3 | 4;
      const trueTheta = STAR_DIFFICULTY[star] + (r() - 0.5) * 0.6; // centro de su escalón
      let s = initialPlacement();
      while (!shouldStop(s)) {
        const it = nextItem(s, bank)!;
        const y = r() < pCorrect(trueTheta, it.b) ? 1 : 0;
        s = update(s, it, y);
      }
      if (thetaToStar(finalTheta(s, bank)) === star) hits++;
    }
    expect(hits / N).toBeGreaterThanOrEqual(0.8);
  });

  it('rota destrezas y no repite ítems', () => {
    let s = initialPlacement();
    const seen = new Set<string>();
    let lastSkill = '';
    for (let i = 0; i < 10; i++) {
      const it = nextItem(s, bank)!;
      expect(seen.has(it.id)).toBe(false);
      expect(it.skill).not.toBe(lastSkill);
      seen.add(it.id);
      lastSkill = it.skill;
      s = update(s, it, 1);
    }
  });

  it('para a los 20 ítems', () => {
    let s = initialPlacement();
    for (let i = 0; i < 20; i++) s = update(s, nextItem(s, bank)!, (i % 2) as 0 | 1);
    expect(shouldStop(s)).toBe(true);
  });

  it('dificultad Elo', () => {
    expect(updateDifficulty(0, 0, 1)).toBeLessThan(0);
    expect(updateDifficulty(0, 0, 0)).toBeGreaterThan(0);
  });

  it('nivel de escritura: primer curso con < 70 %', () => {
    expect(
      writingLevel([
        { grade: 0, correct: 18, total: 20 },
        { grade: 1, correct: 8, total: 10 },
        { grade: 2, correct: 5, total: 10 },
      ]),
    ).toBe(1);
    expect(writingLevel([{ grade: 0, correct: 5, total: 20 }])).toBe(0);
  });
});
