/**
 * Ritmo adaptativo de ítems nuevos (PLAN §10.2) y semáforo semanal (§3.4). Puro.
 */
export type Mode = 'calm' | 'normal' | 'turbo';

/**
 * Los ítems nuevos se planifican para terminar 14 días antes de la fecha objetivo: el mes 6 del plan
 * reserva ese final para el repaso total, y así un aprendiz que falta algún día no se queda corto.
 */
export const FINISH_BUFFER_DAYS = 14;
export const planningDaysLeft = (daysLeft: number): number => Math.max(1, daysLeft - FINISH_BUFFER_DAYS);

export interface PaceInput {
  /** ítems que faltan para el objetivo (p. ej. kanji de lectura) */
  remaining: number;
  daysLeft: number;
  studyDaysPerWeek: number;
  /** acierto en repasos de los últimos 7 días (0–1); undefined si no hay datos */
  retention7d?: number;
  /** minutos para repasos / segundos medios por repaso → nº de repasos que caben */
  reviewBudget: number;
  /** repasos previstos para mañana */
  reviewsTomorrow: number;
  mode: Mode;
}

export function retentionFactor(r?: number): number {
  if (r === undefined) return 1;
  if (r < 0.8) return 0.5;
  if (r < 0.87) return 0.8;
  if (r <= 0.93) return 1;
  return 1.2;
}

export const MODE_FACTOR: Record<Mode, number> = { calm: 0.6, normal: 1, turbo: 1.4 };

export function requiredRate(remaining: number, daysLeft: number, studyDaysPerWeek: number): number {
  if (remaining <= 0) return 0;
  const effDays = Math.max(1, daysLeft) * (studyDaysPerWeek / 7);
  return remaining / Math.max(1, effDays);
}

export function newToday(p: PaceInput): { count: number; required: number; fRet: number; fLoad: number } {
  const required = requiredRate(p.remaining, p.daysLeft, p.studyDaysPerWeek);
  const fRet = retentionFactor(p.retention7d);
  const fLoad = Math.max(0.3, Math.min(1, p.reviewsTomorrow > 0 ? p.reviewBudget / p.reviewsTomorrow : 1));
  // turbo solo si la retención es ≥ 0,90
  const mode = p.mode === 'turbo' && (p.retention7d ?? 0) < 0.9 ? 'normal' : p.mode;
  const count = Math.max(0, Math.min(15, Math.round(required * fRet * fLoad * MODE_FACTOR[mode])));
  return { count, required, fRet, fLoad };
}

/** Días de adelanto (+) o retraso (−) respecto a una línea recta hacia el objetivo. */
export function daysAhead(learned: number, target: number, startISO: string, targetISO: string, now: Date): number {
  const start = new Date(startISO).getTime();
  const end = new Date(targetISO).getTime();
  const total = Math.max(1, (end - start) / 86400000);
  const perDay = target / total;
  if (perDay <= 0) return 0;
  const elapsed = (now.getTime() - start) / 86400000;
  return Math.round(learned / perDay - elapsed);
}

export type Light = 'green' | 'yellow' | 'red';

export interface WeekReport {
  kanjiLearned: number;
  kanjiExpected: number;
  wordsLearned: number;
  wordsExpected: number;
  retention: number | undefined;
  minutes: number;
  minutesGoal: number;
}

/** Semáforo semanal: 🟢 en ritmo · 🟡 algo atrás · 🔴 atrás, con un ajuste concreto. */
export function weeklyLight(r: WeekReport): { light: Light; advice: string } {
  const ratio = (a: number, b: number) => (b > 0 ? a / b : 1);
  const progress = Math.min(ratio(r.kanjiLearned, r.kanjiExpected), ratio(r.wordsLearned, r.wordsExpected));
  const time = ratio(r.minutes, r.minutesGoal);
  const ret = r.retention ?? 0.9;
  let light: Light = 'green';
  if (progress < 0.75 || time < 0.6 || ret < 0.75) light = 'red';
  else if (progress < 0.95 || time < 0.85 || ret < 0.85) light = 'yellow';
  let advice = 'keep';
  if (ret < 0.8) advice = 'pauseNew';
  else if (progress < 0.95 && ret >= 0.87) advice = 'plusOneKanji';
  else if (time < 0.85) advice = 'moreMinutes';
  return { light, advice };
}
