/**
 * Práctica del grupo con palabras: falta el grafo (elegir o dibujar), leer la palabra, decirla en
 * voz alta u oírla y reconocerla. Una pista por pregunta y explicación si fallas.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { GroupEx } from '../../core/groups/index.ts';
import { bestMatch, verdict } from '../../core/speech-eval/index.ts';
import { rng, shuffle } from '../../core/exercises/index.ts';
import type { Stroke } from '../../core/content/schema.ts';
import { asr } from '../../engines/asr/index.ts';
import { read, warmUp } from '../../engines/jp/client.ts';
import { speak } from '../../engines/tts/index.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { Speaker } from '../shared/Speaker.tsx';
import { DrawCheck } from './DrawCheck.tsx';
import { sayChar } from './GraphExplain.tsx';

export interface GxResult {
  correct: boolean;
  attempts: number;
  hints: number;
  ms: number;
}

function Options({
  items,
  answer,
  off,
  onPick,
  big,
}: {
  items: string[];
  answer: number;
  off: number[];
  onPick: (i: number) => void;
  big?: boolean;
}) {
  const [picked, setPicked] = useState<number | undefined>();
  return (
    <div class="options" style={big ? { gridTemplateColumns: 'repeat(2, 1fr)' } : undefined}>
      {items.map((o, i) => (
        <button
          type="button"
          key={i}
          class="option hand"
          style={big ? { fontSize: '2rem', textAlign: 'center' } : undefined}
          disabled={picked !== undefined}
          data-state={
            picked === undefined
              ? off.includes(i)
                ? 'off'
                : undefined
              : i === answer
                ? 'right'
                : i === picked
                  ? 'wrong'
                  : undefined
          }
          onClick={() => {
            setPicked(i);
            onPick(i);
          }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Blank({ before, after }: { before: string; after: string }) {
  return (
    <div class="big-ja hand center">
      {before}
      <span style={{ display: 'inline-block', minWidth: '1.1em', borderBottom: '3px solid var(--yolk)' }}>{'　'}</span>
      {after}
    </div>
  );
}

function GxBody({
  ex,
  strokes,
  onFinish,
  hint,
}: {
  ex: GroupEx;
  strokes: Stroke[];
  onFinish: (correct: boolean, attempts: number) => void;
  hint: boolean;
}) {
  const off = (n: number, answer: number) =>
    hint
      ? shuffle(
          Array.from({ length: n }, (_, i) => i).filter((i) => i !== answer),
          rng(n * 31 + answer),
        ).slice(0, Math.max(1, n - 2))
      : [];
  const [speakRes, setSpeakRes] = useState<{ score: number; heard: string } | undefined>();
  const [listening, setListening] = useState(false);
  const tries = useRef(0);
  useEffect(() => {
    if (ex.type === 'G_SPEAK') void warmUp().catch(() => {});
  }, [ex]);

  switch (ex.type) {
    case 'G_MISSING':
      return (
        <>
          <Blank before={ex.before} after={ex.after} />
          <div class="center muted">{g(ex.word.gloss)}</div>
          <div class="row" style={{ justifyContent: 'center' }}>
            <Speaker text={ex.word.kana} auto />
          </div>
          <Options
            items={ex.options}
            answer={ex.answer}
            off={off(ex.options.length, ex.answer)}
            big
            onPick={(i) => onFinish(i === ex.answer, 1)}
          />
        </>
      );
    case 'G_WRITE':
      return (
        <>
          {ex.word ? (
            <>
              <Blank before={ex.before} after={ex.after} />
              <div class="center muted">{g(ex.word.gloss)}</div>
            </>
          ) : null}
          <div class="row" style={{ justifyContent: 'center' }}>
            <Speaker text={ex.word ? ex.word.kana : sayChar(ex.char)} auto />
          </div>
          <DrawCheck
            strokes={strokes}
            guide={hint}
            onResult={(r, n) => {
              if (r.passed) onFinish(true, n);
              else if (n >= 3) onFinish(false, n);
            }}
          />
        </>
      );
    case 'G_READ':
      return (
        <>
          <div class="big-ja hand center">
            {[...ex.word.w].map((c, i) => (
              <span key={i} style={c === ex.char ? { color: 'var(--yolk-ink)' } : undefined}>
                {c}
              </span>
            ))}
          </div>
          <Options
            items={ex.options}
            answer={ex.answer}
            off={off(ex.options.length, ex.answer)}
            onPick={(i) => onFinish(i === ex.answer, 1)}
          />
        </>
      );
    case 'G_LISTEN':
      return (
        <>
          <div class="row" style={{ justifyContent: 'center' }}>
            <Speaker text={ex.word.kana} auto />
          </div>
          <Options
            items={ex.options.map((o) => o.w)}
            answer={ex.answer}
            off={off(ex.options.length, ex.answer)}
            onPick={(i) => onFinish(i === ex.answer, 1)}
          />
        </>
      );
    case 'G_SPEAK': {
      const listen = async () => {
        setListening(true);
        try {
          const r = await asr().recognizeOnce({ maxAlternatives: 5 });
          const heard = await Promise.all(r.alternatives.map((a) => read(a)));
          const m = bestMatch(heard.length ? heard : [''], [await read(ex.word.kana)]);
          tries.current++;
          setSpeakRes({ score: m.score, heard: r.alternatives[0] ?? '' });
          const v = verdict(m.score, 1);
          if (v === 'correct' || tries.current >= 3) onFinish(v === 'correct', tries.current);
        } catch {
          /* sin permiso o sin voz: se puede reintentar */
        } finally {
          setListening(false);
        }
      };
      return (
        <>
          <div class="big-ja hand center">{ex.word.w}</div>
          {hint && <div class="center muted">{ex.word.romaji}</div>}
          <button
            type="button"
            class={`mic ${listening ? 'on' : ''}`}
            onClick={listen}
            disabled={listening}
            aria-label={t('speak.tap')}
          >
            🎙️
          </button>
          <p class="center small muted">{listening ? t('speak.listening') : t('speak.tap')}</p>
          {speakRes && (
            <p class={`feedback ${speakRes.score >= 0.85 ? 'ok' : 'mid'} center`}>
              {t('speak.heard')}: <span class="ja">{speakRes.heard || '—'}</span> · {Math.round(speakRes.score * 100)} %
            </p>
          )}
        </>
      );
    }
  }
}

