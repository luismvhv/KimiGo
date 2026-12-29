/**
 * Estado persistente local-first (PLAN §6.1) con Dexie sobre IndexedDB, y copias JSON.
 */
import type { ExamRecord, ExamSection } from '../core/exams/sections.ts';
import type { GoalId } from '../core/challenge/index.ts';
import type { JlptLevel, Placement } from '../core/jlpt/index.ts';

/** Mejor y último simulacro de un nivel */
export interface MockRecord {
  best: number;
  last: number;
  at: number;
  passedAt?: number;
}

export type DojoMode = 'challenge' | 'exams' | 'ai';
import Dexie, { type EntityTable } from 'dexie';
import type { CardRow } from '../core/srs/index.ts';
import type { Gloss, Grade, Lang, Skill, Star } from '../core/content/schema.ts';
import type { Mode } from '../core/pace/index.ts';

export interface Attempt {
  id?: number;
  /** clave global para sincronizar (`dispositivo:uuid`) */
  rk?: string;
  cardId?: string;
  itemId?: string;
  exerciseType: string;
  skill: Skill;
  correct: boolean;
  score: number;
  ms: number;
  hints: number;
  at: number;
  detail?: unknown;
}

export interface ThemeProgress {
  theme: string;
  active: boolean;
  star: Star;
  lessonsDone: string[];
  /** unidades superadas (`L.T01.1#vocab`) y mejor nota de cada una */
  unitsDone?: string[];
  unitBest?: Record<string, number>;
  examPassed: Star[];
  lastTouched: number;
}

/** Etapa de escritura de cada carácter (a–f) y si ya entró en el SRS. */
export interface WritingProgress {
  char: string;
  stage: 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'done';
  fails: number;
  updated: number;
}

export interface Profile {
  /** última modificación (para fusionar entre dispositivos) */
  updatedAt?: number;
  id: 'me';
  uiLang: Lang;
  writingGrade: Grade;
  dailyMinutes: number;
  mode: Mode;
  startDate: string;
  targetDate: string;
  targets: { kanjiRead: number; kanjiWrite: number; words: number };
  asrEngine: 'webspeech' | 'cloud' | 'vosk';
  romajiTrainingWheels: boolean;
  /** rōmaji debajo del japonés en Dōjō */
  romajiInDojo?: boolean;
  /** aprobado el examen de kana (los dos silabarios): apaga el rōmaji */
  kanaExamPassed: boolean;
  kanaExamLastFail?: number;
  /** exámenes por sección de Fude (KG-08) */
  exams?: Partial<Record<ExamSection, ExamRecord>>;
  /** reto personal del Dōjō (KG-09): meta elegida; fecha y minutos van en targetDate y dailyMinutes */
  challenge?: { goal: GoalId; custom?: string; createdAt: number };
  /** exámenes oficiales (KG-09): prueba de nivel y simulacros */
  jlpt?: {
    placement?: Placement;
    placedAt?: number;
    mocks?: Partial<Record<JlptLevel, MockRecord>>;
  };
  /** modo principal del Dōjō (KG-09): el que se propone en «Continuar» */
  dojoMode?: DojoMode;
  studyDaysPerWeek: number;
  placementDone: boolean;
  /** protector de racha disponible esta semana */
  streakShieldWeek?: string;
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  minutes: number;
  reviews: number;
  newItems: number;
}

/** Progreso de un grupo de Fude: paso en el que va, si está completado y mejor nota de la práctica. */
export interface GroupProgress {
  id: string;
  step: number;
  done: boolean;
  best?: number;
  updated: number;
}

/** Lección a medida generada con IA (KG-09): el contenido validado y su progreso. */
export interface AiLessonRow {
  id: string;
  topic: string;
  createdAt: number;
  /** contenido (AiLesson validado con zod) */
  lesson: unknown;
  /** unidades superadas */
  done?: string[];
  updated: number;
}

export interface Mnemonic {
  itemId: string;
  text: Gloss | string;
}

export class KimiGoDB extends Dexie {
  cards!: EntityTable<CardRow, 'id'>;
  attempts!: EntityTable<Attempt, 'id'>;
  themes!: EntityTable<ThemeProgress, 'theme'>;
  writing!: EntityTable<WritingProgress, 'char'>;
  profile!: EntityTable<Profile, 'id'>;
  days!: EntityTable<DayLog, 'date'>;
  mnemonics!: EntityTable<Mnemonic, 'itemId'>;
  groups!: EntityTable<GroupProgress, 'id'>;
  ai!: EntityTable<AiLessonRow, 'id'>;

