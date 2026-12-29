/**
 * Pinta un ejercicio y devuelve su resultado. Una pista por pregunta y, si fallas, la explicación
 * de por qué. La corrección, las pistas y las explicaciones vienen de src/core.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import * as wanakana from 'wanakana';
import type { Exercise } from '../../core/exercises/index.ts';
import { explain, hintFor, type Explanation, type Given, type Hint, type Var } from '../../core/exercises/feedback.ts';
import type { Gloss, Particle } from '../../core/content/schema.ts';
import {
  alignMoras,
  bestMatch,
  normalizeKana,
  tipsFor,
  toMoras,
  verdict,
  type DiffOp,
} from '../../core/speech-eval/index.ts';
import { charScore } from '../../core/stroke/index.ts';
import { formatYen } from '../../core/jp/kana.ts';
import { asr } from '../../engines/asr/index.ts';
import { read, warmUp } from '../../engines/jp/client.ts';
import { startRecording } from '../../engines/asr/recorder.ts';
import { speak } from '../../engines/tts/index.ts';
import { g, lang, t, type Key } from '../../i18n/index.ts';
import { profile } from '../../app/store.ts';
import { loadParticles } from '../../app/data.ts';
import { Ruby, WordRuby } from '../shared/Ruby.tsx';
import { Speaker } from '../shared/Speaker.tsx';
import { TracePad } from '../fude/TracePad.tsx';
import { ReviewCtx, useReview, type Reviewed } from '../shared/review.ts';

export interface ExResult {
  correct: boolean;
  attempts: number;
  hints: number;
  ms: number;
  score: number;
  detail?: unknown;
  /** lo que respondió (para revisarlo después en solo lectura, KG-10) */
  given?: Given;
  why?: Explanation;
}

type Fin = (r: Omit<ExResult, 'ms' | 'hints'> & { given?: Given }) => void;

const particles = signal<Map<string, Particle>>(new Map());
void loadParticles()
  .then((ps) => (particles.value = new Map(ps.map((p) => [p.p, p]))))
  .catch(() => {});

const fmt = (v: Var): string => (typeof v === 'object' ? g(v as Gloss) : String(v));

function Choice({
  options,
  answer,
  render,
  onFinish,
  off,
  ja = false,
}: {
  options: unknown[];
  answer: number;
  render: (o: unknown) => preact.ComponentChildren;
  onFinish: Fin;
  off: number[];
  ja?: boolean;
}) {
  const rv = useReview();
  const [picked, setPicked] = useState<number | undefined>(() => {
    if (!rv) return undefined;
    const i = typeof rv.given === 'number' ? rv.given : options.indexOf(rv.given);
    return i >= 0 ? i : undefined;
  });
  return (
    <div class="options">
      {options.map((o, i) => (
        <button
          type="button"
          key={i}
          class={`option ${ja ? 'ja' : ''}`}
          disabled={picked !== undefined || !!rv}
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
            onFinish({ correct: i === answer, attempts: 1, score: i === answer ? 1 : 0, given: i });
          }}
        >
          {render(o)}
        </button>
      ))}
    </div>
  );
}

const glossR = (o: unknown) => g(o as Gloss);

function KanaInput({
  onSubmit,
  placeholder,
  value,
}: {
  onSubmit: (v: string) => void;
  placeholder?: string;
  /** revisión (KG-10): lo que escribió, sin poder cambiarlo */
  value?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const readOnly = value !== undefined;
  useEffect(() => {
    const el = ref.current;
    if (!el || readOnly) return;
    wanakana.bind(el, { IMEMode: true });
    el.focus();
    return () => wanakana.unbind(el);
  }, []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(wanakana.toKana(ref.current?.value ?? ''));
      }}
    >
      <input
        ref={ref}
        class="input"
        lang="ja"
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        readOnly={readOnly}
      />
      {!readOnly && (
        <button class="btn block" style={{ marginTop: 12 }}>
          {t('common.check')}
        </button>
      )}
    </form>
  );
}

