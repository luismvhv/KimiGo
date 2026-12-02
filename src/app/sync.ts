/**
 * Sincronización local-first del progreso con la nube.
 *  - Ganchos de Dexie apuntan en una cola (outbox) cada registro que cambia en el dispositivo.
 *  - pull: trae lo que cambió en la nube desde el último cursor y lo fusiona con lo local (mergeRecord).
 *  - push: sube los registros pendientes.
 * El almacén remoto es una interfaz: en la app, Supabase; en los tests, uno en memoria.
 */
import type { IndexableType } from 'dexie';
import { encodeDates, reviveDates, type KimiGoDB } from '../db/index.ts';
import { keyOf, mergeRecord, sameRecord, SYNC_TABLES, type SyncTable } from '../core/sync/merge.ts';

export interface RemoteRow {
  tbl: SyncTable;
  key: string;
  data: unknown;
  updated_at: string;
}

export interface SyncRemote {
  /** filas cambiadas después de `since` (todas si no hay cursor), en orden de updated_at */
  pull(since: string | undefined): Promise<RemoteRow[]>;
  push(rows: { tbl: SyncTable; key: string; data: unknown }[]): Promise<void>;
}

/** Almacén clave-valor pequeño para la cola y el cursor (localStorage en la app). */
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

type Rec = Record<string, unknown>;

export interface SyncResult {
  pulled: number;
  pushed: number;
}

export class SyncEngine {
  private applying = false;
  private running: Promise<SyncResult> | undefined;
  private outbox: Record<string, string[]>;
  onDirty?: () => void;

  constructor(
    private db: KimiGoDB,
    private kv: KV,
    readonly deviceId: string,
    private ns = 'kimigo.sync',
  ) {
    this.outbox = JSON.parse(kv.getItem(`${ns}.outbox`) ?? '{}') as Record<string, string[]>;
    this.installHooks();
  }

  /** Registros pendientes de subir. */
  get pending(): number {
    return Object.values(this.outbox).reduce((s, k) => s + k.length, 0);
  }

  private save() {
    this.kv.setItem(`${this.ns}.outbox`, JSON.stringify(this.outbox));
  }

  private mark(tbl: SyncTable, pk: unknown) {
    const k = String(pk);
    const list = (this.outbox[tbl] ??= []);
    if (!list.includes(k)) {
      list.push(k);
      this.save();
    }
    this.onDirty?.();
  }

  private installHooks() {
    for (const tbl of SYNC_TABLES) {
      const table = this.db.table(tbl);
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      const eng = this;
      table.hook('creating', function (pk, obj) {
        const rec = obj as Rec;
        if (tbl === 'attempts' && !rec.rk) rec.rk = `${eng.deviceId}:${crypto.randomUUID()}`;
        if (eng.applying) return;
        this.onsuccess = (key) => eng.mark(tbl, key ?? pk);
      });
      table.hook('updating', function (_mods, pk) {
        if (eng.applying) return;
        this.onsuccess = () => eng.mark(tbl, pk);
      });
    }
  }

  /** Marca todo lo local como pendiente (primera sincronización de una cuenta). */
  async markAll(): Promise<void> {
    for (const tbl of SYNC_TABLES) {
      const keys = (await this.db.table(tbl).toCollection().primaryKeys()).map(String);
      this.outbox[tbl] = [...new Set([...(this.outbox[tbl] ?? []), ...keys])];
    }
    this.save();
  }

  resetCursor(): void {
    this.kv.removeItem(`${this.ns}.cursor`);
  }

  /** Trae y fusiona lo remoto; después sube lo pendiente. Una sola ejecución a la vez. */
  sync(remote: SyncRemote, opts: { full?: boolean } = {}): Promise<SyncResult> {
    if (!this.running)
      this.running = (async () => {
        try {
          if (opts.full) {
            this.resetCursor();
            await this.markAll();
          }
          const pulled = await this.pull(remote);
          const pushed = await this.push(remote);
          return { pulled, pushed };
        } finally {
          this.running = undefined;
        }
      })();
    return this.running;
  }

  private pkOf(tbl: SyncTable, key: string): unknown {
    return tbl === 'attempts' ? Number(key) : key;
  }

  async push(remote: SyncRemote): Promise<number> {
    let n = 0;
    for (const tbl of SYNC_TABLES) {
      const keys = [...(this.outbox[tbl] ?? [])];
      if (!keys.length) continue;
      const rows = (await this.db.table(tbl).bulkGet(keys.map((k) => this.pkOf(tbl, k) as IndexableType))) as (
        Rec | undefined
      )[];
      const present = rows.filter((r): r is Rec => !!r);
      // intentos de antes de la v0.4: no tienen clave global; se les da una estable y se guarda
      if (tbl === 'attempts') {
        const missing = present.filter((r) => !r.rk);
        for (const r of missing) r.rk = `${this.deviceId}:${crypto.randomUUID()}`;
        if (missing.length) await this.apply(() => this.db.attempts.bulkPut(missing as never[]));
      }
      // una fila por clave (Postgres rechaza un upsert que toca la misma fila dos veces)
      const byKey = new Map<string, { tbl: SyncTable; key: string; data: unknown }>();
      for (const r of present) {
        const key = keyOf(tbl, r);
        if (!key || key === 'undefined') continue;
        const data = tbl === 'attempts' ? { ...r, id: undefined } : r;
        byKey.set(key, { tbl, key, data: encodeDates(data) });
      }
      const payload = [...byKey.values()];
      for (let i = 0; i < payload.length; i += 500) await remote.push(payload.slice(i, i + 500));
      this.outbox[tbl] = (this.outbox[tbl] ?? []).filter((k) => !keys.includes(k));
      this.save();
      n += payload.length;
    }
    return n;
  }

  async pull(remote: SyncRemote): Promise<number> {
    const cursor = this.kv.getItem(`${this.ns}.cursor`) ?? undefined;
    const rows = await remote.pull(cursor);
    if (!rows.length) return 0;
    let knownRks: Set<string> | undefined;
    let changed = 0;
    for (const row of rows) {
      const remoteRec = reviveDates(row.data) as Rec;
      const table = this.db.table(row.tbl);
      if (row.tbl === 'attempts') {
        if (row.key.startsWith(`${this.deviceId}:`)) continue; // mis propios intentos
        knownRks ??= new Set((await this.db.attempts.toArray()).map((a) => a.rk ?? ''));
        if (knownRks.has(row.key)) continue;
        knownRks.add(row.key);
        await this.apply(() => table.add({ ...remoteRec, id: undefined, rk: row.key }));
        changed++;
        continue;
      }
      const local = (await table.get(row.key)) as Rec | undefined;
      const dirty = (this.outbox[row.tbl] ?? []).includes(row.key);
      const merged = row.tbl === 'mnemonics' && dirty && local ? local : mergeRecord(row.tbl, local, remoteRec);
      if (!sameRecord(merged, local)) {
        await this.apply(() => table.put(merged));
        changed++;
      }
      // si lo local aportaba algo que la nube no tiene, se vuelve a subir la versión fusionada
      if (!sameRecord(encodeDates(merged), row.data)) this.mark(row.tbl, row.key);
    }
    this.kv.setItem(`${this.ns}.cursor`, rows[rows.length - 1]!.updated_at);
    return changed;
  }

  private async apply(fn: () => Promise<unknown>) {
    this.applying = true;
    try {
      await fn();
    } finally {
      this.applying = false;
    }
  }
}
