import { describe, expect, it } from 'vitest';
import {
  kataToHira,
  parseRuby,
  rubyReading,
  stripRuby,
  unmarkedKanji,
  numberToKana,
  priceToKana,
} from '../../src/core/jp/kana.ts';

describe('kana', () => {
  it('katakana → hiragana', () => expect(kataToHira('スペインです')).toBe('すぺいんです'));
  it('ruby', () => {
    const s = '{日本|にほん}は{初|はじ}めてです。';
    expect(stripRuby(s)).toBe('日本は初めてです。');
    expect(rubyReading(s)).toBe('にほんははじめてです。');
    expect(parseRuby(s)).toEqual([
      { text: '日本', reading: 'にほん' },
      { text: 'は' },
      { text: '初', reading: 'はじ' },
      { text: 'めてです。' },
    ]);
    expect(unmarkedKanji(s)).toEqual([]);
    expect(unmarkedKanji('日本は{初|はじ}めて')).toEqual(['日', '本']);
  });
  it.each([
    [1, 'いち'],
    [10, 'じゅう'],
    [11, 'じゅういち'],
    [24, 'にじゅうよん'],
    [100, 'ひゃく'],
    [300, 'さんびゃく'],
    [600, 'ろっぴゃく'],
    [800, 'はっぴゃく'],
    [1000, 'せん'],
    [3000, 'さんぜん'],
    [8000, 'はっせん'],
    [1500, 'せんごひゃく'],
    [9800, 'きゅうせんはっぴゃく'],
    [10000, 'いちまん'],
    [25000, 'にまんごせん'],
    [0, 'ぜろ'],
  ])('número %i → %s', (n, k) => expect(numberToKana(n)).toBe(k));
  it('precio', () => expect(priceToKana(1500)).toBe('せんごひゃくえん'));
  it('rango', () => expect(() => numberToKana(-1)).toThrow());
});
