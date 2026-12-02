/**
 * Descarga las fuentes crudas a data-src/ (en .gitignore):
 *  - KANJIDIC2 compacto de Kantoro (data/kanji.json.gz): copia local o GitHub.
 *  - SVG de KanjiVG de los kana, kanji de 1º–3º y kanji de supervivencia.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { DATA_SRC, CONTENT, KANTORO_DIR } from './lib/paths.ts';
import { loadKanjidic, hex } from './lib/kanjidic.ts';
import { HIRAGANA, KATAKANA } from '../src/core/kana/table.ts';

const KVG = 'https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/';
const KANTORO_RAW = 'https://raw.githubusercontent.com/luismvhv/Kantoro/main/data/kanji.json.gz';

async function main() {
  fs.mkdirSync(path.join(DATA_SRC, 'kanjivg'), { recursive: true });
  const kd = path.join(DATA_SRC, 'kanjidic.json.gz');
  if (!fs.existsSync(kd)) {
    const local = path.join(KANTORO_DIR, 'data/kanji.json.gz');
    if (fs.existsSync(local)) fs.copyFileSync(local, kd);
    else {
      const r = await fetch(KANTORO_RAW);
      if (!r.ok) throw new Error(`KANJIDIC: HTTP ${r.status}`);
      fs.writeFileSync(kd, Buffer.from(await r.arrayBuffer()));
    }
    console.log('KANJIDIC2 → data-src/kanjidic.json.gz');
  }
  const dic = loadKanjidic();
  const chars = new Set<string>([...HIRAGANA, ...KATAKANA].map((k) => k.char));
  for (const [ch, e] of Object.entries(dic)) if (e.g && e.g <= 3) chars.add(ch);
  const surv = YAML.parse(fs.readFileSync(path.join(CONTENT, 'survival.yaml'), 'utf8')) as {
    words: { surface: string }[];
  };
  for (const w of surv.words) for (const ch of w.surface) if (/\p{Script=Han}/u.test(ch)) chars.add(ch);

  const todo = [...chars].filter((c) => !fs.existsSync(path.join(DATA_SRC, 'kanjivg', hex(c) + '.svg')));
  console.log(`KanjiVG: ${chars.size} caracteres, faltan ${todo.length}`);
  const missing: string[] = [];
  for (let i = 0; i < todo.length; i += 16) {
    await Promise.all(
      todo.slice(i, i + 16).map(async (c) => {
        const r = await fetch(KVG + hex(c) + '.svg');
        if (!r.ok) return void missing.push(c);
        fs.writeFileSync(path.join(DATA_SRC, 'kanjivg', hex(c) + '.svg'), await r.text());
      }),
    );
  }
  if (missing.length) console.warn('Sin SVG en KanjiVG:', missing.join(' '));
  console.log('Listo.');
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