export function Diff({ diff }: { diff: DiffOp[] }) {
  return (
    <div class="ja" aria-label="diff">
      {diff.map((d, i) =>
        d.op === 'ok' ? (
          <span key={i} class="mora ok">
            {d.mora}
          </span>
        ) : d.op === 'sub' ? (
          <span key={i} class="mora sub" title={d.got}>
            {d.mora}
          </span>
        ) : d.op === 'del' ? (
          <span key={i} class="mora del">
            {d.mora}
          </span>
        ) : (
          <span key={i} class="mora ins">
            {d.got}
          </span>
        ),
      )}
    </div>
  );
}

function SpeakEx({
  ex,
  onFinish,
  hinted,
}: {
  ex: Extract<Exercise, { type: 'S1' | 'S2' }>;
  onFinish: Fin;
  hinted: boolean;
}) {
  const engine = asr();
  const [state, setState] = useState<'idle' | 'listening'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [res, setRes] = useState<
    { score: number; heard: string; diff: DiffOp[]; v: ReturnType<typeof verdict> } | undefined
  >();
  const [mine, setMine] = useState<string | undefined>();
  const [err, setErr] = useState<string | undefined>();
  const finished = useRef(false);
  useEffect(() => void warmUp().catch(() => {}), []);
  const supported = engine.available();
  const android = /Android/i.test(navigator.userAgent);

  const listen = async () => {
    setErr(undefined);
    setState('listening');
    const rec = android ? undefined : await startRecording();
    try {
      const r = await engine.recognizeOnce({ maxAlternatives: 5 });
      setMine(await rec?.stop());
      const heard = await Promise.all(r.alternatives.map((a) => read(a)));
      const targets = await Promise.all(ex.accepted.map((a) => read(a)));
      const m = bestMatch(heard.length ? heard : [''], targets);
      const v = verdict(m.score, ex.star);
      const n = attempts + 1;
      setAttempts(n);
      setRes({ score: m.score, heard: r.alternatives[0] ?? '', diff: m.diff, v });
      setState('idle');
      if (!finished.current && (v === 'correct' || n >= 3)) {
        finished.current = true;
        onFinish({
          correct: v === 'correct',
          attempts: n,
          score: m.score,
          detail: { heard: r.alternatives, diff: m.diff },
        });
      }
    } catch (e) {
      await rec?.stop();
      setState('idle');
      setErr((e as Error).message === 'not-allowed' ? t('speak.noMic') : String((e as Error).message));
    }
  };

  const tips = res ? tipsFor(res.diff, lang.value) : [];
  return (
    <div class="stack">
      <div class="big-ja">
        {ex.type === 'S2' || attempts > 0 || hinted ? (
          <Ruby text={ex.ja} romaji={ex.romaji} />
        ) : (
          <span class="muted">・・・</span>
        )}
      </div>
      <Speaker text={ex.say} auto={ex.type === 'S1'} />
      {!supported ? (
        <div class="feedback mid">
          <p style={{ margin: 0 }}>{t('speak.unsupported')}</p>
          <button
            class="btn small"
            style={{ marginTop: 8 }}
            onClick={() => {
              if (finished.current) return;
              finished.current = true;
              onFinish({ correct: true, attempts: 2, score: 0.85 });
            }}
          >
            {t('speak.selfOk')}
          </button>
        </div>
      ) : (
        <>
          <button
            type="button"
            class={`mic ${state === 'listening' ? 'on' : ''}`}
            onClick={listen}
            disabled={state === 'listening' || finished.current}
            aria-label={t('speak.tap')}
          >
            🎙️
          </button>
          <p class="center small muted">{state === 'listening' ? t('speak.listening') : t('speak.tap')}</p>
        </>
      )}
      {err && <p class="feedback bad">{err}</p>}
      {res && (
        <div class={`feedback ${res.v === 'correct' ? 'ok' : res.v === 'almost' ? 'mid' : 'bad'}`}>
          <div class="small muted">
            {t('speak.heard')}: <span class="ja">{res.heard || '—'}</span> · {Math.round(res.score * 100)} %
          </div>
          <Diff diff={res.diff} />
          {tips.map((tp) => (
            <p key={tp} class="small" style={{ margin: '6px 0 0' }}>
              💡 {t(`tip.${tp}` as Key)}
            </p>
          ))}
          {mine && (
            <div class="row" style={{ marginTop: 8 }}>
              <button class="btn ghost small" onClick={() => void new Audio(mine).play()}>
                ▶ {t('speak.mine')}
              </button>
              <button class="btn ghost small" onClick={() => speak(ex.say)}>
                ▶ {t('speak.native')}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Fichas que eligió (texto) → posiciones en la bandeja, para volver a pintarlas al revisar. */
function tileIndices(tiles: readonly string[], given: unknown): number[] {
  if (!Array.isArray(given)) return [];
  const used = new Set<number>();
  const out: number[] = [];
  for (const g of given) {
    const i = tiles.findIndex((tl, k) => tl === g && !used.has(k));
    if (i < 0) continue;
    used.add(i);
    out.push(i);
  }
  return out;
}

/** Revisión de un ejercicio de habla: la frase y lo que se oyó, sin micrófono. */
function SpeakReview({ ex, detail }: { ex: Extract<Exercise, { type: 'S1' | 'S2' }>; detail: unknown }) {
  const d = detail as { heard?: string[]; diff?: DiffOp[] } | undefined;
  return (
    <div class="stack">
      <div class="big-ja">
        <Ruby text={ex.ja} romaji={ex.romaji} />
      </div>
      <Speaker text={ex.say} />
      {d?.heard && (
        <div class="feedback mid">
          <div class="small muted">
            {t('speak.heard')}: <span class="ja">{d.heard[0] || '—'}</span>
          </div>
          {d.diff && <Diff diff={d.diff} />}
        </div>
      )}
    </div>
  );
}

function ExerciseBody({
  ex,
  onFinish,
  hint,
  exam = false,
}: {
  ex: Exercise;
  onFinish: Fin;
  hint?: Hint;
  exam?: boolean;
}) {
  const rv = useReview();
  const [typed, setTyped] = useState<{ ok: boolean } | undefined>(rv ? { ok: rv.correct } : undefined);
  const [built, setBuilt] = useState<number[]>(() => (rv && ex.type === 'W1' ? tileIndices(ex.tiles, rv.given) : []));
  const wheels = profile.value?.romajiTrainingWheels ?? true;
  const off = hint?.kind === 'eliminate' ? hint.indices : [];

  // pista de fichas: coloca la primera
  useEffect(() => {
    if (hint?.kind === 'firstTile' && ex.type === 'W1' && !built.includes(hint.index))
      setBuilt([hint.index, ...built.filter((i) => i !== hint.index)]);
  }, [hint]);

  switch (ex.type) {
    case 'present': {
      const it = ex.item;
      const isP = 'ja' in it;
      return (
        <div class="stack">
          <span class="pill yolk">{t('ex.present')}</span>
          {'emoji' in it && it.emoji && <div style={{ fontSize: '2.4rem' }}>{it.emoji}</div>}
          <div class="big-ja">
            {isP ? (
              <Ruby text={it.ja} romaji={it.romaji} />
            ) : (
              <WordRuby surface={it.surface} kana={it.kana} romaji={it.romaji} />
            )}
          </div>
          {wheels && !profile.value?.romajiInDojo && (
            <div class="muted small">{it.romaji ?? wanakana.toRomaji(it.kana)}</div>
          )}
          <div style={{ fontSize: '1.15rem' }}>{g(it.gloss)}</div>
          {isP && it.note && <p class="feedback mid small">{g(it.note)}</p>}
          <Speaker text={it.kana} auto />
          {!rv && (
            <button
              class="btn block"
              style={{ marginTop: 18 }}
              onClick={() => onFinish({ correct: true, attempts: 1, score: 1 })}
            >
              {t('common.continue')}
            </button>
          )}
        </div>
      );
    }
    case 'R1':
      return (
        <>
          <div class="big-ja">
            <WordRuby surface={ex.word.surface} kana={ex.word.kana} romaji={ex.word.romaji} />
          </div>
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} off={off} />
        </>
      );
    case 'R2':
      return (
        <>
          <div class="big-ja">
            <Ruby text={ex.phrase.ja} romaji={ex.phrase.romaji} />
          </div>
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} off={off} />
        </>
      );
    case 'L1':
      return (
        <>
          <Speaker text={ex.say} auto />
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} off={off} />
        </>
      );
    case 'KM':
      return (
        <>
          <div class="huge">{ex.kanji.char}</div>
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} off={off} />
        </>
      );
    case 'KW':
      return (
        <>
          <div class="big-ja center" style={{ fontSize: '2.6rem' }}>
            {ex.word}
          </div>
          <Choice
            options={ex.options}
            answer={ex.answer}
            render={(o) => String(o)}
            off={off}
            onFinish={(r) => {
              void speak(ex.options[ex.answer]!);
              onFinish(r);
            }}
          />
        </>
      );
    case 'KR':
      return (
        <>
          <div class="huge">{ex.kana.char}</div>
          <Choice
            options={ex.options}
            answer={ex.answer}
            render={(o) => String(o)}
            off={off}
            onFinish={(r) => {
              void speak(ex.kana.char);
              onFinish(r);
            }}
          />
        </>
      );
    case 'L2':
      return (
        <>
          <Speaker text={ex.say} auto />
          <Choice
            options={['a', 'b']}
            answer={ex.answer === 'a' ? 0 : 1}
            ja
            off={off}
            render={(o) => (
              <span>
                {ex.pair[o as 'a' | 'b']}{' '}
                <span class="muted small">{g(o === 'a' ? ex.pair.glossA : ex.pair.glossB)}</span>
              </span>
            )}
            onFinish={onFinish}
          />
        </>
      );
    case 'W5':
      return (
        <>
          <div class="big-ja">
            {ex.before}
            <span style={{ borderBottom: '2px solid var(--yolk)', padding: '0 0.6em' }}>{'　'}</span>
            {ex.after}
          </div>
          <div class="muted">{g(ex.gloss)}</div>
          <Choice
            options={ex.options}
            answer={ex.options.indexOf(ex.answer)}
            render={(o) => String(o)}
            off={off}
            onFinish={(r) => onFinish({ ...r, given: ex.options[r.given as number] })}
            ja
          />
        </>
      );
    case 'W1': {
      const answer = built.map((i) => ex.tiles[i]!);
      const check = () => {
        const ok = answer.join('') === ex.answer.join('');
        setTyped({ ok });
        onFinish({ correct: ok, attempts: 1, score: ok ? 1 : 0, given: answer });
      };
      return (
        <>
          <div style={{ fontSize: '1.1rem' }}>{g(ex.gloss)}</div>
          <div class="answer-line">
            {built.map((i, k) => (
              <button
                type="button"
                key={k}
                class="tile"
                disabled={!!typed}
                onClick={() => setBuilt(built.filter((_, j) => j !== k))}
              >
                {ex.tiles[i]}
              </button>
            ))}
          </div>
          <div class="tiles">
            {ex.tiles.map((tl, i) => (
              <button
                type="button"
                key={i}
                class={`tile ${built.includes(i) ? 'used' : ''}`}
                disabled={!!typed}
                onClick={() => setBuilt([...built, i])}
              >
                {tl}
              </button>
            ))}
          </div>
          {!typed && (
            <button class="btn block" style={{ marginTop: 16 }} disabled={!built.length} onClick={check}>
              {t('common.check')}
            </button>
          )}
        </>
      );
    }
    case 'W2':
    case 'W3': {
      const submit = (v: string) => {
        if (typed) return;
        const got = normalizeKana(v);
        let best = 0;
        for (const a of ex.accepted) {
          const tm = toMoras(normalizeKana(a));
          const { dist } = alignMoras(tm, toMoras(got));
          best = Math.max(best, tm.length ? Math.max(0, 1 - dist / tm.length) : 0);
        }
        const ok = ex.type === 'W2' ? best === 1 : best >= 0.85;
        setTyped({ ok });
        onFinish({ correct: ok, attempts: 1, score: best, detail: { typed: v }, given: v });
      };
      return (
        <>
          {ex.type === 'W2' ? <div style={{ fontSize: '1.2rem' }}>{g(ex.gloss)}</div> : <Speaker text={ex.say} auto />}
          <p class="small muted">{t('ex.W2.help')}</p>
          <KanaInput
            onSubmit={submit}
            placeholder={ex.type === 'W2' ? 'ひらがな' : '…'}
            value={rv ? String(rv.given ?? '') : undefined}
          />
        </>
      );
    }
    case 'L5':
      return (
        <>
          <Speaker text={ex.say} auto />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typed) return;
              const v = Number(
                ((e.currentTarget as HTMLFormElement).elements.namedItem('n') as HTMLInputElement).value.replace(
                  /[^0-9]/g,
                  '',
                ),
              );
              const ok = v === ex.answer;
              setTyped({ ok });
              onFinish({ correct: ok, attempts: 1, score: ok ? 1 : 0, given: String(v) });
            }}
          >
            <div class="row">
              <input
                name="n"
                class="input"
                inputMode="numeric"
                autoFocus={!rv}
                readOnly={!!rv}
                value={rv ? String(rv.given ?? '') : undefined}
                style={{ flex: 1 }}
                aria-label={t('ex.L5')}
              />
              <span class="ja" style={{ fontSize: '1.4rem' }}>
                円
              </span>
            </div>
            {!typed && (
              <button class="btn block" style={{ marginTop: 12 }}>
                {t('common.check')}
              </button>
            )}
          </form>
          {typed && <p class={`feedback ${typed.ok ? 'ok' : 'bad'} ja`}>{formatYen(ex.answer)}</p>}
        </>
      );
    case 'S1':
    case 'S2':
      return rv ? (
        <SpeakReview ex={ex} detail={rv.detail} />
      ) : (
        <SpeakEx ex={ex} onFinish={onFinish} hinted={hint?.kind === 'text'} />
      );
    case 'TRACE':
      if (rv)
        return (
          <div class="center stack">
            <div class="huge">{ex.char}</div>
            <Speaker text={ex.char} slow={false} />
          </div>
        );
      return (
        <>
          <div class="center" style={{ fontSize: '1.2rem', marginBottom: 8 }}>
            {typeof ex.prompt === 'string' ? (
              <span class="row" style={{ justifyContent: 'center' }}>
                {(wheels || ex.reveal) && <span class="pill yolk">{ex.prompt}</span>}
                <Speaker text={ex.char} slow={false} auto />
              </span>
            ) : (
              <b>{g(ex.prompt)}</b>
            )}
            {ex.word && (
              <div class="ja" style={{ marginTop: 6 }}>
                {ex.word.before}
                <span class="blank">＿</span>
                {ex.word.after}
                <span class="muted small">（{ex.word.kana}）</span>
              </div>
            )}
          </div>
          <TracePad
            strokes={ex.strokes}
            guide="none"
            mode="free"
            maxHints={exam ? 0 : 1}
            onDone={(r) => {
              const s = charScore(r.firstTryOk, r.total);
              onFinish({
                correct: s >= 0.6,
                attempts: s === 1 ? 1 : 2,
                score: s,
                detail: { errors: r.errors.map((e) => e.kind), hints: r.hints },
              });
            }}
          />
        </>
      );
  }
}

