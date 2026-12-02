/** Examen de kana (PLAN §5.3, §5.5): 10 de lectura + 10 de escritura; desactiva el rōmaji al aprobar. */
import { useEffect, useState } from 'preact/hooks';
import { exerciseForCard, rng, shuffle, type Exercise } from '../../core/exercises/index.ts';
import { loadKana } from '../../app/data.ts';
import { recordOutcome } from '../../app/learn.ts';
import { profile, saveProfile } from '../../app/store.ts';
import { t } from '../../i18n/index.ts';
import { Player } from '../dojo/Player.tsx';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';
import { kanaExamVerdict, COOLDOWN_MS } from '../../core/exams/index.ts';

export function KanaExam() {
  const [ex, setEx] = useState<Exercise[] | undefined>();
  const [started, setStarted] = useState(false);
  const [res, setRes] = useState<{ read: number[]; write: number[] }>({ read: [], write: [] });
  const [end, setEnd] = useState<ReturnType<typeof kanaExamVerdict> | undefined>();
  const p = profile.value;
  useEffect(() => {
    (async () => {
      const kana = await loadKana();
      const r = rng(Date.now() % 1e6);
      const pick = shuffle(kana, r).slice(0, 20);
      const ctx = {
        kana: new Map(kana.map((k) => [k.id, k])),
        kanji: new Map(),
        pool: { words: [], phrases: [], pairs: [] },
        speaking: false,
        seed: 1,
      };
      setEx(
        pick
          .map((k, i) => exerciseForCard(k.id, i % 2 ? 'write' : 'read', { ...ctx, seed: i + 1 })!)
          .map((e) => (e.type === 'TRACE' ? { ...e, prompt: e.char } : e)),
      );
    })();
  }, []);

  const lockedUntil = (p?.kanaExamLastFail ?? 0) + COOLDOWN_MS;
  if (end)
    return (
      <div class="center stack" style={{ paddingTop: 30 }}>
        <Yolk value={(end.read + end.write) / 2} size={120} />
        <h1>{end.passed ? t('exam.passed') : t('exam.failed')}</h1>
        <p>{t('exam.byskill', { r: Math.round(end.read * 100), w: Math.round(end.write * 100) })}</p>
        {end.passed && <p class="feedback ok">{t('exam.kana.romajiOff')}</p>}
        <button class="btn yolk" onClick={() => go('/fude')}>
          {t('common.continue')}
        </button>
      </div>
    );
  if (!started)
    return (
      <div class="stack">
        <h1>{t('exam.kana.title')}</h1>
        <p>{t('exam.kana.intro')}</p>
        {Date.now() < lockedUntil ? (
          <p class="feedback mid">{t('exam.cooldown', { d: new Date(lockedUntil).toLocaleString() })}</p>
        ) : (
          <button class="btn yolk" disabled={!ex} onClick={() => setStarted(true)}>
            {t('common.start')}
          </button>
        )}
      </div>
    );
  return (
    <Player
      exercises={ex!}
      onExit={() => go('/fude')}
      onResult={async (e, r) => {
        await recordOutcome({
          itemId: e.itemId,
          facet: e.facet,
          exerciseType: e.type,
          skill: e.skill,
          deck: 'kana',
          score: r.score,
          outcome: { correct: r.correct, attempts: r.attempts, hints: r.hints, ms: r.ms },
        });
        setRes((s) =>
          e.type === 'TRACE'
            ? { ...s, write: [...s.write, r.correct ? 1 : 0] }
            : { ...s, read: [...s.read, r.correct ? 1 : 0] },
        );
      }}
      onEnd={async () => {
        const v = kanaExamVerdict(res.read, res.write);
        setEnd(v);
        if (v.passed) await saveProfile({ kanaExamPassed: true, romajiTrainingWheels: false });
        else await saveProfile({ kanaExamLastFail: Date.now() });
      }}
    />
  );
}
