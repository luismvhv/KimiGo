/** Pinta un ejercicio y devuelve su resultado. La corrección se apoya en src/core. */
import { useEffect, useRef, useState } from 'preact/hooks';
import * as wanakana from 'wanakana';
import type { Exercise } from '../../core/exercises/index.ts';
import type { Gloss } from '../../core/content/schema.ts';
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
import { Ruby, WordRuby } from '../shared/Ruby.tsx';
import { Speaker } from '../shared/Speaker.tsx';
import { TracePad } from '../fude/TracePad.tsx';

export interface ExResult {
  correct: boolean;
  attempts: number;
  hints: number;
  ms: number;
  score: number;
  detail?: unknown;
}

type Fin = (r: Omit<ExResult, 'ms'>) => void;

function Choice({
  options,
  answer,
  render,
  onFinish,
  ja = false,
}: {
  options: unknown[];
  answer: number;
  render: (o: unknown) => preact.ComponentChildren;
  onFinish: Fin;
  ja?: boolean;
}) {
  const [picked, setPicked] = useState<number | undefined>();
  return (
    <div class="options">
      {options.map((o, i) => (
        <button
          type="button"
          key={i}
          class={`option ${ja ? 'ja' : ''}`}
          disabled={picked !== undefined}
          data-state={picked === undefined ? undefined : i === answer ? 'right' : i === picked ? 'wrong' : undefined}
          onClick={() => {
            setPicked(i);
            onFinish({ correct: i === answer, attempts: 1, hints: 0, score: i === answer ? 1 : 0 });
          }}
        >
          {render(o)}
        </button>
      ))}
    </div>
  );
}

const glossR = (o: unknown) => g(o as Gloss);

function KanaInput({ onSubmit, placeholder }: { onSubmit: (v: string) => void; placeholder?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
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
      />
      <button class="btn block" style={{ marginTop: 12 }}>
        {t('common.check')}
      </button>
    </form>
  );
}

