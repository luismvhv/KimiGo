/**
 * Fuente escolar (教科書体) para los grafos de referencia (KG-07): Klee One (Fontworks, OFL 1.1),
 * recortada a los caracteres que usa la app para que pese poco y funcione sin conexión.
 * Entrada: data-src/fonts/KleeOne-Regular.ttf (npm run data:fetch). Salida: public/fonts/.
 */
import fs from 'node:fs';
import path from 'node:path';
import subsetFont from 'subset-font';
import { CONTENT, DATA_SRC, OUT, ROOT } from './lib/paths.ts';
import { loadKanjidic } from './lib/kanjidic.ts';

const SRC = path.join(DATA_SRC, 'fonts/KleeOne-Regular.ttf');
const DEST = path.join(ROOT, 'public/fonts');

/** Todos los ficheros de un directorio, recursivamente. */
const walk = (dir: string): string[] =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const p = path.join(dir, d.name);
        return d.isDirectory() ? walk(p) : [p];
      })
    : [];

export function fontChars(): string {
  const chars = new Set<string>();
  const range = (a: number, b: number) => {
    for (let i = a; i <= b; i++) chars.add(String.fromCodePoint(i));
  };
  range(0x3000, 0x303f); // puntuación japonesa
  range(0x3040, 0x30ff); // hiragana y katakana
  range(0x31f0, 0x31ff); // katakana pequeños
  range(0xff01, 0xff5e); // ancho completo
  range(0x20, 0x7e); // ASCII (números de los ejercicios)
  const files = [...walk(OUT), ...walk(CONTENT), ...walk(path.join(ROOT, 'src/i18n'))].filter((f) =>
    /\.(json|ya?ml)$/.test(f),
  );
  for (const f of files)
    for (const ch of fs.readFileSync(f, 'utf8')) if (/[\p{Script=Han}々〆ヶ]/u.test(ch)) chars.add(ch);
  // kanji de N5 y N4 (niveles 4 y 3 del JLPT antiguo en KANJIDIC2) para la ruta de exámenes oficiales
  for (const [ch, e] of Object.entries(loadKanjidic())) if (e.j === 3 || e.j === 4) chars.add(ch);
  return [...chars].sort().join('');
}

async function main() {
  if (!fs.existsSync(SRC)) {
    console.warn('Falta data-src/fonts/KleeOne-Regular.ttf: ejecuta npm run data:fetch. Se mantiene la fuente actual.');
    return;
  }
  const text = fontChars();
  const out = await subsetFont(fs.readFileSync(SRC), text, { targetFormat: 'woff2' });
  fs.mkdirSync(DEST, { recursive: true });
  fs.writeFileSync(path.join(DEST, 'kyokasho.woff2'), out);
  fs.copyFileSync(path.join(DATA_SRC, 'fonts/OFL.txt'), path.join(DEST, 'OFL-KleeOne.txt'));
  console.log(
    `Fuente escolar: ${[...text].length} caracteres → public/fonts/kyokasho.woff2 (${Math.round(out.length / 1024)} KB)`,
  );
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
