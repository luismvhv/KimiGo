/** Dōjō 道場: la ruta por Japón; cada tema es una estación. */
import { useEffect, useState } from 'preact/hooks';
import type { ThemeIndexEntry } from '../../core/content/schema.ts';
import { loadThemeIndex } from '../../app/data.ts';
import { themeProgress } from '../../app/store.ts';
import { g, t } from '../../i18n/index.ts';

export function DojoHome() {
  const [idx, setIdx] = useState<ThemeIndexEntry[]>([]);
  useEffect(() => void loadThemeIndex().then(setIdx), []);
  return (
    <div class="stack">
      <h1>{t('dojo.title')}</h1>
      <p class="muted small">
        {t('dojo.route')} · {t('dojo.maxActive')}
      </p>
      <div class="route list">
        {idx.map((th) => {
          const tp = themeProgress.value.get(th.id);
          const avail = th.starsAvailable.length > 0;
          return (
            <a
              key={th.id}
              class={`item station ${tp?.active ? 'active' : ''}`}
              href={`#/dojo/${th.id}`}
              aria-disabled={!avail}
            >
              <span class="ico">{th.emoji}</span>
              <span style={{ flex: 1 }}>
                <span class="t">
                  {g(th.title)} <span class="ja muted small">{th.ja}</span>
                </span>
                <div class="s">
                  <span class="ja">{th.station.ja}</span> · {g(th.station.name)}
                  {!avail && ` · ${t('dojo.soon')}`}
                </div>
              </span>
              {tp?.active && <span class="pill yolk">{t('dojo.active')}</span>}
            </a>
          );
        })}
      </div>
    </div>
  );
}
