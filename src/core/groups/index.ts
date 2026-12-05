/**
 * Aprendizaje por grupos en Fude (una fila del 五十音 o un grupo de kanji):
 *  1. para cada grafo: explicación (origen, significado, usos) → trazado (ver, calcar, dibujar libre);
 *  2. cuando se han dibujado todos: práctica con palabras de 5 tipos.
 * Puro y determinista con semilla.
 */
import type { FudeGroup, Gloss, KanaItem, KanaWord, KanjiItem } from '../content/schema.ts';
import { rng, shuffle } from '../exercises/index.ts';
import { kataToHira } from '../jp/kana.ts';
import { unitPassed } from '../units/index.ts';

export type GroupStep = { kind: 'explain'; char: string } | { kind: 'trace'; char: string } | { kind: 'practice' };

export function groupSteps(group: FudeGroup): GroupStep[] {
  return [
    ...group.chars.flatMap((char): GroupStep[] => [
      { kind: 'explain', char },
      { kind: 'trace', char },
    ]),
    { kind: 'practice' },
  ];
}

/** Palabra de práctica: cómo se muestra, su lectura en kana, rōmaji y glosa. */
export interface GWord {
  w: string;
  kana: string;
  romaji: string;
  gloss: Gloss;
}

export type Graph = { kind: 'kana'; item: KanaItem } | { kind: 'kanji'; item: KanjiItem };

/** Palabras que contienen el grafo. Para kanji, las de su ficha (temas y diccionario). */
export function wordsFor(g: Graph, kanaWords: KanaWord[], romajiOf: (kana: string) => string): GWord[] {
  if (g.kind === 'kana')
    return kanaWords
      .filter((w) => w.w.includes(g.item.char))
      .map((w) => ({ w: w.w, kana: w.w, romaji: w.romaji, gloss: w.gloss }));
  return g.item.words
    .filter(([s]) => s.includes(g.item.char) && s !== g.item.char)
    .map(([s, k, gl]) => ({ w: s, kana: k, romaji: romajiOf(k), gloss: { es: gl, en: gl } }));
}

/**
 * Ordena las palabras de un grafo por legibilidad: primero las que solo usan grafos ya vistos
 * (`known`), después por longitud. Así en あ行 sale あい antes que ぐあい.
 */
export function byReadability(words: GWord[], known: ReadonlySet<string>, keep = 4): GWord[] {
  const unknown = (w: GWord) => [...w.w].filter((c) => c !== ' ' && c !== 'ー' && !known.has(c)).length;
  return [...words].sort((a, b) => unknown(a) - unknown(b) || [...a.w].length - [...b.w].length).slice(0, keep);
}

export type GroupEx =
  /** palabra con un hueco + audio → elegir el grafo que falta */
  | { type: 'G_MISSING'; char: string; word: GWord; before: string; after: string; options: string[]; answer: number }
  /** palabra con un hueco + audio → dibujar el grafo que falta */
  | { type: 'G_WRITE'; char: string; word?: GWord; before: string; after: string }
  /** palabra escrita → elegir cómo se lee */
  | { type: 'G_READ'; char: string; word: GWord; options: string[]; answer: number }
  /** palabra escrita → decirla en voz alta */
  | { type: 'G_SPEAK'; char: string; word: GWord }
  /** audio → elegir la palabra escrita */
  | { type: 'G_LISTEN'; char: string; word: GWord; options: GWord[]; answer: number };

export type GroupExType = GroupEx['type'];

const split = (w: string, c: string): [string, string] => {
  const i = w.indexOf(c);
  return [w.slice(0, i), w.slice(i + c.length)];
};

/**
 * Práctica del grupo: dos preguntas por grafo (dibujarlo o reconocerlo en una palabra con hueco,
 * más leer, decir u oír una palabra que lo contiene), sin repetir palabra cuando hay alternativas.
 */
export function groupPractice(
  group: FudeGroup,
  words: Map<string, GWord[]>,
  opts: { seed: number; speaking: boolean; isKanji: boolean },
): GroupEx[] {
  const r = rng(opts.seed);
  const out: GroupEx[] = [];
  const used = new Set<string>();
  const pickWord = (c: string): GWord | undefined => {
    const ws = shuffle(words.get(c) ?? [], r);
    const w = ws.find((x) => !used.has(x.w)) ?? ws[0];
    if (w) used.add(w.w);
    return w;
  };
  const allWords = [...new Set([...words.values()].flat())];
  const readingOf = (w: GWord) => (opts.isKanji ? w.kana : w.romaji);
  const second: GroupExType[] = ['G_READ', opts.speaking ? 'G_SPEAK' : 'G_LISTEN', 'G_LISTEN'];
  group.chars.forEach((c, i) => {
    const w = pickWord(c);
    // 1) el grafo dentro de una palabra: alternamos dibujarlo y elegirlo
    if (i % 2 === 0 || !w) {
      const [before, after] = w ? split(w.w, c) : ['', ''];
      out.push({ type: 'G_WRITE', char: c, word: w, before, after });
    } else {
      const [before, after] = split(w.w, c);
      const others = shuffle(
        group.chars.filter((x) => x !== c),
        r,
      ).slice(0, 3);
      const options = shuffle([c, ...others], r);
      out.push({ type: 'G_MISSING', char: c, word: w, before, after, options, answer: options.indexOf(c) });
    }
    // 2) la palabra entera: leerla, decirla u oírla
    const w2 = pickWord(c) ?? w;
    if (!w2) return;
    const kind = second[i % second.length]!;
    if (kind === 'G_READ') {
      const ds = shuffle(
        allWords.filter((x) => readingOf(x) !== readingOf(w2)),
        r,
      )
        .map(readingOf)
        .filter((x, k, a) => a.indexOf(x) === k)
        .slice(0, 3);
      const options = shuffle([readingOf(w2), ...ds], r);
      out.push({ type: 'G_READ', char: c, word: w2, options, answer: options.indexOf(readingOf(w2)) });
    } else if (kind === 'G_SPEAK') {
      out.push({ type: 'G_SPEAK', char: c, word: w2 });
    } else {
      const ds = shuffle(
        allWords.filter((x) => x.w !== w2.w && kataToHira(x.kana) !== kataToHira(w2.kana)),
        r,
      ).slice(0, 3);
      const options = shuffle([w2, ...ds], r);
      out.push({ type: 'G_LISTEN', char: c, word: w2, options, answer: options.indexOf(w2) });
    }
  });
  // mezclar sin dejar dos preguntas del mismo grafo seguidas
  const mixed = shuffle(out, r);
  for (let i = 1; i < mixed.length; i++)
    if (mixed[i]!.char === mixed[i - 1]!.char) {
      const j = mixed.findIndex(
        (x, k) =>
          k > i && x.char !== mixed[i]!.char && (k + 1 >= mixed.length || mixed[k + 1]!.char !== mixed[i - 1]!.char),
      );
      if (j > 0) [mixed[i], mixed[j]] = [mixed[j]!, mixed[i]!];
    }
  return mixed;
}

