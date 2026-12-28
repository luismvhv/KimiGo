/**
 * Examen de una sección de Fude (KG-08): Hiragana, Katakana o los kanji de un curso (examen de 級).
 * Bloqueado hasta completar todos los grupos de la sección; sin pistas; al final, diagnóstico por
 * destreza y lista de fallos (que pasan a «Again» en el repaso).
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { FudeGroup, KanaItem, KanjiItem } from '../../core/content/schema.ts';
import type { Exercise } from '../../core/exercises/index.ts';
import {
  EXAM_SPEC,
  buildSectionExam,
  examGate,
  examRecord,
  gradeOf,
  retryAt,
  sectionVerdict,
  type ExamSection,
} from '../../core/exams/sections.ts';
import { retrievability } from '../../core/srs/index.ts';
import { loadGroups, loadKana, loadKanjiGrade } from '../../app/data.ts';
import { recordOutcome } from '../../app/learn.ts';
import { cards, groupProgress, profile, saveProfile } from '../../app/store.ts';
import { g, t, type Key } from '../../i18n/index.ts';
import { Player } from '../dojo/Player.tsx';
import { go } from '../shared/router.ts';
import { Yolk } from '../shared/Yolk.tsx';

export const examTitle = (s: ExamSection): string =>
  gradeOf(s) ? t('exam.kanji.title', { n: gradeOf(s)! }) : t(`exam.${s}.title` as Key);

/** Qué se ve de cada fallo en el diagnóstico: el grafo y la respuesta correcta. */
function failedLine(ex: Exercise): [string, string] {
  switch (ex.type) {
    case 'KR':
      return [ex.kana.char, ex.kana.romaji];
    case 'KM':
      return [ex.kanji.char, g(ex.kanji.keyword)];
    case 'KW':
      return [ex.word, ex.options[ex.answer]!];
    case 'TRACE':
      return [ex.char, typeof ex.prompt === 'string' ? ex.prompt : g(ex.prompt)];
    default:
      return ['', ''];
  }
}

const back = () => go('/fude');

