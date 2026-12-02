/**
 * Etapas de escritura de cada carácter (PLAN §4.3): a ver · b calcar · c guía tenue · d copiar ·
 * e recordar · f dictado. Aceleración y retroceso. Puro.
 */
export type Stage = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'done';
export const STAGES: Stage[] = ['a', 'b', 'c', 'd', 'e', 'f'];

export interface StageAttempt {
  total: number;
  firstTryOk: number;
  hints: number;
}

/** ¿Se supera la etapa con este intento? */
export function passes(stage: Stage, r: StageAttempt): boolean {
  const clean = r.firstTryOk + r.hints >= r.total; // los únicos trazos no limpios son los de las pistas
  switch (stage) {
    case 'a':
      return true;
    case 'b':
      return r.firstTryOk === r.total;
    case 'c':
    case 'd':
      return clean && r.hints <= 1;
    case 'e':
    case 'f':
      return r.firstTryOk === r.total && r.hints === 0;
    default:
      return true;
  }
}

export interface StageState {
  stage: Stage;
  /** fallos seguidos en la etapa actual */
  fails: number;
  /** intento acelerado: desde a) directamente a e) */
  fast: boolean;
}

export const initialStage = (): StageState => ({ stage: 'a', fails: 0, fast: false });

/** Desde a): el usuario elige calcar (b) o intentar de memoria (e). */
export const afterWatch = (tryMemory: boolean): StageState => ({
  stage: tryMemory ? 'e' : 'b',
  fails: 0,
  fast: tryMemory,
});

export function advance(s: StageState, r: StageAttempt): StageState & { result: 'pass' | 'retry' | 'back' } {
  const ok = passes(s.stage, r);
  if (ok) {
    const nextIdx = STAGES.indexOf(s.stage) + 1;
    const next: Stage = s.fast && s.stage === 'e' ? 'f' : (STAGES[nextIdx] ?? 'done');
    return { stage: next, fails: 0, fast: false, result: 'pass' };
  }
  if (s.fast) return { stage: 'b', fails: 0, fast: false, result: 'back' }; // el atajo falló: a calcar
  if (s.fails + 1 >= 2 && s.stage !== 'a' && s.stage !== 'b') {
    const prev = STAGES[STAGES.indexOf(s.stage) - 1]!;
    return { stage: prev, fails: 0, fast: false, result: 'back' };
  }
  if (s.fails + 1 >= 2 && s.stage === 'b') return { stage: 'a', fails: 0, fast: false, result: 'back' };
  return { ...s, fails: s.fails + 1, result: 'retry' };
}
