/**
 * Un nivel del JLPT. N5: ruta en cuatro pasos (kana → kanji → lecciones → simulacro) con el formato
 * del examen. N4–N1: requisitos y formato, visibles como «próximamente».
 */
import { JLPT, N5_MONDAI, totalMinutes, type JlptLevel as Level } from '../../core/jlpt/index.ts';
import { profile } from '../../app/store.ts';
import { t, type Key } from '../../i18n/index.ts';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';
import { useN5Route, type N5Route } from './useN5Route.ts';

export function JlptLevel({ level }: { level: Level }) {
  const s = JLPT[level];
  return (
    <div class="stack">
      <button class="btn ghost small" onClick={() => go('/dojo/jlpt')}>
        ← {t('jlpt.title')}
      </button>
      <div class="card">
        <div class="small muted">日本語能力試験 · JLPT</div>
        <h1 style={{ margin: '2px 0 6px' }}>
          {level} · {t(`jlpt.level.${level}` as Key)}
        </h1>
        <p style={{ margin: 0 }}>{t(`jlpt.can.${level}` as Key)}</p>
        <div class="row" style={{ gap: 6, marginTop: 10 }}>
          <span class="pill">MCER {s.cefr}</span>
          <span class="pill">≈ {s.kanji} kanji</span>
          <span class="pill">≈ {t('jlpt.words', { n: s.words })}</span>
          <span class="pill">{t('jlpt.hours', { lo: s.hours[0], hi: s.hours[1] })}</span>
        </div>
      </div>
      {level === 'N5' ? <N5Steps /> : <Soon level={level} />}
      <Format level={level} />
    </div>
  );
}

function Soon({ level }: { level: Level }) {
  return (
    <div class="card locked-exam">
      <div style={{ fontSize: '1.8rem' }} aria-hidden="true">
        🔒
      </div>
      <b>{t('jlpt.soonTitle', { level })}</b>
      <p class="small muted" style={{ margin: '6px 0 0' }}>
        {t('jlpt.soonText')}
      </p>
      <a class="btn small" style={{ marginTop: 10 }} href="#/dojo/jlpt/N5">
        {t('jlpt.goN5')}
      </a>
    </div>
  );
}

function Step({
  n,
  state,
  title,
  children,
}: {
  n: number;
  state: 'done' | 'current' | 'locked' | 'todo';
  title: string;
  children: preact.ComponentChildren;
}) {
  return (
    <div class="unit route-step" data-s={state}>
      <span class="dot" aria-hidden="true">
        {state === 'done' ? '✓' : n}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <span class="t">{title}</span>
        <div class="s">{children}</div>
      </div>
    </div>
  );
}

function N5Steps() {
  const r = useN5Route();
  if (!r) return <p class="muted">{t('common.loading')}</p>;
  const st = (k: keyof N5Route['state']['done']) =>
    r.state.done[k] ? 'done' : r.state.current === k ? 'current' : 'todo';
  const mock = profile.value?.jlpt?.mocks?.N5;
  return (
    <>
      <div class="card">
        <div class="row">
          <Yolk value={r.state.progress} size={52} />
          <div style={{ flex: 1 }}>
            <b>{t('jlpt.route')}</b>
            <div class="small muted">{t('jlpt.routeHelp')}</div>
          </div>
        </div>
        <div class="roadmap" style={{ marginTop: 10 }}>
          <Step n={1} state={st('kana')} title={t('jlpt.step.kana')}>
            <span>
              {r.hira ? '✓' : '○'} {t('exam.hira.title')} &nbsp; {r.kata ? '✓' : '○'} {t('exam.kata.title')}
            </span>
            {!r.state.done.kana && (
              <a class="btn small" href={r.hira ? '#/exam/kata' : '#/exam/hira'}>
                {t('jlpt.step.kanaCta')}
              </a>
            )}
          </Step>
          <Step n={2} state={st('kanji')} title={t('jlpt.step.kanji')}>
            <span>
              {t('jlpt.step.kanjiProgress', { n: r.kanjiKnown, total: r.pack.kanji.length, need: r.kanjiNeed })}
            </span>
            {!r.state.done.kanji && (
              <>
                <div class="kanji-chips hand" aria-label={t('jlpt.step.kanjiMissing')}>
                  {r.missingKanji.slice(0, 14).map((k) => (
                    <a key={k} href={`#/fude/c/${encodeURIComponent(k)}`}>
                      {k}
                    </a>
                  ))}
                  {r.missingKanji.length > 14 && <span class="muted">+{r.missingKanji.length - 14}</span>}
                </div>
                <a class="btn small" href="#/fude">
                  {t('jlpt.step.kanjiCta')}
                </a>
              </>
            )}
          </Step>
          <Step n={3} state={st('lessons')} title={t('jlpt.step.lessons')}>
            <span>{t('jlpt.step.lessonsProgress', { n: r.lessonsDone, total: r.lessonsTotal })}</span>
            <div class="row" style={{ gap: 6 }}>
              {r.nextUnitHref && !r.state.done.lessons && (
                <a class="btn small yolk" href={r.nextUnitHref}>
                  {t('common.continue')}
                </a>
              )}
              <a class="btn small ghost" href="#/dojo/N5">
                {t('jlpt.step.lessonsAll')}
              </a>
            </div>
          </Step>
          <Step n={4} state={r.mockOpen ? (mock?.passedAt ? 'done' : 'current') : 'locked'} title={t('jlpt.step.mock')}>
            {r.mockOpen ? (
              <>
                <span>
                  {mock
                    ? t('mock.bestOf', { n: mock.best, pass: JLPT.N5.pass })
                    : t('jlpt.step.mockReady', { min: totalMinutes('N5') })}
                </span>
                <a class="btn small yolk" href="#/dojo/jlpt/N5/mock">
                  {mock ? t('mock.again') : t('mock.start')}
                </a>
              </>
            ) : (
              <>
                <span>🔒 {t('jlpt.step.mockLocked')}</span>
                <a class="btn small ghost" href="#/dojo/jlpt/diagnostic">
                  {t('jlpt.step.mockSkip')}
                </a>
              </>
            )}
          </Step>
        </div>
      </div>
    </>
  );
}

function Format({ level }: { level: Level }) {
  const s = JLPT[level];
  return (
    <div class="card">
      <h3 style={{ marginTop: 0 }}>{t('jlpt.format')}</h3>
      <table class="fmt">
        <tbody>
          {s.papers.map((p) => (
            <tr key={p.id}>
              <td>
                <span class="ja">{t(`paper.${p.id}.ja` as Key)}</span>
                <div class="small muted">{t(`paper.${p.id}` as Key)}</div>
                {level === 'N5' && p.id in N5_MONDAI && (
                  <div class="small muted">
                    {N5_MONDAI[p.id as keyof typeof N5_MONDAI]
                      .map((m) => `${t(`mondai.${m.id}` as Key)} ${m.n}`)
                      .join(' · ')}
                  </div>
                )}
              </td>
              <td class="num">{t('mock.minutes', { n: p.minutes })}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>{t('jlpt.scoring')}</h3>
      <ul class="small" style={{ margin: 0, paddingLeft: 18 }}>
        {s.scores.map((x) => (
          <li key={x.id}>{t('jlpt.scoreLine', { name: t(`score.${x.id}` as Key), max: x.max, min: x.min })}</li>
        ))}
        <li>
          <b>{t('jlpt.passLine', { pass: s.pass })}</b>
        </li>
      </ul>
    </div>
  );
}