export function SectionExam({ section }: { section: ExamSection }) {
  const [groups, setGroups] = useState<FudeGroup[] | undefined>();
  const [items, setItems] = useState<{ kana: KanaItem[]; kanji: KanjiItem[] } | undefined>();
  const [ex, setEx] = useState<Exercise[] | undefined>();
  const results = useRef<{ ex: Exercise; correct: boolean }[]>([]);
  const [end, setEnd] = useState<ReturnType<typeof sectionVerdict> | undefined>();
  const p = profile.value;
  const grade = gradeOf(section) as 1 | 2 | 3 | undefined;

  useEffect(() => {
    setEx(undefined);
    setEnd(undefined);
    results.current = [];
    void loadGroups().then(setGroups);
    void (async () => {
      const [kana, kanji] = await Promise.all([
        grade ? Promise.resolve<KanaItem[]>([]) : loadKana(),
        grade ? loadKanjiGrade(grade) : Promise.resolve<KanjiItem[]>([]),
      ]);
      setItems({ kana, kanji });
    })();
  }, [section]);

  if (!groups || !items || !p) return <p class="muted">{t('common.loading')}</p>;
  const rec = examRecord(section, p);
  const gate = examGate(section, groups, (id) => !!groupProgress.value.get(id)?.done, !!rec.passedAt);
  const spec = EXAM_SPEC[section];
  const title = examTitle(section);

  const start = () => {
    const now = new Date();
    const weakness = (itemId: string) => {
      const rows = [...cards.value.values()].filter((c) => c.itemId === itemId);
      return rows.length ? 1 - Math.min(...rows.map((c) => retrievability(c, now))) : 1;
    };
    results.current = [];
    setEx(buildSectionExam(section, { groups, ...items, seed: Date.now() % 1e9, weakness }));
  };

  // ── resultado ──
  if (end) {
    const bothKana =
      end.passed &&
      (section === 'hira' || section === 'kata') &&
      examRecord(section === 'hira' ? 'kata' : 'hira', p).passedAt;
    return (
      <div class="stack exam-page">
        <div class="center stack" style={{ paddingTop: 12 }}>
          <Yolk value={(end.read + end.write) / 2} size={110} />
          <h1 style={{ margin: 0 }}>{end.passed ? t('exam.passed') : t('exam.notYet')}</h1>
          <p class="muted" style={{ margin: 0 }}>
            {title}
          </p>
        </div>
        <div class="card flat">
          <div class="skill-bars">
            <SkillBar label={t('exam.skill.read')} value={end.read} min={0.8} />
            <SkillBar label={t('exam.skill.write')} value={end.write} min={0.7} />
          </div>
          {!end.passed && <p class="small muted">{t('exam.retry24')}</p>}
          {bothKana && <p class="feedback ok">{t('exam.kana.romajiOff')}</p>}
        </div>
        {end.failed.length > 0 && (
          <div class="card flat">
            <h3 style={{ marginTop: 0 }}>{t('exam.toReview')}</h3>
            <p class="small muted" style={{ marginTop: 0 }}>
              {t('exam.toReviewHelp')}
            </p>
            <div class="row" style={{ gap: 8 }}>
              {end.failed.map((f, i) => {
                const [ja, ans] = failedLine(f);
                return (
                  <span class="pill" key={i}>
                    <b class="hand" style={{ fontSize: '1.2rem' }}>
                      {ja}
                    </b>{' '}
                    {ans}
                    <small class="muted"> · {t(f.skill === 'writing' ? 'exam.skill.write' : 'exam.skill.read')}</small>
                  </span>
                );
              })}
            </div>
          </div>
        )}
        <div class="footer-actions">
          {!end.passed && (
            <button class="btn ghost" onClick={() => go('/review')}>
              {t('exam.reviewNow')}
            </button>
          )}
          <button class="btn yolk" onClick={back}>
            {t('exam.backToFude')}
          </button>
        </div>
      </div>
    );
  }

  // ── examen en curso ──
  if (ex)
    return (
      <Player
        exercises={ex}
        exam
        onExit={() => {
          if (confirm(t('exam.leave'))) setEx(undefined);
        }}
        onResult={async (e, r) => {
          await recordOutcome({
            itemId: e.itemId,
            facet: e.facet,
            exerciseType: e.type,
            skill: e.skill,
            deck: grade ? 'kanji' : 'kana',
            score: r.score,
            outcome: { correct: r.correct, attempts: r.attempts, hints: r.hints, ms: r.ms },
          });
          results.current.push({ ex: e, correct: r.correct });
        }}
        onEnd={async () => {
          const v = sectionVerdict(results.current);
          await saveResult(section, v);
          setEnd(v);
        }}
      />
    );

  // ── bloqueado ──
  if (!gate.unlocked)
    return (
      <div class="stack exam-page">
        <ExamHeader title={title} />
        <div class="card center stack locked-exam">
          <div class="lock" aria-hidden="true">
            🔒
          </div>
          <h2 style={{ margin: 0 }}>{t('exam.locked.title')}</h2>
          <p style={{ margin: 0 }}>{t('exam.locked.text', { section: sectionName(section) })}</p>
          <div class="bar" role="progressbar" aria-valuemin={0} aria-valuemax={gate.total} aria-valuenow={gate.done}>
            <i style={{ width: `${(gate.done / gate.total) * 100}%` }} />
          </div>
          <p class="small muted" style={{ margin: 0 }}>
            {t('exam.locked.progress', { n: gate.done, total: gate.total, left: gate.total - gate.done })}
          </p>
          {gate.next && (
            <a class="btn yolk block" href={`#/fude/g/${encodeURIComponent(gate.next.id)}`}>
              {t('common.continue')}: <span class="hand">{gate.next.chars.join(' ')}</span>
            </a>
          )}
        </div>
        <ExamAbout section={section} />
      </div>
    );

  // ── introducción ──
  const until = retryAt(rec);
  return (
    <div class="stack exam-page">
      <ExamHeader title={title} />
      {rec.passedAt && (
        <p class="feedback ok">
          ✓ {t('exam.passedBefore')}
          {rec.read !== undefined &&
            ` · ${t('exam.byskill', { r: Math.round(rec.read * 100), w: Math.round((rec.write ?? 0) * 100) })}`}
        </p>
      )}
      <ExamAbout section={section} />
      {until ? (
        <p class="feedback mid">{t('exam.cooldown', { d: new Date(until).toLocaleString() })}</p>
      ) : (
        <button class="btn yolk block" onClick={start}>
          {rec.passedAt ? t('exam.again') : t('exam.start', { n: spec.read + spec.write })}
        </button>
      )}
    </div>
  );
}

