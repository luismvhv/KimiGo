/**
 * Evaluación del speaking (PLAN §8): normalizar a hiragana, segmentar en moras,
 * alinear con Levenshtein contra cada respuesta aceptada y dar veredicto + consejo.
 * Todo es puro: la conversión kanji → pronunciación la hace un `Reader` inyectado
 * (en la app, el motor de Kantoro en un worker; en tests, un lector simulado).
 */
import { kataToHira, PUNCT_RE } from '../jp/kana.ts';
import type { Star } from '../content/schema.ts';

/** Convierte texto japonés (con kanji) a su pronunciación en kana. */
export type Reader = (text: string) => string | Promise<string>;

export interface NormalizeOpts {
  /** clases de equivalencia de vocal larga (おう≈おお, えい≈ええ). Se desactiva en ejercicios de vocal larga. */
  longVowelEquiv?: boolean;
}

const VOWEL_OF: Record<string, string> = {};
const ROWS: [string, string][] = [
  ['あかさたなはまやらわがざだばぱぁゃ', 'あ'],
  ['いきしちにひみりぎじぢびぴぃ', 'い'],
  ['うくすつぬふむゆるぐずづぶぷぅゅっ', 'う'],
  ['えけせてねへめれげぜでべぺぇ', 'え'],
  ['おこそとのほもよろをごぞどぼぽぉょ', 'お'],
];
for (const [chars, v] of ROWS) for (const c of chars) VOWEL_OF[c] = v;

/** NFKC, sin puntuación, katakana → hiragana y ー → vocal. */
export function normalizeKana(s: string, opts: NormalizeOpts = {}): string {
  let h = s.normalize('NFKC').replace(PUNCT_RE, '');
  // equivalencias de vocal larga solo en hiragana (en katakana, スペイン es ペ+イ)
  if (opts.longVowelEquiv ?? true) {
    h = h.replace(/([おこそとのほもよろごぞどぼぽょ])う/g, '$1お').replace(/([えけせてねへめれげぜでべぺ])い/g, '$1え');
  }
  h = kataToHira(h);
  // ー → vocal del carácter anterior
  h = h.replace(/(.)ー/g, (_, prev: string) => prev + (VOWEL_OF[prev] ?? ''));
  return h.replace(/ー/g, '');
}

const SMALL = new Set([...'ゃゅょぁぃぅぇぉゎ']);

/** "きゃっと" → ["きゃ","っ","と"]. っ, ん y las vocales largas cuentan 1 mora. */
export function toMoras(hira: string): string[] {
  const out: string[] = [];
  for (const c of hira) {
    if (SMALL.has(c) && out.length) out[out.length - 1] += c;
    else out.push(c);
  }
  return out;
}

export type DiffOp =
  | { op: 'ok'; mora: string }
  | { op: 'sub'; mora: string; got: string }
  | { op: 'del'; mora: string }
  | { op: 'ins'; got: string };

/** Distancia de Levenshtein entre moras + alineación (respecto al objetivo). */
export function alignMoras(target: string[], got: string[]): { dist: number; diff: DiffOp[] } {
  const n = target.length;
  const m = got.length;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) =>
    Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) {
      const cost = target[i - 1] === got[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
    }
  const diff: DiffOp[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i]![j] === d[i - 1]![j - 1]! + (target[i - 1] === got[j - 1] ? 0 : 1)) {
      diff.unshift(
        target[i - 1] === got[j - 1]
          ? { op: 'ok', mora: target[i - 1]! }
          : { op: 'sub', mora: target[i - 1]!, got: got[j - 1]! },
      );
      i--;
      j--;
    } else if (i > 0 && d[i]![j] === d[i - 1]![j]! + 1) {
      diff.unshift({ op: 'del', mora: target[i - 1]! });
      i--;
    } else {
      diff.unshift({ op: 'ins', got: got[j - 1]! });
      j--;
    }
  }
  return { dist: d[n]![m]!, diff };
}

export interface EvalResult {
  score: number;
  target: string;
  heard: string;
  diff: DiffOp[];
}

/** Mejor puntuación entre N transcripciones (ya en kana) × M respuestas aceptadas (en kana). */
export function bestMatch(heardKana: string[], acceptedKana: string[], opts: NormalizeOpts = {}): EvalResult {
  let best: EvalResult = { score: 0, target: acceptedKana[0] ?? '', heard: heardKana[0] ?? '', diff: [] };
  let first = true;
  for (const a of acceptedKana) {
    const tm = toMoras(normalizeKana(a, opts));
    if (!tm.length) continue;
    for (const h of heardKana) {
      const hm = toMoras(normalizeKana(h, opts));
      const { dist, diff } = alignMoras(tm, hm);
      const score = Math.max(0, 1 - dist / tm.length);
      if (first || score > best.score) {
        best = { score, target: a, heard: h, diff };
        first = false;
      }
    }
  }
  return best;
}

export type Verdict = 'correct' | 'almost' | 'wrong';

/** Umbrales por escalón (PLAN §8.1). */
export function verdict(score: number, star: Star): Verdict {
  const [ok, almost] = star <= 2 ? [0.85, 0.6] : [0.9, 0.65];
  return score >= ok ? 'correct' : score >= almost ? 'almost' : 'wrong';
}

/** Lee varias transcripciones del ASR (con kanji) a kana con el lector. */
export async function readAll(transcripts: string[], reader: Reader): Promise<string[]> {
  const out: string[] = [];
  for (const t of transcripts) out.push(await reader(t));
  return out;
}

export type TipId = 'sokuon' | 'longVowel' | 'zuSu' | 'n' | 'tsu' | 'fu' | 'r' | 'diphthong';

/** Consejo según el patrón de error (y la lengua materna). */
export function tipsFor(diff: DiffOp[], native: 'es' | 'en'): TipId[] {
  const tips = new Set<TipId>();
  diff.forEach((d, i) => {
    const target = d.op === 'ins' ? '' : d.mora;
    const got = d.op === 'sub' ? d.got : d.op === 'ins' ? d.got : '';
    if (d.op === 'ok') return;
    if (target === 'っ' || got === 'っ') tips.add('sokuon');
    if (d.op === 'del' && i > 0 && /^[あいうえお]$/.test(target)) tips.add('longVowel');
    if (d.op === 'ins' && /^[あいうえお]$/.test(got)) tips.add('longVowel');
    if (/^[ずざぜぞ]/.test(target) && /^[すさせそ]/.test(got)) tips.add('zuSu');
    if (target === 'ん' || got === 'ん') tips.add('n');
    if (target === 'つ') tips.add('tsu');
    if (target === 'ふ') tips.add('fu');
    if (native === 'en' && /^[らりるれろ]/.test(target)) tips.add('r');
    if (native === 'en' && d.op === 'ins' && /^[いう]$/.test(got)) tips.add('diphthong');
  });
  return [...tips];
}
