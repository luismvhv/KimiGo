/**
 * Lecciones a medida con IA (KG-09, tipo 3): valida la respuesta del modelo, descarta lo que no
 * cumple las reglas de contenido (kana puro, furigana que cuadra, fichas que forman la frase) y la
 * convierte en palabras, frases y lecciones normales de Dōjō. Puro.
 */
import { z } from 'zod';
import { KanaString, type Gloss, type Lesson, type PhraseItem, type WordItem } from '../content/schema.ts';
import { PUNCT_RE, kataToHira, rubyReading, unmarkedKanji } from '../jp/kana.ts';
import { unitsOf, type Unit } from '../units/index.ts';
import { AI_POS, type AiLevel } from './schema.ts';

const G = z.object({ es: z.string(), en: z.string() });
const RawLesson = z.object({
  title: G,
  ja: z.string(),
  situation: G,
  words: z.array(
    z.object({
      surface: z.string(),
      kana: z.string(),
      es: z.string(),
      en: z.string(),
      pos: z.string(),
      emoji: z.string(),
    }),
  ),
  phrases: z.array(
    z.object({
      ja: z.string(),
      kana: z.string(),
      es: z.string(),
      en: z.string(),
      accepted: z.array(z.string()).default([]),
      tiles: z.array(z.string()).default([]),
      note: G.optional(),
    }),
  ),
  dialogue: z.array(
    z.object({ speaker: z.enum(['A', 'B']), ja: z.string(), kana: z.string(), es: z.string(), en: z.string() }),
  ),
  tips: z.array(G).default([]),
});

export interface DialogueLine {
  speaker: 'A' | 'B';
  ja: string;
  kana: string;
  gloss: Gloss;
  /** lo calcula la app con el motor de Kantoro (KG-11) */
  romaji?: string;
}

export interface AiLesson {
  id: string;
  topic: string;
  level: AiLevel;
  title: Gloss;
  ja: string;
  situation: Gloss;
  words: WordItem[];
  phrases: PhraseItem[];
  dialogue: DialogueLine[];
  tips: Gloss[];
  lessons: Lesson[];
  /** ítems descartados por no cumplir las reglas */
  dropped: number;
}

export const MAX_WORDS = 12;
export const MAX_PHRASES = 8;
export const MIN_WORDS = 4;
export const MIN_PHRASES = 3;

const plain = (s: string) => kataToHira(s.normalize('NFKC').replace(PUNCT_RE, ''));
const isKana = (s: string) => KanaString.safeParse(s.trim()).success;
const PARTICLES = ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の'];

/** ¿La frase marcada lleva furigana en todos sus kanji y su lectura coincide con el kana? */
export function rubyMatches(ja: string, kana: string): boolean {
  return unmarkedKanji(ja).length === 0 && plain(rubyReading(ja)) === plain(kana);
}

/** Hueco de partícula (W5) a partir de las fichas, si alguna es una partícula sola. */
export function clozeFromTiles(tiles: string[]): PhraseItem['cloze'] {
  const answer = tiles.find((x) => PARTICLES.includes(x));
  if (!answer) return undefined;
  const others = PARTICLES.filter((p) => p !== answer && p !== 'の' && p !== 'へ').slice(0, 2);
  return { answer, options: [answer, ...others] };
}

const gloss = (es: string, en: string): Gloss => ({ es: es.trim() || en.trim(), en: en.trim() || es.trim() });

/**
 * Limpia y convierte la salida del modelo. Devuelve undefined si no queda una lección útil
 * (al menos 4 palabras y 3 frases válidas).
 */
