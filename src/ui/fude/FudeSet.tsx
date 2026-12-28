/** Grafías que necesita una unidad de Dōjō: verdes las practicadas, grises las pendientes. */
import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { writing } from '../../app/store.ts';
import { t } from '../../i18n/index.ts';
import { Yolk } from '../shared/Yolk.tsx';

/** Conjunto en práctica: CharPage pasa al siguiente carácter pendiente de este conjunto. */
export const practiceSet = signal<string[]>([]);

export function FudeSet({ chars }: { chars: string[] }) {
  useEffect(() => {
    practiceSet.value = chars;
  }, [chars.join('')]);
  const done = chars.filter((c) => writing.value.get(c)?.stage === 'done');
  const next = chars.find((c) => writing.value.get(c)?.stage !== 'done');
  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => history.back()}>
        ← {t('common.back')}
      </button>
      <div class="row">
        <h1 style={{ margin: 0, flex: 1 }}>{t('fude.set')}</h1>
        <Yolk value={chars.length ? done.length / chars.length : 1} size={48} />
      </div>
      <p class="small muted">{t('fude.setIntro')}</p>
      <div class="kana-grid">
        {chars.map((c) => (
          <a key={c} class="kchar" data-s={done.includes(c) ? 'ok' : 'todo'} href={`#/fude/c/${encodeURIComponent(c)}`}>
            {c}
          </a>
        ))}
      </div>
      {next ? (
        <a class="btn yolk block" href={`#/fude/c/${encodeURIComponent(next)}`}>
          {t('fude.practiceNext')}: <span class="hand">{next}</span>
        </a>
      ) : (
        <p class="feedback ok">{t('fude.setDone')}</p>
      )}
    </div>
  );
}
