/**
 * Tema a medida (KG-09, tipo 3): el alumno describe una situación y la IA prepara una lección
 * (vocabulario, frases, diálogo y consejos) que se practica con las unidades normales de Dōjō.
 */
import { useEffect, useState } from 'preact/hooks';
import { cleanTopic, aiSections } from '../../core/ai/lesson.ts';
import { roadmap } from '../../core/units/index.ts';
import { AI_DAILY_LIMIT, AI_LEVELS, AI_TOPIC_MAX, AI_TOPIC_MIN, type AiLevel } from '../../core/ai/schema.ts';
import type { AiLessonRow } from '../../db/index.ts';
import { aiLessons, aiPending, aiRemaining, createAiLesson, isAiLesson, type AiError } from '../../app/ai.ts';
import { cloudUser, signInWithGoogle } from '../../app/cloud.ts';
import { profile } from '../../app/store.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';

const SUGGESTIONS = [1, 2, 3, 4, 5, 6] as const;
const STEPS = 4;

function progressOf(row: AiLessonRow): number {
  if (!isAiLesson(row.lesson)) return 0;
  const all = aiSections(row.lesson).flatMap((s) => s.units);
  return all.length ? (row.done ?? []).filter((d) => all.some((u) => u.id === d)).length / all.length : 0;
}

function nextUnitLabel(row: AiLessonRow): string {
  if (!isAiLesson(row.lesson)) return '';
  const sections = aiSections(row.lesson);
  const all = sections.flatMap((s) => s.units);
  const state = roadmap(
    all.map((u) => u.id),
    new Set(row.done ?? []),
  );
  const done = all.filter((u) => state.get(u.id) === 'done').length;
  return done === all.length ? t('ai.list.done') : t('unit.progress', { n: done, total: all.length });
}

export function AiHome() {
  const [rows, setRows] = useState<AiLessonRow[] | undefined>();
  const [topic, setTopic] = useState('');
  const [level, setLevel] = useState<AiLevel>(profile.value?.jlpt?.placement === 'aboveN5' ? 'N4' : 'N5');
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<AiError | undefined>();
  const [left, setLeft] = useState<number | undefined>();
  const user = cloudUser.value;
  const pending = aiPending.value;

  useEffect(() => {
    void aiLessons().then(setRows);
    void aiRemaining().then(setLeft);
  }, [user?.id, pending]);

  useEffect(() => {
    if (!pending) return;
    setStep(0);
    const id = setInterval(() => setStep((s) => Math.min(STEPS - 1, s + 1)), 9000);
    return () => clearInterval(id);
  }, [pending]);

  const clean = cleanTopic(topic, AI_TOPIC_MIN, AI_TOPIC_MAX);
  const submit = async (e: Event) => {
    e.preventDefault();
    if (!clean || pending) return;
    setErr(undefined);
    const r = await createAiLesson(clean, level);
    if (r.ok) {
      setTopic('');
      if (r.remaining !== undefined) setLeft(r.remaining);
      // solo se abre la lección si el alumno sigue en esta pantalla
      if (location.hash === '#/dojo/ia') go(`/dojo/ia/${r.id}`);
    } else {
      setErr(r.error);
      if (r.error === 'limit') setLeft(0);
    }
  };

  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => go('/dojo')}>
        ← {t('nav.dojo')}
      </button>
      <div>
        <h1 style={{ marginBottom: 4 }}>✨ {t('mode.ai.title')}</h1>
        <p class="muted" style={{ margin: 0 }}>
          {t('ai.intro')}
        </p>
      </div>

      {!user ? (
        <div class="card stack">
          <h3 style={{ margin: 0 }}>{t('ai.login.title')}</h3>
          <p class="muted" style={{ margin: 0 }}>
            {t('ai.login.text')}
          </p>
          <button class="btn yolk" onClick={() => void signInWithGoogle()}>
            {t('ai.login.cta')}
          </button>
        </div>
      ) : (
        <form class="card stack" onSubmit={submit}>
          <label class="stack" style={{ gap: 6 }}>
            <span style={{ fontWeight: 600 }}>{t('ai.topic.label')}</span>
            <textarea
              class="ai-topic"
              rows={3}
              maxLength={AI_TOPIC_MAX}
              placeholder={t('ai.topic.placeholder')}
              value={topic}
              disabled={!!pending}
              onInput={(e) => setTopic((e.target as HTMLTextAreaElement).value)}
            />
          </label>
          {!topic && !pending && (
            <div class="row wrap" style={{ gap: 6 }}>
              {SUGGESTIONS.map((n) => (
                <button type="button" key={n} class="opt-chip" onClick={() => setTopic(t(`ai.sugg.${n}` as Key))}>
                  {t(`ai.sugg.${n}` as Key)}
                </button>
              ))}
            </div>
          )}
          <div class="stack" style={{ gap: 6 }}>
            <span class="small muted">{t('ai.level.label')}</span>
            <div class="row wrap" role="radiogroup" style={{ gap: 6 }}>
              {AI_LEVELS.map((l) => (
                <button
                  type="button"
                  key={l}
                  role="radio"
                  aria-checked={level === l}
                  class={`opt-chip ${level === l ? 'on' : ''}`}
                  disabled={!!pending}
                  onClick={() => setLevel(l)}
                >
                  {l} · {t(`ai.level.${l}` as Key)}
                </button>
              ))}
            </div>
          </div>
          {pending ? (
            <div class="ai-pending" role="status" aria-live="polite">
              <span class="spinner" aria-hidden="true" />
              <span style={{ flex: 1 }}>
                <span style={{ fontWeight: 600 }}>{t(`ai.step.${step + 1}` as Key)}</span>
                <span class="small muted" style={{ display: 'block' }}>
                  {t('ai.pending.note')}
                </span>
              </span>
            </div>
          ) : (
            <button class="btn yolk" type="submit" disabled={!clean || left === 0}>
              {t('ai.create')}
            </button>
          )}
          {left !== undefined && !pending && (
            <p class="small muted" style={{ margin: 0, textAlign: 'center' }}>
              {left === 0 ? t('ai.left.none') : t('ai.left', { n: left, total: AI_DAILY_LIMIT })}
            </p>
          )}
          {err && (
            <p class="feedback bad" role="alert" style={{ margin: 0 }}>
              {t(`ai.err.${err}` as Key, { n: AI_DAILY_LIMIT })}
            </p>
          )}
        </form>
      )}

      <h2 style={{ marginBottom: 0 }}>{t('ai.list.title')}</h2>
      {rows === undefined ? (
        <p class="muted">{t('common.loading')}</p>
      ) : rows.length === 0 ? (
        <p class="muted">{t(user ? 'ai.list.empty' : 'ai.list.emptyOut')}</p>
      ) : (
        <div class="list">
          {rows.map((row) => {
            const l = isAiLesson(row.lesson) ? row.lesson : undefined;
            if (!l) return null;
            return (
              <a key={row.id} class="card row ai-item" href={`#/dojo/ia/${row.id}`}>
                <Yolk value={progressOf(row)} size={44} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 600, display: 'block' }}>
                    {l.words[0]?.emoji ?? '✨'} {g(l.title)}
                  </span>
                  <span class="small muted ellipsis" style={{ display: 'block' }}>
                    {row.topic}
                  </span>
                  <span class="small muted">
                    {l.level} · {nextUnitLabel(row)}
                  </span>
                </span>
                <span aria-hidden="true">›</span>
              </a>
            );
          })}
        </div>
      )}
      <p class="small muted">{t('ai.disclaimer')}</p>
    </div>
  );
}
