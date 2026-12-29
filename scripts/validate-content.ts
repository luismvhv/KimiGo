/**
 * Validador de contenido (PLAN §7.2). Falla (exit 1) si algo no cuadra:
 *  - schema zod de cada YAML;
 *  - kanji fuera de las marcas {base|lectura} (todo kanji debe poder llevar furigana);
 *  - la lectura de las marcas coincide con `kana`, y la del analizador de Kantoro (kuromoji) también;
 *  - las fichas (tiles) forman exactamente `kana`; el hueco (cloze) es una ficha y está entre las opciones;
 *  - ids únicos, ítems de lección existentes, cada palabra/frase aparece en alguna lección (≥ 2 ejercicios);
 *  - datos generados: 46 + 46 kana y 440 kanji de 1º–3º con trazos.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import YAML from 'yaml';
import kuromoji from 'kuromoji';
import { CONTENT, OUT } from './lib/paths.ts';
import { StarFile, ThemeMeta, KanaItem, KanjiItem, MockFile, DiagQuestion } from '../src/core/content/schema.ts';
import { mockShapeErrors } from '../src/core/jlpt/index.ts';
import { rubyReading, stripRuby, unmarkedKanji, kataToHira, PUNCT_RE } from '../src/core/jp/kana.ts';
import { normalizeKana } from '../src/core/speech-eval/index.ts';
import { pronounce } from '../src/engines/jp/pronounce.ts';

const errors: string[] = [];
const warnings: string[] = [];
const err = (where: string, msg: string) => errors.push(`✗ ${where}: ${msg}`);

const plain = (s: string) => kataToHira(s.normalize('NFKC').replace(PUNCT_RE, ''));

async function main() {
  const require = createRequire(import.meta.url);
  const dicPath = path.join(path.dirname(require.resolve('kuromoji/package.json')), 'dict');
  const tk = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((res, rej) =>
    kuromoji.builder({ dicPath }).build((e, t) => (e ? rej(e) : res(t))),
  );
  const pron = (s: string) => normalizeKana(pronounce(tk.tokenize(s.normalize('NFKC'))));

  const ids = new Map<string, string>();
  const themesDir = path.join(CONTENT, 'themes');
  let nPhrases = 0;
  let nWords = 0;
  for (const d of fs.readdirSync(themesDir).sort()) {
    const tdir = path.join(themesDir, d);
    const metaRes = ThemeMeta.safeParse(YAML.parse(fs.readFileSync(path.join(tdir, 'meta.yaml'), 'utf8')));
    if (!metaRes.success) err(`${d}/meta.yaml`, metaRes.error.message);
    for (const f of fs.readdirSync(tdir).filter((x) => /^star\d\.yaml$/.test(x))) {
      const where = `${d}/${f}`;
      const res = StarFile.safeParse(YAML.parse(fs.readFileSync(path.join(tdir, f), 'utf8')));
      if (!res.success) {
        err(where, res.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
        continue;
      }
      const sf = res.data;
      if (metaRes.success && sf.theme !== metaRes.data.id) err(where, `theme ${sf.theme} ≠ ${metaRes.data.id}`);
      if (`star${sf.star}.yaml` !== f) err(where, `star ${sf.star} no coincide con el nombre del archivo`);
      const local = new Set<string>();
      for (const it of [...sf.words, ...sf.phrases]) {
        if (ids.has(it.id)) err(where, `id duplicado ${it.id} (también en ${ids.get(it.id)})`);
        ids.set(it.id, where);
        local.add(it.id);
      }
      for (const w of sf.words) {
        nWords++;
        if (/\p{Script=Han}/u.test(w.surface)) {
          const p = pron(w.surface);
          if (p !== normalizeKana(w.kana) && p !== pron(w.kana))
            warnings.push(`⚠ ${where} ${w.id}: kuromoji lee ${w.surface} como «${p}», el contenido dice «${w.kana}»`);
        }
      }
      for (const p of sf.phrases) {
        nPhrases++;
        const at = `${where} ${p.id}`;
        const un = unmarkedKanji(p.ja);
        if (un.length) err(at, `kanji sin marca de furigana: ${un.join('')}`);
        if (plain(rubyReading(p.ja)) !== plain(p.kana))
          err(at, `la lectura de las marcas «${plain(rubyReading(p.ja))}» ≠ kana «${plain(p.kana)}»`);
        const a = pron(stripRuby(p.ja));
        const b = pron(p.kana);
        if (a !== b && !p.readingOverride)
          err(at, `el analizador lee «${a}» y el kana declarado da «${b}» (corrige o añade override)`);
        if (p.tiles && plain(p.tiles.join('')) !== plain(p.kana))
          err(at, `las fichas «${p.tiles.join('|')}» no forman «${p.kana}»`);
        if (p.cloze) {
          if (!p.tiles?.includes(p.cloze.answer)) err(at, `el hueco «${p.cloze.answer}» no es una ficha`);
          if (!p.cloze.options.includes(p.cloze.answer)) err(at, `el hueco no está entre sus opciones`);
        }
      }
      const inLessons = new Set(sf.lessons.flatMap((l) => l.items));
      for (const l of sf.lessons)
        for (const i of l.items) if (!local.has(i)) err(`${where} ${l.id}`, `ítem inexistente ${i}`);
      for (const id of local) if (!inLessons.has(id)) err(where, `${id} no aparece en ninguna lección`);
    }
  }

  // exámenes oficiales (KG-09): formato del simulacro y kanji del nivel
  {
    const dir = path.join(CONTENT, 'jlpt');
    const y = (f: string) => YAML.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Record<string, unknown>;
    const k = y('n5-kanji.yaml') as Record<string, string>;
    const n5 = new Set([...`${k.grade1}${k.grade2}${k.grade3}`]);
    if (n5.size !== 103) err('jlpt/n5-kanji.yaml', `${n5.size} kanji (se esperan 103)`);
    const above = (where: string, text: string) => {
      const bad = unmarkedKanji(text).filter((c) => !n5.has(c));
      if (bad.length) err(where, `kanji por encima del N5 sin furigana: ${[...new Set(bad)].join('')}`);
    };
    const mres = MockFile.safeParse(y('n5-mock.yaml'));
    if (!mres.success) err('jlpt/n5-mock.yaml', mres.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
    else {
      const m = mres.data;
      for (const e of mockShapeErrors(m.questions)) err('jlpt/n5-mock.yaml', e);
      const qids = new Set<string>();
      for (const q of m.questions) {
        const at = `jlpt/n5-mock.yaml ${q.id}`;
        if (qids.has(q.id)) err(at, 'id duplicado');
        qids.add(q.id);
        if (q.passage && !m.passages[q.passage]) err(at, `texto inexistente ${q.passage}`);
        if (['kadai', 'point', 'hatsuwa', 'sokuji'].includes(q.mondai) && !q.audio?.length) err(at, 'falta el audio');
        if (q.mondai === 'hatsuwa' && !q.scene) err(at, 'falta la escena');
        if (!q.explain) warnings.push(`⚠ ${at}: sin explicación`);
        [q.q, ...q.options, ...(q.audio ?? [])].forEach((t) => above(at, t));
      }
      for (const [id, t] of Object.entries(m.passages)) above(`jlpt/n5-mock.yaml ${id}`, t);
      for (const [id, t] of Object.entries(m.instructions)) above(`jlpt/n5-mock.yaml instrucciones ${id}`, t.ja);
    }
    const diag = (y('diagnostic.yaml').questions as unknown[]) ?? [];
    diag.forEach((raw, i) => {
      const r = DiagQuestion.safeParse(raw);
      if (!r.success) return err(`jlpt/diagnostic.yaml #${i + 1}`, r.error.issues.map((x) => x.message).join('; '));
      if (r.data.band !== 'n4') [r.data.q, ...r.data.options].forEach((t) => above(`jlpt/diagnostic.yaml ${r.data.id}`, t));
    });
    for (const b of ['kana', 'n5', 'n4'])
      if (diag.filter((q) => (q as { band?: string }).band === b).length < 4)
        err('jlpt/diagnostic.yaml', `la franja ${b} necesita al menos 4 preguntas`);
  }

  // datos generados
  const read = (f: string) => JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')) as unknown[];
  try {
    const kana = read('kana.json').map((k) => KanaItem.parse(k));
    const h = kana.filter((k) => k.script === 'hira' && k.kind === 'basic').length;
    const k = kana.filter((x) => x.script === 'kata' && x.kind === 'basic').length;
    // palabras para practicar cada kana de los grupos de Fude
    const words = read('kana-words.json') as { w: string }[];
    const groups = read('groups.json') as { script: string; chars: string[] }[];
    const rare = new Set(
      (YAML.parse(fs.readFileSync(path.join(CONTENT, 'kana/words.yaml'), 'utf8')) as { rare: string[] }).rare,
    );
    for (const g of groups.filter((x) => x.script !== 'kanji'))
      for (const c of g.chars) {
        const n = words.filter((w) => w.w.includes(c)).length;
        if (n < 2 && !rare.has(c))
          err('content/kana/words.yaml', `${c} solo aparece en ${n} palabra(s): hacen falta 2`);
      }
    const inGroups = new Set(groups.flatMap((g) => g.chars));
    for (const it of kana) if (!inGroups.has(it.char)) err('groups.json', `${it.char} no está en ningún grupo`);
    if (h !== 46 || k !== 46) err('kana.json', `${h} hiragana + ${k} katakana (se esperan 46 + 46)`);
    const counts = [1, 2, 3].map((g) => read(`kanji/grade-${g}.json`).map((x) => KanjiItem.parse(x)).length);
    if (counts.join() !== '80,160,200') err('kanji', `por curso ${counts.join('/')} (se esperan 80/160/200)`);
  } catch (e) {
    err('public/data', `faltan o no validan los datos generados: ${(e as Error).message}. Ejecuta npm run data:build`);
  }

  warnings.forEach((w) => console.warn(w));
  if (errors.length) {
    errors.forEach((e) => console.error(e));
    console.error(`\n${errors.length} errores`);
    process.exit(1);
  }
  console.log(
    `✓ Contenido válido: ${nWords} palabras, ${nPhrases} frases, ${ids.size} ids · ${warnings.length} avisos`,
  );
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
