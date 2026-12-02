/**
 * Unidades cortas de Dōjō: cada lección se divide en una ruta de unidades de ~10 preguntas,
 * una por tipo de práctica (vocabulario → listening → frases → speaking). Una unidad se supera
 * con menos de 3 fallos de 10; si no, hay que repetirla para avanzar. Puro.
 */
import type { Lesson, MinimalPair, PhraseItem, WordItem } from '../content/schema.ts';
import { exercisesForItem, rng, shuffle, randomPrice, type Exercise, type LessonPool } from '../exercises/index.ts';
import { numberToKana } from '../jp/kana.ts';

export type UnitKind = 'vocab' | 'listening' | 'reading' | 'speaking';
export const UNIT_ORDER: UnitKind[] = ['vocab', 'listening', 'reading', 'speaking'];
/** Kanji del icono redondo de cada tipo de unidad */
export const UNIT_ICON: Record<UnitKind, string> = { vocab: '語', listening: '聴', reading: '読', speaking: '話' };
export const QUESTIONS = 10;

export interface Unit {
  id: string;
  lesson: string;
  kind: UnitKind;
  words: WordItem[];
  phrases: PhraseItem[];
  pairs: MinimalPair[];
  numbers: boolean;
}

const isPhrase = (x: WordItem | PhraseItem): x is PhraseItem => 'ja' in x;

export function unitsOf(lesson: Lesson, pool: LessonPool): Unit[] {
  const byId = new Map<string, WordItem | PhraseItem>([...pool.words, ...pool.phrases].map((x) => [x.id, x]));
  const items = lesson.items.map((id) => byId.get(id)).filter((x): x is WordItem | PhraseItem => !!x);
  const words = items.filter((x): x is WordItem => !isPhrase(x));
  const phrases = items.filter(isPhrase);
  const base = { lesson: lesson.id, words, phrases, pairs: pool.pairs, numbers: !!lesson.numbers };
  const kinds = UNIT_ORDER.filter((k) => (k === 'reading' ? phrases.length > 0 : items.length > 0));
  return kinds.map((kind) => ({ ...base, id: `${lesson.id}#${kind}`, kind }));
}

const TYPES: Record<UnitKind, Exercise['type'][]> = {
  vocab: ['R1', 'W2', 'R2'],
  listening: ['L1'],
  reading: ['R2', 'W1', 'W5'],
  speaking: ['S1', 'S2', 'W3'],
};

/** Ejercicios de una unidad: presentación de lo nuevo (solo en vocabulario) + hasta 10 preguntas. */
export function unitExercises(
  u: Unit,
  pool: LessonPool,
  opts: { seed: number; speaking: boolean; present?: boolean },
): Exercise[] {
  const items: (WordItem | PhraseItem)[] = [...u.words, ...u.phrases];
  const allowed = TYPES[u.kind];
  const round = (seed: number): Exercise[] => {
    const rr = rng(seed);
    const ex = items.flatMap((it) => exercisesForItem(it, pool, rr, { speaking: opts.speaking }));
    let list = ex.filter((e) => allowed.includes(e.type));
    // en vocabulario, las frases solo se reconocen (R2); en lectura, se integran (R2, W1, W5)
    if (u.kind === 'vocab') list = list.filter((e) => e.type !== 'R2' || u.words.length < 4);
    if (u.kind === 'speaking' && !opts.speaking) {
      // sin micrófono: dictado de frases y palabras
      const words = u.words.map((w): Exercise => ({
        type: 'W3',
        itemId: w.id,
        facet: 'produce',
        skill: 'writing',
        star: w.star,
        say: w.kana,
        accepted: [w.kana],
      }));
      list = [...list.filter((e) => e.type === 'W3'), ...words];
    }
    if (u.kind === 'listening') {
      for (const pair of u.pairs.slice(0, 2)) {
        const which = rr() < 0.5 ? 'a' : 'b';
        list.push({ type: 'L2', skill: 'listening', star: 1, pair, say: pair[which], answer: which });
      }
      if (u.numbers)
        for (let i = 0; i < 3; i++) {
          const n = randomPrice(rr);
          list.push({ type: 'L5', skill: 'listening', star: 1, say: numberToKana(n) + 'えん', answer: n });
        }
    }
    return shuffle(list, rr);
  };
  let qs = round(opts.seed);
  const cap = Math.min(QUESTIONS, Math.max(qs.length, Math.min(QUESTIONS, qs.length * 2)));
  for (let k = 1; qs.length < cap && k < 5; k++) qs = [...qs, ...round(opts.seed + k * 7919)];
  qs = qs.slice(0, cap);
  // evitar dos preguntas idénticas seguidas
  for (let i = 1; i < qs.length; i++)
    if (qs[i]!.itemId === qs[i - 1]!.itemId && qs[i]!.type === qs[i - 1]!.type) {
      const j = qs.findIndex((q, k) => k > i && (q.itemId !== qs[i]!.itemId || q.type !== qs[i]!.type));
      if (j > 0) [qs[i], qs[j]] = [qs[j]!, qs[i]!];
    }
  const present: Exercise[] =
    u.kind === 'vocab' && opts.present !== false
      ? items.map((it) => ({ type: 'present', itemId: it.id, skill: 'reading', star: it.star, item: it }))
      : [];
  return [...present, ...qs];
}

/** Fallos permitidos: menos del 30 % (con 10 preguntas, como mucho 2). */
export const maxFails = (total: number): number => Math.max(1, Math.round(total * 0.3));
export const unitPassed = (fails: number, total: number): boolean => fails < maxFails(total);

export type UnitState = 'done' | 'current' | 'locked';

/** Estado de cada unidad de la ruta: se desbloquean en orden. */
export function roadmap(unitIds: string[], done: ReadonlySet<string>): Map<string, UnitState> {
  const out = new Map<string, UnitState>();
  let open = true;
  for (const id of unitIds) {
    if (done.has(id)) out.set(id, 'done');
    else if (open) {
      out.set(id, 'current');
      open = false;
    } else out.set(id, 'locked');
  }
  return out;
}

// ── Grafías necesarias (para practicarlas en Fude) ───────────────────────────

const SMALL: Record<string, string> = {
  ぁ: 'あ',
  ぃ: 'い',
  ぅ: 'う',
  ぇ: 'え',
  ぉ: 'お',
  っ: 'つ',
  ゃ: 'や',
  ゅ: 'ゆ',
  ょ: 'よ',
  ゎ: 'わ',
  ァ: 'ア',
  ィ: 'イ',
  ゥ: 'ウ',
  ェ: 'エ',
  ォ: 'オ',
  ッ: 'ツ',
  ャ: 'ヤ',
  ュ: 'ユ',
  ョ: 'ヨ',
  ヮ: 'ワ',
  ヴ: 'ウ',
};

/** Carácter base que se practica en Fude: が → か, ぱ → は, っ → つ, ー → (nada). */
export function baseGraph(c: string): string | undefined {
  if (c === 'ー' || c === '々') return undefined;
  const d = (SMALL[c] ?? c).normalize('NFD').replace(/[゙゚]/g, '').normalize('NFC');
  return /[ぁ-ゖァ-ヶ\p{Script=Han}]/u.test(d) ? d : undefined;
}

/** Grafías (kana básicos y kanji) de unas palabras, sin repetir y en orden de aparición. */
export function graphsOf(texts: string[]): string[] {
  const out: string[] = [];
  for (const t of texts)
    for (const c of t) {
      const g = baseGraph(c);
      if (g && !out.includes(g)) out.push(g);
    }
  return out;
}
