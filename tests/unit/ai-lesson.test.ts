/** KG-09 · Lecciones a medida con IA: validación y conversión de la respuesta del modelo. */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { aiSections, cleanLesson, cleanTopic, clozeFromTiles, rubyMatches } from '../../src/core/ai/lesson.ts';
import { LESSON_JSON_SCHEMA } from '../../src/core/ai/schema.ts';
import { unitExercises } from '../../src/core/units/index.ts';

const word = (surface: string, kana: string, es: string) => ({ surface, kana, es, en: es, pos: 'noun', emoji: '🍜' });
const phrase = (ja: string, kana: string, tiles: string[]) => ({
  ja,
  kana,
  es: 'x',
  en: 'x',
  accepted: [],
  tiles,
  note: { es: '', en: '' },
});
const raw = {
  title: { es: 'En el restaurante', en: 'At the restaurant' },
  ja: '{店|みせ}で',
  situation: { es: 'Pedir sin carne', en: 'Ordering without meat' },
  words: [
    word('肉', 'にく', 'carne'),
    word('野菜', 'やさい', 'verdura'),
    word('メニュー', 'メニュー', 'menú'),
    word('水', 'みず', 'agua'),
    word('お会計', 'おかいけい', 'la cuenta'),
    word('bad', 'bad', 'roto'), // rōmaji: se descarta
  ],
  phrases: [
    phrase('{肉|にく}なしでお{願|ねが}いします。', 'にくなしでおねがいします', ['にくなしで', 'おねがいします']),
    phrase('メニューをください。', 'めにゅーをください', ['めにゅーを', 'ください']),
    phrase('{水|みず}をください。', 'みずをください', ['みず', 'を', 'ください']),
    phrase('{野菜|やさい}はありますか。', 'やさいはありますか', ['やさい', 'は', 'ありますか']),
    phrase('{肉|にく}が{好|す}きです。', 'さかながすきです', ['さかなが', 'すきです']), // lectura no cuadra
    phrase('肉はだめです。', 'にくはだめです', ['にくは', 'だめです']), // kanji sin furigana
  ],
  dialogue: [
    { speaker: 'A', ja: 'いらっしゃいませ。', kana: 'いらっしゃいませ', es: 'Bienvenido', en: 'Welcome' },
    {
      speaker: 'B',
      ja: '{肉|にく}なしでお{願|ねが}いします。',
      kana: 'にくなしでおねがいします',
      es: 'Sin carne, por favor',
      en: 'No meat, please',
    },
    { speaker: 'A', ja: '{肉|にく}です。', kana: 'さかなです', es: 'x', en: 'x' }, // furigana mal: se muestra en kana
  ],
  tips: [{ es: 'Di すみません para llamar al camarero.', en: 'Say すみません to call the waiter.' }],
};

describe('cleanLesson', () => {
  const l = cleanLesson(raw, { id: 'abc', topic: 'restaurante', level: 'N5' })!;

  it('acepta lo válido y descarta lo que rompe las reglas', () => {
    expect(l).toBeDefined();
    expect(l.words.map((w) => w.surface)).toEqual(['肉', '野菜', 'メニュー', '水', 'お会計']);
    expect(l.phrases).toHaveLength(4);
    expect(l.dropped).toBe(3);
    expect(l.dialogue[2]!.ja).toBe('さかなです');
    expect(l.words[0]!.id).toBe('w.ai.abc.1');
    expect(l.phrases[0]!.id).toBe('p.ai.abc.1');
  });

  it('crea fichas y huecos de partícula solo si cuadran', () => {
    expect(l.phrases[2]!.tiles).toEqual(['みず', 'を', 'ください']);
    expect(l.phrases[2]!.cloze?.answer).toBe('を');
    expect(l.phrases[0]!.cloze).toBeUndefined();
    expect(clozeFromTiles(['これ', 'は', 'ペン'])?.options).toHaveLength(3);
  });

  it('se convierte en unidades normales de Dōjō con ejercicios', () => {
    const sections = aiSections(l);
    expect(sections.map((s) => s.units.map((u) => u.kind))).toEqual([
      ['vocab', 'listening', 'speaking'],
      ['vocab', 'listening', 'reading', 'speaking'],
    ]);
    const pool = { words: l.words, phrases: l.phrases, pairs: [] };
    for (const u of sections.flatMap((s) => s.units))
      expect(
        unitExercises(u, pool, { seed: 3, speaking: false }).filter((e) => e.type !== 'present').length,
      ).toBeGreaterThan(0);
  });

  it('rechaza una lección sin suficientes palabras o frases, o con otra forma', () => {
    expect(cleanLesson({ ...raw, words: raw.words.slice(0, 2) }, { id: 'x', topic: 't', level: 'N5' })).toBeUndefined();
    expect(cleanLesson({ hello: 1 }, { id: 'x', topic: 't', level: 'N5' })).toBeUndefined();
  });
});

describe('utilidades', () => {
  it('rubyMatches compara la lectura sin puntuación y en hiragana', () => {
    expect(rubyMatches('{駅|えき}はどこですか。', 'えきはどこですか')).toBe(true);
    expect(rubyMatches('駅はどこですか。', 'えきはどこですか')).toBe(false);
  });
  it('cleanTopic recorta espacios y exige un mínimo', () => {
    expect(cleanTopic('  ir   al  médico ', 3, 200)).toBe('ir al médico');
    expect(cleanTopic('a', 3, 200)).toBeUndefined();
  });
  it('el esquema de la función de Supabase es el mismo que el de la app', () => {
    expect(fs.readFileSync('supabase/functions/lesson-ai/schema.ts', 'utf8')).toBe(
      fs.readFileSync('src/core/ai/schema.ts', 'utf8'),
    );
    expect(LESSON_JSON_SCHEMA.additionalProperties).toBe(false);
  });
});
