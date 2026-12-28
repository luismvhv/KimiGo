/** KG-08: exámenes por sección (bloqueo, composición y veredicto). */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import type { FudeGroup, KanaItem, KanjiItem } from '../../src/core/content/schema.ts';
import {
  EXAM_SPEC,
  buildSectionExam,
  examGate,
  examRecord,
  retryAt,
  sectionGroups,
  sectionOf,
  sectionVerdict,
} from '../../src/core/exams/sections.ts';
import { COOLDOWN_MS } from '../../src/core/exams/index.ts';

const read = <T>(f: string) => JSON.parse(fs.readFileSync(`public/data/${f}`, 'utf8')) as T;
const groups = read<FudeGroup[]>('groups.json');
const kana = read<KanaItem[]>('kana.json');
const kanji1 = read<KanjiItem[]>('kanji/grade-1.json');
const kanji3 = read<KanjiItem[]>('kanji/grade-3.json');

describe('KG-08: bloqueo por sección', () => {
  it('cada sección cubre sus grupos y ninguno se queda fuera', () => {
    const all = (['hira', 'kata', 'kanji1', 'kanji2', 'kanji3'] as const).flatMap((s) => sectionGroups(s, groups));
    expect(all.length).toBe(groups.length);
    for (const g of groups) expect(sectionGroups(sectionOf(g)!, groups)).toContain(g);
  });
  it('bloqueado hasta completar todos los grupos de la sección; el siguiente es el primero que falta', () => {
    const hira = sectionGroups('hira', groups);
    const none = examGate('hira', groups, () => false);
    expect(none).toMatchObject({ unlocked: false, done: 0, total: hira.length, next: hira[0] });
    const almost = examGate('hira', groups, (id) => id !== hira.at(-1)!.id);
    expect(almost.unlocked).toBe(false);
    expect(almost.missing).toEqual([hira.at(-1)]);
    expect(examGate('hira', groups, () => true).unlocked).toBe(true);
    // los grupos de katakana no cuentan para el de hiragana
    expect(examGate('hira', groups, (id) => id.startsWith('hira')).unlocked).toBe(true);
    expect(examGate('kata', groups, (id) => id.startsWith('hira')).unlocked).toBe(false);
  });
  it('si ya se aprobó, se puede repetir aunque falte algún grupo', () => {
    expect(examGate('kanji1', groups, () => false, true).unlocked).toBe(true);
  });
  it('el antiguo examen de kana cuenta como aprobado de los dos silabarios', () => {
    expect(examRecord('hira', { kanaExamPassed: true }).passedAt).toBeTruthy();
    expect(examRecord('kata', { kanaExamPassed: true }).passedAt).toBeTruthy();
    expect(examRecord('kanji1', { kanaExamPassed: true }).passedAt).toBeUndefined();
  });
  it('tras suspender hay que esperar 24 h', () => {
    const now = 1_000_000_000;
    expect(retryAt({ lastFail: now - 1000 }, now)).toBe(now - 1000 + COOLDOWN_MS);
    expect(retryAt({ lastFail: now - COOLDOWN_MS - 1 }, now)).toBe(0);
    expect(retryAt({ lastFail: now, passedAt: now - 5 }, now)).toBe(0);
  });
});

describe('KG-08: composición', () => {
  const data = { groups, kana, kanji: [] as KanjiItem[], seed: 7 };
  it('hiragana: 10 de lectura y 10 de escritura, sin repetir grafo y solo de hiragana', () => {
    const ex = buildSectionExam('hira', data);
    expect(ex).toHaveLength(20);
    expect(ex.filter((e) => e.skill === 'reading')).toHaveLength(EXAM_SPEC.hira.read);
    const chars = ex.map((e) => (e.type === 'KR' ? e.kana.char : e.type === 'TRACE' ? e.char : '?'));
    expect(new Set(chars).size).toBe(20);
    for (const c of chars) expect(c).toMatch(/^[\u3041-\u309f]$/);
    expect(chars).not.toContain('っ');
    // la escritura muestra el sonido aunque se hayan quitado los ruedines
    for (const e of ex) if (e.type === 'TRACE') expect(e.reveal).toBe(true);
  });
  it('reparte las preguntas entre muchos grupos y alterna destrezas', () => {
    const ex = buildSectionExam('kata', data);
    const groupOf = new Map(sectionGroups('kata', groups).flatMap((g) => g.chars.map((c) => [c, g.id])));
    const used = new Set(ex.map((e) => groupOf.get(e.type === 'KR' ? e.kana.char : e.type === 'TRACE' ? e.char : '')));
    expect(used.size).toBeGreaterThanOrEqual(10);
    expect(ex.slice(0, 4).map((e) => e.skill)).toContain('writing');
  });
  it('prioriza lo peor recordado', () => {
    const weakId = kana.find((k) => k.char === 'ぬ')!.id;
    for (let seed = 1; seed < 6; seed++) {
      const ex = buildSectionExam('hira', { ...data, seed, weakness: (id) => (id === weakId ? 1 : 0) });
      expect(ex.some((e) => e.itemId === weakId)).toBe(true);
    }
  });
  it('kanji: significado, lectura de palabras y escritura en su palabra, del curso pedido', () => {
    const ex = buildSectionExam('kanji3', { ...data, kanji: kanji3 });
    expect(ex).toHaveLength(20);
    expect(ex.filter((e) => e.type === 'KM')).toHaveLength(6);
    const kw = ex.filter((e) => e.type === 'KW');
    expect(kw).toHaveLength(6);
    for (const e of kw) {
      if (e.type !== 'KW') continue;
      expect(e.word).toContain(e.char);
      expect(new Set(e.options).size).toBe(4);
      expect(e.answer).toBeGreaterThanOrEqual(0);
    }
    const tr = ex.filter((e) => e.type === 'TRACE');
    expect(tr).toHaveLength(8);
    const grade3 = new Set(kanji3.map((k) => k.char));
    for (const e of ex) if (e.type === 'TRACE' || e.type === 'KW') expect(grade3.has(e.char)).toBe(true);
  });
  it('es determinista con la semilla', () => {
    const a = buildSectionExam('kanji1', { ...data, kanji: kanji1, seed: 3 });
    const b = buildSectionExam('kanji1', { ...data, kanji: kanji1, seed: 3 });
    expect(a.map((e) => e.itemId)).toEqual(b.map((e) => e.itemId));
  });
});

describe('KG-08: veredicto', () => {
  it('≥ 80 % lectura y ≥ 70 % escritura, con la lista de fallos', () => {
    const ex = buildSectionExam('hira', { groups, kana, kanji: [], seed: 1 });
    const res = ex.map((e, i) => ({ ex: e, correct: !(e.skill === 'writing' && i % 7 === 0) }));
    const v = sectionVerdict(res);
    expect(v.read).toBe(1);
    expect(v.failed.every((e) => e.skill === 'writing')).toBe(true);
    expect(v.passed).toBe(v.write >= 0.7);
    expect(sectionVerdict(ex.map((e) => ({ ex: e, correct: e.skill === 'writing' }))).passed).toBe(false);
  });
});
