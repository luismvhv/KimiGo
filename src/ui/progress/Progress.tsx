/** Progreso: indicadores, sellos de estación, previsión de repasos e informe semanal. */
import { useEffect, useState } from 'preact/hooks';
import type { ThemeIndexEntry } from '../../core/content/schema.ts';
import { weeklyLight, type Light } from '../../core/pace/index.ts';
import { loadThemeIndex, loadTheme } from '../../app/data.ts';
import { forecast, learnedKana, learnedKanji, learnedWords, paceToday, retention7d } from '../../app/stats.ts';
import { cards, days, profile, themeProgress } from '../../app/store.ts';
import { db } from '../../db/index.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { Yolk } from '../shared/Yolk.tsx';

export function Progress() {
  const [idx, setIdx] = useState<ThemeIndexEntry[]>([]);
  const [stamped, setStamped] = useState<Set<string>>(new Set());
  const [ret, setRet] = useState<number | undefined>();
  const [week, setWeek] = useState<{ light: Light; advice: string } | undefined>();
  const rows = [...cards.value.values()];
  const p = profile.value;

  useEffect(() => {
    (async () => {
      const ix = await loadThemeIndex();
      setIdx(ix);
      const s = new Set<string>();
      for (const th of ix.filter((x) => x.starsAvailable.length)) {
        const full = await loadTheme(th.id);
        const done = new Set(themeProgress.value.get(th.id)?.lessonsDone ?? []);
        const star1 = full.stars.find((x) => x.star === 1);
        if (star1 && star1.lessons.every((l) => done.has(l.id))) s.add(th.id);
      }
      setStamped(s);
      setRet(await retention7d());
      if (p) {
        const pace = await paceToday(p, rows);
        const weekAgo = Date.now() - 7 * 86400000;
        const recent = await db.attempts.where('at').above(weekAgo).toArray();
        const older = new Set((await db.attempts.where('at').below(weekAgo).toArray()).map((a) => a.itemId));
        const newChars = (await db.writing.where('stage').equals('done').toArray()).filter(
          (w) => w.updated > weekAgo,
        ).length;
        const newWords = new Set(
          recent.filter((a) => a.itemId?.startsWith('w.') && !older.has(a.itemId)).map((a) => a.itemId),
        ).size;
        const minutes = days.value
          .filter((d) => new Date(d.date).getTime() > weekAgo)
          .reduce((s2, d) => s2 + d.minutes, 0);
        setWeek(
          weeklyLight({
            kanjiLearned: newChars,
            kanjiExpected: Math.round(pace.required * 7),
            wordsLearned: newWords,
            wordsExpected: Math.round((p.targets.words / 180) * 7),
            retention: await retention7d(),
            minutes,
            minutesGoal: p.dailyMinutes * p.studyDaysPerWeek,
          }),
        );
      }
    })();
  }, [cards.value]);

  const fc = forecast(rows, 7);
  const max = Math.max(1, ...fc);
  const leeches = rows.filter((c) => c.leech);
  const k = [
    [t('progress.kana'), `${learnedKana(rows)} / 92`, learnedKana(rows) / 92, '#/fude'],
    [
      t('progress.kanjiRead'),
      `${learnedKanji(rows, 'meaning')} / ${p?.targets.kanjiRead ?? 440}`,
      learnedKanji(rows, 'meaning') / (p?.targets.kanjiRead ?? 440),
      '#/fude',
    ],
    [
      t('progress.kanjiWrite'),
      `${learnedKanji(rows, 'write')} / ${p?.targets.kanjiWrite ?? 240}`,
      learnedKanji(rows, 'write') / (p?.targets.kanjiWrite ?? 240),
      '#/fude',
    ],
    [
      t('progress.words'),
      `${learnedWords(rows)} / ${p?.targets.words ?? 1300}`,
      learnedWords(rows) / (p?.targets.words ?? 1300),
      '#/words',
    ],
  ] as const;

  return (
    <div class="stack">
      <h1>{t('progress.title')}</h1>
      <div class="kpis">
        {k.map(([label, v, f, href]) => (
          <a class="kpi row" key={label} href={href}>
            <Yolk value={f} size={40} />
            <div>
              <b>{v}</b>
              <span>{label} →</span>
            </div>
          </a>
        ))}
        <div class="kpi">
          <b>{ret === undefined ? '—' : `${Math.round(ret * 100)} %`}</b>
          <span>{t('progress.retention')}</span>
        </div>
      </div>

      {week && (
        <div class="card">
          <h3 style={{ marginTop: 0 }}>{t('progress.week')}</h3>
          <p style={{ margin: 0 }}>
            <b>{t(`light.${week.light}` as Key)}</b> · {t(`advice.${week.advice}` as Key)}
          </p>
        </div>
      )}

      <h2>{t('progress.stamps')}</h2>
      <div class="stamps">
        {idx.map(
          (th) =>
            th.station && (
              <div key={th.id} class="center">
                <div class={`stamp ${stamped.has(th.id) ? 'on' : ''}`} title={g(th.title)}>
                  {th.station.ja}
                </div>
                <div class="small muted">{g(th.station.name)}</div>
              </div>
            ),
        )}
      </div>

      <h2>{t('progress.forecast')}</h2>
      <div class="forecast" aria-label={t('progress.forecast')}>
        {fc.map((n, i) => (
          <div key={i} style={{ height: `${(n / max) * 100}%` }}>
            <span>{n}</span>
          </div>
        ))}
      </div>

      {leeches.length > 0 && (
        <>
          <h2>{t('progress.leeches')}</h2>
          <div class="row ja">
            {leeches.map((c) => (
              <span class="pill" key={c.id}>
                {c.itemId.split('.').slice(1).join('.')}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
