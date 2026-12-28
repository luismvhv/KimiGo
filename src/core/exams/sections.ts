/**
 * Exámenes por sección de Fude (KG-08): Hiragana, Katakana y un examen de 級 por curso de kanji.
 * Cada uno se desbloquea al completar todos los grupos de su sección. Puro y determinista con semilla.
 */
import type { FudeGroup, KanaItem, KanjiItem } from '../content/schema.ts';
import { rng, shuffle, type Exercise } from '../exercises/index.ts';
import { COOLDOWN_MS, kanaExamVerdict } from './index.ts';

export const EXAM_SECTIONS = ['hira', 'kata', 'kanji1', 'kanji2', 'kanji3'] as const;
export type ExamSection = (typeof EXAM_SECTIONS)[number];

export const isExamSection = (s: string): s is ExamSection => (EXAM_SECTIONS as readonly string[]).includes(s);

/** Preguntas por destreza y aprobado (PLAN §5.5: ≥ 80 % lectura y ≥ 70 % escritura). */
export const EXAM_SPEC: Record<ExamSection, { read: number; write: number; minutes: number }> = {
  hira: { read: 10, write: 10, minutes: 8 },
  kata: { read: 10, write: 10, minutes: 8 },
  kanji1: { read: 12, write: 8, minutes: 12 },
  kanji2: { read: 12, write: 8, minutes: 12 },
  kanji3: { read: 12, write: 8, minutes: 12 },
};

export const gradeOf = (s: ExamSection): number | undefined => (s.startsWith('kanji') ? Number(s.slice(5)) : undefined);

/** Grupos de Fude que cubre una sección. */
export function sectionGroups(s: ExamSection, groups: readonly FudeGroup[]): FudeGroup[] {
  const grade = gradeOf(s);
  return groups.filter((g) => (grade ? g.script === 'kanji' && g.grade === grade : g.script === s));
}

/** Sección de un grupo (para enlazar el examen al final de cada sección). */
export function sectionOf(g: FudeGroup): ExamSection | undefined {
  if (g.script === 'hira' || g.script === 'kata') return g.script;
  const s = `kanji${g.grade ?? 0}`;
  return isExamSection(s) ? s : undefined;
}

export interface ExamGate {
  total: number;
  done: number;
  unlocked: boolean;
  /** siguiente grupo por completar (para el botón «Continuar») */
  next?: FudeGroup;
  /** grupos que faltan, en el orden de la ruta */
  missing: FudeGroup[];
}

/** ¿Está desbloqueado? Sí, si todos los grupos de la sección están completados (o si ya se aprobó). */
export function examGate(
  s: ExamSection,
  groups: readonly FudeGroup[],
  isDone: (id: string) => boolean,
  alreadyPassed = false,
): ExamGate {
  const gs = sectionGroups(s, groups);
  const missing = gs.filter((g) => !isDone(g.id));
  return {
    total: gs.length,
    done: gs.length - missing.length,
    unlocked: gs.length > 0 && (missing.length === 0 || alreadyPassed),
    next: missing[0],
    missing,
  };
}

/** Estado guardado de un examen. */
export interface ExamRecord {
  passedAt?: number;
  lastFail?: number;
  read?: number;
  write?: number;
}

/** Lee el estado de un examen, incluido el antiguo examen de kana (aprobaba los dos silabarios). */
export function examRecord(
  s: ExamSection,
  p: { exams?: Partial<Record<ExamSection, ExamRecord>>; kanaExamPassed?: boolean; kanaExamLastFail?: number },
): ExamRecord {
  const r = p.exams?.[s] ?? {};
  if ((s === 'hira' || s === 'kata') && p.kanaExamPassed && !r.passedAt) return { ...r, passedAt: 1 };
  if (s === 'hira' && p.kanaExamLastFail && !r.lastFail && !r.passedAt) return { ...r, lastFail: p.kanaExamLastFail };
  return r;
}

