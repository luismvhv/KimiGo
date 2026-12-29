/** Exámenes oficiales (KG-09, tipo 2): niveles del JLPT, prueba de nivel y otros exámenes. */
import { JLPT, JLPT_LEVELS, totalMinutes } from '../../core/jlpt/index.ts';
import { profile } from '../../app/store.ts';
import { t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { useN5Route } from './useN5Route.ts';
import { Yolk } from '../shared/Yolk.tsx';

const OTHER = ['nat', 'jtest', 'jft', 'bjt', 'kanken'] as const;

export function JlptHome() {
  const placement = profile.value?.jlpt?.placement;
  const route = useN5Route();
  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => go('/dojo')}>
        ← {t('nav.dojo')}
      </button>
      <h1 style={{ margin: 0 }}>{t('jlpt.title')}</h1>
      <p class="muted" style={{ margin: 0 }}>
        {t('jlpt.intro')}
      </p>

      <a class="card item diag-card" href="#/dojo/jlpt/diagnostic">
        <span class="mode-ico" aria-hidden="true">
          🧭
        </span>
        <span style={{ flex: 1 }}>
          <b>{t('diag.title')}</b>
          <div class="s">{placement ? t(`placement.${placement}.short` as Key) : t('diag.cta')}</div>
        </span>
        <span class="pill">{placement ? t('diag.again') : t('diag.time')}</span>
      </a>

      <h2 style={{ marginBottom: 0 }}>JLPT · {t('jlpt.levels')}</h2>
      <div class="list">
        {JLPT_LEVELS.map((l) => {
          const s = JLPT[l];
          const mock = profile.value?.jlpt?.mocks?.[l];
          return (
            <a key={l} class={`item level ${s.available ? '' : 'soon'}`} href={`#/dojo/jlpt/${l}`}>
              {s.available && route ? (
                <Yolk value={route.state.progress} size={44} />
              ) : (
                <span class="lv-badge" aria-hidden="true">
                  {l}
                </span>
              )}
              <span style={{ flex: 1 }}>
                <span class="t">
                  {l} · {t(`jlpt.level.${l}` as Key)}
                </span>
                <div class="s">
                  {t('jlpt.facts', { cefr: s.cefr, kanji: s.kanji, words: s.words, min: totalMinutes(l) })}
                </div>
                {mock && <div class="s">{t('mock.best', { n: mock.best })}</div>}
              </span>
              <span class={`pill ${s.available ? 'yolk' : ''}`}>{s.available ? t('jlpt.open') : t('dojo.soon')}</span>
            </a>
          );
        })}
      </div>

      <h2 style={{ marginBottom: 0 }}>{t('jlpt.other')}</h2>
      <p class="small muted" style={{ margin: 0 }}>
        {t('jlpt.otherIntro')}
      </p>
      <div class="list">
        {OTHER.map((x) => (
          <details key={x} class="card other-exam">
            <summary>
              <b>{t(`exam.other.${x}.name` as Key)}</b>
              <span class="small muted"> · {t(`exam.other.${x}.tag` as Key)}</span>
            </summary>
            <p class="small" style={{ marginBottom: 0 }}>
              {t(`exam.other.${x}.desc` as Key)}
            </p>
          </details>
        ))}
      </div>
      <p class="small muted">{t('jlpt.sources')}</p>
    </div>
  );
}
