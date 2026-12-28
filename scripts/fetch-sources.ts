/**
 * Descarga las fuentes crudas a data-src/ (en .gitignore):
 *  - KANJIDIC2 compacto de Kantoro (data/kanji.json.gz): copia local o GitHub.
 *  - Klee One (fuente escolar 教科書体) para los grafos de referencia.
 *  - SVG de KanjiVG de los kana, kanji de 1º–3º y kanji de supervivencia.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { DATA_SRC, CONTENT, KANTORO_DIR } from './lib/paths.ts';
import { loadKanjidic, hex } from './lib/kanjidic.ts';
import { HIRAGANA, KATAKANA, DERIVED_HIRA, DERIVED_KATA } from '../src/core/kana/table.ts';

const KVG = 'https://raw.githubusercontent.com/KanjiVG/kanjivg/master/kanji/';
const KLEE = 'https://raw.githubusercontent.com/google/fonts/main/ofl/kleeone/';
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
  // JMdict + KANJIDIC2 de Kantoro para las fichas de diccionario y el rōmaji (solo copia local)
  const kdst = path.join(DATA_SRC, 'kantoro/data');
  if (
    !fs.existsSync(path.join(kdst, 'jmdict/meta.json')) &&
    fs.existsSync(path.join(KANTORO_DIR, 'data/jmdict/meta.json'))
  ) {
    fs.mkdirSync(kdst, { recursive: true });
    fs.cpSync(path.join(KANTORO_DIR, 'data/jmdict'), path.join(kdst, 'jmdict'), { recursive: true });
    fs.copyFileSync(path.join(KANTORO_DIR, 'data/kanji.json.gz'), path.join(kdst, 'kanji.json.gz'));
    console.log('JMdict de Kantoro → data-src/kantoro/data');
  }
  // Klee One (教科書体, OFL 1.1) para los grafos de referencia de Fude (KG-07)
  const fontDir = path.join(DATA_SRC, 'fonts');
  fs.mkdirSync(fontDir, { recursive: true });
  for (const f of ['KleeOne-Regular.ttf', 'OFL.txt'])
    if (!fs.existsSync(path.join(fontDir, f))) {
      const r = await fetch(KLEE + f);
      if (!r.ok) throw new Error(`Klee One: HTTP ${r.status}`);
      fs.writeFileSync(path.join(fontDir, f), Buffer.from(await r.arrayBuffer()));
      console.log(`Klee One → data-src/fonts/${f}`);
    }
  const dic = loadKanjidic();
  const chars = new Set<string>([...HIRAGANA, ...KATAKANA, ...DERIVED_HIRA, ...DERIVED_KATA].map((k) => k.char));
  for (const [ch, e] of Object.entries(dic)) if (e.g && e.g <= 3) chars.add(ch);
  const surv = YAML.parse(fs.readFileSync(path.join(CONTENT, 'survival.yaml'), 'utf8')) as {
    words: { surface: string }[];
  };
  for (const w of surv.words) for (const ch of w.surface) if (/\p{Script=Han}/u.test(ch)) chars.add(ch);
  // kanji usados en los temas
  const tdir = path.join(CONTENT, 'themes');
  for (const d of fs.readdirSync(tdir))
    for (const f of fs.readdirSync(path.join(tdir, d)).filter((x) => x.startsWith('star')))
      for (const ch of fs.readFileSync(path.join(tdir, d, f), 'utf8'))
        if (/\p{Script=Han}/u.test(ch) && dic[ch]) chars.add(ch);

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
