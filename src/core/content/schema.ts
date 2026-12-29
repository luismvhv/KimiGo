/**
 * Schemas zod del contenido (PLAN §6.3, §7.2). Los YAML de content/ se validan con ellos
 * en build (scripts/validate-content.ts) y los JSON de public/data se cargan con los tipos inferidos.
 */
import { z } from 'zod';

export const LANGS = ['es', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export const Gloss = z.object({ es: z.string().min(1), en: z.string().min(1) });
export type Gloss = z.infer<typeof Gloss>;

export const Star = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type Star = z.infer<typeof Star>;

export const Grade = z.number().int().min(0).max(6);
export type Grade = z.infer<typeof Grade>;

export type Skill = 'reading' | 'writing' | 'listening' | 'speaking';

/** Kana en hiragana/katakana (con ー, っ, ゃ…). */
const KANA_RE = /^[぀-ゟ゠-ヿー・、。？！\s]+$/u;
export const KanaString = z.string().regex(KANA_RE, 'debe ir solo en kana');

export const Review = z.enum(['pending', 'native-ok']);

// ── Ítems generados por el pipeline ─────────────────────────────────────────

export const Stroke = z.object({
  /** trayectoria SVG original (caja 109×109) para dibujar */
  d: z.string(),
  /** 32 puntos equidistantes [x0,y0,x1,y1,…] redondeados a 0,1 */
  pts: z.array(z.number()),
});
export type Stroke = z.infer<typeof Stroke>;

export const KanaItem = z.object({
  id: z.string(),
  char: z.string().length(1),
  script: z.enum(['hira', 'kata']),
  romaji: z.string(),
  originKanji: z.string().length(1),
  group: z.number().int().min(1),
  /** básico (清音), con dakuten/handakuten o pequeño; `base` es el kana del que deriva */
  kind: z.enum(['basic', 'dakuten', 'handakuten', 'small']).default('basic'),
  base: z.string().optional(),
  /** origen detallado (content/kana/origin.yaml) */
  origin: z
    .object({
      reading: z.string(),
      readingNote: z.string().optional(),
      sound: z.string(),
      meaning: Gloss,
      parts: Gloss.optional(),
      strokes: Gloss.optional(),
      kept: Gloss.optional(),
      same: z.boolean().optional(),
      note: Gloss.optional(),
      certain: z.boolean().default(true),
      /** katakana: el kanji de su hiragana (para «¿mismo kanji?») */
      hiraChar: z.string().optional(),
      hiraKanji: z.string().optional(),
    })
    .optional(),
  mnemonic: Gloss,
  /** diferencia entre la forma de imprenta y la escrita a mano (KG-07) */
  printNote: Gloss.optional(),
  strokes: z.array(Stroke).min(1),
});
export type KanaItem = z.infer<typeof KanaItem>;

export const Component = z.object({
  char: z.string(),
  name: Gloss,
  role: z.enum(['semantic', 'phonetic']).optional(),
});

export const KanjiItem = z.object({
  id: z.string(),
  char: z.string().length(1),
  grade: Grade,
  order: z.number().int(),
  strokeCount: z.number().int().min(1),
  keyword: Gloss,
  meanings: z.object({ es: z.array(z.string()), en: z.array(z.string()) }),
  type: z.enum(['pictograph', 'ideograph', 'phonosemantic', 'other']),
  components: z.array(Component),
  phoneticFamily: z.string().optional(),
  on: z.array(z.string()),
  kun: z.array(z.string()),
  /** palabras de ejemplo [superficie, kana, glosa] */
  words: z.array(z.tuple([z.string(), z.string(), z.string()])),
  mnemonic: Gloss.optional(),
  /** origen: qué dibujaba y cómo se relaciona con el significado (redactado) */
  etymology: Gloss.optional(),
  /** nota cultural para conceptos japoneses sin traducción directa (yen, sake…) */
  culture: Gloss.optional(),
  /** radical (KanjiVG) para agrupar */
  radical: z.string().optional(),
  survival: z.boolean().optional(),
  strokes: z.array(Stroke).min(1),
});
export type KanjiItem = z.infer<typeof KanjiItem>;

// ── Contenido de temas (YAML redactado) ──────────────────────────────────────

export const WordItem = z.object({
  id: z.string().regex(/^w\./),
  surface: z.string().min(1),
  kana: KanaString,
  gloss: Gloss,
  pos: z.string(),
  emoji: z.string().optional(),
  themes: z.array(z.string()).default([]),
  star: Star.default(1),
  source: z.enum(['curated', 'kantoro-mined']).default('curated'),
  /** rōmaji Hepburn (lo calcula el build con el motor de Kantoro) */
  romaji: z.string().optional(),
});
export type WordItem = z.infer<typeof WordItem>;

export const PhraseItem = z.object({
  id: z.string().regex(/^p\./),
  ja: z.string().min(1),
  kana: KanaString,
  gloss: Gloss,
  /** variantes válidas, en kana (la propia `kana` se acepta siempre) */
  accepted: z.array(KanaString).default([]),
  keyWords: z.array(z.string()).optional(),
  /** fichas para W1 (construir la frase); si falta, no se genera W1 */
  tiles: z.array(z.string()).optional(),
  /** hueco para W5: la ficha (de `tiles`) que se oculta y sus distractores */
  cloze: z.object({ answer: z.string(), options: z.array(z.string()).min(2) }).optional(),
  note: Gloss.optional(),
  /** lectura revisada a mano cuando el analizador lee distinto (日本 → にほん, 何 → なん) */
  readingOverride: z.string().optional(),
  /** rōmaji Hepburn con partículas wa/o/e (lo calcula el build) */
  romaji: z.string().optional(),
  theme: z.string().default(''),
  star: Star.default(1),
});
export type PhraseItem = z.infer<typeof PhraseItem>;

export const PatternItem = z.object({
  id: z.string().regex(/^g\./),
  pattern: z.string(),
  explanation: Gloss,
  examples: z.array(z.string()),
  star: Star.default(1),
});
export type PatternItem = z.infer<typeof PatternItem>;

export const MinimalPair = z.object({
  a: KanaString,
  b: KanaString,
  glossA: Gloss,
  glossB: Gloss,
});
export type MinimalPair = z.infer<typeof MinimalPair>;

export const Lesson = z.object({
  id: z.string().regex(/^L\./),
  title: Gloss,
  /** ids de palabras y frases que se presentan en la lección */
  items: z.array(z.string()).min(1),
  /** incluir dictado de números/precios (L5) */
  numbers: z.boolean().optional(),
});
export type Lesson = z.infer<typeof Lesson>;

/** Tema de viaje (T01–T18) o ruta de examen oficial (N5…N1). */
export const ThemeId = z.string().regex(/^(T\d{2}|N[1-5])$/);

export const StarFile = z.object({
  theme: ThemeId,
  star: Star,
  review: Review,
  words: z.array(WordItem),
  phrases: z.array(PhraseItem),
  patterns: z.array(PatternItem).default([]),
  pairs: z.array(MinimalPair).default([]),
  lessons: z.array(Lesson).min(1),
});
export type StarFile = z.infer<typeof StarFile>;

export const ThemeMeta = z.object({
  id: ThemeId,
  title: Gloss,
  ja: z.string(),
  /** travel: ruta por Japón (estaciones); jlpt: ruta de un examen oficial (KG-09) */
  track: z.enum(['travel', 'jlpt']).default('travel'),
  station: z.object({ name: Gloss, ja: z.string() }).optional(),
  canDo: z.array(Gloss),
  emoji: z.string(),
});
export type ThemeMeta = z.infer<typeof ThemeMeta>;

/** Tema compilado (public/data/themes/Txx.json) */
export const Theme = ThemeMeta.extend({
  stars: z.array(StarFile),
});
export type Theme = z.infer<typeof Theme>;

export const ThemeIndexEntry = ThemeMeta.extend({ starsAvailable: z.array(Star) });
export type ThemeIndexEntry = z.infer<typeof ThemeIndexEntry>;

export const SurvivalWord = z.object({
  surface: z.string(),
  kana: KanaString,
  gloss: Gloss,
});
export type SurvivalWord = z.infer<typeof SurvivalWord>;

/** Ficha de diccionario de una palabra (formato de `Analyzer.explain` de Kantoro), precalculada en el build. */
export interface DictReading {
  kana: string;
  romaji: string;
}
export interface DictSense {
  pos: string[];
  misc: string[];
  field: string[];
  info: string[];
  g: string[];
}
export interface DictEntry {
  forms: string[];
  readings: DictReading[];
  common: boolean;
  senses: DictSense[];
  es: string[];
}
export interface DictKanji {
  c: string;
  strokes?: number;
  grade?: number | null;
  jlpt?: number | null;
  on?: DictReading[];
  kun?: (DictReading & { okurigana: string })[];
  en?: string[];
  es?: string[];
  words?: { f: string; r: string; romaji: string; g: string }[];
}
export interface DictCard {
  s: string;
  k: string;
  r: string;
  entries: DictEntry[];
  kanji: DictKanji[];
  grammar: { s: string; romaji: string; desc: string }[];
}

export const Particle = z.object({ p: z.string(), romaji: z.string(), explanation: Gloss });
export type Particle = z.infer<typeof Particle>;

/** Grupo de aprendizaje de Fude: una fila del 五十音 o un grupo de kanji. */
export const FudeGroup = z.object({
  id: z.string(),
  script: z.enum(['hira', 'kata', 'kanji']),
  ja: z.string(),
  title: Gloss,
  chars: z.array(z.string()).min(1),
  grade: z.number().int().optional(),
  kind: z.enum(['basic', 'dakuten', 'handakuten', 'small', 'kanji']),
});
export type FudeGroup = z.infer<typeof FudeGroup>;

/** Palabra en kana para practicar un kana dentro de una palabra. */
export const KanaWord = z.object({ w: z.string(), gloss: Gloss, romaji: z.string() });
export type KanaWord = z.infer<typeof KanaWord>;

// ── Exámenes oficiales (KG-09) ────────────────────────────────────────────────
export const MONDAI_IDS = [
  'kanjiYomi',
  'hyouki',
  'bunmyaku',
  'iikae',
  'bunpou',
  'narabe',
  'bunshou',
  'tanbun',
  'chuubun',
  'jouhou',
  'kadai',
  'point',
  'hatsuwa',
  'sokuji',
] as const;

/**
 * Pregunta del simulacro. Marcas en `q`, opciones y textos: `__x__` subrayado, `＿＿` hueco,
 * `★` hueco con estrella, `{base|lectura}` furigana (kanji por encima del nivel).
 * La respuesta correcta va siempre primera en el contenido; la app baraja al mostrar.
 */
export const MockQuestion = z.object({
  id: z.string(),
  mondai: z.enum(MONDAI_IDS),
  q: z.string(),
  options: z.array(z.string()).min(3).max(4),
  /** id de un texto de `passages` (読解) */
  passage: z.string().optional(),
  /** guion de audio (聴解): «N: …» narrador, «M: …» hombre, «F: …» mujer */
  audio: z.array(z.string().regex(/^[NMF]: /)).optional(),
  /** 発話表現: lo que mostraría el dibujo */
  scene: z.object({ emoji: z.string(), es: z.string(), en: z.string() }).optional(),
  explain: Gloss.optional(),
});
export type MockQuestion = z.infer<typeof MockQuestion>;

export const MockFile = z.object({
  level: z.enum(['N5', 'N4', 'N3', 'N2', 'N1']),
  review: Review,
  /** instrucciones de cada tipo de pregunta, como en el cuadernillo, con su traducción */
  instructions: z.record(z.enum(MONDAI_IDS), z.object({ ja: z.string(), es: z.string(), en: z.string() })),
  passages: z.record(z.string(), z.string()),
  questions: z.array(MockQuestion),
});
export type MockFile = z.infer<typeof MockFile>;

export const DiagQuestion = z.object({
  id: z.string(),
  band: z.enum(['kana', 'n5', 'n4']),
  q: z.string(),
  /** qué se pregunta (la consigna, en ES/EN) */
  ask: Gloss,
  options: z.array(z.string()).min(3).max(4),
});
export type DiagQuestion = z.infer<typeof DiagQuestion>;

/** public/data/jlpt-n5.json */
export const JlptPack = z.object({
  kanji: z.array(z.string()),
  mock: MockFile,
  diagnostic: z.array(DiagQuestion),
});
export type JlptPack = z.infer<typeof JlptPack>;
