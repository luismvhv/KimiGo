import { route } from './shared/router.ts';
import { bootProblem, ready, repairApp } from '../app/store.ts';
import { t, type Key } from '../i18n/index.ts';
import { LogoMark, Wordmark } from './shared/Logo.tsx';
import { ToastHost } from './shared/Toast.tsx';
import { InstallPrompt } from './shared/InstallPrompt.tsx';
import { Today } from './today/Today.tsx';
import { FudeHome } from './fude/FudeHome.tsx';
import { CharPage } from './fude/CharPage.tsx';
import { Unpitsu } from './fude/Unpitsu.tsx';
import { DojoHome } from './dojo/DojoHome.tsx';
import { ChallengePage } from './dojo/ChallengePage.tsx';
import { JlptHome } from './jlpt/JlptHome.tsx';
import { JlptLevel } from './jlpt/JlptLevel.tsx';
import { MockExam } from './jlpt/MockExam.tsx';
import { Diagnostic } from './jlpt/Diagnostic.tsx';
import { JLPT_LEVELS, type JlptLevel as Level } from '../core/jlpt/index.ts';
import { AiHome } from './ai/AiHome.tsx';
import { AiLessonPage } from './ai/AiLessonPage.tsx';
import { AiUnitPage } from './ai/AiUnitPage.tsx';
import { UNIT_ORDER } from '../core/units/index.ts';
import { ThemePage } from './dojo/ThemePage.tsx';
import { UnitPage } from './dojo/UnitPage.tsx';
import { FudeSet } from './fude/FudeSet.tsx';
import { GroupPage } from './fude/GroupPage.tsx';
import { Words } from './progress/Words.tsx';
import type { UnitKind } from '../core/units/index.ts';
import { ReviewSession } from './review/ReviewSession.tsx';
import { Progress } from './progress/Progress.tsx';
import { Settings, Credits } from './settings/Settings.tsx';
import { SyncBadge } from './settings/Account.tsx';
import { SectionExam } from './exams/SectionExam.tsx';
import { isExamSection } from '../core/exams/sections.ts';

const TABS: [string, string, Key][] = [
  ['/', '今', 'nav.today'],
  ['/fude', '筆', 'nav.fude'],
  ['/dojo', '道', 'nav.dojo'],
  ['/review', '復', 'nav.review'],
  ['/progress', '歩', 'nav.progress'],
];

function Screen({ path }: { path: string }) {
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  switch (seg[0]) {
    case undefined:
      return <Today />;
    case 'fude':
      if (seg[1] === 'c' && seg[2]) return <CharPage char={seg[2]} />;
      if (seg[1] === 'air' && seg[2]) return <CharPage char={seg[2]} air />;
      if (seg[1] === 'unpitsu') return <Unpitsu />;
      if (seg[1] === 'set' && seg[2]) return <FudeSet chars={[...seg[2]]} />;
      if (seg[1] === 'g' && seg[2]) return <GroupPage id={seg[2]} />;
      return <FudeHome />;
    case 'dojo':
      if (seg[1] === 'reto') return <ChallengePage />;
      if (seg[1] === 'jlpt') {
        if (seg[2] === 'diagnostic') return <Diagnostic />;
        const lv = JLPT_LEVELS.find((l) => l === seg[2]) as Level | undefined;
        if (lv === 'N5' && seg[3] === 'mock') return <MockExam />;
        if (lv) return <JlptLevel level={lv} />;
        return <JlptHome />;
      }
      if (seg[1] === 'ia') {
        const kind = UNIT_ORDER.find((k) => k === seg[5]);
        if (seg[2] && seg[3] === 'play' && kind) return <AiUnitPage id={seg[2]} si={Number(seg[4]) || 0} kind={kind} />;
        if (seg[2]) return <AiLessonPage id={seg[2]} />;
        return <AiHome />;
      }
      if (seg[1] && seg[2]) return <UnitPage theme={seg[1]} lesson={seg[2]} kind={(seg[3] ?? 'vocab') as UnitKind} />;
      if (seg[1]) return <ThemePage id={seg[1]} />;
      return <DojoHome />;
    case 'review':
      return <ReviewSession />;
    case 'progress':
      return <Progress />;
    case 'words':
      return <Words />;
    case 'settings':
      return <Settings />;
    case 'credits':
      return <Credits />;
    case 'exam': {
      // #/exam/kana (enlace antiguo) → examen de hiragana
      const s = seg[1] === 'kana' || !seg[1] ? 'hira' : seg[1];
      return isExamSection(s) ? <SectionExam section={s} /> : <FudeHome />;
    }
    default:
      return <Today />;
  }
}

/** Arranque: «Cargando…» y, si algo lo impide, qué pasa y cómo arreglarlo. */
function Booting() {
  const pb = bootProblem.value;
  if (!pb) return <p class="muted">{t('common.loading')}</p>;
  return (
    <div class="card stack" role="alert">
      <h2 style={{ marginTop: 0 }}>{t(pb.kind === 'blocked' ? 'boot.blocked.title' : 'boot.error.title')}</h2>
      <p>{t(pb.kind === 'blocked' ? 'boot.blocked.text' : 'boot.error.text')}</p>
      {pb.message && (
        <pre class="small muted" style={{ whiteSpace: 'pre-wrap' }}>
          {pb.message}
        </pre>
      )}
      <div class="row">
        <button class="btn" onClick={() => location.reload()}>
          {t('common.retry')}
        </button>
        <button class="btn ghost" onClick={() => void repairApp()}>
          {t('boot.repair')}
        </button>
      </div>
      <p class="small muted">{t('boot.repairNote')}</p>
    </div>
  );
}

/** Pantallas a pantalla completa (sin barra de pestañas). */
const immersive = (p: string) =>
  /^\/(review|exam)|^\/dojo\/(T\d\d|N[1-5])\/[^/]+|^\/dojo\/jlpt\/(N[1-5]\/mock|diagnostic)|^\/dojo\/ia\/[^/]+\/play/.test(
    p,
  );

export function App() {
  const path = route.value;
  const tabOf = '/' + (path.split('/')[1] ?? '');
  return (
    <div class="app">
      {!immersive(path) && (
        <header class="topbar">
          <a class="logo" href="#/">
            <LogoMark />
            <span>
              <Wordmark /> <small class="brush">君語</small>
            </span>
          </a>
          <span class="spacer" />
          <SyncBadge />
          <a class="icon-btn" href="#/settings" aria-label={t('nav.settings')} title={t('nav.settings')}>
            ⚙
          </a>
        </header>
      )}
      <main>{ready.value ? <Screen path={path} /> : <Booting />}</main>
      {!immersive(path) && (
        <footer class="tabbar">
          <nav aria-label="KimiGo">
            {TABS.map(([href, k, key]) => (
              <a key={href} href={`#${href}`} aria-current={tabOf === href ? 'page' : undefined}>
                <span class="k" aria-hidden="true">
                  {k}
                </span>
                {t(key)}
              </a>
            ))}
          </nav>
        </footer>
      )}
      <ToastHost />
      <InstallPrompt />
    </div>
  );
}
