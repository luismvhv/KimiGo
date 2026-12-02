import { describe, expect, it } from 'vitest';
import { advance, afterWatch, initialStage, passes } from '../../src/core/stroke/stages.ts';

const perfect = { total: 3, firstTryOk: 3, hints: 0 };
const oneHint = { total: 3, firstTryOk: 2, hints: 1 };
const sloppy = { total: 3, firstTryOk: 1, hints: 0 };

describe('etapas de escritura', () => {
  it('criterios por etapa', () => {
    expect(passes('a', sloppy)).toBe(true);
    expect(passes('b', perfect)).toBe(true);
    expect(passes('b', oneHint)).toBe(false);
    expect(passes('c', oneHint)).toBe(true);
    expect(passes('d', { total: 3, firstTryOk: 1, hints: 2 })).toBe(false);
    expect(passes('e', oneHint)).toBe(false);
    expect(passes('f', perfect)).toBe(true);
    expect(passes('done', sloppy)).toBe(true);
  });
  it('recorrido completo a → done', () => {
    let s = afterWatch(false);
    expect(s.stage).toBe('b');
    for (const st of ['c', 'd', 'e', 'f', 'done']) {
      s = advance(s, perfect);
      expect(s.stage).toBe(st);
    }
  });
  it('aceleración: e a la primera salta b–d', () => {
    const s = advance(afterWatch(true), perfect);
    expect(s.stage).toBe('f');
  });
  it('si el atajo falla, a calcar', () => expect(advance(afterWatch(true), sloppy).stage).toBe('b'));
  it('dos fallos en una etapa → la anterior', () => {
    let s = { stage: 'd' as const, fails: 0, fast: false };
    const r1 = advance(s, sloppy);
    expect(r1.result).toBe('retry');
    const r2 = advance(r1, sloppy);
    expect(r2.stage).toBe('c');
    expect(advance(advance({ stage: 'b', fails: 0, fast: false }, sloppy), sloppy).stage).toBe('a');
    expect(initialStage().stage).toBe('a');
    s = { stage: 'd', fails: 0, fast: false };
    expect(advance(s, oneHint).stage).toBe('e');
  });
});
