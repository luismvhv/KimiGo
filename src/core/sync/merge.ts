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
  'ai',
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
      // exámenes por sección: un aprobado no se pierde aunque la otra versión sea más nueva
      const le = (local.exams as Record<string, Rec>) ?? {};
      const re = (remote.exams as Record<string, Rec>) ?? {};
      const exams: Record<string, Rec> = { ...le, ...re };
      for (const k of Object.keys(exams)) {
        const a = le[k];
        const b = re[k];
        if (a && b)
          exams[k] =
            num(a.passedAt) && !num(b.passedAt) ? a : num(b.passedAt) && !num(a.passedAt) ? b : win === local ? a : b;
      }
      // simulacros oficiales: la mejor nota y el aprobado tampoco se pierden
      const lj = (local.jlpt as Rec) ?? {};
      const rj = (remote.jlpt as Rec) ?? {};
      const lm = (lj.mocks as Record<string, Rec>) ?? {};
      const rm = (rj.mocks as Record<string, Rec>) ?? {};
      const mocks: Record<string, Rec> = {};
      for (const k of new Set([...Object.keys(lm), ...Object.keys(rm)])) {
        const a = lm[k] ?? {};
        const b = rm[k] ?? {};
        const newer = num(b.at) > num(a.at) ? b : a;
        const passed = [num(a.passedAt), num(b.passedAt)].filter(Boolean);
        mocks[k] = {
          ...newer,
          best: Math.max(num(a.best), num(b.best)),
          ...(passed.length ? { passedAt: Math.min(...passed) } : {}),
        };
      }
      const jlpt = { ...(win === local ? lj : rj), ...(Object.keys(mocks).length ? { mocks } : {}) };
      return {
        ...win,
        kanaExamPassed: !!(local.kanaExamPassed || remote.kanaExamPassed),
        placementDone: !!(local.placementDone || remote.placementDone),
        ...(Object.keys(exams).length ? { exams } : {}),
        ...(Object.keys(jlpt).length ? { jlpt } : {}),
      };
    }
    case 'ai': {
      const win = num(remote.updated) > num(local.updated) ? remote : local;
      const done = [...new Set([...((local.done as string[]) ?? []), ...((remote.done as string[]) ?? [])])];
      return { ...win, done };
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
    case 'ai':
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
