/**
 * Siguiente tanda de etimologías por redactar: kanji sin `etymology` en el orden de los grupos de Fude,
 * con tipo, componentes (* = fonético) y lecturas para documentarse. Uso: npm run etymology:next [-- 40]
 */
import fs from 'node:fs';
import path from 'node:path';
import { OUT } from './lib/paths.ts';
import type { FudeGroup, KanjiItem } from '../src/core/content/schema.ts';

const n = Number(process.argv[2] ?? 40);
const groups = JSON.parse(fs.readFileSync(path.join(OUT, 'groups.json'), 'utf8')) as FudeGroup[];
const kanji = new Map(
  [1, 2, 3]
    .flatMap((g) => JSON.parse(fs.readFileSync(path.join(OUT, `kanji/grade-${g}.json`), 'utf8')) as KanjiItem[])
    .map((k) => [k.char, k]),
);
let left = n;
for (const g of groups.filter((x) => x.script === 'kanji')) {
  const todo = g.chars.filter((c) => !kanji.get(c)?.etymology);
  if (!todo.length || left <= 0) continue;
  console.log(`## ${g.id} · ${g.title.es}`);
  for (const c of todo) {
    const k = kanji.get(c)!;
    console.log(
      `${c}  ${k.keyword.es} | ${k.type} | ${k.components.map((x) => x.char + (x.role === 'phonetic' ? '*' : '')).join('+')} | ${k.on.join(',')} | ${k.kun.slice(0, 2).join(',')}`,
    );
    left--;
  }
}
const total = [...kanji.values()].filter((k) => k.grade <= 3);
console.log(
  `\nCobertura: ${total.filter((k) => k.etymology).length}/${total.length} kanji de 1º–3º con origen redactado.`,
);
