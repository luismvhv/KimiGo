/**
 * Fusión de registros entre dispositivos (sincronización con la nube). Puro.
 * Regla general: nunca perder progreso. Ante dos versiones de un mismo registro se queda la que
 * representa más aprendizaje (más repasos, etapa más avanzada, unidades unidas…).
 */
export const SYNC_TABLES = [
  'cards',
  'attempts',
  'themes',
  'writing',
  'profile',
  'days',
  'mnemonics',
  'groups',
] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

type Rec = Record<string, unknown>;
const num = (v: unknown) => (typeof v === 'number' ? v : 0);
const time = (v: unknown): number =>
  v instanceof Date ? v.getTime() : typeof v === 'string' ? Date.parse(v) || 0 : num(v);

const STAGE_RANK: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, done: 6 };

/** Devuelve la versión fusionada de un registro local y uno remoto (ambos ya con fechas revividas). */
export function mergeRecord(tbl: SyncTable, local: Rec | undefined, remote: Rec): Rec {
  if (!local) return remote;
  switch (tbl) {
    case 'cards': {
      const lf = local.fsrs as Rec;
      const rf = remote.fsrs as Rec;
      const lr = num(lf?.reps);
      const rr = num(rf?.reps);
      const win = rr > lr || (rr === lr && time(rf?.last_review) > time(lf?.last_review)) ? remote : local;
      return {
        ...win,
        lapses: Math.max(num(local.lapses), num(remote.lapses)),
        leech: !!(local.leech || remote.leech),
      };
    }
    case 'writing': {
      const l = STAGE_RANK[String(local.stage)] ?? 0;
      const r = STAGE_RANK[String(remote.stage)] ?? 0;
      return r > l || (r === l && num(remote.updated) > num(local.updated)) ? remote : local;
    }
    case 'groups':
      return {
        ...(num(remote.updated) > num(local.updated) ? remote : local),
        done: !!(local.done || remote.done),
        step: Math.max(num(local.step), num(remote.step)),
        best: Math.max(num(local.best), num(remote.best)),
        updated: Math.max(num(local.updated), num(remote.updated)),
      };
    case 'themes': {
      const newer = num(remote.lastTouched) > num(local.lastTouched) ? remote : local;
      const union = (k: string) => [
        ...new Set([...((local[k] as unknown[]) ?? []), ...((remote[k] as unknown[]) ?? [])]),
      ];
      const lb = (local.unitBest as Record<string, number>) ?? {};
      const rb = (remote.unitBest as Record<string, number>) ?? {};
      const best: Record<string, number> = { ...lb };
      for (const [k, v] of Object.entries(rb)) best[k] = Math.max(best[k] ?? 0, v);
      return {
        ...newer,
        star: Math.max(num(local.star), num(remote.star)) || 1,
        lessonsDone: union('lessonsDone'),
        unitsDone: union('unitsDone'),
        examPassed: union('examPassed'),
        unitBest: best,
        lastTouched: Math.max(num(local.lastTouched), num(remote.lastTouched)),
      };
    }
    case 'profile': {
      const win = num(remote.updatedAt) > num(local.updatedAt) ? remote : local;
      // logros que no se pierden aunque gane la otra versión
      return {
        ...win,
        kanaExamPassed: !!(local.kanaExamPassed || remote.kanaExamPassed),
        placementDone: !!(local.placementDone || remote.placementDone),
      };
    }
    case 'days':
      return {
        date: local.date,
        minutes: Math.max(num(local.minutes), num(remote.minutes)),
        reviews: Math.max(num(local.reviews), num(remote.reviews)),
        newItems: Math.max(num(local.newItems), num(remote.newItems)),
      };
    case 'mnemonics':
    case 'attempts':
    default:
      return remote;
  }
}

/** ¿Son iguales dos registros (para no reescribir ni volver a subir sin necesidad)? */
export const sameRecord = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Clave de un registro en la nube. */
export function keyOf(tbl: SyncTable, rec: Rec): string {
  switch (tbl) {
    case 'cards':
    case 'profile':
    case 'groups':
      return String(rec.id);
    case 'themes':
      return String(rec.theme);
    case 'writing':
      return String(rec.char);
    case 'days':
      return String(rec.date);
    case 'mnemonics':
      return String(rec.itemId);
    case 'attempts':
      return String(rec.rk);
  }
}
