/**
 * Fude 筆: la ruta de escritura por grupos, como en la escuela japonesa.
 * Kana por filas del 五十音 (清音 → 濁音 → 半濁音 → 小さい字), después kanji de 1º (por temas)
 * y de 2º–3º (por radical). Cada grupo: Conoce → Traza → Practica.
 */
import { useEffect, useState } from 'preact/hooks';
import type { FudeGroup, SurvivalWord } from '../../core/content/schema.ts';
import { loadGroups, loadSurvival } from '../../app/data.ts';
import { groupProgress, profile, repairApp, writing } from '../../app/store.ts';
import { g, t } from '../../i18n/index.ts';
import { Yolk } from '../shared/Yolk.tsx';
import { WordRuby } from '../shared/Ruby.tsx';
import { examGate, examRecord, type ExamSection } from '../../core/exams/sections.ts';
import { examTitle } from '../exams/SectionExam.tsx';

/** Siguiente grupo por hacer en el orden de la ruta. */
export const nextGroup = (groups: FudeGroup[]) => groups.find((gr) => !groupProgress.value.get(gr.id)?.done);

function GroupCard({ gr, current }: { gr: FudeGroup; current: boolean }) {
  const p = groupProgress.value.get(gr.id);
  const learned = gr.chars.filter((c) => writing.value.get(c)?.stage === 'done').length;
  const value = p?.done ? 1 : learned / gr.chars.length / 1.25;
  return (
    <a
      class="item"
      href={`#/fude/g/${encodeURIComponent(gr.id)}`}
      style={current ? { borderColor: 'var(--yolk)', boxShadow: '0 0 0 3px var(--yolk-soft)' } : undefined}
    >
      <Yolk value={value} size={44} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span class="t hand" style={{ fontSize: '1.3rem', letterSpacing: '0.08em' }}>
          {gr.chars.map((c) => (
            <span key={c} style={{ color: writing.value.get(c)?.stage === 'done' ? 'var(--text)' : 'var(--muted)' }}>
              {c}
            </span>
          ))}
        </span>
        <div class="s">
          {gr.script === 'kanji' ? g(gr.title) : gr.ja} ·{' '}
          {p?.done ? `✓ ${t('group.learned')}` : t('group.progress', { n: learned, total: gr.chars.length })}
        </div>
      </span>
      <span aria-hidden="true">→</span>
    </a>
  );
}

/** Estado del examen de una sección: bloqueado (con progreso), listo o aprobado (KG-08). */
function examStatus(section: ExamSection, all: FudeGroup[]) {
  const rec = profile.value ? examRecord(section, profile.value) : {};
  const gate = examGate(section, all, (id) => !!groupProgress.value.get(id)?.done, !!rec.passedAt);
  return { rec, gate, state: rec.passedAt ? 'passed' : gate.unlocked ? 'ready' : 'locked' } as const;
}

function ExamItem({ section, all }: { section: ExamSection; all: FudeGroup[] }) {
  const { rec, gate, state } = examStatus(section, all);
  return (
    <a class={`item exam-item ${state}`} href={`#/exam/${section}`}>
      <span class="ico" aria-hidden="true">
        {state === 'passed' ? '🟡' : state === 'ready' ? '📝' : '🔒'}
      </span>
      <span style={{ flex: 1 }}>
        <span class="t">{examTitle(section)}</span>
        <div class="s">
          {state === 'passed'
            ? `✓ ${t('fude.exam.passed')}${rec.read !== undefined ? ` · ${Math.round(rec.read * 100)} % / ${Math.round((rec.write ?? 0) * 100)} %` : ''}`
            : state === 'ready'
              ? t('fude.exam.ready')
              : t('fude.exam.locked', { n: gate.done, total: gate.total })}
        </div>
        {state === 'locked' && (
          <div class="bar thin" aria-hidden="true">
            <i style={{ width: `${(gate.done / Math.max(1, gate.total)) * 100}%` }} />
          </div>
        )}
      </span>
      <span aria-hidden="true">→</span>
    </a>
  );
}

