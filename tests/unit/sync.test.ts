/** Dos «dispositivos» (dos bases de datos) sincronizando contra una nube en memoria. */
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('navigator', { language: 'es-ES' });
const { KimiGoDB } = await import('../../src/db/index.ts');
const { SyncEngine } = await import('../../src/app/sync.ts');
const { newCard, review, Rating } = await import('../../src/core/srs/index.ts');
type Remote = import('../../src/app/sync.ts').SyncRemote;
type Row = import('../../src/app/sync.ts').RemoteRow;

class MemKV {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

/** Nube en memoria: como la tabla `progress` de Supabase (updated_at lo pone el servidor). */
function memCloud(): Remote & { rows: Map<string, Row> } {
  const rows = new Map<string, Row>();
  let clock = 0;
  return {
    rows,
    async pull(since) {
      return [...rows.values()]
        .filter((r) => !since || r.updated_at > since)
        .sort((a, b) => a.updated_at.localeCompare(b.updated_at));
    },
    async push(list) {
      // como Postgres: un upsert no puede tocar la misma fila dos veces
      if (new Set(list.map((r) => `${r.tbl}|${r.key}`)).size !== list.length)
        throw new Error('ON CONFLICT DO UPDATE command cannot affect row a second time');
      for (const r of list)
        rows.set(`${r.tbl}|${r.key}`, {
          ...r,
          data: JSON.parse(JSON.stringify(r.data)),
          updated_at: String(++clock).padStart(10, '0'),
        });
    },
  };
}

const device = (name: string) => {
  const db = new KimiGoDB(`sync-${name}-${Math.random()}`);
  return { db, eng: new SyncEngine(db, new MemKV(), name) };
};

describe('sincronización', () => {
  it('lo hecho en el móvil aparece en el ordenador, y viceversa, sin perder nada', async () => {
    const cloud = memCloud();
    const phone = device('phone');
    const pc = device('pc');
    const now = new Date('2026-12-02T10:00:00Z');
    // móvil: aprende あ y completa un grupo
    await phone.db.cards.put(review(newCard('kana.あ', 'read', 'kana', now), Rating.Good, now));
    await phone.db.writing.put({ char: 'あ', stage: 'done', fails: 0, updated: 1 });
    await phone.db.groups.put({ id: 'hira-あ', step: 10, done: true, best: 9, updated: 1 });
    await phone.db.attempts.add({
      exerciseType: 'KR',
      skill: 'reading',
      correct: true,
      score: 1,
      ms: 900,
      hints: 0,
      at: 1,
    });
    expect(phone.eng.pending).toBe(4);
    await phone.eng.sync(cloud);
    expect(phone.eng.pending).toBe(0);
    // ordenador: tenía otra cosa hecha
    await pc.db.themes.put({
      theme: 'T01',
      active: true,
      star: 1,
      lessonsDone: [],
      unitsDone: ['L.T01.1#vocab'],
      examPassed: [],
      lastTouched: 5,
    });
    await pc.eng.sync(cloud, { full: true });
    expect(await pc.db.writing.get('あ')).toMatchObject({ stage: 'done' });
    expect(await pc.db.groups.get('hira-あ')).toMatchObject({ done: true });
    const card = await pc.db.cards.get('kana.あ#read');
    expect(card?.fsrs.due).toBeInstanceOf(Date);
    expect(await pc.db.attempts.count()).toBe(1);
    // vuelta al móvil: recibe el tema del ordenador; sus intentos no se duplican
    await phone.eng.sync(cloud);
    expect(await phone.db.themes.get('T01')).toMatchObject({ unitsDone: ['L.T01.1#vocab'] });
    expect(await phone.db.attempts.count()).toBe(1);
  });

  it('cambios en los dos dispositivos se fusionan (no gana sin más el último)', async () => {
    const cloud = memCloud();
    const a = device('a');
    const b = device('b');
    await a.db.themes.put({
      theme: 'T02',
      active: true,
      star: 1,
      lessonsDone: [],
      unitsDone: ['u1'],
      examPassed: [],
      unitBest: { u1: 9 },
      lastTouched: 1,
    });
    await a.eng.sync(cloud);
    await b.db.themes.put({
      theme: 'T02',
      active: true,
      star: 1,
      lessonsDone: [],
      unitsDone: ['u2'],
      examPassed: [],
      unitBest: { u2: 8 },
      lastTouched: 2,
    });
    await b.eng.sync(cloud); // b fusiona u1 + u2 y lo sube
    await a.eng.sync(cloud);
    expect((await a.db.themes.get('T02'))?.unitsDone?.sort()).toEqual(['u1', 'u2']);
    expect((await b.db.themes.get('T02'))?.unitBest).toEqual({ u1: 9, u2: 8 });
  });

  it('una sincronización completa repetida no duplica intentos', async () => {
    const cloud = memCloud();
    const a = device('a2');
    const b = device('b2');
    await a.db.attempts.add({ exerciseType: 'R1', skill: 'reading', correct: true, score: 1, ms: 1, hints: 0, at: 1 });
    await a.eng.sync(cloud);
    await b.eng.sync(cloud, { full: true });
    await b.eng.sync(cloud, { full: true });
    expect(await b.db.attempts.count()).toBe(1);
    expect(cloud.rows.size).toBe(1);
  });

  it('intentos de antes de la v0.4 (sin clave global) se suben sin chocar entre sí', async () => {
    const cloud = memCloud();
    const name = `legacy-${Math.random()}`;
    // base de datos «antigua»: intentos escritos sin el motor de sincronización (sin rk)
    const old = new KimiGoDB(name);
    await old.attempts.bulkAdd(
      [1, 2, 3].map((at) => ({
        exerciseType: 'R1',
        skill: 'reading' as const,
        correct: true,
        score: 1,
        ms: 1,
        hints: 0,
        at,
      })),
    );
    old.close();
    const db = new KimiGoDB(name);
    const eng = new SyncEngine(db, new MemKV(), 'legacy');
    expect((await db.attempts.toArray()).every((a) => !a.rk)).toBe(true);
    await eng.sync(cloud, { full: true });
    expect([...cloud.rows.keys()].filter((k) => k.startsWith('attempts|'))).toHaveLength(3);
    const rks = (await db.attempts.toArray()).map((a) => a.rk);
    expect(new Set(rks).size).toBe(3);
    // estables: una segunda sincronización no crea filas nuevas
    await eng.sync(cloud, { full: true });
    expect([...cloud.rows.keys()].filter((k) => k.startsWith('attempts|'))).toHaveLength(3);
  });
});