function Diff({ diff }: { diff: DiffOp[] }) {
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

function SpeakEx({ ex, onFinish }: { ex: Extract<Exercise, { type: 'S1' | 'S2' }>; onFinish: Fin }) {
  const engine = asr();
  const [state, setState] = useState<'idle' | 'listening' | 'done'>('idle');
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
    const rec = android ? undefined : await startRecording(); // en Android el reconocedor necesita el micrófono en exclusiva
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
          hints: 0,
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
        {ex.type === 'S2' || attempts > 0 ? <Ruby text={ex.ja} /> : <span class="muted">・・・</span>}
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
              onFinish({ correct: true, attempts: 1, hints: 1, score: 0.85 });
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

export function ExerciseBody({ ex, onFinish }: { ex: Exercise; onFinish: Fin }) {
  const [typed, setTyped] = useState<{ ok: boolean; got: string; expected: string; diff?: DiffOp[] } | undefined>();
  const [built, setBuilt] = useState<number[]>([]);
  const wheels = profile.value?.romajiTrainingWheels ?? true;

  switch (ex.type) {
    case 'present': {
      const it = ex.item;
      const isP = 'ja' in it;
      return (
        <div class="stack">
          <span class="pill yolk">{t('ex.present')}</span>
          {'emoji' in it && it.emoji && <div style={{ fontSize: '2.4rem' }}>{it.emoji}</div>}
          <div class="big-ja">{isP ? <Ruby text={it.ja} /> : <WordRuby surface={it.surface} kana={it.kana} />}</div>
          {wheels && <div class="muted small">{wanakana.toRomaji(isP ? it.kana : it.kana)}</div>}
          <div style={{ fontSize: '1.15rem' }}>{g(it.gloss)}</div>
          {isP && it.note && <p class="feedback mid small">{g(it.note)}</p>}
          <Speaker text={isP ? it.kana : it.kana} auto />
          <button
            class="btn block"
            style={{ marginTop: 18 }}
            onClick={() => onFinish({ correct: true, attempts: 1, hints: 0, score: 1 })}
          >
            {t('common.continue')}
          </button>
        </div>
      );
    }
    case 'R1':
      return (
        <>
          <div class="big-ja">
            <WordRuby surface={ex.word.surface} kana={ex.word.kana} />
          </div>
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} />
        </>
      );
    case 'R2':
      return (
        <>
          <div class="big-ja">
            <Ruby text={ex.phrase.ja} />
          </div>
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} />
        </>
      );
    case 'L1':
      return (
        <>
          <Speaker text={ex.say} auto />
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} />
        </>
      );
    case 'KM':
      return (
        <>
          <div class="huge">{ex.kanji.char}</div>
          <Choice options={ex.options} answer={ex.answer} render={glossR} onFinish={onFinish} />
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
            onFinish={(r) => (speak(ex.kana.char), onFinish(r))}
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
            <span style={{ borderBottom: '2px solid var(--yolk)', padding: '0 0.6em' }}>{'\u3000'}</span>
            {ex.after}
          </div>
          <div class="muted">{g(ex.gloss)}</div>
          <Choice
            options={ex.options}
            answer={ex.options.indexOf(ex.answer)}
            render={(o) => String(o)}
            onFinish={onFinish}
            ja
          />
        </>
      );
    case 'W1': {
      const answer = built.map((i) => ex.tiles[i]!);
      const check = () => {
        const ok = answer.join('') === ex.answer.join('');
        setTyped({ ok, got: answer.join(' '), expected: ex.answer.join(' ') });
        onFinish({ correct: ok, attempts: 1, hints: 0, score: ok ? 1 : 0 });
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
          {typed && !typed.ok && <p class="feedback bad ja">{typed.expected}</p>}
        </>
      );
    }
    case 'W2':
    case 'W3': {
      const submit = (v: string) => {
        if (typed) return;
        const got = normalizeKana(v);
        let best = { score: 0, target: ex.accepted[0] ?? '', diff: [] as DiffOp[] };
        for (const a of ex.accepted) {
          const tm = toMoras(normalizeKana(a));
          const { dist, diff } = alignMoras(tm, toMoras(got));
          const score = tm.length ? Math.max(0, 1 - dist / tm.length) : 0;
          if (score > best.score || !best.diff.length) best = { score, target: a, diff };
        }
        const ok = ex.type === 'W2' ? best.score === 1 : best.score >= 0.85;
        setTyped({ ok, got: v, expected: best.target, diff: best.diff });
        onFinish({ correct: ok, attempts: 1, hints: 0, score: best.score, detail: { typed: v } });
      };
      return (
        <>
          {ex.type === 'W2' ? <div style={{ fontSize: '1.2rem' }}>{g(ex.gloss)}</div> : <Speaker text={ex.say} auto />}
          <p class="small muted">{t('ex.W2.help')}</p>
          <KanaInput onSubmit={submit} placeholder={ex.type === 'W2' ? 'ひらがな' : '…'} />
          {typed && (
            <div class={`feedback ${typed.ok ? 'ok' : 'bad'}`}>
              {typed.diff && <Diff diff={typed.diff} />}
              {!typed.ok && <div class="ja">→ {typed.expected}</div>}
            </div>
          )}
        </>
      );
    }
    case 'L5': {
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
              setTyped({ ok, got: String(v), expected: formatYen(ex.answer) });
              onFinish({ correct: ok, attempts: 1, hints: 0, score: ok ? 1 : 0 });
            }}
          >
            <div class="row">
              <input name="n" class="input" inputMode="numeric" autoFocus style={{ flex: 1 }} aria-label={t('ex.L5')} />
              <span class="ja" style={{ fontSize: '1.4rem' }}>
                円
              </span>
            </div>
            <button class="btn block" style={{ marginTop: 12 }}>
              {t('common.check')}
            </button>
          </form>
          {typed && <p class={`feedback ${typed.ok ? 'ok' : 'bad'} ja`}>{typed.expected}</p>}
        </>
      );
    }
    case 'S1':
    case 'S2':
      return <SpeakEx ex={ex} onFinish={onFinish} />;
    case 'TRACE':
      return (
        <>
          <div class="center" style={{ fontSize: '1.2rem', marginBottom: 8 }}>
            {typeof ex.prompt === 'string' ? (
              <span class="row" style={{ justifyContent: 'center' }}>
                {wheels && <span class="pill yolk">{ex.prompt}</span>}
                <Speaker text={ex.char} slow={false} auto />
              </span>
            ) : (
              <b>{g(ex.prompt)}</b>
            )}
          </div>
          <TracePad
            strokes={ex.strokes}
            guide="none"
            mode="free"
            onDone={(r) => {
              const s = charScore(r.firstTryOk, r.total);
              onFinish({
                correct: s >= 0.6,
                attempts: s === 1 ? 1 : 2,
                hints: r.hints,
                score: s,
                detail: { errors: r.errors.map((e) => e.kind) },
              });
            }}
          />
        </>
      );
  }
}

export function ExerciseView({ ex, onDone }: { ex: Exercise; onDone: (r: ExResult) => void }) {
  const t0 = useRef(performance.now());
  const [result, setResult] = useState<ExResult | undefined>();
  useEffect(() => {
    t0.current = performance.now();
    setResult(undefined);
  }, [ex]);
  const finish: Fin = (r) => {
    const full = { ...r, ms: Math.round(performance.now() - t0.current) };
    if (ex.type === 'present') return onDone(full);
    setResult(full);
  };
  return (
    <div class="stack" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {ex.type !== 'present' && <div class="prompt">{t(`ex.${ex.type}` as Key)}</div>}
      <ExerciseBody ex={ex} onFinish={finish} />
      {result && (
        <div class="footer-actions">
          <div class={`feedback ${result.correct ? 'ok' : 'bad'}`} style={{ flex: 2, margin: 0 }} role="status">
            {result.correct ? t('common.correct') : t('common.wrong')}
          </div>
          <button class="btn yolk" autoFocus onClick={() => onDone(result)}>
            {t('common.continue')}
          </button>
        </div>
      )}
    </div>
  );
}
