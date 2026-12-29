/** Un tema de Dōjō: secciones (lecciones) que se despliegan en una ruta de unidades cortas. */
import { useEffect, useState } from 'preact/hooks';
import type { Theme } from '../../core/content/schema.ts';
import { graphsOf, UNIT_ICON, unitExercises } from '../../core/units/index.ts';
import { stripRuby } from '../../core/jp/kana.ts';
import { loadTheme } from '../../app/data.ts';
import { db } from '../../db/index.ts';
import { refresh, themeProgress } from '../../app/store.ts';
import { poolOfTheme, themeUnits, unitHref } from '../../app/units.ts';
import { asr } from '../../engines/asr/index.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { toast } from '../shared/Toast.tsx';
import { Yolk } from '../shared/Yolk.tsx';
import { GraphBadge } from '../shared/GraphBadge.tsx';

export function ThemePage({ id }: { id: string }) {
  const [th, setTh] = useState<Theme | undefined>();
  const [open, setOpen] = useState<string | undefined>();
  useEffect(() => void loadTheme(id).then(setTh), [id]);
  if (!th) return <p class="muted">{t('common.loading')}</p>;
  const tp = themeProgress.value.get(id);
  const activeCount = [...themeProgress.value.values()].filter((x) => x.active).length;
  const tu = themeUnits(th);
  const pool = poolOfTheme(th);
  const speaking = asr().available();
  const currentLesson = tu.all.find((u) => tu.state.get(u.id) === 'current')?.lesson;
  const expanded = open ?? currentLesson;

  const toggle = async () => {
    if (!tp?.active && activeCount >= 2) return toast(t('dojo.maxActive'));
    await db.themes.put({
      theme: id,
      active: !tp?.active,
      star: tp?.star ?? 1,
      lessonsDone: tp?.lessonsDone ?? [],
      examPassed: tp?.examPassed ?? [],
      unitsDone: tp?.unitsDone ?? [],
      unitBest: tp?.unitBest ?? {},
      lastTouched: Date.now(),
    });
    await refresh();
  };

  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => go(th.track === 'jlpt' ? '/dojo/jlpt' : '/dojo/reto')}>
        ← {th.track === 'jlpt' ? t('jlpt.title') : t('mode.challenge.title')}
      </button>
      <div class="card">
        <div class="row">
          <span style={{ fontSize: '2.2rem' }}>{th.emoji}</span>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0 }}>{g(th.title)}</h1>
            <div class="muted">
              <span class="ja">{th.ja}</span>
              {th.station && (
                <>
                  {' '}
                  · <span class="ja">{th.station.ja}</span> {g(th.station.name)}
                </>
              )}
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
      {tu.sections.map(({ lesson, star, units }, si) => {
        const done = units.filter((u) => tu.state.get(u.id) === 'done').length;
        const isOpen = expanded === lesson.id;
        return (
          <div class="card" key={lesson.id}>
            <button class="section-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : lesson.id)}>
              <Yolk value={done / units.length} size={40} />
              <span style={{ flex: 1 }}>
                <span class="small muted">
                  <span class="stars">{'★'.repeat(star)}</span> {si + 1}
                </span>
                <div style={{ fontWeight: 600 }}>{g(lesson.title)}</div>
                <div class="small muted">{t('unit.progress', { n: done, total: units.length })}</div>
              </span>
              <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
            </button>
            {isOpen && (
              <div class="roadmap">
                {units.map((u) => {
                  const st = tu.state.get(u.id)!;
                  const n = unitExercises(u, pool, { seed: 1, speaking, present: false }).length;
                  const best = tp?.unitBest?.[u.id];
                  const name = t(
                    (u.kind === 'speaking' && !speaking ? 'unit.speaking.noMic' : `unit.${u.kind}`) as Key,
                  );
                  const graphs =
                    u.kind === 'vocab'
                      ? graphsOf([...u.words.map((w) => w.surface), ...u.phrases.map((p) => stripRuby(p.ja))])
                      : [];
                  const href = st === 'locked' ? undefined : unitHref(id, u);
                  return (
                    <div class="unit" data-s={st} key={u.id}>
                      <a class="dot" href={href} aria-label={name}>
                        {UNIT_ICON[u.kind]}
                      </a>
                      <GraphBadge chars={graphs} />
                      <a href={href} style={{ flex: 1, textDecoration: 'none' }}>
                        <span class="t">{name}</span>
                        <div class="s">
                          {st === 'locked'
                            ? t('unit.locked')
                            : `${t('unit.questions', { n })}${best !== undefined ? ' · ' + t('unit.best', { n: best, total: n }) : ''}`}
                        </div>
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
