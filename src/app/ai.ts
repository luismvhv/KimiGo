/**
 * Lecciones a medida con IA (KG-09, tipo 3): llamada a la función `lesson-ai` de Supabase,
 * validación de la respuesta y guardado local (sincronizado como tabla `ai`).
 */
import { signal } from '@preact/signals';
import { db, type AiLessonRow } from '../db/index.ts';
import type { LessonPool } from '../core/exercises/index.ts';
import { cleanLesson, type AiLesson } from '../core/ai/lesson.ts';
import { AI_DAILY_LIMIT, type AiLevel } from '../core/ai/schema.ts';
import { cloudUser } from './cloud.ts';

export type AiError =
  | 'offline'
  | 'auth'
  | 'limit'
  | 'not_configured'
  | 'busy'
  | 'timeout'
  | 'refused'
  | 'ai_failed'
  | 'invalid'
  | 'topic'
  | 'server';

const KNOWN: AiError[] = ['auth', 'limit', 'not_configured', 'busy', 'timeout', 'refused', 'ai_failed', 'topic'];

const sb = () => import('../engines/cloud/supabase.ts');

/** Lección que se está generando (sobrevive a cambiar de pantalla). */
export const aiPending = signal<{ topic: string; level: AiLevel } | undefined>(undefined);

/** ¿Es una lección ya validada (las filas solo las escribe esta app)? */
export function isAiLesson(x: unknown): x is AiLesson {
  const l = x as Partial<AiLesson> | undefined;
  return (
    !!l && typeof l.id === 'string' && Array.isArray(l.words) && Array.isArray(l.phrases) && Array.isArray(l.lessons)
  );
}

/** Lecciones creadas, de la más reciente a la más antigua. */
export const aiLessons = (): Promise<AiLessonRow[]> => db.ai.orderBy('createdAt').reverse().toArray();

export async function aiLesson(id: string): Promise<{ row: AiLessonRow; lesson: AiLesson } | undefined> {
  const row = await db.ai.get(id);
  return row && isAiLesson(row.lesson) ? { row, lesson: row.lesson } : undefined;
}

/** Palabras y frases de todas las lecciones con IA (para el repaso espaciado). */
export async function aiPool(): Promise<Pick<LessonPool, 'words' | 'phrases'>> {
  const rows = await db.ai.toArray();
  const ls = rows.map((r) => r.lesson).filter(isAiLesson);
  return { words: ls.flatMap((l) => l.words), phrases: ls.flatMap((l) => l.phrases) };
}

export async function markAiUnit(id: string, unitId: string): Promise<void> {
  const row = await db.ai.get(id);
  if (!row || row.done?.includes(unitId)) return;
  await db.ai.put({ ...row, done: [...(row.done ?? []), unitId], updated: Date.now() });
}

/** Lecciones que quedan hoy (consulta la tabla ai_usage; sin sesión o sin red, undefined). */
export async function aiRemaining(): Promise<number | undefined> {
  if (!cloudUser.value || !navigator.onLine) return undefined;
  try {
    const { getClient } = await sb();
    const day = new Date().toISOString().slice(0, 10);
    const { data, error } = await getClient().from('ai_usage').select('count').eq('day', day).maybeSingle();
    if (error) return undefined;
    const used = (data as { count?: number } | null)?.count ?? 0;
    return Math.max(0, AI_DAILY_LIMIT - used);
  } catch {
    return undefined;
  }
}

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export type CreateResult = { ok: true; id: string; remaining?: number } | { ok: false; error: AiError };

/** Pide una lección nueva al servidor, la valida y la guarda. */
export async function createAiLesson(topic: string, level: AiLevel): Promise<CreateResult> {
  if (!cloudUser.value) return { ok: false, error: 'auth' };
  if (!navigator.onLine) return { ok: false, error: 'offline' };
  if (aiPending.value) return { ok: false, error: 'busy' };
  aiPending.value = { topic, level };
  try {
    return await request(topic, level);
  } finally {
    aiPending.value = undefined;
  }
}

async function request(topic: string, level: AiLevel): Promise<CreateResult> {
  try {
    const { getClient } = await sb();
    const { FunctionsHttpError } = await import('@supabase/supabase-js');
    const { data, error } = await getClient().functions.invoke('lesson-ai', { body: { topic, level } });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const body = (await (error.context as Response).json().catch(() => ({}))) as { error?: string };
        const code = KNOWN.find((k) => k === body.error);
        return { ok: false, error: code ?? 'server' };
      }
      return { ok: false, error: navigator.onLine ? 'server' : 'offline' };
    }
    const res = data as { lesson?: unknown; remaining?: number; level?: AiLevel };
    const id = newId();
    const lesson = cleanLesson(res.lesson, { id, topic, level: res.level ?? level });
    if (!lesson) return { ok: false, error: 'invalid' };
    const now = Date.now();
    await db.ai.put({ id, topic, createdAt: now, lesson, done: [], updated: now });
    return { ok: true, id, remaining: res.remaining };
  } catch {
    return { ok: false, error: navigator.onLine ? 'server' : 'offline' };
  }
}
