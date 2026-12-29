/**
 * Simulacro JLPT N5 (KG-09) con el formato oficial: tres pruebas cronometradas (20 · 40 · 30 min),
 * navegación libre dentro de cada prueba, audio que en modo examen se oye una sola vez, y
 * puntuación por secciones (0–120 y 0–60, mínimos 38 y 19, aprobado 80/180).
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { MockFile, MockQuestion } from '../../core/content/schema.ts';
import { JLPT, N5_MONDAI, optionOrder, paperOf, scoreMock, type MockResult } from '../../core/jlpt/index.ts';
import { stripRuby } from '../../core/jp/kana.ts';
import { loadJlptN5 } from '../../app/data.ts';
import { profile, saveProfile } from '../../app/store.ts';
import { speakScript, stopSpeaking, ttsAvailable } from '../../engines/tts/index.ts';
import { g, lang, t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { JText } from './JText.tsx';
import { useN5Route } from './useN5Route.ts';

type PaperKey = keyof typeof N5_MONDAI;
const PAPERS: PaperKey[] = ['vocab', 'grammarRead', 'listen'];
const AUDIO_OPTIONS = new Set(['hatsuwa', 'sokuji']);
const NUM = ['１', '２', '３', '４'];

type Phase = { k: 'intro' } | { k: 'paper'; p: number } | { k: 'break'; p: number } | { k: 'results'; r: MockResult };

export function MockExam() {
  const [mock, setMock] = useState<MockFile | undefined>();
  const [timed, setTimed] = useState(true);
  const [phase, setPhase] = useState<Phase>({ k: 'intro' });
  const [seed, setSeed] = useState(() => Date.now() % 100000);
  const answers = useRef(new Map<string, number>());
  const route = useN5Route();
  useEffect(() => void loadJlptN5().then((x) => setMock(x.mock)), []);
  useEffect(() => () => stopSpeaking(), []);

  const byPaper = useMemo(() => {
    if (!mock) return undefined;
    const order = Object.values(N5_MONDAI).flatMap((l) => l.map((m) => m.id as string));
    const qs = [...mock.questions].sort((a, b) => order.indexOf(a.mondai) - order.indexOf(b.mondai));
    return PAPERS.map((p) => qs.filter((q) => paperOf(q.mondai) === p));
  }, [mock]);

  if (!mock || !byPaper || !route) return <p class="muted">{t('common.loading')}</p>;
  if (!route.mockOpen)
    return (
      <div class="center stack" style={{ paddingTop: 30 }}>
        <div style={{ fontSize: '2rem' }}>🔒</div>
        <p>{t('jlpt.step.mockLocked')}</p>
        <a class="btn" href="#/dojo/jlpt/N5">
          {t('jlpt.goN5')}
        </a>
        <a class="btn ghost small" href="#/dojo/jlpt/diagnostic">
          {t('jlpt.step.mockSkip')}
        </a>
      </div>
    );

  const finish = async () => {
    stopSpeaking();
    const all = byPaper.flat();
    const r = scoreMock(
      'N5',
      all.map((q) => ({ id: q.id, mondai: q.mondai, correct: answers.current.get(q.id) === 0 })),
    );
    const p = profile.value!;
    const old = p.jlpt?.mocks?.N5;
    await saveProfile({
      jlpt: {
        ...p.jlpt,
        mocks: {
          ...p.jlpt?.mocks,
          N5: {
            best: Math.max(old?.best ?? 0, r.total),
            last: r.total,
            at: Date.now(),
            passedAt: old?.passedAt ?? (r.passed ? Date.now() : undefined),
          },
        },
      },
    });
    setPhase({ k: 'results', r });
  };

  const endPaper = (p: number) => {
    stopSpeaking();
    if (p + 1 < PAPERS.length) setPhase({ k: 'break', p: p + 1 });
    else void finish();
  };

  if (phase.k === 'intro')
    return (
      <Intro
        timed={timed}
        setTimed={setTimed}
        counts={byPaper.map((x) => x.length)}
        onStart={() => {
          answers.current = new Map();
          setPhase({ k: 'paper', p: 0 });
        }}
      />
    );
  if (phase.k === 'break')
    return (
      <div class="center stack" style={{ paddingTop: 30 }}>
        <div class="small muted">{t('mock.partDone', { n: phase.p, total: PAPERS.length })}</div>
        <h2 style={{ margin: 0 }}>
          <span class="ja">{t(`paper.${PAPERS[phase.p]}.ja` as Key)}</span>
        </h2>
        <p class="muted" style={{ margin: 0 }}>
          {t(`paper.${PAPERS[phase.p]}` as Key)} ·{' '}
          {timed ? t('mock.minutes', { n: JLPT.N5.papers[phase.p]!.minutes }) : t('mock.untimed')} ·{' '}
          {t('mock.questions', { n: byPaper[phase.p]!.length })}
        </p>
        {PAPERS[phase.p] === 'listen' && <p class="small">{t('mock.listenTip')}</p>}
        <button class="btn yolk" onClick={() => setPhase({ k: 'paper', p: phase.p })}>
          {t('mock.startPart')}
        </button>
      </div>
    );
  if (phase.k === 'results')
    return (
      <Results
        r={phase.r}
        mock={mock}
        questions={byPaper.flat()}
        answers={answers.current}
        seed={seed}
        onAgain={() => {
          setSeed(Date.now() % 100000);
          setPhase({ k: 'intro' });
        }}
      />
    );
  return (
    <Paper
      key={phase.p}
      paper={PAPERS[phase.p]!}
      index={phase.p}
      questions={byPaper[phase.p]!}
      mock={mock}
      minutes={timed ? JLPT.N5.papers[phase.p]!.minutes : 0}
      answers={answers.current}
      seed={seed}
      examMode={timed}
      onEnd={() => endPaper(phase.p)}
    />
  );
}

function Intro({
  timed,
  setTimed,
  counts,
  onStart,
}: {
  timed: boolean;
  setTimed: (v: boolean) => void;
  counts: number[];
  onStart: () => void;
}) {
  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => go('/dojo/jlpt/N5')}>
        ← JLPT N5
      </button>
      <h1 style={{ margin: 0 }}>{t('mock.title')}</h1>
      <p class="muted" style={{ margin: 0 }}>
        {t('mock.intro')}
      </p>
      <div class="card">
        <table class="fmt">
          <tbody>
            {PAPERS.map((p, i) => (
              <tr key={p}>
                <td>
                  <span class="ja">{t(`paper.${p}.ja` as Key)}</span>
                  <div class="small muted">{t(`paper.${p}` as Key)}</div>
                </td>
                <td class="num">
                  {t('mock.questions', { n: counts[i] ?? 0 })}
                  <div class="small muted">{t('mock.minutes', { n: JLPT.N5.papers[i]!.minutes })}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="small" style={{ marginBottom: 0 }}>
          {t('mock.scoringNote')}
        </p>
      </div>
      <div class="card stack">
        <b>{t('mock.mode')}</b>
        <div class="row" role="radiogroup" aria-label={t('mock.mode')}>
          <button
            type="button"
            role="radio"
            aria-checked={timed}
            class={`opt-chip ${timed ? 'on' : ''}`}
            onClick={() => setTimed(true)}
          >
            ⏱ {t('mock.timed')}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={!timed}
            class={`opt-chip ${!timed ? 'on' : ''}`}
            onClick={() => setTimed(false)}
          >
            🧘 {t('mock.practice')}
          </button>
        </div>
        <p class="small muted" style={{ margin: 0 }}>
          {timed ? t('mock.timedHelp') : t('mock.practiceHelp')}
        </p>
        {!ttsAvailable() && <p class="small bad-text">{t('mock.noTts')}</p>}
      </div>
      <p class="small muted">{t('mock.original')}</p>
      <button class="btn yolk" onClick={onStart}>
        {t('mock.start')}
      </button>
    </div>
  );
}

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function Paper({
  paper,
  index,
  questions,
  mock,
  minutes,
  answers,
  seed,
  examMode,
  onEnd,
}: {
  paper: PaperKey;
  index: number;
  questions: MockQuestion[];
  mock: MockFile;
  minutes: number;
  answers: Map<string, number>;
  seed: number;
  examMode: boolean;
  onEnd: () => void;
}) {
  const [i, setI] = useState(0);
  const [, force] = useState(0);
  const [now, setNow] = useState(Date.now());
  const deadline = useRef(Date.now() + minutes * 60000);
  const played = useRef(new Set<string>());
  const [playing, setPlaying] = useState(false);
  const [showText, setShowText] = useState(false);
  const ended = useRef(false);

  const end = () => {
    if (ended.current) return;
    ended.current = true;
    onEnd();
  };
  useEffect(() => {
    if (!minutes) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [minutes]);
  const left = deadline.current - now;
  useEffect(() => {
    if (minutes && left <= 0) end();
  }, [left <= 0]);

  const q = questions[i]!;
  const order = optionOrder(q.options, seed + i * 7 + index * 101);
  const audioOpts = AUDIO_OPTIONS.has(q.mondai);
  const tts = ttsAvailable();
  const prevMondai = questions[i - 1]?.mondai;
  const ins = mock.instructions[q.mondai];
  const canReplay = !examMode || !played.current.has(q.id);

  const play = async () => {
    if (!q.audio || !canReplay) return;
    played.current.add(q.id);
    setPlaying(true);
    const lines = q.audio.map(stripRuby);
    if (audioOpts) order.forEach((o, n) => lines.push(`N: ${n + 1}、${stripRuby(q.options[o]!)}`));
    await speakScript(lines);
    setPlaying(false);
  };
  // en modo examen el audio arranca solo al llegar a la pregunta (y solo una vez)
  useEffect(() => {
    setShowText(false);
    stopSpeaking();
    setPlaying(false);
    if (examMode && q.audio && tts && !played.current.has(q.id)) void play();
  }, [i]);

  const pick = (orig: number) => {
    answers.set(q.id, orig);
    force((x) => x + 1);
  };
  const unanswered = questions.filter((x) => !answers.has(x.id)).length;
  const confirmEnd = () => {
    if (unanswered && !confirm(t('mock.confirmEnd', { n: unanswered }))) return;
    end();
  };
  const leave = () => {
    if (confirm(t('mock.leave'))) {
      stopSpeaking();
      go('/dojo/jlpt/N5');
    }
  };
  const optText = !audioOpts || !tts || showText;

  return (
    <div class="stack mock">
      <div class="mock-bar">
        <button class="icon-btn" onClick={leave} aria-label={t('mock.leaveShort')}>
          ✕
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div class="ja small">{t(`paper.${paper}.ja` as Key)}</div>
          <div class="small muted">{t('mock.qOf', { n: i + 1, total: questions.length })}</div>
        </div>
        {minutes > 0 && (
          <span class={`timer ${left < 60000 ? 'bad' : left < 300000 ? 'warn' : ''}`} role="timer" aria-live="off">
            ⏱ {fmt(left)}
          </span>
        )}
      </div>

      {(i === 0 || prevMondai !== q.mondai) && (
        <div class="card instr">
          <div class="small muted">{t(`mondai.${q.mondai}` as Key)}</div>
          <JText text={ins.ja} block />
          <div class="small muted">{lang.value === 'en' ? ins.en : ins.es}</div>
        </div>
      )}
      {i > 0 && prevMondai === q.mondai && <div class="small muted">{t(`mondai.${q.mondai}` as Key)}</div>}

      {q.passage && (
        <div class="card passage">
          <JText text={mock.passages[q.passage]!} block />
        </div>
      )}

      {q.scene && (
        <div class="card scene">
          <span class="scene-emoji" aria-hidden="true">
            {q.scene.emoji}
          </span>
          <span>{lang.value === 'en' ? q.scene.en : q.scene.es}</span>
        </div>
      )}

      {q.audio && (
        <div class="row audio-row">
          {tts ? (
            <button class="btn" onClick={() => void play()} disabled={playing || !canReplay}>
              {playing ? `🔊 ${t('mock.playing')}` : canReplay ? `▶ ${t('mock.play')}` : `✓ ${t('mock.played')}`}
            </button>
          ) : (
            <div class="card small">
              {q.audio.map((l, n) => (
                <div key={n}>
                  <JText text={l} />
                </div>
              ))}
            </div>
          )}
          {examMode && tts && <span class="small muted">{t('mock.once')}</span>}
        </div>
      )}

      {q.mondai !== 'sokuji' && (
        <div class="mock-q">
          <JText text={q.q} block />
        </div>
      )}

      <div class="mock-opts" role="radiogroup" aria-label={t('mock.options')}>
        {order.map((o, n) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={answers.get(q.id) === o}
            class={`mock-opt ${answers.get(q.id) === o ? 'on' : ''}`}
            onClick={() => pick(o)}
          >
            <span class="n">{NUM[n]}</span>
            {optText ? <JText text={q.options[o]!} /> : <span class="muted">{t('mock.heard')}</span>}
          </button>
        ))}
      </div>
      {audioOpts && tts && !showText && !examMode && (
        <button class="btn ghost small" onClick={() => setShowText(true)}>
          {t('mock.showText')}
        </button>
      )}

      <div class="mock-grid" aria-label={t('mock.grid')}>
        {questions.map((x, n) => (
          <button
            key={x.id}
            class={`${n === i ? 'cur' : ''} ${answers.has(x.id) ? 'done' : ''}`}
            onClick={() => setI(n)}
            aria-label={t('mock.qOf', { n: n + 1, total: questions.length })}
          >
            {n + 1}
          </button>
        ))}
      </div>

      <div class="footer-actions">
        <button class="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>
          ← {t('common.back')}
        </button>
        {i < questions.length - 1 ? (
          <button class="btn" onClick={() => setI(i + 1)}>
            {t('common.next')} →
          </button>
        ) : (
          <button class="btn yolk" onClick={confirmEnd}>
            {t('mock.endPart')}
          </button>
        )}
      </div>
    </div>
  );
}

function Results({
  r,
  mock,
  questions,
  answers,
  seed,
  onAgain,
}: {
  r: MockResult;
  mock: MockFile;
  questions: MockQuestion[];
  answers: Map<string, number>;
  seed: number;
  onAgain: () => void;
}) {
  const [all, setAll] = useState(false);
  const wrong = questions.filter((q) => answers.get(q.id) !== 0);
  const list = all ? questions : wrong;
  const best = profile.value?.jlpt?.mocks?.N5?.best ?? r.total;
  void seed;
  return (
    <div class="stack">
      <div class={`card center ${r.passed ? 'ok' : ''}`}>
        <div style={{ fontSize: '2.4rem' }} aria-hidden="true">
          {r.passed ? '🎉' : '📈'}
        </div>
        <h1 style={{ margin: 0 }}>
          {r.total} <span class="muted small">/ 180</span>
        </h1>
        <b class={r.passed ? 'ok-text' : 'bad-text'}>{r.passed ? t('mock.passed') : t('mock.notYet')}</b>
        <p class="small muted" style={{ margin: '6px 0 0' }}>
          {t('mock.passRule', { pass: JLPT.N5.pass })} · {t('mock.best', { n: best })}
        </p>
      </div>
      <div class="card skill-bars">
        {r.sections.map((s) => (
          <div key={s.id} class="skill-bar">
            <div class="row" style={{ justifyContent: 'space-between' }}>
              <span>{t(`score.${s.id}` as Key)}</span>
              <b class={s.ok ? 'ok-text' : 'bad-text'}>
                {s.score} / {s.max}
              </b>
            </div>
            <div class="bar">
              <i style={{ width: `${(s.score / s.max) * 100}%` }} />
              <span class="min" style={{ left: `${(s.min / s.max) * 100}%` }} title={t('mock.min', { n: s.min })} />
            </div>
            <div class="small muted">
              {t('mock.correct', { n: s.correct, total: s.total })} · {t('mock.min', { n: s.min })}
            </div>
          </div>
        ))}
        <p class="small muted" style={{ margin: 0 }}>
          {t('mock.scaledNote')}
        </p>
      </div>
      {r.weak.length > 0 && (
        <div class="card">
          <b>{t('mock.weak')}</b>
          <div class="row" style={{ gap: 6, marginTop: 6 }}>
            {r.weak.map((m) => (
              <span key={m} class="pill">
                {t(`mondai.${m}` as Key)}
              </span>
            ))}
          </div>
          <p class="small muted" style={{ marginBottom: 0 }}>
            {t('mock.weakHelp')}
          </p>
        </div>
      )}
      <div class="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>{t('mock.review')}</h2>
        <button class="btn ghost small" onClick={() => setAll(!all)}>
          {all ? t('mock.onlyWrong', { n: wrong.length }) : t('mock.showAll')}
        </button>
      </div>
      {list.length === 0 && <p class="muted">{t('mock.perfect')}</p>}
      {list.map((q) => {
        const a = answers.get(q.id);
        return (
          <details key={q.id} class="card review-q" open={!all}>
            <summary>
              <span class={a === 0 ? 'ok-text' : 'bad-text'}>{a === 0 ? '✓' : '✗'}</span>{' '}
              <span class="small muted">{t(`mondai.${q.mondai}` as Key)}</span>
              <div>
                <JText text={q.mondai === 'sokuji' ? (q.audio?.[0]?.slice(3) ?? q.q) : q.q} />
              </div>
            </summary>
            {q.passage && (
              <details class="small">
                <summary>{t('mock.passage')}</summary>
                <JText text={mock.passages[q.passage]!} block />
              </details>
            )}
            {q.audio && q.mondai !== 'sokuji' && (
              <details class="small">
                <summary>{t('mock.transcript')}</summary>
                {q.audio.map((l, n) => (
                  <div key={n}>
                    <JText text={l} />
                  </div>
                ))}
              </details>
            )}
            <p style={{ margin: '6px 0 0' }}>
              <span class="ok-text">✓ </span>
              <JText text={q.options[0]!} />
            </p>
            {a !== 0 && (
              <p class="small" style={{ margin: '2px 0 0' }}>
                <span class="bad-text">{t('mock.yours')}: </span>
                {a === undefined ? t('mock.blank') : <JText text={q.options[a]!} />}
              </p>
            )}
            {q.explain && (
              <p class="small muted" style={{ margin: '6px 0 0' }}>
                {g(q.explain)}
              </p>
            )}
          </details>
        );
      })}
      <div class="footer-actions">
        <button class="btn ghost" onClick={() => go('/dojo/jlpt/N5')}>
          {t('mock.backRoute')}
        </button>
        <button class="btn yolk" onClick={onAgain}>
          {t('mock.again')}
        </button>
      </div>
    </div>
  );
}
