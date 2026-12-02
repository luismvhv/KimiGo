/** Fude 筆: ruta Kana (運筆 → hiragana → katakana → examen) y ruta Kanji por cursos. */
import { useEffect, useState } from 'preact/hooks';
import type { KanaItem, KanjiItem, SurvivalWord } from '../../core/content/schema.ts';
import { loadKana, loadKanjiGrade, loadSurvival } from '../../app/data.ts';
import { profile, writing } from '../../app/store.ts';
import { t } from '../../i18n/index.ts';
import { Yolk } from '../shared/Yolk.tsx';
import { WordRuby } from '../shared/Ruby.tsx';

function CharCell({ c, sub }: { c: string; sub?: string }) {
  const w = writing.value.get(c);
  const s = w?.stage === 'done' ? 'done' : w ? 'progress' : '';
  return (
    <a class="kchar" data-s={s} href={`#/fude/c/${encodeURIComponent(c)}`}>
      {c}
      {sub && <small>{sub}</small>}
    </a>
  );
}

export function FudeHome() {
  const [kana, setKana] = useState<KanaItem[]>([]);
  const [grades, setGrades] = useState<KanjiItem[][]>([]);
  const [survival, setSurvival] = useState<SurvivalWord[]>([]);
  const [open, setOpen] = useState<number>(1);
  useEffect(() => {
    void loadKana().then(setKana);
    void loadSurvival().then(setSurvival);
  }, []);
  useEffect(() => {
    void Promise.all([loadKanjiGrade(1), loadKanjiGrade(2), loadKanjiGrade(3)]).then(setGrades);
  }, []);

  const wheels = profile.value?.romajiTrainingWheels ?? true;
  const doneOf = (chars: string[]) => chars.filter((c) => writing.value.get(c)?.stage === 'done').length;
  const hira = kana.filter((k) => k.script === 'hira');
  const kata = kana.filter((k) => k.script === 'kata');
  const groups = (list: KanaItem[]) =>
    [...new Set(list.map((k) => k.group))].map((gr) => list.filter((k) => k.group === gr));
  const kanaDone = doneOf(kana.map((k) => k.char));
  const examReady = kana.length > 0 && kanaDone >= kana.length;

  return (
    <div class="stack">
      <h1>{t('fude.title')}</h1>

      <h2>{t('fude.kana')}</h2>
      <a class="item" href="#/fude/unpitsu">
        <span class="ico brush">運</span>
        <span>
          <span class="t brush">運筆</span>
          <div class="s">とめ・はね・はらい</div>
        </span>
      </a>
      {[
        [t('fude.hira'), hira],
        [t('fude.kata'), kata],
      ].map(([title, list]) => {
        const l = list as KanaItem[];
        return (
          <div class="card" key={title as string}>
            <div class="row">
              <h3 style={{ margin: 0 }}>{title as string}</h3>
              <span class="spacer" />
              <span class="small muted">{t('fude.learned', { n: doneOf(l.map((k) => k.char)), total: l.length })}</span>
              <Yolk value={l.length ? doneOf(l.map((k) => k.char)) / l.length : 0} size={32} />
            </div>
            {groups(l).map((grp) => (
              <div key={grp[0]!.group} style={{ marginTop: 10 }}>
                <div class="small muted">{t('fude.group', { n: grp[0]!.group })}</div>
                <div class="kana-grid">
                  {grp.map((k) => (
                    <CharCell key={k.char} c={k.char} sub={wheels ? k.romaji : undefined} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        );
      })}
      <a class="item" href="#/exam/kana" aria-disabled={!examReady && !profile.value?.kanaExamPassed}>
        <span class="ico">{profile.value?.kanaExamPassed ? '🟡' : '📝'}</span>
        <span>
          <span class="t">{t('fude.kanaExam')}</span>
          <div class="s">
            {profile.value?.kanaExamPassed
              ? t('exam.passed')
              : examReady
                ? t('exam.kana.intro')
                : t('fude.kanaExam.locked')}
          </div>
        </span>
      </a>

      <h2>{t('fude.kanji')}</h2>
      {grades.map((list, i) => {
        const gnum = i + 1;
        const chars = list.filter((k) => !k.survival || k.grade <= 3).sort((a, b) => a.order - b.order);
        const done = doneOf(chars.map((k) => k.char));
        return (
          <div class="card" key={gnum}>
            <button
              class="row"
              style={{ width: '100%', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
              onClick={() => setOpen(open === gnum ? 0 : gnum)}
              aria-expanded={open === gnum}
            >
              <h3 style={{ margin: 0 }}>
                {gnum}年 · {t('fude.grade', { n: gnum })}
              </h3>
              <span class="spacer" />
              <span class="small muted">{t('fude.learned', { n: done, total: chars.length })}</span>
              <Yolk value={chars.length ? done / chars.length : 0} size={32} />
            </button>
            {open === gnum && (
              <div class="kana-grid" style={{ marginTop: 10 }}>
                {chars.map((k) => (
                  <CharCell key={k.char} c={k.char} />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {survival.length > 0 && (
        <div class="card">
          <h3 style={{ marginTop: 0 }}>標識 · {t('fude.survival')}</h3>
          <div class="row" style={{ gap: 14 }}>
            {survival.map((w) => (
              <span key={w.surface} title={w.gloss.es} style={{ fontSize: '1.15rem' }}>
                <WordRuby surface={w.surface} kana={w.kana} />
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
