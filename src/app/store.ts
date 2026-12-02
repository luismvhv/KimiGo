/** Estado global de la app (signals) sincronizado con IndexedDB. */
import { computed, signal } from '@preact/signals';
import {
  db,
  getProfile,
  type GroupProgress,
  type Profile,
  type ThemeProgress,
  type WritingProgress,
  type DayLog,
} from '../db/index.ts';
import type { CardRow } from '../core/srs/index.ts';
import { knowsKanji } from '../core/srs/index.ts';
import { lang } from '../i18n/index.ts';

export const profile = signal<Profile | undefined>(undefined);
export const cards = signal<Map<string, CardRow>>(new Map());
export const themeProgress = signal<Map<string, ThemeProgress>>(new Map());
export const writing = signal<Map<string, WritingProgress>>(new Map());
export const days = signal<DayLog[]>([]);
export const ready = signal(false);
export const groupProgress = signal<Map<string, GroupProgress>>(new Map());

/** Problema al arrancar: base de datos bloqueada por otra pestaña o error inesperado. */
export const bootProblem = signal<{ kind: 'blocked' | 'error'; message?: string } | undefined>(undefined);

export async function boot(): Promise<void> {
  // Otra pestaña (a menudo dormida en segundo plano) con una versión anterior mantiene abierta la
  // base de datos: se avisa y la app sigue sola en cuanto se libere.
  db.on('blocked', () => {
    if (!ready.value) bootProblem.value = { kind: 'blocked' };
  });
  try {
    const p = await getProfile();
    profile.value = p;
    lang.value = p.uiLang;
    await refresh();
    bootProblem.value = undefined;
    ready.value = true;
  } catch (e) {
    bootProblem.value = { kind: 'error', message: String((e as Error)?.message ?? e) };
  }
}

/** Reparar: quita el service worker y la caché de la app (no toca el progreso) y recarga. */
export async function repairApp(): Promise<void> {
  try {
    for (const r of (await navigator.serviceWorker?.getRegistrations?.()) ?? []) await r.unregister();
    for (const k of (await caches?.keys?.()) ?? []) await caches.delete(k);
  } finally {
    location.reload();
  }
}

export async function refresh(): Promise<void> {
  const [cs, ts, ws, ds, gs] = await Promise.all([
    db.cards.toArray(),
    db.themes.toArray(),
    db.writing.toArray(),
    db.days.toArray(),
    db.groups.toArray(),
  ]);
  groupProgress.value = new Map(gs.map((g) => [g.id, g]));
  cards.value = new Map(cs.map((c) => [c.id, c]));
  themeProgress.value = new Map(ts.map((t) => [t.theme, t]));
  writing.value = new Map(ws.map((w) => [w.char, w]));
  days.value = ds.sort((a, b) => a.date.localeCompare(b.date));
}

export async function saveProfile(patch: Partial<Profile>): Promise<void> {
  const p = { ...(profile.value ?? (await getProfile())), ...patch, updatedAt: Date.now() };
  await db.profile.put(p);
  profile.value = p;
  if (patch.uiLang) lang.value = patch.uiLang;
}

/** Kanji que ya se saben leer: su furigana desaparece en Dōjō (PLAN §4.1). */
export const knownKanji = computed(() => {
  const s = new Set<string>();
  for (const c of cards.value.values())
    if (c.itemId.startsWith('kanji.') && c.facet === 'meaning' && knowsKanji(c)) s.add(c.itemId.slice(6));
  return s;
});

export const today = (d = new Date()): string => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

/** Racha de días con actividad, con un protector por semana (un día sin actividad no la rompe). */
export const streak = computed(() => {
  const active = new Set(days.value.filter((d) => d.minutes > 0 || d.reviews > 0).map((d) => d.date));
  let n = 0;
  let shieldUsed = false;
  const d = new Date();
  if (!active.has(today(d))) d.setDate(d.getDate() - 1); // hoy aún cuenta
  for (let i = 0; i < 400; i++) {
    if (active.has(today(d))) n++;
    else if (!shieldUsed && n > 0) shieldUsed = true;
    else break;
    d.setDate(d.getDate() - 1);
  }
  return n;
});