function sectionName(s: ExamSection): string {
  const n = gradeOf(s);
  return n ? t('exam.section.kanji', { n }) : t(s === 'hira' ? 'fude.hira' : 'fude.kata');
}

function ExamHeader({ title }: { title: string }) {
  return (
    <>
      <div class="row">
        <button class="btn ghost small" onClick={back}>
          ← {t('nav.fude')}
        </button>
      </div>
      <h1 style={{ margin: '4px 0 0' }}>{title}</h1>
    </>
  );
}

/** Qué entra, cuánto dura y qué hace falta para aprobar. */
function ExamAbout({ section }: { section: ExamSection }) {
  const spec = EXAM_SPEC[section];
  const kanji = !!gradeOf(section);
  return (
    <div class="card flat">
      <ul class="exam-facts">
        <li>
          <b>{t('exam.fact.questions', { n: spec.read + spec.write })}</b> ·{' '}
          {t(kanji ? 'exam.fact.kanjiParts' : 'exam.fact.kanaParts', { r: spec.read, w: spec.write })}
        </li>
        <li>{t('exam.fact.time', { m: spec.minutes })}</li>
        <li>{t('exam.fact.pass')}</li>
        <li>{t('exam.fact.noHints')}</li>
      </ul>
    </div>
  );
}

function SkillBar({ label, value, min }: { label: string; value: number; min: number }) {
  const ok = value >= min;
  return (
    <div class="skill-bar">
      <div class="row" style={{ justifyContent: 'space-between' }}>
        <span>{label}</span>
        <b class={ok ? 'ok-text' : 'bad-text'}>{Math.round(value * 100)} %</b>
      </div>
      <div class="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
        <i style={{ width: `${value * 100}%`, background: ok ? 'var(--ok)' : 'var(--bad)' }} />
        <span class="min" style={{ left: `${min * 100}%` }} title={`${min * 100} %`} />
      </div>
    </div>
  );
}

async function saveResult(section: ExamSection, v: ReturnType<typeof sectionVerdict>) {
  const p = profile.value;
  if (!p) return;
  const now = Date.now();
  const prev = examRecord(section, p);
  const rec = v.passed
    ? { passedAt: prev.passedAt && prev.passedAt > 1 ? prev.passedAt : now, read: v.read, write: v.write }
    : { ...prev, lastFail: prev.passedAt ? undefined : now, read: v.read, write: v.write };
  const exams = { ...p.exams, [section]: rec };
  const patch: Parameters<typeof saveProfile>[0] = { exams };
  // los dos silabarios aprobados = examen de kana (apaga el rōmaji, PLAN §5.3)
  if (
    v.passed &&
    (section === 'hira' || section === 'kata') &&
    examRecord(section === 'hira' ? 'kata' : 'hira', { ...p, exams }).passedAt &&
    !p.kanaExamPassed
  ) {
    patch.kanaExamPassed = true;
    patch.romajiTrainingWheels = false;
  }
  await saveProfile(patch);
}
