/** Texto japonés con furigana dinámica: se oculta en los kanji que ya sabes leer (PLAN §4.1). */
import { parseRuby, isKanji } from '../../core/jp/kana.ts';
import { knownKanji } from '../../app/store.ts';

export function Ruby({ text, always = false }: { text: string; always?: boolean }) {
  const known = knownKanji.value;
  return (
    <span class="ja">
      {parseRuby(text).map((s, i) => {
        if (!s.reading) return <span key={i}>{s.text}</span>;
        const allKnown = !always && [...s.text].filter(isKanji).every((c) => known.has(c));
        return allKnown ? (
          <span key={i}>{s.text}</span>
        ) : (
          <ruby key={i}>
            {s.text}
            <rt>{s.reading}</rt>
          </ruby>
        );
      })}
    </span>
  );
}

/** Palabra: superficie con su lectura completa como furigana si lleva kanji. */
export function WordRuby({ surface, kana }: { surface: string; kana: string }) {
  if (![...surface].some(isKanji)) return <span class="ja">{surface}</span>;
  return <Ruby text={`{${surface}|${kana}}`} />;
}
