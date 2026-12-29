/**
 * Reto personal (KG-09, tipo 1): una meta práctica con fecha. Calcula si el plazo es realista con el
 * tiempo diario disponible y qué cambiar si no lo es. Puro.
 *
 * Horas necesarias: estimaciones orientativas para alguien sin kanji previos, tomadas de las horas
 * que suelen citarse para cada nivel del JLPT (PLAN §1.2) y del MCER. No son una garantía.
 */
export const GOALS = ['travel', 'conversation', 'reading', 'anime', 'work', 'custom'] as const;
export type GoalId = (typeof GOALS)[number];

export interface GoalSpec {
  /** nivel MCER aproximado y nivel JLPT equivalente */
  cefr: string;
  jlpt: 'N5' | 'N4' | 'N3' | 'N2';
  /** horas de estudio totales necesarias (mín.–máx.) */
  hours: [number, number];
  /** metas de la app (kanji que leer y escribir, palabras) */
  targets: { kanjiRead: number; kanjiWrite: number; words: number };
  /** orden recomendado de los temas del Dōjō */
  themes: string[];
  emoji: string;
}

const ALL_THEMES = Array.from({ length: 18 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`);
const first = (ids: string[]) => [...ids, ...ALL_THEMES.filter((x) => !ids.includes(x))];

export const GOAL_SPEC: Record<GoalId, GoalSpec> = {
  // el plan original: fluidez situacional de viaje (PLAN §1)
  travel: {
    cefr: 'A2',
    jlpt: 'N5',
    hours: [350, 550],
    targets: { kanjiRead: 440, kanjiWrite: 240, words: 1300 },
    themes: ALL_THEMES,
    emoji: '🗾',
  },
  conversation: {
    cefr: 'A2+',
    jlpt: 'N4',
    hours: [575, 1000],
    targets: { kanjiRead: 300, kanjiWrite: 160, words: 1500 },
    themes: first(['T01', 'T02', 'T13', 'T14', 'T15', 'T11', 'T08', 'T04']),
    emoji: '💬',
  },
  reading: {
    cefr: 'A2+',
    jlpt: 'N4',
    hours: [575, 1000],
    targets: { kanjiRead: 440, kanjiWrite: 240, words: 1500 },
    themes: first(['T18', 'T03', 'T04', 'T05', 'T06', 'T09']),
    emoji: '📖',
  },
  anime: {
    cefr: 'B1',
    jlpt: 'N3',
    hours: [950, 1700],
    targets: { kanjiRead: 650, kanjiWrite: 300, words: 3700 },
    themes: first(['T01', 'T02', 'T13', 'T14', 'T15', 'T11', 'T12']),
    emoji: '🎬',
  },
  work: {
    cefr: 'B2',
    jlpt: 'N2',
    hours: [1600, 2600],
    targets: { kanjiRead: 1000, kanjiWrite: 440, words: 6000 },
    themes: first(['T02', 'T16', 'T17', 'T13', 'T04', 'T14']),
    emoji: '💼',
  },
  custom: {
    cefr: 'A2',
    jlpt: 'N5',
    hours: [450, 800],
    targets: { kanjiRead: 440, kanjiWrite: 240, words: 1300 },
    themes: ALL_THEMES,
    emoji: '🎯',
  },
};

export type Verdict = 'comfortable' | 'realistic' | 'demanding' | 'tooAmbitious';

export interface ChallengePlan {
  days: number;
  studyDays: number;
  hoursAvailable: number;
  hoursNeeded: [number, number];
  verdict: Verdict;
  /** con lo que hay: minutos al día que harían falta para llegar al punto medio (redondeado a 5) */
  minutesNeeded: number;
  /** con los minutos elegidos: fecha (ISO) a la que se llegaría al punto medio */
  dateNeeded: string;
}

const DAY = 86400000;

/** ¿Llego? Compara las horas de estudio disponibles hasta la fecha con las que pide la meta. */
export function planChallenge(args: {
  goal: GoalId;
  now: Date;
  targetDate: string;
  dailyMinutes: number;
  studyDaysPerWeek: number;
  /** horas ya estudiadas (cuentan para la meta) */
  hoursDone?: number;
}): ChallengePlan {
  const spec = GOAL_SPEC[args.goal];
  const days = Math.max(1, Math.round((new Date(args.targetDate).getTime() - args.now.getTime()) / DAY));
  const perWeek = Math.min(7, Math.max(1, args.studyDaysPerWeek));
  const studyDays = Math.round((days * perWeek) / 7);
  const done = args.hoursDone ?? 0;
  const hoursAvailable = Math.round((studyDays * args.dailyMinutes) / 60 + done);
  const [lo, hi] = spec.hours;
  const mid = (lo + hi) / 2;
  const verdict: Verdict =
    hoursAvailable >= hi
      ? 'comfortable'
      : hoursAvailable >= mid
        ? 'realistic'
        : hoursAvailable >= lo
          ? 'demanding'
          : 'tooAmbitious';
  const left = Math.max(0, mid - done);
  const minutesNeeded = Math.ceil((left * 60) / Math.max(1, studyDays) / 5) * 5;
  const daysNeeded = Math.ceil(((left * 60) / Math.max(1, args.dailyMinutes)) * (7 / perWeek));
  const dateNeeded = new Date(args.now.getTime() + daysNeeded * DAY).toISOString().slice(0, 10);
  return { days, studyDays, hoursAvailable, hoursNeeded: [lo, hi], verdict, minutesNeeded, dateNeeded };
}

/** Fecha a N meses vista (para los botones 3 · 6 · 12 meses). */
export function monthsFrom(now: Date, months: number): string {
  const d = new Date(now);
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}
