/** Cliente de Supabase (carga diferida) y almacén remoto de la sincronización. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config.ts';
import type { RemoteRow, SyncRemote } from '../../app/sync.ts';

let client: SupabaseClient | undefined;

export function getClient(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}

/** Tabla `progress` con seguridad por fila: cada usuario solo ve y escribe lo suyo. */
export function supabaseRemote(userId: string): SyncRemote {
  const sb = getClient();
  return {
    async pull(since) {
      const out: RemoteRow[] = [];
      const page = 1000;
      for (let from = 0; ; from += page) {
        let q = sb
          .from('progress')
          .select('tbl,key,data,updated_at')
          .order('updated_at', { ascending: true })
          .order('key')
          .range(from, from + page - 1);
        if (since) q = q.gt('updated_at', since);
        const { data, error } = await q;
        if (error) throw error;
        out.push(...((data ?? []) as RemoteRow[]));
        if (!data || data.length < page) break;
      }
      return out;
    },
    async push(rows) {
      const { error } = await sb.from('progress').upsert(
        rows.map((r) => ({ user_id: userId, tbl: r.tbl, key: r.key, data: r.data })),
        { onConflict: 'user_id,tbl,key' },
      );
      if (error) throw error;
    },
  };
}
