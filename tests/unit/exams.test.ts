import { describe, expect, it } from 'vitest';
import { canRetry, COOLDOWN_MS, kanaExamVerdict, starExamVerdict } from '../../src/core/exams/index.ts';

describe('exámenes', () => {
  it('kana', () => {
    expect(kanaExamVerdict([1, 1, 1, 1, 0], [1, 1, 1, 0]).passed).toBe(true);
    expect(kanaExamVerdict([1, 1, 0, 0], [1, 1, 1, 1]).passed).toBe(false);
    expect(kanaExamVerdict([], []).passed).toBe(false);
  });
  it('ascenso: total ≥ 80 % y cada destreza ≥ 70 %', () => {
    expect(starExamVerdict({ reading: [1, 1, 1, 1], speaking: [1, 1, 1, 0] }).passed).toBe(true);
    expect(starExamVerdict({ reading: [1, 1, 1, 1, 1, 1, 1, 1], speaking: [1, 0, 0] }).passed).toBe(false);
  });
  it('cooldown de 24 h', () => {
    const now = Date.now();
    expect(canRetry(undefined, now)).toBe(true);
    expect(canRetry(now - 1000, now)).toBe(false);
    expect(canRetry(now - COOLDOWN_MS, now)).toBe(true);
  });
});
