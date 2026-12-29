/** La ruta de temas de viaje (estaciones), en el orden que recomienda la meta del reto. */
import { useEffect, useState } from 'preact/hooks';
import type { ThemeIndexEntry } from '../../core/content/schema.ts';
import { loadThemeIndex } from '../../app/data.ts';
import { themeProgress } from '../../app/store.ts';
import { g, t } from '../../i18n/index.ts';

export function ThemeRoute({ order }: { order?: string[] }) {
  const [idx, setIdx] = useState<ThemeIndexEntry[]>([]);
  useEffect(() => void loadThemeIndex().then(setIdx), []);
  const pos = (id: string) => (order?.indexOf(id) ?? -1) + 1 || 999;
  const travel = idx.filter((th) => th.track !== 'jlpt').sort((a, b) => pos(a.id) - pos(b.id));
  return (
    <div class="route list">
      {travel.map((th) => {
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
                {th.station && (
                  <>
                    <span class="ja">{th.station.ja}</span> · {g(th.station.name)}
                  </>
                )}
                {!avail && ` · ${t('dojo.soon')}`}
              </div>
            </span>
            {tp?.active && <span class="pill yolk">{t('dojo.active')}</span>}
          </a>
        );
      })}
    </div>
  );
}
