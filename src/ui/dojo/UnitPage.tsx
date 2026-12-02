/**
 * Una unidad corta de Dōjō (~10 preguntas de un tipo). Se supera con menos de 3 fallos;
 * si no, hay que repetirla para desbloquear la siguiente.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Theme } from '../../core/content/schema.ts';
import type { Exercise } from '../../core/exercises/index.ts';
import { maxFails, unitExercises, unitPassed, type Unit, type UnitKind } from '../../core/units/index.ts';
import { loadTheme } from '../../app/data.ts';
import { introduce, recordOutcome } from '../../app/learn.ts';
import { db } from '../../db/index.ts';
import { cards, refresh, themeProgress } from '../../app/store.ts';
import { poolOfTheme, themeUnits, unitHref } from '../../app/units.ts';
import { asr } from '../../engines/asr/index.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { Player } from './Player.tsx';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';

interface Loaded {
  th: Theme;
  unit: Unit;
  ex: Exercise[];
  next?: Unit;
  locked: boolean;
}

export function UnitPage({ theme, lesson, kind }: { theme: string; lesson: string; kind: UnitKind }) {
  const [data, setData] = useState<Loaded | undefined>();
  const [attempt, setAttempt] = useState(0);
  const [end, setEnd] = useState<{ ok: number; total: number; passed: boolean } | undefined>();
  const score = useRef({ ok: 0, total: 0 });

  useEffect(() => {
    (async () => {
      const th = await loadTheme(theme);
      const tu = themeUnits(th);
      const i = tu.all.findIndex((u) => u.lesson === lesson && u.kind === kind);
      const unit = tu.all[i];
      if (!unit) return;
      const introduced = new Set([...cards.value.values()].map((c) => c.itemId));
      const ex = unitExercises(unit, poolOfTheme(th), {
        seed: Date.now() % 100000,
        speaking: asr().available(),
      }).filter((e) => e.type !== 'present' || !introduced.has(e.itemId ?? ''));
      score.current = { ok: 0, total: 0 };
      setEnd(undefined);
      setData({ th, unit, ex, next: tu.all[i + 1], locked: tu.state.get(unit.id) === 'locked' });
    })();
  }, [theme, lesson, kind, attempt]);

  if (!data) return <p class="muted">{t('common.loading')}</p>;
  const back = () => go(`/dojo/${theme}`);
  if (data.locked)
    return (
      <div class="center stack" style={{ paddingTop: 40 }}>
        <p>{t('unit.locked')}</p>
        <button class="btn" onClick={back}>
          {t('common.back')}
        </button>
      </div>
    );

  const finish = async () => {
    const { ok, total } = score.current;
    const passed = unitPassed(total - ok, total);
    const tp = themeProgress.value.get(theme) ?? {
      theme,
      active: true,
      star: 1 as const,
      lessonsDone: [],
      examPassed: [],
      lastTouched: 0,
    };
    const unitsDone = new Set(tp.unitsDone ?? []);
    if (passed) unitsDone.add(data.unit.id);
    const best = { ...(tp.unitBest ?? {}) };
    best[data.unit.id] = Math.max(best[data.unit.id] ?? 0, ok);
    const lessonUnits = themeUnits(data.th).all.filter((u) => u.lesson === lesson);
    const lessonsDone = new Set(tp.lessonsDone);
    if (lessonUnits.every((u) => unitsDone.has(u.id))) lessonsDone.add(lesson);
    await db.themes.put({
      ...tp,
      unitsDone: [...unitsDone],
      unitBest: best,
      lessonsDone: [...lessonsDone],
      lastTouched: Date.now(),
    });
    await refresh();
    setEnd({ ok, total, passed });
  };

  if (end) {
    const title = data.th.stars.flatMap((s) => s.lessons).find((l) => l.id === lesson)?.title;
    return (
      <div class="center stack" style={{ paddingTop: 32 }}>
        <Yolk value={end.total ? end.ok / end.total : 1} size={120} />
        <h1>{end.passed ? t('unit.passed') : t('common.almost')}</h1>
        <p class="muted">
          {g(title)} · {t(`unit.${data.unit.kind}` as Key)}
        </p>
        <p style={{ fontSize: '1.3rem' }}>
          {end.ok} / {end.total}
        </p>
        {!end.passed && (
          <p class="feedback mid">{t('unit.failed', { n: end.total - end.ok, max: maxFails(end.total) - 1 })}</p>
        )}
        <div class="row" style={{ justifyContent: 'center' }}>
          <button class="btn ghost" onClick={back}>
            {t('common.back')}
          </button>
          {end.passed && data.next ? (
            <a class="btn yolk" href={unitHref(theme, data.next)}>
              {t('unit.next')} →
            </a>
          ) : (
            !end.passed && (
              <button class="btn yolk" onClick={() => setAttempt((a) => a + 1)}>
                {t('unit.retry')}
              </button>
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <Player
      key={attempt}
      exercises={data.ex}
      onExit={back}
      onEnd={finish}
      onResult={async (ex, r) => {
        if (ex.type === 'present') {
          if (ex.itemId) await introduce(ex.itemId, theme);
          return;
        }
        score.current = { ok: score.current.ok + (r.correct ? 1 : 0), total: score.current.total + 1 };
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
