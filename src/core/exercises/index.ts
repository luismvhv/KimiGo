/**
 * Motor de ejercicios de Dōjō (PLAN §5.2). Genera, de forma determinista con una semilla,
 * la secuencia de una lección y el ejercicio de repaso de cada tarjeta. Puro: la UI solo pinta.
 */
import type {
  Gloss,
  KanaItem,
  KanjiItem,
  Lesson,
  MinimalPair,
  PhraseItem,
  Skill,
  Star,
  WordItem,
} from '../content/schema.ts';
import { parseRuby, rubyReading, numberToKana, stripRuby } from '../jp/kana.ts';
import type { Facet } from '../srs/index.ts';

// ── RNG determinista ────────────────────────────────────────────────────────
export function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle<T>(arr: readonly T[], r: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
const pick = <T>(arr: readonly T[], r: () => number): T => arr[Math.floor(r() * arr.length)]!;

// ── Tipos ───────────────────────────────────────────────────────────────────
interface Base {
  /** ítem y faceta que califica (si aplica) */
  itemId?: string;
  facet?: Facet;
  skill: Skill;
  star: Star;
}

export type Exercise = Base &
  (
    | { type: 'present'; item: WordItem | PhraseItem }
    | { type: 'R1'; word: WordItem; options: Gloss[]; optionJa: string[]; answer: number }
    | { type: 'R2'; phrase: PhraseItem; options: Gloss[]; optionJa: string[]; answer: number }
    | { type: 'W1'; gloss: Gloss; tiles: string[]; answer: string[] }
    | { type: 'W2'; gloss: Gloss; accepted: string[]; hint: string }
    | { type: 'W3'; say: string; accepted: string[] }
    | { type: 'W5'; before: string; after: string; gloss: Gloss; options: string[]; answer: string }
    | { type: 'L1'; say: string; options: Gloss[]; optionJa: string[]; answer: number }
    | { type: 'L2'; pair: MinimalPair; say: string; answer: 'a' | 'b' }
    | { type: 'L5'; say: string; answer: number }
    | { type: 'S1'; ja: string; say: string; accepted: string[]; romaji?: string }
    | { type: 'S2'; ja: string; say: string; accepted: string[]; romaji?: string }
    | { type: 'KR'; kana: KanaItem; options: string[]; answer: number }
    | { type: 'KM'; kanji: KanjiItem; options: Gloss[]; optionJa: string[]; answer: number }
    | { type: 'KW'; char: string; word: string; gloss: string; options: string[]; answer: number }
    | {
        type: 'TRACE';
        char: string;
        prompt: Gloss | string;
        strokes: KanaItem['strokes'];
        stage: 'e';
        /** examen: muestra el rōmaji aunque estén quitados los ruedines */
        reveal?: boolean;
        /** palabra con hueco donde va el grafo (examen de 級) */
        word?: { before: string; after: string; kana: string };
      }
  );

export type ExerciseType = Exercise['type'];

export interface LessonPool {
  words: WordItem[];
  phrases: PhraseItem[];
  pairs: MinimalPair[];
}

const byId = (pool: LessonPool) => {
  const m = new Map<string, WordItem | PhraseItem>();
  pool.words.forEach((w) => m.set(w.id, w));
  pool.phrases.forEach((p) => m.set(p.id, p));
  return m;
};

const isPhrase = (x: WordItem | PhraseItem): x is PhraseItem => 'ja' in x;

/** Texto para TTS de un ítem (sin marcas de ruby). */
export const sayOf = (x: WordItem | PhraseItem): string => (isPhrase(x) ? rubyReading(x.ja) : x.kana);

/**
 * Respuestas aceptadas de una frase: su kana, las variantes y la forma escrita (con kanji), que el
 * evaluador lee con el mismo analizador que la transcripción (así 日本 → にっぽん no penaliza).
 */
export const acceptedOf = (p: PhraseItem): string[] => [p.kana, ...p.accepted, stripRuby(p.ja)];

/** Opción de respuesta: glosa y el japonés al que corresponde ('' si es de relleno). */
export interface Opt {
  gloss: Gloss;
  ja: string;
}

function glossOptions(correct: Opt, distractors: Opt[], r: () => number, n = 4) {
  const seen = new Set([correct.gloss.es]);
  const ds: Opt[] = [];
  for (const d of shuffle(distractors, r)) {
    if (seen.has(d.gloss.es)) continue;
    seen.add(d.gloss.es);
    ds.push(d);
    if (ds.length >= n - 1) break;
  }
  const opts = shuffle([correct, ...ds], r);
  return { options: opts.map((o) => o.gloss), optionJa: opts.map((o) => o.ja), answer: opts.indexOf(correct) };
}

/** Japonés de una palabra para mostrar en explicaciones: 先生（せんせい）. */
export const wordJa = (w: WordItem): string => (w.surface === w.kana ? w.kana : `${w.surface}（${w.kana}）`);
const optOf = (x: WordItem | PhraseItem): Opt => ({ gloss: x.gloss, ja: 'ja' in x ? stripRuby(x.ja) : wordJa(x) });

/** Ejercicios para un ítem (reconocer → comprender → producir → hablar). */
export function exercisesForItem(
  item: WordItem | PhraseItem,
  pool: LessonPool,
  r: () => number,
  opts: { speaking: boolean },
): Exercise[] {
  const out: Exercise[] = [];
  const star = item.star;
  if (isPhrase(item)) {
    const others = [
      ...pool.phrases.filter((p) => p.id !== item.id).map(optOf),
      ...extraPhraseGlosses.map((gloss) => ({ gloss, ja: '' })),
    ];
    out.push({
      type: 'R2',
      itemId: item.id,
      facet: 'listen',
      skill: 'reading',
      star,
      phrase: item,
      ...glossOptions(optOf(item), others, r),
    });
    out.push({
      type: 'L1',
      itemId: item.id,
      facet: 'listen',
      skill: 'listening',
      star,
      say: sayOf(item),
      ...glossOptions(optOf(item), others, r),
    });
    if (item.tiles && item.tiles.length >= 2) {
      const allTiles = pool.phrases.flatMap((p) => p.tiles ?? []).filter((t) => !item.tiles!.includes(t));
      const distractor = allTiles.length ? [pick(allTiles, r)] : [];
      out.push({
        type: 'W1',
        itemId: item.id,
        facet: 'speak',
        skill: 'writing',
        star,
        gloss: item.gloss,
        tiles: shuffle([...item.tiles, ...distractor], r),
        answer: item.tiles,
      });
    }
    if (item.cloze && item.tiles) {
      const i = item.tiles.indexOf(item.cloze.answer);
      if (i >= 0)
        out.push({
          type: 'W5',
          itemId: item.id,
          facet: 'speak',
          skill: 'writing',
          star,
          before: item.tiles.slice(0, i).join(''),
          after: item.tiles.slice(i + 1).join(''),
          gloss: item.gloss,
          options: shuffle(item.cloze.options, r),
          answer: item.cloze.answer,
        });
    }
    if (opts.speaking) {
      out.push({
        type: 'S1',
        itemId: item.id,
        facet: 'speak',
        skill: 'speaking',
        star,
        ja: item.ja,
        say: sayOf(item),
        accepted: acceptedOf(item),
        romaji: item.romaji,
      });
      out.push({
        type: 'S2',
        itemId: item.id,
        facet: 'speak',
        skill: 'speaking',
        star,
        ja: item.ja,
        say: sayOf(item),
        accepted: acceptedOf(item),
        romaji: item.romaji,
      });
    } else {
      out.push({
        type: 'W3',
        itemId: item.id,
        facet: 'speak',
        skill: 'writing',
        star,
        say: sayOf(item),
        accepted: acceptedOf(item),
      });
    }
  } else {
    const others = [
      ...pool.words.filter((w) => w.id !== item.id).map(optOf),
      ...extraWordGlosses.map((gloss) => ({ gloss, ja: '' })),
    ];
    out.push({
      type: 'R1',
      itemId: item.id,
      facet: 'recognize',
      skill: 'reading',
      star,
      word: item,
      ...glossOptions(optOf(item), others, r),
    });
    out.push({
      type: 'L1',
      itemId: item.id,
      facet: 'listen',
      skill: 'listening',
      star,
      say: item.kana,
      ...glossOptions(optOf(item), others, r),
    });
    out.push({
      type: 'W2',
      itemId: item.id,
      facet: 'produce',
      skill: 'writing',
      star,
      gloss: item.gloss,
      accepted: [item.kana],
      hint: item.kana[0]!,
    });
    if (opts.speaking)
      out.push({
        type: 'S2',
        itemId: item.id,
        facet: 'produce',
        skill: 'speaking',
        star,
        ja: item.surface === item.kana ? item.kana : `{${item.surface}|${item.kana}}`,
        say: item.kana,
        accepted: [item.kana],
        romaji: item.romaji,
      });
  }
  return out;
}

/** Glosas de relleno para que siempre haya 4 opciones. */
const extraWordGlosses: Gloss[] = [
  { es: 'agua', en: 'water' },
  { es: 'tren', en: 'train' },
  { es: 'libro', en: 'book' },
  { es: 'gato', en: 'cat' },
];
const extraPhraseGlosses: Gloss[] = [
  { es: '¿Dónde está la estación?', en: 'Where is the station?' },
  { es: 'Quiero ir a Kioto.', en: 'I want to go to Kyoto.' },
  { es: 'Hoy hace calor.', en: "It's hot today." },
];

export function randomPrice(r: () => number): number {
  const opts = [
    100, 150, 200, 280, 300, 350, 480, 500, 650, 800, 980, 1000, 1200, 1500, 2300, 3000, 4800, 5600, 8000, 9800,
  ];
  return pick(opts, r);
}

/**
 * Secuencia de una lección (PLAN §5.2): presentación → práctica guiada (R/L → W → S)
 * → repaso intercalado (20–30 % de ítems previos). La escena de rol (S5) llega en F6.
 */
export function buildLesson(
  lesson: Lesson,
  pool: LessonPool,
  opts: { seed: number; speaking: boolean; interleave?: (WordItem | PhraseItem)[] },
): Exercise[] {
  const r = rng(opts.seed);
  const map = byId(pool);
  const items = lesson.items.map((id) => {
    const it = map.get(id);
    if (!it) throw new Error(`Ítem ${id} no encontrado en la lección ${lesson.id}`);
    return it;
  });
  const out: Exercise[] = [];
  // 1. presentación
  for (const it of items) out.push({ type: 'present', itemId: it.id, skill: 'reading', star: it.star, item: it });
  // 2. práctica por fases: primero todo el reconocimiento, luego producción y habla
  const per = items.map((it) => exercisesForItem(it, pool, r, { speaking: opts.speaking }));
  const phase = (types: ExerciseType[]) =>
    shuffle(
      per.flatMap((ex) => ex.filter((e) => types.includes(e.type))),
      r,
    );
  out.push(...phase(['R1', 'R2', 'L1']));
  if (pool.pairs.length) {
    const pair = pick(pool.pairs, r);
    const which = r() < 0.5 ? 'a' : 'b';
    out.push({ type: 'L2', skill: 'listening', star: 1, pair, say: pair[which], answer: which });
  }
  if (lesson.numbers)
    for (let i = 0; i < 3; i++) {
      const n = randomPrice(r);
      out.push({ type: 'L5', skill: 'listening', star: 1, say: numberToKana(n) + 'えん', answer: n });
    }
  out.push(...phase(['W1', 'W5', 'W2', 'W3']));
  out.push(...phase(['S1', 'S2']));
  // 4. intercalado
  for (const it of opts.interleave ?? []) {
    const ex = exercisesForItem(it, pool, r, { speaking: false }).filter((e) => e.type !== 'present');
    if (ex.length) out.push(pick(ex, r));
  }
  return out;
}

/** Duración estimada de una lección en minutos (para el criterio de ≤ 25 min). */
export const SECONDS_PER: Record<ExerciseType, number> = {
  present: 25,
  R1: 8,
  R2: 10,
  W1: 20,
  W2: 20,
  W3: 25,
  W5: 10,
  L1: 10,
  L2: 8,
  L5: 15,
  S1: 30,
  S2: 25,
  KR: 5,
  KM: 7,
  KW: 8,
  TRACE: 40,
};
export const estimateMinutes = (ex: Exercise[]): number => ex.reduce((s, e) => s + SECONDS_PER[e.type], 0) / 60;

/** Construye una frase tal cual la muestra la UI, con furigana o sin ella. */
export const segmentsOf = parseRuby;

// ── Repaso ──────────────────────────────────────────────────────────────────

export interface ReviewCtx {
  kana: Map<string, KanaItem>;
  kanji: Map<string, KanjiItem>;
  pool: LessonPool;
  speaking: boolean;
  seed: number;
}

/** El ejercicio que repasa una tarjeta (ítem + faceta). */
export function exerciseForCard(itemId: string, facet: Facet, ctx: ReviewCtx): Exercise | undefined {
  const r = rng(ctx.seed);
  const [kind] = itemId.split('.');
  if (kind === 'kana') {
    const k = ctx.kana.get(itemId);
    if (!k) return undefined;
    if (facet === 'write')
      return {
        type: 'TRACE',
        itemId,
        facet,
        skill: 'writing',
        star: 1,
        char: k.char,
        prompt: k.romaji,
        strokes: k.strokes,
        stage: 'e',
      };
    const others = shuffle(
      [...ctx.kana.values()].filter((x) => x.romaji !== k.romaji && x.script === k.script),
      r,
    )
      .slice(0, 3)
      .map((x) => x.romaji);
    const options = shuffle([k.romaji, ...others], r);
    return {
      type: 'KR',
      itemId,
      facet,
      skill: 'reading',
      star: 1,
      kana: k,
      options,
      answer: options.indexOf(k.romaji),
    };
  }
  if (kind === 'kanji') {
    const k = ctx.kanji.get(itemId);
    if (!k) return undefined;
    if (facet === 'write')
      return {
        type: 'TRACE',
        itemId,
        facet,
        skill: 'writing',
        star: 1,
        char: k.char,
        prompt: k.keyword,
        strokes: k.strokes,
        stage: 'e',
      };
    const others = [...ctx.kanji.values()]
      .filter((x) => x.char !== k.char)
      .map((x) => ({ gloss: x.keyword, ja: x.char }));
    return {
      type: 'KM',
      itemId,
      facet,
      skill: 'reading',
      star: 1,
      kanji: k,
      ...glossOptions({ gloss: k.keyword, ja: k.char }, others, r),
    };
  }
  const it = byId(ctx.pool).get(itemId);
  if (!it) return undefined;
  const all = exercisesForItem(it, ctx.pool, r, { speaking: ctx.speaking });
  const forFacet = all.filter((e) => e.facet === facet);
  return forFacet.length ? pick(forFacet, r) : all[0];
}
