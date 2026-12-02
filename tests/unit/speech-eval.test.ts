/**
 * Conjunto dorado de speaking con transcripciones grabadas (texto), nunca ASR en vivo (PLAN §8.3).
 * El lector usa kuromoji (el mismo analizador del motor de Kantoro) en Node.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { alignMoras, bestMatch, normalizeKana, tipsFor, toMoras, verdict } from '../../src/core/speech-eval/index.ts';
import { makeNodeReader } from './helpers/reader.ts';

let read: (s: string) => Promise<string>;
beforeAll(async () => {
  read = await makeNodeReader();
});

describe('normalización', () => {
  it('quita puntuación y pasa a hiragana', () => expect(normalizeKana('スペイン、です。')).toBe('すぺいんです'));
  it('ー → vocal', () => expect(normalizeKana('ビール')).toBe('びいる'));
  it('vocales largas equivalentes', () => {
    expect(normalizeKana('ありがとう')).toBe(normalizeKana('アリガトー'));
    expect(normalizeKana('せんせい')).toBe(normalizeKana('センセー'));
    expect(normalizeKana('スペイン')).toBe('すぺいん');
  });
  it('sin equivalencia en ejercicios de vocal larga', () =>
    expect(normalizeKana('おばあさん', { longVowelEquiv: false })).not.toBe(
      normalizeKana('おばさん', { longVowelEquiv: false }),
    ));
});

describe('moras', () => {
  it('yōon = 1 mora; っ y ん cuentan', () => expect(toMoras('きゃっとん')).toEqual(['きゃ', 'っ', 'と', 'ん']));
  it('alineación', () => {
    const { dist, diff } = alignMoras(toMoras('きって'), toMoras('きて'));
    expect(dist).toBe(1);
    expect(diff.find((d) => d.op === 'del')).toEqual({ op: 'del', mora: 'っ' });
  });
});

/** [frase objetivo (con kanji o kana), transcripción del ASR, veredicto esperado ★1] */
const GOLDEN: [string, string, 'correct' | 'almost' | 'wrong'][] = [
  ['おはようございます', 'おはようございます', 'correct'],
  ['おはようございます', 'おはよございます', 'almost'],
  ['ありがとうございます', 'ありがとうございます。', 'correct'],
  ['ありがとうございます', '有難うございます', 'correct'],
  ['私はガルシアです', 'わたしはガルシアです', 'correct'],
  ['私はガルシアです', '私はガルシアです。', 'correct'],
  ['スペインから来ました', 'スペインから来ました', 'correct'],
  ['スペインから来ました', 'スペインからきました', 'correct'],
  ['千五百円です', '1500円です', 'correct'],
  ['三百円です', '300円です', 'correct'],
  ['これをください', 'これ下さい', 'correct'],
  ['すみません', 'すいません', 'almost'],
  ['ゆっくり話してください', 'ゆくり話してください', 'correct'],
  ['もう一度お願いします', 'もう一度お願いします', 'correct'],
  ['日本は初めてです', '日本は始めてです', 'correct'],
  ['切手', '来て', 'almost'],
  ['ごちそうさまでした', 'ごちそうさま', 'almost'],
  ['いくらですか', 'いくつですか', 'almost'],
  ['お会計お願いします', 'おはようございます', 'wrong'],
  ['わかりません', 'わかりました', 'almost'],
  ['ちょっと待ってください', 'ちょと待ってください', 'correct'],
  ['エンジニアです', 'エンジニアです', 'correct'],
  ['よろしくお願いします', 'よろしく', 'wrong'],
];

describe('conjunto dorado (transcripciones)', () => {
  it.each(GOLDEN)('%s ← «%s» → %s', async (target, heard, expected) => {
    const res = bestMatch([await read(heard)], [await read(target)]);
    expect(verdict(res.score, 1)).toBe(expected);
  });
  it('elige la mejor de N transcripciones × M aceptadas', async () => {
    const res = bestMatch([await read('こんばんは'), await read('こんにちは')], [await read('こんにちは')]);
    expect(res.score).toBe(1);
  });
  it('umbrales más exigentes en ★3', () => {
    expect(verdict(0.87, 1)).toBe('correct');
    expect(verdict(0.87, 3)).toBe('almost');
    expect(verdict(0.62, 3)).toBe('wrong');
  });
});

describe('consejos', () => {
  it('っ omitida', () => {
    const { diff } = alignMoras(toMoras('きって'), toMoras('きて'));
    expect(tipsFor(diff, 'es')).toContain('sokuon');
  });
  it('ず → す (hispanohablantes)', () => {
    const { diff } = alignMoras(toMoras('みず'), toMoras('みす'));
    expect(tipsFor(diff, 'es')).toContain('zuSu');
  });
  it('vocal larga acortada', () => {
    const { diff } = alignMoras(toMoras(normalizeKana('おばあさん', { longVowelEquiv: false })), toMoras('おばさん'));
    expect(tipsFor(diff, 'es')).toContain('longVowel');
  });
  it('r batida (angloparlantes)', () => {
    const { diff } = alignMoras(toMoras('りんご'), toMoras('いんご'));
    expect(tipsFor(diff, 'en')).toContain('r');
  });
});
