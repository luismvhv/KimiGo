import { useEffect, useState } from 'preact/hooks';
import type { Theme } from '../../core/content/schema.ts';
import { loadTheme } from '../../app/data.ts';
import { db } from '../../db/index.ts';
import { refresh, themeProgress } from '../../app/store.ts';
import { g, t } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { toast } from '../shared/Toast.tsx';

export function ThemePage({ id }: { id: string }) {
  const [th, setTh] = useState<Theme | undefined>();
  useEffect(() => void loadTheme(id).then(setTh), [id]);
  if (!th) return <p class="muted">{t('common.loading')}</p>;
  const tp = themeProgress.value.get(id);
  const activeCount = [...themeProgress.value.values()].filter((x) => x.active).length;

  const toggle = async () => {
    if (!tp?.active && activeCount >= 2) return toast(t('dojo.maxActive'));
    await db.themes.put({
      theme: id,
      active: !tp?.active,
      star: tp?.star ?? 1,
      lessonsDone: tp?.lessonsDone ?? [],
      examPassed: tp?.examPassed ?? [],
      lastTouched: Date.now(),
    });
    await refresh();
  };

  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => go('/dojo')}>
        ← {t('nav.dojo')}
      </button>
      <div class="card">
        <div class="row">
          <span style={{ fontSize: '2.2rem' }}>{th.emoji}</span>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0 }}>{g(th.title)}</h1>
            <div class="muted">
              <span class="ja">{th.ja}</span> · <span class="ja">{th.station.ja}</span> {g(th.station.name)}
            </div>
          </div>
        </div>
        <h3>{t('dojo.canDo')}</h3>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          {th.canDo.map((c, i) => (
            <li key={i}>{g(c)}</li>
          ))}
        </ul>
        <button
          class={`btn ${tp?.active ? 'ghost' : 'yolk'}`}
          style={{ marginTop: 14 }}
          onClick={toggle}
          disabled={!th.stars.length}
        >
          {tp?.active ? `✓ ${t('dojo.active')}` : t('dojo.activate')}
        </button>
      </div>
      {th.stars.length === 0 && <p class="muted">{t('dojo.soon')}</p>}
      {th.stars.map((s) => (
        <div key={s.star}>
          <h2>
            <span class="stars">{'★'.repeat(s.star)}</span> {t('dojo.lessons')}
          </h2>
          <div class="list">
            {s.lessons.map((l, i) => {
              const done = tp?.lessonsDone.includes(l.id);
              return (
                <a key={l.id} class="item" href={`#/dojo/${id}/${l.id}`}>
                  <span class="ico">{done ? '🟡' : i + 1}</span>
                  <span>
                    <span class="t">{g(l.title)}</span>
                    <div class="s">{t('dojo.items', { n: l.items.length })}</div>
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
