/** Una lección de Dōjō: presentación → práctica → intercalado, todo al SRS. */
import { useEffect, useState } from 'preact/hooks';
import type { Lesson, Theme } from '../../core/content/schema.ts';
import { buildLesson, type Exercise } from '../../core/exercises/index.ts';
import { loadContentPool, loadTheme } from '../../app/data.ts';
import { introduce, recordOutcome } from '../../app/learn.ts';
import { db } from '../../db/index.ts';
import { cards, refresh, themeProgress } from '../../app/store.ts';
import { asr } from '../../engines/asr/index.ts';
import { retrievability } from '../../core/srs/index.ts';
import { g, t } from '../../i18n/index.ts';
import { Player } from './Player.tsx';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';

export function LessonPage({ theme, lesson }: { theme: string; lesson: string }) {
  const [data, setData] = useState<{ th: Theme; ls: Lesson; ex: Exercise[] } | undefined>();
  const [ended, setEnded] = useState<{ ok: number; total: number } | undefined>();
  const [score, setScore] = useState({ ok: 0, total: 0 });

  useEffect(() => {
    (async () => {
      const th = await loadTheme(theme);
      const star = th.stars.find((s) => s.lessons.some((l) => l.id === lesson));
      const ls = star?.lessons.find((l) => l.id === lesson);
      if (!star || !ls) return;
      const pool = { words: star.words, phrases: star.phrases, pairs: star.pairs };
      // intercalado: 20–30 % de ítems ya vistos de otras lecciones/temas, por menor retención
      const all = await loadContentPool();
      const now = new Date();
      const seen = [...cards.value.values()]
        .filter(
          (c) =>
            (c.itemId.startsWith('w.') || c.itemId.startsWith('p.')) && c.fsrs.reps > 0 && !ls.items.includes(c.itemId),
        )
        .sort((a, b) => retrievability(a, now) - retrievability(b, now));
      const n = Math.round(ls.items.length * 0.25);
      const ids = [...new Set(seen.map((c) => c.itemId))].slice(0, n);
      const byId = new Map([...all.words, ...all.phrases].map((x) => [x.id, x]));
      const interleave = ids.map((id) => byId.get(id)!).filter(Boolean);
      const fullPool = {
        words: [...pool.words, ...interleave.filter((x) => !('ja' in x))] as typeof pool.words,
        phrases: [...pool.phrases, ...interleave.filter((x) => 'ja' in x)] as typeof pool.phrases,
        pairs: pool.pairs,
      };
      const ex = buildLesson(ls, fullPool, { seed: Date.now() % 100000, speaking: asr().available(), interleave });
      setData({ th, ls, ex });
    })();
  }, [theme, lesson]);

  if (!data) return <p class="muted">{t('common.loading')}</p>;

  const finishLesson = async () => {
    const tp = themeProgress.value.get(theme) ?? {
      theme,
      active: true,
      star: 1 as const,
      lessonsDone: [],
      examPassed: [],
      lastTouched: Date.now(),
    };
    await db.themes.put({ ...tp, lessonsDone: [...new Set([...tp.lessonsDone, lesson])], lastTouched: Date.now() });
    await refresh();
    setEnded(score);
  };

  if (ended)
    return (
      <div class="center stack" style={{ paddingTop: 40 }}>
        <Yolk value={ended.total ? ended.ok / ended.total : 1} size={120} />
        <h1>{t('dojo.lessonDone')}</h1>
        <p class="muted">{g(data.ls.title)}</p>
        <p>
          {ended.ok} / {ended.total}
        </p>
        <button class="btn yolk" onClick={() => go(`/dojo/${theme}`)}>
          {t('common.continue')}
        </button>
      </div>
    );

  return (
    <Player
      exercises={data.ex}
      onExit={() => go(`/dojo/${theme}`)}
      onEnd={finishLesson}
      onResult={async (ex, r) => {
        if (ex.type === 'present') {
          if (ex.itemId) await introduce(ex.itemId, theme);
          return;
        }
        setScore((s) => ({ ok: s.ok + (r.correct ? 1 : 0), total: s.total + 1 }));
        await recordOutcome({
          itemId: ex.itemId,
          facet: ex.facet,
          exerciseType: ex.type,
          skill: ex.skill,
          deck: theme,
          score: r.score,
          detail: r.detail,
          outcome: { correct: r.correct, attempts: r.attempts, hints: r.hints, ms: r.ms },
        });
      }}
    />
  );
}
