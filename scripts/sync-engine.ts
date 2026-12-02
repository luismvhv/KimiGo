/**
 * Copia el motor de Kantoro (no editar aquí: los cambios se hacen en Kantoro y se sincronizan).
 * Origen: KANTORO_DIR (por defecto ../Kantoro). Destino: public/vendor/kantoro-engine/.
 * Se copia lo necesario para normalizar transcripciones (kuromoji + IPADIC + rōmaji);
 * el diccionario JMdict (16 MB) queda fuera hasta que exista la pantalla de diccionario.
 */
import fs from 'node:fs';
import path from 'node:path';
import { KANTORO_DIR, ROOT } from './lib/paths.ts';

const DEST = path.join(ROOT, 'public/vendor/kantoro-engine');
const FILES = [
  'engine/romaji.js',
  'engine/analyzer.js',
  'engine/dict.js',
  'lib/kuromoji.js',
  'lib/kuromoji-LICENSE.txt',
  'lib/kuromoji-NOTICE.md',
];
const DIRS = ['kuromoji-dict'];

if (!fs.existsSync(path.join(KANTORO_DIR, 'engine/romaji.js'))) {
  console.error(
    `No encuentro el motor de Kantoro en ${KANTORO_DIR}. Clona https://github.com/luismvhv/Kantoro o define KANTORO_DIR.`,
  );
  process.exit(1);
}
fs.rmSync(DEST, { recursive: true, force: true });
for (const f of FILES) {
  fs.mkdirSync(path.dirname(path.join(DEST, f)), { recursive: true });
  fs.copyFileSync(path.join(KANTORO_DIR, f), path.join(DEST, f));
}
for (const d of DIRS) fs.cpSync(path.join(KANTORO_DIR, d), path.join(DEST, d), { recursive: true });
const rev = (() => {
  try {
    const head = fs.readFileSync(path.join(KANTORO_DIR, '.git/HEAD'), 'utf8').trim();
    const ref = head.startsWith('ref: ')
      ? fs.readFileSync(path.join(KANTORO_DIR, '.git', head.slice(5)), 'utf8').trim()
      : head;
    return ref.slice(0, 7);
  } catch {
    return 'desconocida';
  }
})();
fs.writeFileSync(
  path.join(DEST, 'VERSION.md'),
  `Copia del motor de Kantoro (commit ${rev}), generada por scripts/sync-engine.ts. No editar.\n` +
    `kuromoji.js: Apache 2.0 · IPADIC: licencia NAIST (ver kuromoji-NOTICE.md).\n`,
);
console.log(`Motor de Kantoro ${rev} → public/vendor/kantoro-engine/`);
