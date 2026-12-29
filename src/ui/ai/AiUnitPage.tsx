/** Una unidad corta de una lección a medida: mismas reglas que en Dōjō (se supera con menos de 3 fallos). */
import { useEffect, useRef, useState } from 'preact/hooks';
import { aiSections, type AiLesson } from '../../core/ai/lesson.ts';
import type { Exercise } from '../../core/exercises/index.ts';
import { maxFails, roadmap, unitExercises, unitPassed, type Unit, type UnitKind } from '../../core/units/index.ts';
import { aiLesson, markAiUnit } from '../../app/ai.ts';
import { introduce, recordOutcome } from '../../app/learn.ts';
import { cards, refresh } from '../../app/store.ts';
import { asr } from '../../engines/asr/index.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { Player } from '../dojo/Player.tsx';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';

interface Loaded {
  l: AiLesson;
  unit: Unit;
  ex: Exercise[];
  next?: { si: number; unit: Unit };
  locked: boolean;
}

export function AiUnitPage({ id, si, kind }: { id: string; si: number; kind: UnitKind }) {
  const [data, setData] = useState<Loaded | null | undefined>();
  const [attempt, setAttempt] = useState(0);
  const [end, setEnd] = useState<{ ok: number; total: number; passed: boolean } | undefined>();
  const score = useRef({ ok: 0, total: 0 });
  const deck = `ai:${id}`;

  useEffect(() => {
    (async () => {
      const x = await aiLesson(id);
      if (!x) return setData(null);
      const sections = aiSections(x.lesson);
      const unit = sections[si]?.units.find((u) => u.kind === kind);
      if (!unit) return setData(null);
      const flat = sections.flatMap((s, i) => s.units.map((u) => ({ si: i, unit: u })));
      const at = flat.findIndex((f) => f.unit.id === unit.id);
      const state = roadmap(
        flat.map((f) => f.unit.id),
        new Set(x.row.done ?? []),
      );
      const introduced = new Set([...cards.value.values()].map((c) => c.itemId));
      const pool = { words: x.lesson.words, phrases: x.lesson.phrases, pairs: [] };
      const ex = unitExercises(unit, pool, { seed: Date.now() % 100000, speaking: asr().available() }).filter(
        (e) => e.type !== 'present' || !introduced.has(e.itemId ?? ''),
      );
      score.current = { ok: 0, total: 0 };
      setEnd(undefined);
      setData({ l: x.lesson, unit, ex, next: flat[at + 1], locked: state.get(unit.id) === 'locked' });
    })();
  }, [id, si, kind, attempt]);

  const back = () => go(`/dojo/ia/${id}`);
  if (data === undefined) return <p class="muted">{t('common.loading')}</p>;
  if (data === null || data.locked)
    return (
      <div class="center stack" style={{ paddingTop: 40 }}>
        <p>{data === null ? t('ai.notFound') : t('unit.locked')}</p>
        <button class="btn" onClick={back}>
          {t('common.back')}
        </button>
      </div>
    );

  const finish = async () => {
    const { ok, total } = score.current;
    const passed = unitPassed(total - ok, total);
    if (passed) await markAiUnit(id, data.unit.id);
    await refresh();
    setEnd({ ok, total, passed });
  };

  if (end) {
    const lessonTitle = data.l.lessons.find((x) => x.id === data.unit.lesson)?.title;
    return (
      <div class="center stack" style={{ paddingTop: 32 }}>
        <Yolk value={end.total ? end.ok / end.total : 1} size={120} />
        <h1>{end.passed ? t('unit.passed') : t('common.almost')}</h1>
        <p class="muted">
          {g(data.l.title)} · {lessonTitle ? g(lessonTitle) : ''} · {t(`unit.${data.unit.kind}` as Key)}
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
            <a class="btn yolk" href={`#/dojo/ia/${id}/play/${data.next.si}/${data.next.unit.kind}`}>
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
          if (ex.itemId) await introduce(ex.itemId, deck);
          return;
        }
        score.current = { ok: score.current.ok + (r.correct ? 1 : 0), total: score.current.total + 1 };
        await recordOutcome({
          itemId: ex.itemId,
          facet: ex.facet,
          exerciseType: ex.type,
          skill: ex.skill,
          deck,
          score: r.score,
          detail: r.detail,
          outcome: { correct: r.correct, attempts: r.attempts, hints: r.hints, ms: r.ms },
        });
      }}
    />
  );
}