/** Hasta cuándo no se puede repetir (0 si ya se puede). */
export const retryAt = (r: ExamRecord, now = Date.now()): number =>
  r.lastFail && !r.passedAt && now - r.lastFail < COOLDOWN_MS ? r.lastFail + COOLDOWN_MS : 0;

/**
 * Toma `n` elementos repartidos entre los grupos (uno de cada grupo por turnos) y, dentro de cada
 * grupo, primero los más débiles (`weakness` alto = peor recordado).
 */
function stratified<T>(
  byGroup: T[][],
  n: number,
  r: () => number,
  weakness: (x: T) => number,
  skip: ReadonlySet<T> = new Set(),
): T[] {
  const queues = shuffle(
    byGroup.map((xs) =>
      shuffle(
        xs.filter((x) => !skip.has(x)),
        r,
      ).sort((a, b) => weakness(b) - weakness(a)),
    ),
    r,
  )
    .filter((q) => q.length)
    // los grupos con lo más débil, primero (sort estable: los empates mantienen el orden aleatorio)
    .sort((a, b) => weakness(b[0]!) - weakness(a[0]!));
  const out: T[] = [];
  for (let k = 0; out.length < n && queues.some((q) => q.length > k); k++)
    for (const q of queues) if (q[k] !== undefined && out.length < n) out.push(q[k]!);
  return out;
}

export interface ExamData {
  groups: readonly FudeGroup[];
  kana: readonly KanaItem[];
  kanji: readonly KanjiItem[];
  seed: number;
  /** 0 (bien recordado) … 1 (débil o nuevo): prioriza lo que peor se sabe (PLAN §10.4) */
  weakness?: (itemId: string) => number;
}

/** Kana que se pueden preguntar: sin la raya de vocal larga ni el sokuon, que no tienen sonido propio. */
const askable = (k: KanaItem) => k.char !== 'ー' && k.char !== 'っ' && k.char !== 'ッ';

function kanaExam(s: 'hira' | 'kata', d: ExamData, r: () => number): Exercise[] {
  const spec = EXAM_SPEC[s];
  const byChar = new Map(d.kana.filter((k) => k.script === s).map((k) => [k.char, k]));
  const byGroup = sectionGroups(s, d.groups).map((g) =>
    g.chars.map((c) => byChar.get(c)).filter((k): k is KanaItem => !!k && askable(k)),
  );
  const weak = (k: KanaItem) => d.weakness?.(k.id) ?? 0.5;
  const read = stratified(byGroup, spec.read, r, weak);
  const write = stratified(byGroup, spec.write, r, weak, new Set(read));
  const all = byGroup.flat();
  const exRead = read.map((k): Exercise => {
    const others = shuffle(
      all.filter((x) => x.romaji !== k.romaji),
      r,
    )
      .map((x) => x.romaji)
      .filter((x, i, a) => a.indexOf(x) === i)
      .slice(0, 3);
    const options = shuffle([k.romaji, ...others], r);
    return {
      type: 'KR',
      itemId: k.id,
      facet: 'read',
      skill: 'reading',
      star: 1,
      kana: k,
      options,
      answer: options.indexOf(k.romaji),
    };
  });
  const exWrite = write.map((k): Exercise => ({
    type: 'TRACE',
    itemId: k.id,
    facet: 'write',
    skill: 'writing',
    star: 1,
    char: k.char,
    prompt: k.romaji,
    reveal: true,
    strokes: k.strokes,
    stage: 'e',
  }));
  return interleave(exRead, exWrite);
}

/** Palabra de ejemplo de un kanji que lo contiene (no el kanji suelto). */
const exampleOf = (k: KanjiItem) => k.words.find(([w]) => w.includes(k.char) && w !== k.char);