  constructor(name = 'kimigo') {
    super(name);
    this.version(1).stores({
      cards: 'id, itemId, facet, deck, fsrs.due, leech',
      attempts: '++id, cardId, itemId, exerciseType, skill, at',
      themes: 'theme, active',
      writing: 'char, stage',
      profile: 'id',
      days: 'date',
      mnemonics: 'itemId',
    });
    // v2: progreso de los grupos de Fude
    this.version(2).stores({ groups: 'id' });
    // v3: lecciones a medida generadas con IA (KG-09)
    this.version(3).stores({ ai: 'id, createdAt' });
    // Si otra pestaña con una versión más nueva necesita actualizar la base de datos, esta la suelta
    // y se recarga (si no, la otra se quedaría esperando para siempre: pantalla «Cargando…»).
    this.on('versionchange', () => {
      this.close();
      if (typeof location !== 'undefined') location.reload();
      return false;
    });
  }
}

export const db = new KimiGoDB();

export function defaultProfile(now = new Date()): Profile {
  const target = new Date(now);
  target.setMonth(target.getMonth() + 6);
  return {
    id: 'me',
    uiLang: navigator.language?.startsWith('en') ? 'en' : 'es',
    writingGrade: 0,
    dailyMinutes: 60,
    mode: 'normal',
    startDate: now.toISOString().slice(0, 10),
    targetDate: target.toISOString().slice(0, 10),
    targets: { kanjiRead: 440, kanjiWrite: 240, words: 1300 },
    asrEngine: 'webspeech',
    romajiTrainingWheels: true,
    kanaExamPassed: false,
    studyDaysPerWeek: 6,
    placementDone: false,
  };
}

export async function getProfile(d: KimiGoDB = db): Promise<Profile> {
  const p = await d.profile.get('me');
  if (p) return p;
  const fresh = defaultProfile();
  await d.profile.put(fresh);
  return fresh;
}

// ── Copias (PLAN §6.1, §13) ─────────────────────────────────────────────────

const TABLES = ['cards', 'attempts', 'themes', 'writing', 'profile', 'days', 'mnemonics', 'groups'] as const;
type TableName = (typeof TABLES)[number];

export interface Backup {
  app: 'kimigo';
  schema: 1;
  exportedAt: string;
  tables: Record<TableName, unknown[]>;
}

/** Fechas ↔ JSON: las Date de FSRS se guardan como {"$d": iso}. */
const enc = (_k: string, v: unknown) => v;
export function reviveDates(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(reviveDates);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.$d === 'string' && Object.keys(o).length === 1) return new Date(o.$d);
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, reviveDates(x)]));
  }
  return v;
}
export function encodeDates(v: unknown): unknown {
  if (v instanceof Date) return { $d: v.toISOString() };
  if (Array.isArray(v)) return v.map(encodeDates);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encodeDates(x)]));
  return v;
}

export async function exportBackup(d: KimiGoDB = db): Promise<string> {
  const tables = {} as Record<TableName, unknown[]>;
  for (const t of TABLES) tables[t] = (await d.table(t).toArray()).map(encodeDates);
  const b: Backup = { app: 'kimigo', schema: 1, exportedAt: new Date().toISOString(), tables };
  return JSON.stringify(b, enc);
}

export async function importBackup(json: string, d: KimiGoDB = db): Promise<void> {
  const b = JSON.parse(json) as Backup;
  if (b.app !== 'kimigo' || b.schema !== 1) throw new Error('backup no reconocido');
  await d.transaction(
    'rw',
    TABLES.map((t) => d.table(t)),
    async () => {
      for (const t of TABLES) {
        await d.table(t).clear();
        await d.table(t).bulkPut((b.tables[t] ?? []).map(reviveDates));
      }
    },
  );
}

export async function wipe(d: KimiGoDB = db): Promise<void> {
  await d.transaction(
    'rw',
    TABLES.map((t) => d.table(t)),
    async () => {
      for (const t of TABLES) await d.table(t).clear();
    },
  );
}

/** Pide al navegador que no borre IndexedDB. */
export async function persist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
