/** Estado de la ruta N5 (kana → kanji → lecciones → simulacro) a partir del progreso guardado. */
import { useEffect, useState } from 'preact/hooks';
import type { JlptPack, Theme } from '../../core/content/schema.ts';
import { KANJI_READY, routeState } from '../../core/jlpt/index.ts';
import { examRecord } from '../../core/exams/sections.ts';
import { loadJlptN5, loadTheme } from '../../app/data.ts';
import { knownKanji, profile, themeProgress } from '../../app/store.ts';
import { themeUnits, unitHref } from '../../app/units.ts';

export interface N5Route {
  pack: JlptPack;
  theme: Theme;
  state: ReturnType<typeof routeState>;
  hira: boolean;
  kata: boolean;
  kanjiKnown: number;
  kanjiNeed: number;
  missingKanji: string[];
  lessonsDone: number;
  lessonsTotal: number;
  nextUnitHref?: string;
  /** el simulacro se puede hacer: ruta completa o prueba de nivel que lo indica */
  mockOpen: boolean;
}

export function useN5Route(): N5Route | undefined {
  const [data, setData] = useState<{ pack: JlptPack; theme: Theme } | undefined>();
  useEffect(() => {
    void Promise.all([loadJlptN5(), loadTheme('N5')]).then(([pack, theme]) => setData({ pack, theme }));
  }, []);
  const p = profile.value;
  if (!data || !p) return undefined;
  const known = knownKanji.value;
  const missingKanji = data.pack.kanji.filter((k) => !known.has(k));
  const kanjiKnown = data.pack.kanji.length - missingKanji.length;
  const tp = themeProgress.value.get('N5');
  const lessons = data.theme.stars.flatMap((s) => s.lessons);
  const lessonsDone = lessons.filter((l) => tp?.lessonsDone.includes(l.id)).length;
  const hira = !!examRecord('hira', p).passedAt;
  const kata = !!examRecord('kata', p).passedAt;
  const state = routeState({
    hiraPassed: hira,
    kataPassed: kata,
    kanjiKnown,
    kanjiTotal: data.pack.kanji.length,
    lessonsDone,
    lessonsTotal: lessons.length,
  });
  const tu = themeUnits(data.theme);
  const next = tu.all.find((u) => tu.state.get(u.id) === 'current');
  const placement = p.jlpt?.placement;
  return {
    ...data,
    state,
    hira,
    kata,
    kanjiKnown,
    kanjiNeed: Math.ceil(data.pack.kanji.length * KANJI_READY),
    missingKanji,
    lessonsDone,
    lessonsTotal: lessons.length,
    nextUnitHref: next ? unitHref('N5', next) : undefined,
    mockOpen: state.mockUnlocked || placement === 'n5Ready' || placement === 'aboveN5',
  };
}
