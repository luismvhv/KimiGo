/** Hoy: plan del día (PLAN §10.5), racha, ritmo y meta de minutos. */
import { useEffect, useState } from 'preact/hooks';
import { planDay, type Block } from '../../core/planner/index.ts';
import { isDue } from '../../core/srs/index.ts';
import { HIRAGANA, KATAKANA } from '../../core/kana/table.ts';
import { loadKanjiGrade, loadTheme, loadThemeIndex } from '../../app/data.ts';
import { themeUnits, unitHref } from '../../app/units.ts';
import { paceToday } from '../../app/stats.ts';
import { cards, days, profile, streak, themeProgress, today, writing } from '../../app/store.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { Yolk } from '../shared/Yolk.tsx';
import type { Gloss } from '../../core/content/schema.ts';

interface Plan {
  blocks: (Block & { href: string; label: string })[];
  jam: boolean;
  newLine: string;
  ahead: number;
}

export function Today() {
  const [plan, setPlan] = useState<Plan | undefined>();
  const p = profile.value;
  useEffect(() => {
    if (!p) return;
    (async () => {
      const rows = [...cards.value.values()];
      const now = new Date();
      const due = rows.filter((c) => isDue(c, now) && !c.leech).length;
      const pace = await paceToday(p, rows, now);
      // siguiente carácter que aprender: kana por grupos, luego kanji por curso
      const kanaOrder = [...HIRAGANA, ...KATAKANA].sort((a, b) => a.group - b.group).map((k) => k.char);
      let nextChar = kanaOrder.find((c) => writing.value.get(c)?.stage !== 'done');
      if (!nextChar) {
        for (const gr of [1, 2, 3] as const) {
          const list = (await loadKanjiGrade(gr)).sort((a, b) => a.order - b.order);
          nextChar = list.find((k) => writing.value.get(k.char)?.stage !== 'done')?.char;
          if (nextChar) break;
        }
      }
      // lecciones: temas activos o, si no hay, el primero recomendado (T01)
      const idx = await loadThemeIndex();
      let active = [...themeProgress.value.values()].filter((x) => x.active).map((x) => x.theme);
      if (!active.length)
        active = idx
          .filter((x) => x.starsAvailable.length)
          .slice(0, 1)
          .map((x) => x.id);
      // siguiente unidad corta de cada tema activo
      const nextLessons: {
        theme: string;
        lesson: string;
        minutes: number;
        title: Gloss;
        kind: string;
        href: string;
      }[] = [];
      for (const id of active.slice(0, 2)) {
        const th = await loadTheme(id);
        const tu = themeUnits(th);
        const u = tu.all.find((x) => tu.state.get(x.id) === 'current');
        const l = th.stars.flatMap((s) => s.lessons).find((x) => x.id === u?.lesson);
        if (u && l)
          nextLessons.push({
            theme: id,
            lesson: l.id,
            minutes: 5,
            title: l.title,
            kind: u.kind,
            href: unitHref(id, u),
          });
      }
      const out = planDay({
        dueReviews: due,
        secPerReview: 12,
        dailyMinutes: p.dailyMinutes,
        newWriting: nextChar ? Math.max(1, pace.count) : 0,
        nextLessons,
        hasScene: false,
      });
      setPlan({
        jam: out.jam,
        ahead: pace.ahead,
        newLine: t('today.newLine', { n: pace.count, r: pace.required.toFixed(1) }),
        blocks: out.blocks.map((b) => {
          if (b.kind === 'review') return { ...b, href: '#/review', label: t('block.review', { n: b.count ?? 0 }) };
          if (b.kind === 'write')
            return {
              ...b,
              href: `#/fude/c/${encodeURIComponent(nextChar ?? '')}`,
              label: `${t('block.write', { n: b.count ?? 0 })} · ${nextChar}`,
            };
          if (b.kind === 'lesson') {
            const [th, l] = (b.ref ?? '').split('/');
            const nl = nextLessons.find((x) => x.theme === th && x.lesson === l);
            return {
              ...b,
              href: nl?.href ?? `#/dojo/${th}`,
              label: `${t('block.lesson', { title: g(nl?.title) })} · ${t(`unit.${nl?.kind ?? 'vocab'}` as Key)}`,
            };
          }
          return { ...b, href: '#/dojo', label: t(`block.${b.kind}` as Key) };
        }),
      });
    })();
  }, [p, cards.value, writing.value, themeProgress.value]);

  const h = new Date().getHours();
  const greet = h < 11 ? 'today.greeting.morning' : h < 18 ? 'today.greeting.day' : 'today.greeting.night';
  const mins = Math.round(days.value.find((d) => d.date === today())?.minutes ?? 0);
  const goal = p?.dailyMinutes ?? 60;

  return (
    <div class="stack">
      <h1 class="ja">{t(greet)}</h1>
      <div class="card">
        <div class="row">
          <Yolk value={mins / goal} size={64} label={t('today.minutesToday', { n: mins, goal })} />
          <div style={{ flex: 1 }}>
            <div>{t('today.minutesToday', { n: mins, goal })}</div>
            <div class="small muted">
              🔥 {t('today.streak', { n: streak.value })}
              {plan && (
                <>
                  {' · '}
                  {plan.ahead > 1
                    ? t('today.pace.ahead', { n: plan.ahead })
                    : plan.ahead < -1
                      ? t('today.pace.behind', { n: -plan.ahead })
                      : t('today.pace.onTrack')}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <h2>{t('today.title')}</h2>
      {cards.value.size === 0 && <p class="feedback mid">{t('today.firstRun')}</p>}
      {plan?.jam && <p class="feedback mid">{t('today.jam')}</p>}
      {plan && <p class="small muted">{plan.newLine}</p>}
      <div class="list">
        {plan?.blocks.map((b, i) => (
          <a key={i} class="item" href={b.href}>
            <span class="ico">
              {b.kind === 'review' ? '🔁' : b.kind === 'write' ? '筆' : b.kind === 'lesson' ? '道' : '🎭'}
            </span>
            <span style={{ flex: 1 }}>
              <span class="t">{b.label}</span>
              <div class="s">{t('common.minutes', { n: b.minutes })}</div>
            </span>
            <span aria-hidden="true">→</span>
          </a>
        ))}
        {plan && plan.blocks.length === 0 && <p class="muted">{t('today.empty')}</p>}
      </div>
    </div>
  );
}
