import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('navigator', { language: 'es-ES' });
const { KimiGoDB, exportBackup, importBackup, wipe, getProfile } = await import('../../src/db/index.ts');
const { newCard, review, Rating } = await import('../../src/core/srs/index.ts');

describe('backup', () => {
  it('exportar → borrar → importar deja el estado idéntico', async () => {
    const d = new KimiGoDB('test-' + Math.random());
    await getProfile(d);
    const now = new Date('2026-12-02T10:00:00Z');
    const c = review(newCard('kana.あ', 'read', 'kana', now), Rating.Good, now);
    await d.cards.put(c);
    await d.attempts.add({
      exerciseType: 'KR',
      skill: 'reading',
      correct: true,
      score: 1,
      ms: 900,
      hints: 0,
      at: now.getTime(),
    });
    await d.themes.put({
      theme: 'T01',
      active: true,
      star: 1,
      lessonsDone: ['L.T01.1'],
      examPassed: [],
      lastTouched: 1,
    });
    await d.writing.put({ char: 'あ', stage: 'c', fails: 0, updated: 1 });
    await d.days.put({ date: '2026-12-02', minutes: 30, reviews: 10, newItems: 5 });
    const snap = async () => ({
      cards: await d.cards.toArray(),
      attempts: await d.attempts.toArray(),
      themes: await d.themes.toArray(),
      writing: await d.writing.toArray(),
      profile: await d.profile.toArray(),
      days: await d.days.toArray(),
    });
    const before = await snap();
    const json = await exportBackup(d);
    await wipe(d);
    expect(await d.cards.count()).toBe(0);
    await importBackup(json, d);
    const after = await snap();
    expect(after).toEqual(before);
    expect(after.cards[0]!.fsrs.due).toBeInstanceOf(Date);
  });
  it('rechaza un backup ajeno', async () => {
    const d = new KimiGoDB('test-' + Math.random());
    await expect(importBackup('{"app":"otra"}', d)).rejects.toThrow();
  });
});
