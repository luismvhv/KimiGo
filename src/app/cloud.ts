/**
 * Cuenta y sincronización en la nube (opcional): inicio de sesión con Google vía Supabase Auth y
 * sincronización del progreso. Sin sesión, la app funciona igual que siempre (solo en el dispositivo).
 */
import { signal } from '@preact/signals';
import { db } from '../db/index.ts';
import { SyncEngine } from './sync.ts';
import { SESSION_KEY } from '../engines/cloud/config.ts';
import { boot, refresh } from './store.ts';

export interface CloudUser {
  id: string;
  email?: string;
  name?: string;
  avatar?: string;
}

export const cloudUser = signal<CloudUser | undefined>(undefined);
export const syncState = signal<{
  status: 'idle' | 'syncing' | 'ok' | 'error' | 'offline';
  at?: number;
  error?: string;
}>({ status: 'idle' });

const kv = typeof localStorage !== 'undefined' ? localStorage : undefined;
function deviceId(): string {
  let id = kv?.getItem('kimigo.device');
  if (!id) {
    id = crypto.randomUUID().slice(0, 8);
    kv?.setItem('kimigo.device', id);
  }
  return id;
}

export const engine = kv ? new SyncEngine(db, kv, deviceId()) : undefined;

const sb = () => import('../engines/cloud/supabase.ts');

let timer: ReturnType<typeof setTimeout> | undefined;
let wired = false;

/** Sincroniza ahora (si hay sesión). `full`: primera vez de esta cuenta en este dispositivo. */
export async function syncNow(full = false): Promise<void> {
  const user = cloudUser.value;
  if (!user || !engine) return;
  if (!navigator.onLine) {
    syncState.value = { status: 'offline' };
    return;
  }
  syncState.value = { ...syncState.value, status: 'syncing' };
  try {
    const { supabaseRemote } = await sb();
    const r = await engine.sync(supabaseRemote(user.id), { full });
    if (r.pulled) {
      await refresh();
      if (full) await boot(); // el perfil puede haber cambiado (idioma, metas…)
    }
    syncState.value = { status: 'ok', at: Date.now() };
  } catch (e) {
    syncState.value = { status: 'error', error: String((e as Error)?.message ?? e), at: Date.now() };
  }
}

function wire() {
  if (wired || !engine) return;
  wired = true;
  // tras cada cambio local, subir a los pocos segundos
  engine.onDirty = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 4000);
  };
  // al ocultar la app (cambiar de app, apagar pantalla), subir lo pendiente
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void syncNow();
    else void syncNow();
  });
  addEventListener('online', () => void syncNow());
  setInterval(() => void syncNow(), 5 * 60 * 1000);
}

function setUser(u: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null | undefined) {
  cloudUser.value = u
    ? {
        id: u.id,
        email: u.email,
        name: (u.user_metadata?.full_name ?? u.user_metadata?.name) as string | undefined,
        avatar: (u.user_metadata?.avatar_url ?? u.user_metadata?.picture) as string | undefined,
      }
    : undefined;
}

/**
 * Al arrancar: solo se carga Supabase si hay una sesión guardada o se vuelve del login de Google
 * (así quien no usa cuenta no descarga nada extra).
 */
export async function initCloud(): Promise<void> {
  const returning = /[?&]code=/.test(location.search);
  if (!returning && !kv?.getItem(SESSION_KEY)) return;
  const { getClient } = await sb();
  const client = getClient();
  const { data } = await client.auth.getSession(); // también canjea el ?code= del login
  if (returning) history.replaceState(null, '', location.pathname + location.hash);
  setUser(data.session?.user);
  client.auth.onAuthStateChange((_ev, session) => setUser(session?.user));
  if (!cloudUser.value) return;
  wire();
  const firstTime = kv?.getItem('kimigo.sync.account') !== cloudUser.value.id;
  if (firstTime) kv?.setItem('kimigo.sync.account', cloudUser.value.id);
  await syncNow(firstTime);
}

export async function signInWithGoogle(): Promise<void> {
  const { getClient } = await sb();
  const redirectTo = `${location.origin}${import.meta.env.BASE_URL}`;
  // se vuelve a la misma pantalla tras el login
  sessionStorage.setItem('kimigo.returnHash', location.hash);
  const { error } = await getClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  if (error) syncState.value = { status: 'error', error: error.message };
}

/** Cerrar sesión: el progreso se queda en el dispositivo y en la nube. */
export async function signOut(): Promise<void> {
  await syncNow();
  const { getClient } = await sb();
  await getClient().auth.signOut();
  cloudUser.value = undefined;
  syncState.value = { status: 'idle' };
}

/** Tras volver del login, recuperar la pantalla en la que estaba. */
export function restoreReturnHash(): void {
  const h = sessionStorage.getItem('kimigo.returnHash');
  if (h && /[?&]code=/.test(location.search)) {
    sessionStorage.removeItem('kimigo.returnHash');
    location.hash = h;
  }
}