function kanjiExam(s: ExamSection, d: ExamData, r: () => number): Exercise[] {
  const spec = EXAM_SPEC[s];
  const byChar = new Map(d.kanji.map((k) => [k.char, k]));
  const byGroup = sectionGroups(s, d.groups).map((g) =>
    g.chars.map((c) => byChar.get(c)).filter((k): k is KanjiItem => !!k),
  );
  const weak = (k: KanjiItem) => d.weakness?.(k.id) ?? 0.5;
  const nMeaning = Math.ceil(spec.read / 2);
  const meaning = stratified(byGroup, nMeaning, r, weak);
  const withWord = byGroup.map((xs) => xs.filter((k) => exampleOf(k)));
  const reading = stratified(withWord, spec.read - nMeaning, r, weak, new Set(meaning));
  const used = new Set([...meaning, ...reading]);
  const write = stratified(byGroup, spec.write, r, weak, used);
  const all = byGroup.flat();

  const exMeaning = meaning.map((k): Exercise => {
    const others = shuffle(
      all.filter((x) => x.char !== k.char),
      r,
    ).slice(0, 3);
    const opts = shuffle([k, ...others], r);
    return {
      type: 'KM',
      itemId: k.id,
      facet: 'meaning',
      skill: 'reading',
      star: 1,
      kanji: k,
      options: opts.map((x) => x.keyword),
      optionJa: opts.map((x) => x.char),
      answer: opts.indexOf(k),
    };
  });
  const allReadings = all.flatMap((k) => k.words.map(([, kana]) => kana));
  const exReading = reading.map((k): Exercise => {
    const [w, kana, gloss] = exampleOf(k)!;
    // distractores: lecturas de otras palabras del curso con una longitud parecida
    const len = [...kana].length;
    const pool = shuffle(
      allReadings.filter((x) => x !== kana && Math.abs([...x].length - len) <= 1),
      r,
    ).filter((x, i, a) => a.indexOf(x) === i);
    const options = shuffle([kana, ...pool.slice(0, 3)], r);
    return {
      type: 'KW',
      itemId: k.id,
      facet: 'meaning',
      skill: 'reading',
      star: 1,
      char: k.char,
      word: w,
      gloss,
      options,
      answer: options.indexOf(kana),
    };
  });
  const exWrite = write.map((k): Exercise => {
    const ex = exampleOf(k);
    const i = ex ? ex[0].indexOf(k.char) : -1;
    return {
      type: 'TRACE',
      itemId: k.id,
      facet: 'write',
      skill: 'writing',
      star: 1,
      char: k.char,
      prompt: k.keyword,
      ...(ex ? { word: { before: ex[0].slice(0, i), after: ex[0].slice(i + 1), kana: ex[1] } } : {}),
      strokes: k.strokes,
      stage: 'e',
    };
  });
  return interleave([...exMeaning, ...exReading], exWrite);
}

/** Alterna destrezas para que el examen no sea un bloque de lectura y otro de escritura. */
function interleave(a: Exercise[], b: Exercise[]): Exercise[] {
  const out: Exercise[] = [];
  const ratio = a.length / Math.max(1, b.length);
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (j >= b.length || (i < a.length && i < (j + 1) * ratio)) out.push(a[i++]!);
    else out.push(b[j++]!);
  }
  return out;
}

/** Compone el examen de una sección. */
export function buildSectionExam(s: ExamSection, d: ExamData): Exercise[] {
  const r = rng(d.seed);
  return s === 'hira' || s === 'kata' ? kanaExam(s, d, r) : kanjiExam(s, d, r);
}

/** Veredicto y diagnóstico: aciertos por destreza y lista de fallos. */
export function sectionVerdict(results: { ex: Exercise; correct: boolean }[]) {
  const read = results.filter((x) => x.ex.skill === 'reading').map((x) => (x.correct ? 1 : 0));
  const write = results.filter((x) => x.ex.skill === 'writing').map((x) => (x.correct ? 1 : 0));
  return { ...kanaExamVerdict(read, write), failed: results.filter((x) => !x.correct).map((x) => x.ex) };
}
