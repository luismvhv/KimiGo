/** Una lección a medida: ruta de unidades cortas, diálogo para escuchar, vocabulario, frases y consejos. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { aiSections, missingRomaji, type AiLesson } from '../../core/ai/lesson.ts';
import { graphsOf, roadmap, UNIT_ICON } from '../../core/units/index.ts';
import { stripRuby } from '../../core/jp/kana.ts';
import type { AiLessonRow } from '../../db/index.ts';
import { aiLesson, ensureAiRomaji } from '../../app/ai.ts';
import { asr } from '../../engines/asr/index.ts';
import { speak, stopSpeaking, ttsAvailable } from '../../engines/tts/index.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { Ruby, WordRuby } from '../shared/Ruby.tsx';
import { GraphBadge } from '../shared/GraphBadge.tsx';
import { Yolk } from '../shared/Yolk.tsx';
import { TtsHint } from '../shared/TtsHelp.tsx';

const PITCH = { A: 0.8, B: 1.3 } as const;

function Dialogue({ l }: { l: AiLesson }) {
  const [playing, setPlaying] = useState<number | undefined>();
  const [gloss, setGloss] = useState(false);
  const [tried, setTried] = useState(false);
  const run = useRef(0);
  useEffect(() => () => stopSpeaking(), []);
  if (!l.dialogue.length) return null;

  const stop = () => {
    run.current++;
    stopSpeaking();
    setPlaying(undefined);
  };
  const playFrom = async (start: number) => {
    stop();
    setTried(true);
    const me = ++run.current;
    for (let i = start; i < l.dialogue.length; i++) {
      if (me !== run.current) return;
      const d = l.dialogue[i]!;
      setPlaying(i);
      await speak(stripRuby(d.ja), 0.9, PITCH[d.speaker]);
      await new Promise((r) => setTimeout(r, 400));
    }
    if (me === run.current) setPlaying(undefined);
  };
  const one = async (i: number) => {
    stop();
    setTried(true);
    const me = ++run.current;
    setPlaying(i);
    await speak(stripRuby(l.dialogue[i]!.ja), 0.85, PITCH[l.dialogue[i]!.speaker]);
    if (me === run.current) setPlaying(undefined);
  };

  return (
    <div class="card stack">
      <div class="row">
        <h3 style={{ margin: 0, flex: 1 }}>{t('ai.dialogue')}</h3>
        {ttsAvailable() &&
          (playing !== undefined ? (
            <button class="btn small ghost" onClick={stop}>
              ■ {t('ai.stop')}
            </button>
          ) : (
            <button class="btn small" onClick={() => void playFrom(0)}>
              ▶ {t('ai.listen')}
            </button>
          ))}
        <button class="btn small ghost" aria-pressed={gloss} onClick={() => setGloss(!gloss)}>
          {gloss ? t('ai.hideGloss') : t('ai.showGloss')}
        </button>
      </div>
      <div class="dlg">
        {l.dialogue.map((d, i) => (
          <button
            key={i}
            class={`dlg-line ${playing === i ? 'on' : ''}`}
            data-sp={d.speaker}
            onClick={() => void one(i)}
            aria-label={`${d.speaker}: ${stripRuby(d.ja)}`}
          >
            <span class="dlg-sp" aria-hidden="true">
              {d.speaker}
            </span>
            <span class="dlg-b">
              <Ruby text={d.ja} romaji={d.romaji} />
              {gloss && <span class="small muted dlg-g">{g(d.gloss)}</span>}
            </span>
          </button>
        ))}
      </div>
      <p class="small muted" style={{ margin: 0 }}>
        {t('ai.dialogue.hint')}
      </p>
      {tried && <TtsHint />}
    </div>
  );
}

export function AiLessonPage({ id }: { id: string }) {
  const [data, setData] = useState<{ row: AiLessonRow; lesson: AiLesson } | null | undefined>();
  const [open, setOpen] = useState<string | undefined>();
  useEffect(() => {
    let alive = true;
    void aiLesson(id).then((x) => {
      if (!alive) return;
      setData(x ?? null);
      // lecciones creadas antes de KG-11: se completa el rōmaji en segundo plano y se guarda
      if (x && missingRomaji(x.lesson)) void ensureAiRomaji(id).then((y) => alive && y && setData(y));
    });
    return () => {
      alive = false;
    };
  }, [id]);
  if (data === undefined) return <p class="muted">{t('common.loading')}</p>;
  if (data === null)
    return (
      <div class="center stack" style={{ paddingTop: 40 }}>
        <p>{t('ai.notFound')}</p>
        <button class="btn" onClick={() => go('/dojo/ia')}>
          {t('common.back')}
        </button>
      </div>
    );

  const { row, lesson: l } = data;
  const sections = aiSections(l);
  const all = sections.flatMap((s) => s.units);
  const state = roadmap(
    all.map((u) => u.id),
    new Set(row.done ?? []),
  );
  const speaking = asr().available();
  const current = all.find((u) => state.get(u.id) === 'current');
  const expanded = open ?? current?.lesson ?? sections[0]?.lesson.id;
  const href = (si: number, kind: string) => `#/dojo/ia/${id}/play/${si}/${kind}`;

  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => go('/dojo/ia')}>
        ← {t('mode.ai.title')}
      </button>
      <div class="card">
        <div class="row">
          <span style={{ fontSize: '2.2rem' }} aria-hidden="true">
            {l.words[0]?.emoji ?? '✨'}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ margin: 0 }}>{g(l.title)}</h1>
            <div class="muted">
              <Ruby text={l.ja} /> · {l.level}
            </div>
          </div>
        </div>
        <p style={{ marginBottom: 0 }}>{g(l.situation)}</p>
        {current && (
          <a
            class="btn yolk"
            style={{ marginTop: 14 }}
            href={href(
              sections.findIndex((s) => s.lesson.id === current.lesson),
              current.kind,
            )}
          >
            {row.done?.length ? t('ai.continue') : t('ai.start')}
          </a>
        )}
      </div>

      {sections.map(({ lesson, units }, si) => {
        const done = units.filter((u) => state.get(u.id) === 'done').length;
        const isOpen = expanded === lesson.id;
        return (
          <div class="card" key={lesson.id}>
            <button class="section-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : lesson.id)}>
              <Yolk value={units.length ? done / units.length : 0} size={40} />
              <span style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{g(lesson.title)}</div>
                <div class="small muted">{t('unit.progress', { n: done, total: units.length })}</div>
              </span>
              <span aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
            </button>
            {isOpen && (
              <div class="roadmap">
                {units.map((u) => {
                  const st = state.get(u.id)!;
                  const name = t(
                    (u.kind === 'speaking' && !speaking ? 'unit.speaking.noMic' : `unit.${u.kind}`) as Key,
                  );
                  const graphs =
                    u.kind === 'vocab'
                      ? graphsOf([...u.words.map((w) => w.surface), ...u.phrases.map((p) => stripRuby(p.ja))])
                      : [];
                  const to = st === 'locked' ? undefined : href(si, u.kind);
                  return (
                    <div class="unit" data-s={st} key={u.id}>
                      <a class="dot" href={to} aria-label={name}>
                        {UNIT_ICON[u.kind]}
                      </a>
                      <GraphBadge chars={graphs} />
                      <a href={to} style={{ flex: 1, textDecoration: 'none' }}>
                        <span class="t">{name}</span>
                        <div class="s">{st === 'locked' ? t('unit.locked') : t(`ai.unit.${u.kind}` as Key)}</div>
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <Dialogue l={l} />

      <div class="card stack">
        <h3 style={{ margin: 0 }}>{t('ai.words')}</h3>
        <div class="ai-words">
          {l.words.map((w) => (
            <button key={w.id} class="ai-word" onClick={() => void speak(w.kana, 0.9)}>
              <span aria-hidden="true">{w.emoji ?? '・'}</span>
              <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <WordRuby surface={w.surface} kana={w.kana} romaji={w.romaji} />
                <span class="small muted" style={{ display: 'block' }}>
                  {g(w.gloss)}
                </span>
              </span>
              <span aria-hidden="true">🔊</span>
            </button>
          ))}
        </div>
      </div>

      <div class="card stack">
        <h3 style={{ margin: 0 }}>{t('ai.phrases')}</h3>
        {l.phrases.map((p) => (
          <button key={p.id} class="ai-word" onClick={() => void speak(stripRuby(p.ja), 0.85)}>
            <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
              <Ruby text={p.ja} romaji={p.romaji} />
              <span class="small muted" style={{ display: 'block' }}>
                {g(p.gloss)}
              </span>
              {p.note && (
                <span class="small" style={{ display: 'block', marginTop: 2 }}>
                  💡 {g(p.note)}
                </span>
              )}
            </span>
            <span aria-hidden="true">🔊</span>
          </button>
        ))}
      </div>

      {l.tips.length > 0 && (
        <div class="card stack">
          <h3 style={{ margin: 0 }}>{t('ai.tips')}</h3>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {l.tips.map((x, i) => (
              <li key={i}>{g(x)}</li>
            ))}
          </ul>
        </div>
      )}
      <p class="small muted">
        {t('ai.disclaimer')} · <span class="ellipsis">“{row.topic}”</span>
      </p>
    </div>
  );
}
