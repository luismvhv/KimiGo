/**
 * Exámenes oficiales (KG-09, tipo 2): formato del JLPT por nivel, simulacro N5 y prueba de nivel.
 * Puro. Fuentes y fechas en docs/official-exams.md.
 *
 * Formato vigente: tiempos de N4/N5 desde diciembre de 2020 y de N1 (聴解 55 min) desde diciembre
 * de 2022. Puntuación: N1–N3 tres secciones de 0–60; N4–N5 «言語知識・読解» 0–120 y 聴解 0–60.
 * Kanji, palabras y horas son estimaciones habituales (el JLPT no publica listas desde 2010).
 */
import type { MONDAI_IDS } from '../content/schema.ts';
import { rng, shuffle } from '../exercises/index.ts';

export const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;
export type JlptLevel = (typeof JLPT_LEVELS)[number];

/** Pruebas (lo que se hace en la sala, con su tiempo) */
export type PaperId = 'vocab' | 'grammarRead' | 'langRead' | 'lang' | 'listen';
/** Secciones de puntuación (lo que sale en el certificado) */
export type ScoreId = 'langRead' | 'lang' | 'read' | 'listen';

export interface Paper {
  id: PaperId;
  minutes: number;
  /** secciones de puntuación a las que suma */
  scores: ScoreId;
}
export interface ScoreSection {
  id: ScoreId;
  max: number;
  /** mínimo por sección (基準点) */
  min: number;
}
export interface LevelSpec {
  level: JlptLevel;
  cefr: string;
  kanji: number;
  words: number;
  /** horas de estudio orientativas sin conocimientos previos de kanji */
  hours: [number, number];
  papers: Paper[];
  scores: ScoreSection[];
  /** aprobado: total mínimo sobre 180 */
  pass: number;
  /** ¿tiene ruta y simulacro en la app? */
  available: boolean;
}

const N45_SCORES: ScoreSection[] = [
  { id: 'langRead', max: 120, min: 38 },
  { id: 'listen', max: 60, min: 19 },
];
const N13_SCORES: ScoreSection[] = [
  { id: 'lang', max: 60, min: 19 },
  { id: 'read', max: 60, min: 19 },
  { id: 'listen', max: 60, min: 19 },
];

export const JLPT: Record<JlptLevel, LevelSpec> = {
  N5: {
    level: 'N5',
    cefr: 'A1',
    kanji: 100,
    words: 800,
    hours: [325, 700],
    papers: [
      { id: 'vocab', minutes: 20, scores: 'langRead' },
      { id: 'grammarRead', minutes: 40, scores: 'langRead' },
      { id: 'listen', minutes: 30, scores: 'listen' },
    ],
    scores: N45_SCORES,
    pass: 80,
    available: true,
  },
  N4: {
    level: 'N4',
    cefr: 'A2',
    kanji: 300,
    words: 1500,
    hours: [575, 1000],
    papers: [
      { id: 'vocab', minutes: 25, scores: 'langRead' },
      { id: 'grammarRead', minutes: 55, scores: 'langRead' },
      { id: 'listen', minutes: 35, scores: 'listen' },
    ],
    scores: N45_SCORES,
    pass: 90,
    available: false,
  },
  N3: {
    level: 'N3',
    cefr: 'B1',
    kanji: 650,
    words: 3750,
    hours: [950, 1700],
    papers: [
      { id: 'vocab', minutes: 30, scores: 'lang' },
      { id: 'grammarRead', minutes: 70, scores: 'lang' },
      { id: 'listen', minutes: 40, scores: 'listen' },
    ],
    scores: N13_SCORES,
    pass: 95,
    available: false,
  },
  N2: {
    level: 'N2',
    cefr: 'B2',
    kanji: 1000,
    words: 6000,
    hours: [1600, 2600],
    papers: [
      { id: 'langRead', minutes: 105, scores: 'lang' },
      { id: 'listen', minutes: 50, scores: 'listen' },
    ],
    scores: N13_SCORES,
    pass: 90,
    available: false,
  },
  N1: {
    level: 'N1',
    cefr: 'C1',
    kanji: 2000,
    words: 10000,
    hours: [3000, 4800],
    papers: [
      { id: 'langRead', minutes: 110, scores: 'lang' },
      { id: 'listen', minutes: 55, scores: 'listen' },
    ],
    scores: N13_SCORES,
    pass: 100,
    available: false,
  },
};

