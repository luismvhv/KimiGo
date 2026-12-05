/** KG-02: は/へ/を como partícula se escriben wa/e/o; dentro de palabra, ha/he/wo→o según corresponda. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import type { Theme } from '../../src/core/content/schema.ts';

const phrases = ['T01', 'T02', 'T03', 'T13'].flatMap((t) =>
  (
    JSON.parse(fs.readFileSync(new URL(`../../public/data/themes/${t}.json`, import.meta.url), 'utf8')) as Theme
  ).stars.flatMap((s) => s.phrases),
);
const romaji = (kana: string) => phrases.find((p) => p.kana === kana)?.romaji;

describe('rōmaji de las frases', () => {
  it.each([
    ['こんにちは', 'konnichiwa.'],
    ['こんばんは', 'konbanwa.'],
    ['わたしはガルシアです', 'watashi wa garushia desu.'],
    ['これをください', 'kore o kudasai.'],
    ['おはようございます', 'ohayou gozaimasu.'],
    ['はじめまして', 'hajimemashite.'],
  ])('%s → %s', (kana, r) => expect(romaji(kana)).toBe(r));
  it('ninguna partícula は se escribe «ha» aislada', () => {
    for (const p of phrases) expect(p.romaji ?? '').not.toMatch(/(^|\s)ha(\s|[.,?]|$)/);
  });
});
