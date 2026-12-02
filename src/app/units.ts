/** Unidades de un tema con su estado (para la ruta, Hoy y la página de unidad). */
import type { Theme } from '../core/content/schema.ts';
import type { LessonPool } from '../core/exercises/index.ts';
import { roadmap, unitsOf, type Unit, type UnitState } from '../core/units/index.ts';
import { themeProgress } from './store.ts';

export const poolOfTheme = (th: Theme): LessonPool => ({
  words: th.stars.flatMap((s) => s.words),
  phrases: th.stars.flatMap((s) => s.phrases),
  pairs: th.stars.flatMap((s) => s.pairs),
});

export interface ThemeUnits {
  sections: { lesson: Theme['stars'][number]['lessons'][number]; star: number; units: Unit[] }[];
  state: Map<string, UnitState>;
  all: Unit[];
}

export function themeUnits(th: Theme): ThemeUnits {
  const pool = poolOfTheme(th);
  const sections = th.stars.flatMap((s) =>
    s.lessons.map((lesson) => ({ lesson, star: s.star, units: unitsOf(lesson, pool) })),
  );
  const all = sections.flatMap((s) => s.units);
  const done = new Set(themeProgress.value.get(th.id)?.unitsDone ?? []);
  return {
    sections,
    all,
    state: roadmap(
      all.map((u) => u.id),
      done,
    ),
  };
}

export const unitHref = (theme: string, u: Unit) => `#/dojo/${theme}/${u.lesson}/${u.kind}`;