export const totalMinutes = (l: JlptLevel): number => JLPT[l].papers.reduce((a, p) => a + p.minutes, 0);

// ── Simulacro N5 ─────────────────────────────────────────────────────────────

/** Tipos de pregunta (問題) del N5, en el orden del examen. */
export const N5_MONDAI = {
  vocab: [
    { id: 'kanjiYomi', n: 7 },
    { id: 'hyouki', n: 5 },
    { id: 'bunmyaku', n: 6 },
    { id: 'iikae', n: 3 },
  ],
  grammarRead: [
    { id: 'bunpou', n: 9 },
    { id: 'narabe', n: 4 },
    { id: 'bunshou', n: 4 },
    { id: 'tanbun', n: 2 },
    { id: 'chuubun', n: 2 },
    { id: 'jouhou', n: 1 },
  ],
  listen: [
    { id: 'kadai', n: 7 },
    { id: 'point', n: 6 },
    { id: 'hatsuwa', n: 5 },
    { id: 'sokuji', n: 6 },
  ],
} as const satisfies Partial<Record<PaperId, readonly { id: string; n: number }[]>>;
export type MondaiId = (typeof MONDAI_IDS)[number];

/**
 * Orden en que se muestran las opciones (índices del contenido, donde la correcta es la 0).
 * Si todas son cantidades u horas se ordenan de menor a mayor, como en el cuadernillo; si no, se barajan.
 */
export function optionOrder(options: readonly string[], seed: number): number[] {
  const idx = options.map((_, i) => i);
  const key = (s: string): number => {
    const t = s.normalize('NFKC');
    const ns = [...t.matchAll(/\d+/g)].map((m) => Number(m[0]));
    if (!/^\d/.test(t) || !ns.length) return NaN;
    return ns[0]! * 1000 + (t.includes('半') ? 30 : (ns[1] ?? 0));
  };
  if (options.every((o) => !Number.isNaN(key(o)))) return idx.sort((a, b) => key(options[a]!) - key(options[b]!));
  return shuffle(idx, rng(seed));
}

export interface MockAnswer {
  id: string;
  mondai: MondaiId;
  correct: boolean;
}

/** Prueba (paper) a la que pertenece un tipo de pregunta. */
export function paperOf(m: MondaiId): 'vocab' | 'grammarRead' | 'listen' {
  for (const [p, list] of Object.entries(N5_MONDAI) as [keyof typeof N5_MONDAI, readonly { id: string }[]][])
    if (list.some((x) => x.id === m)) return p;
  throw new Error(`mondai desconocido ${m}`);
}

export interface MockResult {
  sections: { id: ScoreId; score: number; max: number; min: number; ok: boolean; correct: number; total: number }[];
  total: number;
  passed: boolean;
  /** tipos de pregunta con menos del 60 % de aciertos (para repasar) */
  weak: MondaiId[];
}

/**
 * Puntuación del simulacro: cada sección de puntuación se escala de forma lineal a su máximo
 * (el JLPT real equipara con teoría de respuesta al ítem; esto es una aproximación) y se aplican
 * el total mínimo y los mínimos por sección.
 */
export function scoreMock(level: JlptLevel, answers: MockAnswer[]): MockResult {
  const spec = JLPT[level];
  const paperScore = new Map(spec.papers.map((p) => [p.id, p.scores]));
  const sections = spec.scores.map((s) => {
    const mine = answers.filter((a) => paperScore.get(paperOf(a.mondai)) === s.id);
    const correct = mine.filter((a) => a.correct).length;
    const score = mine.length ? Math.round((correct / mine.length) * s.max) : 0;
    return { id: s.id, score, max: s.max, min: s.min, ok: score >= s.min, correct, total: mine.length };
  });
  const total = sections.reduce((a, s) => a + s.score, 0);
  const byMondai = new Map<MondaiId, { ok: number; n: number }>();
  for (const a of answers) {
    const r = byMondai.get(a.mondai) ?? { ok: 0, n: 0 };
    r.n++;
    if (a.correct) r.ok++;
    byMondai.set(a.mondai, r);
  }
  const weak = [...byMondai].filter(([, r]) => r.ok / r.n < 0.6).map(([m]) => m);
  return { sections, total, passed: total >= spec.pass && sections.every((s) => s.ok), weak };
}

