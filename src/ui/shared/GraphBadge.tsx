/**
 * Grafías (kana y kanji) que necesita una unidad: verdes si ya las practicaste en Fude, grises si no.
 * Si son pocas se muestran; si no, un icono 筆 con el porcentaje. Lleva a practicarlas.
 */
import { writing } from '../../app/store.ts';
import { t } from '../../i18n/index.ts';

export const graphsHref = (chars: string[]) => `#/fude/set/${encodeURIComponent(chars.join(''))}`;
export const isLearned = (c: string) => writing.value.get(c)?.stage === 'done';

export function GraphBadge({ chars, max = 4 }: { chars: string[]; max?: number }) {
  if (!chars.length) return null;
  const known = chars.filter(isLearned).length;
  const pct = Math.round((known / chars.length) * 100);
  const label = t('unit.graphs', { n: pct });
  if (chars.length <= max)
    return (
      <a class="graphs" href={graphsHref(chars)} aria-label={label} title={label}>
        {chars.map((c) => (
          <span key={c} class={`graph ${isLearned(c) ? 'ok' : ''}`}>
            {c}
          </span>
        ))}
      </a>
    );
  return (
    <a class="fude-badge" href={graphsHref(chars)} aria-label={label} title={label}>
      <i style={{ height: `${pct}%` }} />
      <b>筆</b>
      <small>{pct}%</small>
    </a>
  );
}