/** El grupo se supera con menos del 30 % de fallos (como las unidades de Dōjō). */
export const groupPassed = unitPassed;

// ── Explicación de un grafo ─────────────────────────────────────────────────

export interface Line {
  key: string;
  vars?: Record<string, string | Gloss>;
}

/** Párrafos de contexto (claves de i18n) para la pestaña de explicación. */
export function explainGraph(g: Graph): Line[] {
  if (g.kind === 'kana') {
    const k = g.item;
    const lines: Line[] = [];
    const o = k.origin;
    if (k.kind !== 'basic') {
      lines.push({ key: `graph.${k.kind}`, vars: { char: k.char, base: k.base ?? '' } });
      lines.push({ key: 'graph.sound', vars: { char: k.char, romaji: k.romaji } });
      return lines;
    }
    if (!o) {
      lines.push({
        key: k.script === 'hira' ? 'graph.originHira' : 'graph.originKata',
        vars: { char: k.char, origin: k.originKanji },
      });
      lines.push({ key: 'graph.sound', vars: { char: k.char, romaji: k.romaji } });
      return lines;
    }
    const base = {
      char: k.char,
      kanji: k.originKanji,
      reading: o.reading,
      sound: o.sound || k.romaji,
      meaning: o.meaning,
    };
    // 1) qué kanji fue y qué significa
    if (k.script === 'hira')
      lines.push({ key: o.parts ? 'graph.k.fromParts' : 'graph.k.from', vars: { ...base, parts: o.parts ?? '' } });
    else lines.push({ key: 'graph.k.kataFrom', vars: { ...base, kept: o.kept ?? '' } });
    // 2) por qué ese kanji: su sonido
    if (!o.certain) lines.push({ key: 'graph.k.uncertain', vars: base });
    else lines.push({ key: o.reading === o.sound ? 'graph.k.whySame' : 'graph.k.whyClose', vars: base });
    // 3) qué quedó de sus trazos
    if (k.script === 'hira' && o.strokes) lines.push({ key: 'graph.k.strokes', vars: { text: o.strokes } });
    if (k.script === 'kata') {
      lines.push({ key: 'graph.k.kataHow' });
      if (o.hiraChar)
        lines.push(
          o.same
            ? { key: 'graph.k.sameKanji', vars: { hira: o.hiraChar, kanji: k.originKanji } }
            : { key: 'graph.k.otherKanji', vars: { hira: o.hiraChar, hkanji: o.hiraKanji ?? '' } },
        );
      if (o.note) lines.push({ key: 'graph.etymology', vars: { text: o.note } });
    }
    lines.push({ key: 'graph.sound', vars: { char: k.char, romaji: k.romaji } });
    return lines;
  }
  const k = g.item;
  const lines: Line[] = [{ key: 'graph.meaning', vars: { char: k.char, gloss: k.keyword } }];
  if (k.etymology) lines.push({ key: 'graph.etymology', vars: { text: k.etymology } });
  else {
    const sem = k.components.find((c) => c.role !== 'phonetic');
    const phon = k.components.find((c) => c.role === 'phonetic');
    if (k.type === 'phonosemantic' && sem && phon)
      lines.push({
        key: 'graph.phonosemantic',
        vars: { sem: sem.char, semName: sem.name, phon: phon.char, phonName: phon.name, on: k.on[0] ?? '' },
      });
    else if (k.components.length >= 2)
      lines.push({
        key: 'graph.compoundParts',
        vars: {
          parts: k.components.map((c) => `${c.char}`).join(' + '),
          names: {
            es: k.components.map((c) => c.name.es).join(' + '),
            en: k.components.map((c) => c.name.en).join(' + '),
          },
        },
      });
    else lines.push({ key: 'graph.basicForm' });
  }
  if (k.culture) lines.push({ key: 'graph.culture', vars: { text: k.culture } });
  return lines;
}