function Section({
  title,
  groups,
  open,
  onToggle,
  current,
  section,
  all,
}: {
  title: string;
  groups: FudeGroup[];
  open: boolean;
  onToggle: () => void;
  current?: string;
  section: ExamSection;
  all: FudeGroup[];
}) {
  const done = groups.filter((x) => groupProgress.value.get(x.id)?.done).length;
  const exam = examStatus(section, all).state;
  return (
    <div class="card">
      <button class="section-h" aria-expanded={open} onClick={onToggle}>
        <Yolk value={groups.length ? done / groups.length : 0} size={40} />
        <span style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{title}</div>
          <div class="small muted">
            {t('group.progress', { n: done, total: groups.length })}
            {groups.length > 0 && (
              <span class={`exam-pill ${exam}`}>
                {' '}
                · {t('fude.exam')} {exam === 'passed' ? '✓' : exam === 'ready' ? '📝' : '🔒'}
              </span>
            )}
          </div>
        </span>
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div class="list" style={{ marginTop: 12 }}>
          {groups.map((gr) => (
            <GroupCard key={gr.id} gr={gr} current={gr.id === current} />
          ))}
          {groups.length > 0 && <ExamItem section={section} all={all} />}
        </div>
      )}
    </div>
  );
}

export function FudeHome() {
  const [groups, setGroups] = useState<FudeGroup[]>([]);
  const [survival, setSurvival] = useState<SurvivalWord[]>([]);
  const [open, setOpen] = useState<string | undefined>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setFailed(false);
    loadGroups()
      .then(setGroups)
      .catch(() => setFailed(true));
    loadSurvival()
      .then(setSurvival)
      .catch(() => {});
  }, [attempt]);

  const sections: [ExamSection, string, FudeGroup[]][] = [
    ['hira', t('fude.hira') + ' ひらがな', groups.filter((x) => x.script === 'hira')],
    ['kata', t('fude.kata') + ' カタカナ', groups.filter((x) => x.script === 'kata')],
    ['kanji1', `1年 · ${t('fude.grade', { n: 1 })}`, groups.filter((x) => x.grade === 1)],
    ['kanji2', `2年 · ${t('fude.grade', { n: 2 })}`, groups.filter((x) => x.grade === 2)],
    ['kanji3', `3年 · ${t('fude.grade', { n: 3 })}`, groups.filter((x) => x.grade === 3)],
  ];
  const next = nextGroup(groups);
  const nextSection = sections.find(([, , gs]) => gs.some((x) => x.id === next?.id))?.[0];
  const expanded = open ?? nextSection;

  return (
    <div class="stack">
      <h1>{t('fude.title')}</h1>
      {failed && (
        <div class="feedback bad" role="alert">
          <p style={{ margin: '0 0 8px' }}>{t('data.failed')}</p>
          <div class="row">
            <button class="btn small" onClick={() => setAttempt((a) => a + 1)}>
              {t('common.retry')}
            </button>
            <button class="btn ghost small" onClick={() => void repairApp()}>
              {t('boot.repair')}
            </button>
          </div>
        </div>
      )}
      {next && (
        <a class="btn yolk block" href={`#/fude/g/${encodeURIComponent(next.id)}`}>
          {t('common.continue')}: <span class="hand">{next.chars.join(' ')}</span>
        </a>
      )}
      <a class="item" href="#/fude/unpitsu">
        <span class="ico brush">運</span>
        <span>
          <span class="t brush">運筆</span>
          <div class="s">とめ・はね・はらい</div>
        </span>
      </a>
      {sections.map(([key, title, gs]) => (
        <Section
          key={key}
          title={title}
          groups={gs}
          open={expanded === key}
          onToggle={() => setOpen(expanded === key ? '' : key)}
          current={next?.id}
          section={key}
          all={groups}
        />
      ))}
      {survival.length > 0 && (
        <div class="card">
          <h3 style={{ marginTop: 0 }}>標識 · {t('fude.survival')}</h3>
          <div class="row" style={{ gap: 14 }}>
            {survival.map((w) => (
              <span key={w.surface} title={g(w.gloss)} style={{ fontSize: '1.15rem' }}>
                <WordRuby surface={w.surface} kana={w.kana} />
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
