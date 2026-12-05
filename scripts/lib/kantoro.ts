/**
 * Motor de Kantoro en Node para el build: rōmaji de palabras y frases, y fichas de diccionario
 * (mismo formato que la hoja de diccionario de Kantoro). Usa la copia de public/vendor y los datos
 * JMdict/KANJIDIC2 de data-src/kantoro (los copia `npm run data:fetch` desde KANTORO_DIR).
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import kuromoji from 'kuromoji';
import { DATA_SRC, ROOT } from './paths.ts';
import type { DictCard } from '../../src/core/content/schema.ts';
import { parseRuby } from '../../src/core/jp/kana.ts';

const require = createRequire(import.meta.url);
const ENGINE = path.join(ROOT, 'public/vendor/kantoro-engine/engine');
export const KANTORO_DATA = path.join(DATA_SRC, 'kantoro');

interface KWord {
  s: string;
  k: string;
  r: string;
  punct?: boolean;
  toks: { pos: string; s: string }[];
}
interface Engine {
  analyze(text: string): Promise<{ lines: { words: KWord[] }[] }>;
  explain(w: KWord): Promise<Omit<DictCard, 's' | 'k' | 'r'>>;
  kanaToRomaji(k: string): string;
}

export async function loadEngine(): Promise<Engine | undefined> {
  if (!fs.existsSync(path.join(KANTORO_DATA, 'data/jmdict/meta.json'))) return undefined;
  const g = globalThis as Record<string, unknown>;
  const R = require(path.join(ENGINE, 'romaji.js')) as { kanaToRomaji: (k: string, o?: object) => string };
  g.RJRomaji = R;
  const D = require(path.join(ENGINE, 'dict.js')) as { Dict: new (l: unknown) => { init(): Promise<void> } };
  g.RJDict = D;
  const A = require(path.join(ENGINE, 'analyzer.js')) as {
    Analyzer: new (
      tk: unknown,
      d: unknown,
    ) => {
      analyze(t: string, o: object): Promise<{ lines: { words: KWord[] }[] }>;
      explain(w: KWord, o: object): Promise<Omit<DictCard, 's' | 'k' | 'r'>>;
    };
  };
  const load = async (rel: string, gz: boolean) => {
    const b = fs.readFileSync(path.join(KANTORO_DATA, rel));
    return JSON.parse((gz ? zlib.gunzipSync(b) : b).toString('utf8')) as unknown;
  };
  const dicPath = path.join(path.dirname(require.resolve('kuromoji/package.json')), 'dict');
  const tk = await new Promise((res, rej) => kuromoji.builder({ dicPath }).build((e, t) => (e ? rej(e) : res(t))));
  const dict = new D.Dict(load);
  await dict.init();
  const an = new A.Analyzer(tk, dict);
  return {
    analyze: (t) => an.analyze(t, {}),
    explain: (w) => an.explain(w, {}),
    kanaToRomaji: (k) => R.kanaToRomaji(k),
  };
}

const kataToHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/**
 * Lectura del analizador ≈ lo escrito, aceptando las lecturas de partícula que él detecta
 * (は→わ, へ→え, を→お): こんにちは se lee こんにちわ → «konnichiwa» (KG-02).
 */
export function sameReading(analyzer: string, written: string): boolean {
  const a = kataToHira(analyzer);
  const w = kataToHira(written);
  if (a.length !== w.length) return false;
  return [...a].every(
    (c, i) =>
      c === w[i] || (w[i] === 'は' && c === 'わ') || (w[i] === 'へ' && c === 'え') || (w[i] === 'を' && c === 'お'),
  );
}

/**
 * Rōmaji de una frase con marcas {base|lectura}: la segmentación y las partículas vienen del analizador,
 * pero la lectura de cada palabra sale de las marcas (así 日本 → nihon, no nippon).
 */
export async function phraseRomaji(eng: Engine, ja: string): Promise<string> {
  const segs = parseRuby(ja);
  // lectura por carácter de la superficie: un segmento con ruby se asigna entero a su primer carácter
  const reading: string[] = [];
  const segStart: boolean[] = [];
  for (const s of segs) {
    [...s.text].forEach((c, i) => {
      reading.push(s.reading ? (i === 0 ? s.reading : '') : c);
      segStart.push(!s.reading || i === 0);
    });
  }
  const surface = segs.map((s) => s.text).join('');
  const words = (await eng.analyze(surface)).lines.flatMap((l) => l.words);
  const out: string[] = [];
  let pos = 0;
  let pending = '';
  let pendingWords: KWord[] = [];
  for (const w of words) {
    const len = [...w.s].length;
    pending += reading.slice(pos, pos + len).join('');
    pendingWords.push(w);
    pos += len;
    if (pos < reading.length && !segStart[pos]) continue; // la marca sigue en la palabra siguiente: fusionar
    if (pendingWords.every((x) => x.punct)) {
      out[out.length - 1] =
        (out[out.length - 1] ?? '') +
        pendingWords
          .map((x) => x.s)
          .join('')
          .replace(/[。、]/g, (c) => (c === '。' ? '.' : ','));
    } else {
      const k = pendingWords.map((x) => x.k).join('');
      const isParticle =
        pendingWords.length === 1 && pendingWords[0]!.toks.length === 1 && pendingWords[0]!.toks[0]!.pos === '助詞';
      out.push(
        isParticle || sameReading(k, pending)
          ? pendingWords.map((x) => x.r).join('')
          : eng.kanaToRomaji(kataToHira(pending)),
      );
    }
    pending = '';
    pendingWords = [];
  }
  return out.join(' ').replace(/\s+([.,!?])/g, '$1');
}

/** Ficha de diccionario de una palabra (superficie) con su lectura declarada. */
export async function wordCard(eng: Engine, surface: string, kana: string): Promise<DictCard> {
  const words = (await eng.analyze(surface)).lines.flatMap((l) => l.words).filter((w) => !w.punct);
  const romaji = await phraseRomaji(eng, /\p{Script=Han}/u.test(surface) ? `{${surface}|${kana}}` : surface);
  const head =
    words.length === 1 ? words[0]! : { ...words[0]!, s: surface, comp: surface, toks: words.flatMap((w) => w.toks) };
  const ex = await eng.explain(head as KWord);
  return { s: surface, k: kana, r: romaji, ...ex };
}
