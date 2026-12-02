/** Utilidades de kana, ruby ({base|lectura}) y lectura de números. Funciones puras. */

export const kataToHira = (s: string): string =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export const hiraToKata = (s: string): string =>
  s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

export const isKanji = (c: string): boolean => /\p{Script=Han}/u.test(c);
export const hasKanji = (s: string): boolean => [...s].some(isKanji);
export const isKanaOnly = (s: string): boolean => /^[぀-ヿー]+$/u.test(s);

/** Segmento de una cadena con ruby: texto llano o base con lectura. */
export type RubySeg = { text: string; reading?: string };

const RUBY_RE = /\{([^|{}]+)\|([^|{}]+)\}/g;

/** "{日本|にほん}は{初|はじ}めて" → segmentos. */
export function parseRuby(s: string): RubySeg[] {
  const out: RubySeg[] = [];
  let last = 0;
  for (const m of s.matchAll(RUBY_RE)) {
    if (m.index! > last) out.push({ text: s.slice(last, m.index) });
    out.push({ text: m[1]!, reading: m[2]! });
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}

/** Texto sin marcas: "{日本|にほん}は" → "日本は". */
export const stripRuby = (s: string): string => s.replace(RUBY_RE, '$1');

/** Lectura completa: "{日本|にほん}は" → "にほんは". */
export const rubyReading = (s: string): string => s.replace(RUBY_RE, '$2');

/** Kanji que aparecen fuera de las marcas {base|lectura} (error de contenido). */
export function unmarkedKanji(s: string): string[] {
  return [...s.replace(RUBY_RE, '')].filter(isKanji);
}

/** Signos de puntuación y espacios que no cuentan al comparar. */
export const PUNCT_RE = /[\s、。，．,.!?！？「」『』（）()【】・…‥〜~：:；;"'“”‘’\-—]/gu;

// ── Números (L5) ────────────────────────────────────────────────────────────

const DIGITS = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];

function under10000(n: number): string {
  if (n === 0) return '';
  const th = Math.floor(n / 1000);
  const h = Math.floor((n % 1000) / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  let s = '';
  if (th) s += th === 1 ? 'せん' : th === 3 ? 'さんぜん' : th === 8 ? 'はっせん' : DIGITS[th] + 'せん';
  if (h)
    s +=
      h === 1
        ? 'ひゃく'
        : h === 3
          ? 'さんびゃく'
          : h === 6
            ? 'ろっぴゃく'
            : h === 8
              ? 'はっぴゃく'
              : DIGITS[h] + 'ひゃく';
  if (t) s += (t === 1 ? '' : DIGITS[t]) + 'じゅう';
  if (o) s += DIGITS[o];
  return s;
}

/** Lectura en hiragana de un entero 0–99.999.999. */
export function numberToKana(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n >= 1e8) throw new RangeError(String(n));
  if (n === 0) return 'ぜろ';
  const man = Math.floor(n / 10000);
  const rest = n % 10000;
  return (man ? under10000(man) + 'まん' : '') + under10000(rest);
}

/** Lectura de un precio en yenes: 1500 → せんごひゃくえん. */
export const priceToKana = (n: number): string => numberToKana(n) + 'えん';

/** Formato japonés de un precio: 1500 → "1,500円". */
export const formatYen = (n: number): string => n.toLocaleString('ja-JP') + '円';
