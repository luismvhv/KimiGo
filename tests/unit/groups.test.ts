import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  byReadability,
  explainGraph,
  groupPractice,
  groupSteps,
  wordsFor,
  type Graph,
  type GWord,
} from '../../src/core/groups/index.ts';
import type { FudeGroup, KanaItem, KanaWord, KanjiItem } from '../../src/core/content/schema.ts';

const json = <T>(f: string): T =>
  JSON.parse(fs.readFileSync(new URL('../../public/data/' + f, import.meta.url), 'utf8')) as T;
const groups = json<FudeGroup[]>('groups.json');
const kana = new Map(json<KanaItem[]>('kana.json').map((k) => [k.char, k]));
const kanji = new Map([1, 2, 3].flatMap((g) => json<KanjiItem[]>(`kanji/grade-${g}.json`)).map((k) => [k.char, k]));
const kanaWords = json<KanaWord[]>('kana-words.json');
const graphOf = (c: string): Graph =>
  kana.has(c) ? { kind: 'kana', item: kana.get(c)! } : { kind: 'kanji', item: kanji.get(c)! };
const wordsMap = (g: FudeGroup) =>
  new Map(g.chars.map((c) => [c, wordsFor(graphOf(c), kanaWords, (k) => k)] as [string, GWord[]]));

describe('grupos de Fude', () => {
  it('kana por filas del 五十音 y todos los kanji de 1º–3º en algún grupo', () => {
    expect(groups.find((g) => g.id === 'hira-か')!.chars.join('')).toBe('かきくけこ');
    expect(groups.find((g) => g.id === 'hira-が')!.chars.join('')).toBe('がぎぐげご');
    const inGroups = new Set(groups.filter((g) => g.script === 'kanji').flatMap((g) => g.chars));
    for (const k of kanji.values()) if (k.grade <= 3) expect(inGroups.has(k.char)).toBe(true);
    for (const g of groups) expect(g.chars.length).toBeLessThanOrEqual(6);
  });

  it('pasos: explicación y trazado de cada grafo, luego práctica', () => {
    const g = groups.find((x) => x.id === 'hira-あ')!;
    const steps = groupSteps(g);
    expect(steps).toHaveLength(11);
    expect(steps.slice(0, 2)).toEqual([
      { kind: 'explain', char: 'あ' },
      { kind: 'trace', char: 'あ' },
    ]);
    expect(steps.at(-1)).toEqual({ kind: 'practice' });
  });

  it('cada kana (salvo los raros) tiene palabras para practicarlo', () => {
    const rare = new Set(['ヲ', 'ヂ', 'ヅ']);
    for (const g of groups.filter((x) => x.script !== 'kanji'))
      for (const c of g.chars)
        if (!rare.has(c)) expect(wordsFor(graphOf(c), kanaWords, (k) => k).length, c).toBeGreaterThanOrEqual(2);
  });

  for (const id of ['hira-あ', 'hira-が', 'hira-small', 'kata-ア', 'kata-small', 'g1-num1', 'g1-face', 'g2-1', 'g3-5'])
    it(`${id}: práctica variada (≥ 3 tipos), con el grafo y su respuesta`, () => {
      const g = groups.find((x) => x.id === id)!;
      const isKanji = g.script === 'kanji';
      const ex = groupPractice(g, wordsMap(g), { seed: 7, speaking: true, isKanji });
      expect(ex.length).toBeGreaterThanOrEqual(Math.min(6, g.chars.length * 2 - 1));
      expect(ex.length).toBeLessThanOrEqual(12);
      expect(new Set(ex.map((e) => e.type)).size).toBeGreaterThanOrEqual(3);
      for (const e of ex) {
        expect(g.chars).toContain(e.char);
        if (e.type === 'G_MISSING') {
          expect(e.options[e.answer]).toBe(e.char);
          expect(e.before + e.char + e.after).toBe(e.word.w);
        }
        if (e.type === 'G_READ') expect(e.options[e.answer]).toBe(isKanji ? e.word.kana : e.word.romaji);
        if (e.type === 'G_LISTEN') expect(e.options[e.answer]).toBe(e.word);
        if (e.type !== 'G_WRITE') expect(e.word.w).toContain(e.char);
      }
      // sin micrófono no hay preguntas de hablar
      expect(
        groupPractice(g, wordsMap(g), { seed: 7, speaking: false, isKanji }).some((e) => e.type === 'G_SPEAK'),
      ).toBe(false);
    });

  it('explicación: origen del kana, dakuten, etimología o componentes del kanji', () => {
    const keys = (c: string) => explainGraph(graphOf(c)).map((l) => l.key);
    // あ: kanji + significado + desglose · por qué (an ≈ a) · qué quedó de los trazos
    expect(keys('あ')).toEqual(['graph.k.fromParts', 'graph.k.whyClose', 'graph.k.strokes', 'graph.sound']);
    expect(explainGraph(graphOf('あ'))[0]!.vars).toMatchObject({ kanji: '安', reading: 'an' });
    expect(keys('か')[1]).toBe('graph.k.whySame'); // 加 = ka
    expect(keys('つ')[1]).toBe('graph.k.uncertain'); // origen discutido
    expect(keys('ア')).toEqual([
      'graph.k.kataFrom',
      'graph.k.whySame',
      'graph.k.kataHow',
      'graph.k.otherKanji',
      'graph.sound',
    ]);
    expect(keys('ウ')).toContain('graph.k.sameKanji');
    expect(keys('ニ')).toContain('graph.etymology'); // に viene de 仁, que contiene 二
    expect(explainGraph(graphOf('が'))[0]).toEqual({ key: 'graph.dakuten', vars: { char: 'が', base: 'か' } });
    expect(explainGraph(graphOf('山')).map((l) => l.key)).toEqual(['graph.meaning', 'graph.etymology']);
    // sin origen redactado (kanji de fuera de 1º–3º) se explica con sus piezas
    const { etymology: _e, ...seiBare } = graphOf('晴').item as KanjiItem;
    void _e;
    expect(explainGraph({ kind: 'kanji', item: seiBare as KanjiItem })[1]!.key).toBe('graph.phonosemantic');
  });
});

describe('legibilidad de las palabras', () => {
  it('prefiere palabras con grafos ya vistos', () => {
    const ws = wordsFor(graphOf('あ'), kanaWords, (k) => k);
    const known = new Set([...'あいうえお']);
    const best = byReadability(ws, known, 3);
    for (const w of best) expect([...w.w].every((c) => known.has(c))).toBe(true);
  });
});

describe('KG-04: origen redactado para todos los kanji de 1º–3º', () => {
  it('cada kanji tiene etimología en español e inglés y Conoce la usa (sin plantilla genérica)', () => {
    for (const k of kanji.values()) {
      if (k.grade > 3) continue;
      expect(k.etymology?.es, k.char).toBeTruthy();
      expect(k.etymology?.en, k.char).toBeTruthy();
      const keys = explainGraph({ kind: 'kanji', item: k }).map((l) => l.key);
      expect(keys, k.char).toContain('graph.etymology');
      expect(keys).not.toContain('graph.compoundParts');
      expect(keys).not.toContain('graph.basicForm');
    }
  });
});