/** ¿Tiene el simulacro el número de preguntas de cada tipo que pide el formato? */
export function mockShapeErrors(questions: { id: string; mondai: MondaiId; options: string[] }[]): string[] {
  const errs: string[] = [];
  for (const list of Object.values(N5_MONDAI))
    for (const { id, n } of list) {
      const got = questions.filter((q) => q.mondai === id).length;
      if (got !== n) errs.push(`${id}: ${got} preguntas (el formato pide ${n})`);
    }
  for (const q of questions) {
    if (new Set(q.options).size !== q.options.length) errs.push(`${q.id}: opciones repetidas`);
    const want = q.mondai === 'hatsuwa' || q.mondai === 'sokuji' ? 3 : 4;
    if (q.options.length !== want) errs.push(`${q.id}: ${q.options.length} opciones (se esperan ${want})`);
  }
  return errs;
}

// ── Ruta N5 ──────────────────────────────────────────────────────────────────

export type RouteStep = 'kana' | 'kanji' | 'lessons' | 'mock';

export interface RouteInput {
  hiraPassed: boolean;
  kataPassed: boolean;
  /** kanji N5 que ya se leen (tarjeta de significado en repaso) */
  kanjiKnown: number;
  kanjiTotal: number;
  lessonsDone: number;
  lessonsTotal: number;
}

/** Umbral de kanji para dar el paso por bueno: el 80 % (el examen no exige todos). */
export const KANJI_READY = 0.8;

export function routeState(r: RouteInput): {
  done: Record<RouteStep, boolean>;
  current: RouteStep;
  mockUnlocked: boolean;
  /** progreso global 0–1 */
  progress: number;
} {
  const kana = r.hiraPassed && r.kataPassed;
  const kanji = r.kanjiKnown >= Math.ceil(r.kanjiTotal * KANJI_READY);
  const lessons = r.lessonsTotal > 0 && r.lessonsDone >= r.lessonsTotal;
  const mockUnlocked = kana && kanji && lessons;
  const done = { kana, kanji, lessons, mock: false };
  const current: RouteStep = !kana ? 'kana' : !kanji ? 'kanji' : !lessons ? 'lessons' : 'mock';
  const part = (x: number, of: number) => (of ? Math.min(1, x / of) : 0);
  const progress =
    ((r.hiraPassed ? 0.5 : 0) + (r.kataPassed ? 0.5 : 0)) * 0.2 +
    part(r.kanjiKnown, Math.ceil(r.kanjiTotal * KANJI_READY)) * 0.35 +
    part(r.lessonsDone, r.lessonsTotal) * 0.45;
  return { done, current, mockUnlocked, progress };
}

// ── Prueba de nivel ──────────────────────────────────────────────────────────

export type DiagBand = 'kana' | 'n5' | 'n4';
export interface DiagAnswer {
  band: DiagBand;
  correct: boolean;
}
export type Placement = 'start' | 'kanaDone' | 'n5Review' | 'n5Ready' | 'aboveN5';

/**
 * Coloca al alumno según los aciertos por franja (kana · N5 · N4).
 *  - < 70 % en kana → empezar por el principio;
 *  - kana bien pero < 50 % en N5 → la ruta N5 desde los kanji;
 *  - N5 entre 50 y 80 % → repasar las lecciones N5;
 *  - N5 ≥ 80 % → listo para el simulacro N5 (y por encima, si también N4 ≥ 70 %).
 */
export function placeLevel(answers: DiagAnswer[]): { placement: Placement; rates: Record<DiagBand, number> } {
  const rate = (b: DiagBand) => {
    const xs = answers.filter((a) => a.band === b);
    return xs.length ? xs.filter((a) => a.correct).length / xs.length : 0;
  };
  const rates = { kana: rate('kana'), n5: rate('n5'), n4: rate('n4') };
  const placement: Placement =
    rates.kana < 0.7
      ? 'start'
      : rates.n5 < 0.5
        ? 'kanaDone'
        : rates.n5 < 0.8
          ? 'n5Review'
          : rates.n4 >= 0.7
            ? 'aboveN5'
            : 'n5Ready';
  return { placement, rates };
}