function Why({ e }: { e: Explanation }) {
  return (
    <div class="why" role="status">
      {e.lines.map((l, i) => (
        <p key={i}>{t(l.key as Key, Object.fromEntries(Object.entries(l.vars ?? {}).map(([k, v]) => [k, fmt(v)])))}</p>
      ))}
      {e.diff && e.diff.some((d) => d.op !== 'ok') && <Diff diff={e.diff} />}
      {e.tips?.map((tp) => (
        <p key={tp} class="small">
          💡 {t(`tip.${tp}` as Key)}
        </p>
      ))}
    </div>
  );
}

export function ExerciseView({
  ex,
  onDone,
  exam = false,
  review,
}: {
  ex: Exercise;
  onDone: (r: ExResult) => void;
  /** examen: sin pistas */
  exam?: boolean;
  /** paso ya respondido que se revisa en solo lectura (KG-10) */
  review?: ExResult;
}) {
  const t0 = useRef(performance.now());
  const [result, setResult] = useState<ExResult | undefined>(review);
  const [hint, setHint] = useState<Hint | undefined>();
  useEffect(() => {
    t0.current = performance.now();
    setResult(review);
    setHint(undefined);
  }, [ex]);
  const available =
    review || exam || ex.type === 'present' || ex.type === 'TRACE' ? undefined : hintFor(ex, Math.round(t0.current));
  const reviewed: Reviewed | undefined = review && {
    correct: review.correct,
    given: review.given,
    detail: review.detail,
  };

  const finish: Fin = ({ given, ...r }) => {
    const hints = ex.type === 'TRACE' ? (((r.detail as { hints?: number })?.hints ?? 0) as number) : hint ? 1 : 0;
    const full = { ...r, hints, ms: Math.round(performance.now() - t0.current) };
    if (ex.type === 'present') return onDone(full);
    const why = r.correct ? undefined : explain(ex, given ?? '', { particles: particles.value, native: lang.value });
    setResult({ ...full, why, given });
  };

  const useHint = () => {
    if (!available || hint) return;
    setHint(available);
    if (available.kind === 'slow' || (available.kind === 'text' && available.slow)) {
      const say = 'say' in ex ? ex.say : undefined;
      if (say) void speak(say, 0.6);
    }
  };

  return (
    <div class="stack" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {ex.type !== 'present' && <div class="prompt">{t(`ex.${ex.type}` as Key)}</div>}
      <ReviewCtx.Provider value={reviewed}>
        <ExerciseBody ex={ex} onFinish={finish} hint={hint} exam={exam} />
      </ReviewCtx.Provider>
      {available && !result && (
        <div class="hint-row">
          {!hint ? (
            <button type="button" class="btn ghost small" onClick={useHint}>
              💡 {t('common.hint')}
            </button>
          ) : (
            <span class="hint-box">
              {hint.kind === 'text'
                ? hint.text
                : hint.kind === 'slow'
                  ? t('hint.slow')
                  : hint.kind === 'firstTile'
                    ? t('hint.firstTile')
                    : t('common.hintUsed')}
            </span>
          )}
        </div>
      )}
      {result?.why && <Why e={result.why} />}
      {result && ex.type !== 'present' && (
        <div class="footer-actions">
          <div class={`feedback ${result.correct ? 'ok' : 'bad'}`} style={{ flex: 2, margin: 0 }} role="status">
            {result.correct ? t('common.correct') : t('common.wrong')}
            {result.hints > 0 && <span class="small muted"> · {t('common.hintUsed')}</span>}
          </div>
          {!review && (
            <button class="btn yolk" autoFocus onClick={() => onDone(result)}>
              {t('common.continue')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
