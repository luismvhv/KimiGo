/**
 * Pistas (una por pregunta) y explicación del error para cada tipo de ejercicio. Puro:
 * devuelve claves de i18n con variables; la UI solo las pinta.
 */
import type { Exercise } from './index.ts';
import type { Gloss, Particle } from '../content/schema.ts';
import { alignMoras, normalizeKana, tipsFor, toMoras, type DiffOp, type TipId } from '../speech-eval/index.ts';
import { formatYen, kataToHira, stripRuby } from '../jp/kana.ts';
import { rng, shuffle } from './index.ts';

export type Hint =
  | { kind: 'eliminate'; indices: number[] }
  | { kind: 'text'; text: string; slow?: boolean }
  | { kind: 'slow' }
  | { kind: 'firstTile'; index: number }
  | { kind: 'strokes' };

/** La pista de un ejercicio (o undefined si no tiene). */
export function hintFor(ex: Exercise, seed = 1): Hint | undefined {
  const r = rng(seed);
  const eliminate = (n: number, answer: number): Hint => {
    const wrong = shuffle(
      Array.from({ length: n }, (_, i) => i).filter((i) => i !== answer),
      r,
    );
    return { kind: 'eliminate', indices: wrong.slice(0, Math.max(1, n - 2)) };
  };
  switch (ex.type) {
    case 'R1':
    case 'R2':
    case 'KM':
    case 'KR':
    case 'KW':
      return eliminate(ex.options.length, ex.answer);
    case 'W5':
      return eliminate(ex.options.length, ex.options.indexOf(ex.answer));
    case 'L1':
      return { kind: 'text', text: ex.say };
    case 'L2':
      return { kind: 'slow' };
    case 'L5':
      return { kind: 'text', text: ex.say, slow: true };
    case 'W1':
      return { kind: 'firstTile', index: ex.tiles.indexOf(ex.answer[0]!) };
    case 'W2':
      return { kind: 'text', text: prefix(ex.accepted[0]!) };
    case 'W3':
      return { kind: 'text', text: prefix(ex.accepted[0]!), slow: true };
    case 'S1':
    case 'S2':
      return { kind: 'text', text: ex.romaji ?? ex.say, slow: true };
    case 'TRACE':
      return { kind: 'strokes' };
    default:
      return undefined;
  }
}

const prefix = (kana: string): string => {
  const chars = [...kataToHira(kana).replace(/[、。！？\s]/g, '')];
  return chars[0] + '＿'.repeat(Math.max(0, chars.length - 1));
};

export type Var = string | number | Gloss;
export interface Line {
  key: string;
  vars?: Record<string, Var>;
}
export interface Explanation {
  lines: Line[];
  diff?: DiffOp[];
  tips?: TipId[];
}

export interface ExplainCtx {
  particles: Map<string, Particle>;
  native: 'es' | 'en';
}

/** Lo que el usuario respondió: índice de opción, texto tecleado, fichas o número. */
export type Given = number | string | string[];

/** Explicación de por qué la respuesta es incorrecta (y cuál era la buena). */
export function explain(ex: Exercise, given: Given, ctx: ExplainCtx): Explanation {
  const lines: Line[] = [];
  const pickedLine = (options: Gloss[], optionJa: string[], i: number) => {
    if (typeof i !== 'number' || i === undefined || !options[i]) return;
    lines.push(
      optionJa[i]
        ? { key: 'why.picked', vars: { picked: options[i], ja: optionJa[i] } }
        : { key: 'why.pickedFiller', vars: { picked: options[i] } },
    );
  };
  switch (ex.type) {
    case 'R1':
      lines.push({ key: 'why.meaning', vars: { ja: ex.optionJa[ex.answer]!, gloss: ex.options[ex.answer]! } });
      pickedLine(ex.options, ex.optionJa, given as number);
      break;
    case 'R2':
      lines.push({ key: 'why.meaning', vars: { ja: stripRuby(ex.phrase.ja), gloss: ex.phrase.gloss } });
      pickedLine(ex.options, ex.optionJa, given as number);
      if (ex.phrase.note) lines.push({ key: 'why.note', vars: { note: ex.phrase.note } });
      break;
    case 'L1':
      lines.push({ key: 'why.heard', vars: { ja: ex.say, gloss: ex.options[ex.answer]! } });
      pickedLine(ex.options, ex.optionJa, given as number);
      break;
    case 'KM':
      lines.push({ key: 'why.kanjiMeaning', vars: { char: ex.kanji.char, gloss: ex.kanji.keyword } });
      pickedLine(ex.options, ex.optionJa, given as number);
      break;
    case 'KW':
      lines.push({ key: 'why.kanjiWord', vars: { word: ex.word, kana: ex.options[ex.answer]!, gloss: ex.gloss } });
      break;
    case 'KR':
      lines.push({ key: 'why.kanaRead', vars: { char: ex.kana.char, romaji: ex.kana.romaji } });
      if (typeof given === 'number' && ex.options[given])
        lines.push({ key: 'why.kanaPicked', vars: { picked: ex.options[given] } });
      break;
    case 'W5': {
      const ok = ctx.particles.get(ex.answer);
      lines.push({ key: 'why.answer', vars: { answer: `${ex.before}${ex.answer}${ex.after}` } });
      if (ok) lines.push({ key: 'why.particle', vars: { p: ok.p, explanation: ok.explanation } });
      const bad = typeof given === 'string' ? ctx.particles.get(given) : undefined;
      if (bad && bad.p !== ex.answer)
        lines.push({ key: 'why.particleWrong', vars: { p: bad.p, explanation: bad.explanation } });
      break;
    }
    case 'W1':
      lines.push({ key: 'why.order', vars: { answer: ex.answer.join(' ') } });
      if (Array.isArray(given)) {
        const i = ex.answer.findIndex((t, k) => given[k] !== t);
        if (i >= 0)
          lines.push({ key: 'why.orderAt', vars: { n: i + 1, expected: ex.answer[i]!, got: given[i] ?? '—' } });
      }
      break;
    case 'W2':
    case 'W3': {
      const target = ex.accepted[0]!;
      const got = typeof given === 'string' ? given : '';
      const { diff } = alignMoras(toMoras(normalizeKana(target)), toMoras(normalizeKana(got)));
      lines.push({ key: 'why.answer', vars: { answer: target } });
      return { lines, diff, tips: tipsFor(diff, ctx.native) };
    }
    case 'L2': {
      const heard = ex.answer;
      const other = heard === 'a' ? 'b' : 'a';
      lines.push({
        key: 'why.pair',
        vars: {
          heard: ex.pair[heard],
          gloss: heard === 'a' ? ex.pair.glossA : ex.pair.glossB,
          other: ex.pair[other],
          otherGloss: other === 'a' ? ex.pair.glossA : ex.pair.glossB,
        },
      });
      const { diff } = alignMoras(
        toMoras(normalizeKana(ex.pair[heard], { longVowelEquiv: false })),
        toMoras(normalizeKana(ex.pair[other], { longVowelEquiv: false })),
      );
      return { lines, tips: tipsFor(diff, ctx.native) };
    }
    case 'L5':
      lines.push({ key: 'why.price', vars: { yen: formatYen(ex.answer), kana: ex.say } });
      break;
    case 'S1':
    case 'S2':
      lines.push({ key: 'why.answer', vars: { answer: stripRuby(ex.ja) } });
      break;
    case 'TRACE':
      lines.push({ key: 'why.trace', vars: { char: ex.char } });
      break;
    default:
      break;
  }
  return { lines };
}
