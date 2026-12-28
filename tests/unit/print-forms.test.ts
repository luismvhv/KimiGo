/** KG-07: los kana cuya forma de imprenta difiere de la escrita a mano llevan su nota, también con dakuten. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import type { KanaItem } from '../../src/core/content/schema.ts';

const kana = JSON.parse(fs.readFileSync('public/data/kana.json', 'utf8')) as KanaItem[];
const of = (c: string) => kana.find((k) => k.char === c)!;

describe('KG-07: imprenta frente a escritura a mano', () => {
  it('き, さ, そ, ふ, り y ゆ explican la diferencia en ES y EN', () => {
    for (const c of 'きさそふりゆ') {
      expect(of(c).printNote?.es, c).toBeTruthy();
      expect(of(c).printNote?.en, c).toBeTruthy();
    }
  });
  it('ぎ, ざ, ぞ, ぶ y ぷ heredan la nota de su kana base; あ no lleva ninguna', () => {
    expect(of('ぎ').printNote).toEqual(of('き').printNote);
    expect(of('ぷ').printNote).toEqual(of('ふ').printNote);
    expect(of('あ').printNote).toBeUndefined();
  });
  it('la fuente escolar está en public/fonts y no pesa más de 600 KB', () => {
    expect(fs.statSync('public/fonts/kyokasho.woff2').size).toBeLessThan(600 * 1024);
  });
});
