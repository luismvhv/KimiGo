/**
 * Texto de examen: furigana siempre visible ({base|lectura}), subrayado (__x__) y huecos
 * entre paréntesis, huecos ＿＿ y la estrella ★ como en el cuadernillo del JLPT.
 */
import { parseRuby } from '../../core/jp/kana.ts';

function Rb({ text }: { text: string }) {
  return (
    <>
      {parseRuby(text).map((s, i) =>
        s.reading ? (
          <ruby key={i}>
            {s.text}
            <rt>{s.reading}</rt>
          </ruby>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

function Seg({ text }: { text: string }) {
  return (
    <>
      {text.split(/(＿{3,}|＿＿|★)/g).map((b, i) =>
        /^＿{3,}$/.test(b) ? (
          // «＿＿＿の ことば»: la palabra subrayada de la pregunta
          <span class="uline" key={i} aria-hidden="true" />
        ) : b === '＿＿' ? (
          <span class="slot" key={i} aria-label="___" />
        ) : b === '★' ? (
          <span class="slot star" key={i}>
            ★
          </span>
        ) : (
          <Rb key={i} text={b} />
        ),
      )}
    </>
  );
}

export function JText({ text, block = false }: { text: string; block?: boolean }) {
  const parts = text.split(/(__[^_]+__)/g);
  const Tag = block ? 'div' : 'span';
  return (
    <Tag class={`ja jtext ${block ? 'block' : ''}`}>
      {parts.map((p, i) =>
        p.length > 4 && p.startsWith('__') && p.endsWith('__') ? (
          <u key={i}>
            <Seg text={p.slice(2, -2)} />
          </u>
        ) : (
          <Seg key={i} text={p} />
        ),
      )}
    </Tag>
  );
}