export function cleanLesson(raw: unknown, meta: { id: string; topic: string; level: AiLevel }): AiLesson | undefined {
  const r = RawLesson.safeParse(raw);
  if (!r.success) return undefined;
  const x = r.data;
  let dropped = 0;
  const id = meta.id;

  const seen = new Set<string>();
  const words: WordItem[] = [];
  for (const w of x.words) {
    const kana = w.kana.trim();
    const surface = w.surface.trim() || kana;
    if (!isKana(kana) || /\s/.test(kana) || seen.has(surface) || words.length >= MAX_WORDS) {
      dropped++;
      continue;
    }
    seen.add(surface);
    words.push({
      id: `w.ai.${id}.${words.length + 1}`,
      surface,
      kana,
      gloss: gloss(w.es, w.en),
      pos: (AI_POS as readonly string[]).includes(w.pos) ? w.pos : 'expr',
      emoji: w.emoji.trim() || undefined,
      themes: [`ai:${id}`],
      star: 1,
      source: 'curated',
    });
  }

  const phrases: PhraseItem[] = [];
  for (const p of x.phrases) {
    const kana = p.kana.trim();
    if (!isKana(kana) || !rubyMatches(p.ja, kana) || phrases.length >= MAX_PHRASES) {
      dropped++;
      continue;
    }
    const tiles = p.tiles.map((t) => t.trim()).filter(Boolean);
    const tilesOk = tiles.length >= 2 && tiles.length <= 8 && plain(tiles.join('')) === plain(kana);
    const note = p.note && (p.note.es.trim() || p.note.en.trim()) ? gloss(p.note.es, p.note.en) : undefined;
    phrases.push({
      id: `p.ai.${id}.${phrases.length + 1}`,
      ja: p.ja.trim(),
      kana,
      gloss: gloss(p.es, p.en),
      accepted: p.accepted.map((a) => a.trim()).filter((a) => isKana(a) && plain(a) !== plain(kana)),
      ...(tilesOk ? { tiles, cloze: clozeFromTiles(tiles) } : {}),
      ...(note ? { note } : {}),
      theme: `ai:${id}`,
      star: 1,
    });
  }
  if (words.length < MIN_WORDS || phrases.length < MIN_PHRASES) return undefined;

  const dialogue: DialogueLine[] = x.dialogue
    .filter((d) => isKana(d.kana.trim()))
    .map((d) => ({
      speaker: d.speaker,
      // si la furigana no cuadra, se muestra solo en kana (siempre legible y correcto)
      ja: rubyMatches(d.ja, d.kana) ? d.ja.trim() : d.kana.trim(),
      kana: d.kana.trim(),
      gloss: gloss(d.es, d.en),
    }));

  const lessons: Lesson[] = [
    { id: `L.ai.${id}.1`, title: { es: 'Vocabulario', en: 'Vocabulary' }, items: words.map((w) => w.id) },
    { id: `L.ai.${id}.2`, title: { es: 'Frases', en: 'Phrases' }, items: phrases.map((p) => p.id) },
  ];

  return {
    id,
    topic: meta.topic,
    level: meta.level,
    title: gloss(x.title.es, x.title.en),
    ja: x.ja.trim(),
    situation: gloss(x.situation.es, x.situation.en),
    words,
    phrases,
    dialogue,
    tips: x.tips.filter((t) => t.es.trim() || t.en.trim()).map((t) => gloss(t.es, t.en)),
    lessons,
    dropped,
  };
}

/** Recorta y valida el tema que escribe el alumno. */
export function cleanTopic(s: string, min: number, max: number): string | undefined {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length >= min ? t.slice(0, max) : undefined;
}

/** Secciones (vocabulario y frases) con sus unidades cortas, como en una lección de Dōjō. */
export function aiSections(l: AiLesson): { lesson: Lesson; units: Unit[] }[] {
  const pool = { words: l.words, phrases: l.phrases, pairs: [] };
  return l.lessons.map((lesson) => ({ lesson, units: unitsOf(lesson, pool) }));
}

/** ¿Falta rōmaji en alguna palabra, frase o línea del diálogo? (lecciones creadas antes de KG-11) */
export const missingRomaji = (l: AiLesson): boolean => [...l.words, ...l.phrases, ...l.dialogue].some((x) => !x.romaji);
