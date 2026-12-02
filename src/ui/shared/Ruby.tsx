/** Texto japonés con furigana dinámica (PLAN §4.1) y, si está activado en Ajustes, rōmaji debajo. */
import { parseRuby, isKanji } from '../../core/jp/kana.ts';
import { knownKanji, profile } from '../../app/store.ts';

function RubyText({ text, always }: { text: string; always: boolean }) {
  const known = knownKanji.value;
  return (
    <>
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
    </>
  );
}

/** ¿Mostrar rōmaji en Dōjō? */
export const showRomaji = (): boolean => !!profile.value?.romajiInDojo;

export function Ruby({ text, romaji, always = false }: { text: string; romaji?: string; always?: boolean }) {
  const rom = romaji && showRomaji();
  if (!rom)
    return (
      <span class="ja">
        <RubyText text={text} always={always} />
      </span>
    );
  return (
    <span class="ja-block">
      <span class="ja">
        <RubyText text={text} always={always} />
      </span>
      <span class="romaji">{romaji}</span>
    </span>
  );
}

/** Palabra: superficie con su lectura completa como furigana si lleva kanji. */
export function WordRuby({ surface, kana, romaji }: { surface: string; kana: string; romaji?: string }) {
  const text = [...surface].some(isKanji) ? `{${surface}|${kana}}` : surface;
  return <Ruby text={text} romaji={romaji} />;
}
