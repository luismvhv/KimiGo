/**
 * Tokens de kuromoji (motor de Kantoro) → pronunciación en kana.
 * Usa el campo `pronunciation` (は partícula → ワ, ありがとう → アリガトー) y lee los números
 * (cifras arábigas o kanji) con numberToKana para que 1500円 y 千五百円 coincidan.
 */
import { numberToKana } from '../../core/jp/kana.ts';

export interface TokenLike {
  surface_form: string;
  pos?: string;
  pos_detail_1?: string;
  basic_form?: string;
  reading?: string;
  pronunciation?: string;
}

const KANJI_DIGIT: Record<string, number> = {
  〇: 0,
  零: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};
const KANJI_UNIT: Record<string, number> = { 十: 10, 百: 100, 千: 1000 };

/** "千五百" → 1500; "二万三千" → 23000; "1500" → 1500. undefined si no es un número. */
export function parseNumber(s: string): number | undefined {
  if (/^[0-9,]+$/.test(s)) return Number(s.replace(/,/g, ''));
  if (![...s].every((c) => c in KANJI_DIGIT || c in KANJI_UNIT || c === '万')) return undefined;
  let total = 0;
  let section = 0;
  let digit = -1;
  for (const c of s) {
    if (c in KANJI_DIGIT) digit = KANJI_DIGIT[c]!;
    else if (c in KANJI_UNIT) {
      section += (digit < 0 ? 1 : digit) * KANJI_UNIT[c]!;
      digit = -1;
    } else if (c === '万') {
      total += (section + Math.max(digit, 0)) * 10000;
      section = 0;
      digit = -1;
    }
  }
  return total + section + Math.max(digit, 0);
}

const isNum = (t: TokenLike) => t.pos_detail_1 === '数' || /^[0-9,]+$/.test(t.surface_form);

export function pronounce(tokens: TokenLike[]): string {
  let out = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    if (isNum(t)) {
      let s = t.surface_form;
      while (i + 1 < tokens.length && isNum(tokens[i + 1]!)) s += tokens[++i]!.surface_form;
      const n = parseNumber(s);
      if (n !== undefined && n < 1e8) {
        out += numberToKana(n);
        continue;
      }
      out += s;
      continue;
    }
    const p =
      t.pronunciation && t.pronunciation !== '*'
        ? t.pronunciation
        : t.reading && t.reading !== '*'
          ? t.reading
          : t.surface_form;
    out += p;
  }
  return out;
}