export function GroupPractice({
  exercises,
  strokesOf,
  onResult,
  onEnd,
  onExit,
}: {
  exercises: GroupEx[];
  strokesOf: (c: string) => Stroke[];
  onResult: (ex: GroupEx, r: GxResult) => Promise<void> | void;
  onEnd: () => void;
  onExit: () => void;
}) {
  const [i, setI] = useState(0);
  const [hint, setHint] = useState(false);
  const [res, setRes] = useState<GxResult | undefined>();
  const t0 = useRef(performance.now());
  const ex = exercises[i];
  useEffect(() => {
    t0.current = performance.now();
    setHint(false);
    setRes(undefined);
  }, [i]);
  if (!ex) return null;

  const finish = (correct: boolean, attempts: number) => {
    if (res) return;
    setRes({ correct, attempts, hints: hint ? 1 : 0, ms: Math.round(performance.now() - t0.current) });
  };
  const next = async () => {
    if (!res) return;
    await onResult(ex, res);
    if (i + 1 >= exercises.length) onEnd();
    else setI(i + 1);
  };
  const promptKey = (ex.type === 'G_WRITE' && !ex.word ? 'gx.G_WRITE.alone' : `gx.${ex.type}`) as Key;

  return (
    <div class="player">
      <div class="top">
        <button class="icon-btn" onClick={onExit} aria-label={t('common.close')}>
          ✕
        </button>
        <div class="bar" role="progressbar" aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={i}>
          <i style={{ width: `${(i / exercises.length) * 100}%` }} />
        </div>
        <span class="small muted">
          {i + 1}/{exercises.length}
        </span>
      </div>
      <div class="prompt">{t(promptKey)}</div>
      <GxBody key={i} ex={ex} strokes={strokesOf(ex.char)} onFinish={finish} hint={hint} />
      {!res && (
        <div class="hint-row">
          {!hint ? (
            <button
              type="button"
              class="btn ghost small"
              onClick={() => {
                setHint(true);
                const say = 'word' in ex && ex.word ? ex.word.kana : sayChar(ex.char);
                if (ex.type !== 'G_READ') void speak(say, 0.6);
              }}
            >
              💡 {t('common.hint')}
            </button>
          ) : (
            <span class="hint-box">{t('common.hintUsed')}</span>
          )}
          {ex.type === 'G_WRITE' && (
            <button type="button" class="btn ghost small" onClick={() => finish(false, 3)}>
              {t('gx.showSolution')}
            </button>
          )}
        </div>
      )}
      {res && (
        <>
          {!res.correct && (
            <div class="why" role="status">
              {'word' in ex && ex.word && (
                <p>{t('gx.why', { w: ex.word.w, romaji: ex.word.romaji, gloss: g(ex.word.gloss) })}</p>
              )}
              <p>
                {t('gx.whyChar', { char: ex.char })}{' '}
                <span class="hand" style={{ fontSize: '2rem' }}>
                  {ex.char}
                </span>
              </p>
            </div>
          )}
          <div class="footer-actions">
            <div class={`feedback ${res.correct ? 'ok' : 'bad'}`} style={{ flex: 2, margin: 0 }} role="status">
              {res.correct ? t('common.correct') : t('common.wrong')}
              {res.hints > 0 && <span class="small muted"> · {t('common.hintUsed')}</span>}
            </div>
            <button class="btn yolk" autoFocus onClick={next}>
              {t('common.continue')}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
