import { describe, expect, it } from 'vitest';
import { keyOf, mergeRecord, sameRecord } from '../../src/core/sync/merge.ts';

describe('fusión entre dispositivos', () => {
  it('tarjetas: gana la que tiene más repasos; fallos y sanguijuela se conservan', () => {
    const a = { id: 'x', fsrs: { reps: 3, last_review: new Date('2026-12-01') }, lapses: 1, leech: false };
    const b = { id: 'x', fsrs: { reps: 5, last_review: new Date('2026-11-30') }, lapses: 0, leech: true };
    expect(mergeRecord('cards', a, b)).toMatchObject({ fsrs: { reps: 5 }, lapses: 1, leech: true });
    expect((mergeRecord('cards', b, a).fsrs as { reps: number }).reps).toBe(5);
    const c = { ...a, fsrs: { reps: 3, last_review: new Date('2026-12-02') } };
    expect(mergeRecord('cards', a, c)).toMatchObject({ fsrs: { last_review: new Date('2026-12-02') } });
  });
  it('escritura: la etapa más avanzada', () => {
    expect(
      mergeRecord('writing', { char: 'あ', stage: 'done', updated: 1 }, { char: 'あ', stage: 'c', updated: 9 }).stage,
    ).toBe('done');
    expect(
      mergeRecord('writing', { char: 'あ', stage: 'b', updated: 1 }, { char: 'あ', stage: 'e', updated: 0 }).stage,
    ).toBe('e');
  });
  it('grupos: hecho si lo está en alguno, paso y nota máximos', () => {
    expect(
      mergeRecord(
        'groups',
        { id: 'g', step: 4, done: false, best: 7, updated: 5 },
        { id: 'g', step: 2, done: true, best: 9, updated: 3 },
      ),
    ).toEqual({ id: 'g', step: 4, done: true, best: 9, updated: 5 });
  });
  it('temas: unión de unidades y lecciones, mejores notas máximas', () => {
    const m = mergeRecord(
      'themes',
      {
        theme: 'T01',
        active: true,
        star: 1,
        lessonsDone: ['L1'],
        unitsDone: ['u1'],
        examPassed: [],
        unitBest: { u1: 8 },
        lastTouched: 2,
      },
      {
        theme: 'T01',
        active: false,
        star: 1,
        lessonsDone: ['L2'],
        unitsDone: ['u2'],
        examPassed: [],
        unitBest: { u1: 9, u2: 7 },
        lastTouched: 1,
      },
    );
    expect(m).toMatchObject({
      active: true,
      lessonsDone: ['L1', 'L2'],
      unitsDone: ['u1', 'u2'],
      unitBest: { u1: 9, u2: 7 },
      lastTouched: 2,
    });
  });
  it('perfil: el más reciente, sin perder logros', () => {
    const m = mergeRecord(
      'profile',
      { id: 'me', uiLang: 'es', updatedAt: 1, kanaExamPassed: true },
      { id: 'me', uiLang: 'en', updatedAt: 5, kanaExamPassed: false },
    );
    expect(m).toMatchObject({ uiLang: 'en', kanaExamPassed: true });
  });
  it('días: máximos por campo', () => {
    expect(
      mergeRecord(
        'days',
        { date: 'd', minutes: 10, reviews: 5, newItems: 1 },
        { date: 'd', minutes: 4, reviews: 9, newItems: 1 },
      ),
    ).toEqual({ date: 'd', minutes: 10, reviews: 9, newItems: 1 });
  });
  it('sin versión local, la remota; claves por tabla', () => {
    expect(mergeRecord('mnemonics', undefined, { itemId: 'x', text: 'a' })).toEqual({ itemId: 'x', text: 'a' });
    expect(keyOf('themes', { theme: 'T01' })).toBe('T01');
    expect(keyOf('attempts', { rk: 'dev:1' })).toBe('dev:1');
    expect(keyOf('writing', { char: 'あ' })).toBe('あ');
    expect(sameRecord({ a: 1 }, { a: 1 })).toBe(true);
  });
});
