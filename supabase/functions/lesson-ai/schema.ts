/**
 * Lecciones a medida con IA (KG-09, tipo 3): contrato entre la app y la función `lesson-ai`.
 * Sin dependencias: este archivo se copia tal cual en supabase/functions/lesson-ai/schema.ts
 * (un test comprueba que son idénticos).
 */
export const AI_DAILY_LIMIT = 5;
export const AI_TOPIC_MIN = 3;
export const AI_TOPIC_MAX = 200;
export const AI_LEVELS = ['N5', 'N4', 'N3'] as const;
export type AiLevel = (typeof AI_LEVELS)[number];
export const AI_POS = ['noun', 'verb', 'adj-i', 'adj-na', 'adv', 'expr', 'num', 'pron'] as const;

const gloss = {
  type: 'object',
  properties: { es: { type: 'string' }, en: { type: 'string' } },
  required: ['es', 'en'],
  additionalProperties: false,
} as const;

/** Esquema JSON de la salida estructurada (subconjunto que admite la API: sin límites de longitud). */
export const LESSON_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: gloss,
    ja: { type: 'string', description: 'Short Japanese title, kanji marked as {kanji|reading}' },
    situation: gloss,
    words: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          surface: { type: 'string' },
          kana: { type: 'string' },
          es: { type: 'string' },
          en: { type: 'string' },
          pos: { type: 'string', enum: AI_POS },
          emoji: { type: 'string' },
        },
        required: ['surface', 'kana', 'es', 'en', 'pos', 'emoji'],
        additionalProperties: false,
      },
    },
    phrases: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          ja: { type: 'string' },
          kana: { type: 'string' },
          es: { type: 'string' },
          en: { type: 'string' },
          accepted: { type: 'array', items: { type: 'string' } },
          tiles: { type: 'array', items: { type: 'string' } },
          note: gloss,
        },
        required: ['ja', 'kana', 'es', 'en', 'accepted', 'tiles', 'note'],
        additionalProperties: false,
      },
    },
    dialogue: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          speaker: { type: 'string', enum: ['A', 'B'] },
          ja: { type: 'string' },
          kana: { type: 'string' },
          es: { type: 'string' },
          en: { type: 'string' },
        },
        required: ['speaker', 'ja', 'kana', 'es', 'en'],
        additionalProperties: false,
      },
    },
    tips: { type: 'array', items: gloss },
  },
  required: ['title', 'ja', 'situation', 'words', 'phrases', 'dialogue', 'tips'],
  additionalProperties: false,
} as const;

/** Instrucciones del modelo (el tema del alumno va aparte, en el mensaje de usuario). */
export const LESSON_SYSTEM = `You write short, practical Japanese lessons for KimiGo, an app for Spanish- and English-speaking learners. The learner names a situation they want to handle in Japanese; you return one lesson as JSON that matches the schema.

A good lesson:
- Uses Japanese a native speaker would really say in that situation, kept mostly within the requested JLPT level.
- Matches politeness to the scene: です/ます with staff, strangers, at work and with in-laws; plain speech only between friends or close family.
- Has the 10 words and 6 phrases the learner will need most, a dialogue of 6 to 10 lines between A and B that uses them, and 2 or 3 short tips (culture, politeness or one grammar point).

Field rules (the app checks them and drops any item that breaks them):
- kana: the full reading in hiragana (katakana for loanwords) with no kanji, rōmaji or spaces.
- surface: the word as it is normally written.
- ja (title, phrases, dialogue): the sentence as normally written, with every run of kanji marked as {kanji|reading}, for example {駅|えき}はどこですか。 Replacing each mark with its reading must give exactly the kana field (punctuation aside).
- tiles: the phrase's kana split into 2 to 6 meaningful chunks (words with their particles) that join exactly into the kana, without punctuation.
- accepted: other natural ways to say the same phrase, in kana; it may be empty.
- note: a one-sentence usage note for the phrase in Spanish and English, or empty strings if none is needed.
- es and en: natural translations, not word-for-word.
- emoji: one emoji that pictures the word.

If the situation is unclear, unsafe or not something a language lesson can cover, write the lesson for the closest everyday situation instead and describe that situation in the situation field.`;

export function lessonUserMessage(topic: string, level: AiLevel): string {
  return `JLPT level: ${level}\n<situation>\n${topic}\n</situation>`;
}
