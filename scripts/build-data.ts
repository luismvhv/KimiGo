/**
 * Pipeline de datos (PLAN §7.2): kana, kanji 1º–3º + supervivencia, trazos, familias fonéticas,
 * orden por dependencia de componentes y temas compilados → public/data/.
 * Requiere `npm run data:fetch` antes (data-src/).
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { DATA_SRC, CONTENT, OUT } from './lib/paths.ts';
import { loadKanjidic, hex, type KdEntry } from './lib/kanjidic.ts';
import { parseKanjiVG, samplePath, topComponents, findPhon, findRadical, type KvgChar } from './lib/svg.ts';
import { HIRAGANA, KATAKANA, DERIVED_HIRA, DERIVED_KATA, KANA_GROUPS } from '../src/core/kana/table.ts';
import {
  KanaItem,
  KanjiItem,
  StarFile,
  ThemeMeta,
  SurvivalWord,
  Particle,
  FudeGroup,
  KanaWord,
  MockFile,
  DiagQuestion,
  JlptPack,
  type KanjiItem as KanjiItemT,
  type DictCard,
  type Gloss,
  type Theme,
  type ThemeIndexEntry,
} from '../src/core/content/schema.ts';
import { RADICAL_NAMES } from './lib/radicals.ts';
import { loadEngine, phraseRomaji, wordCard } from './lib/kantoro.ts';

const write = (rel: string, data: unknown) => {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data));
  console.log(`  ${rel} (${(fs.statSync(f).size / 1024).toFixed(0)} kB)`);
};

const svgCache = new Map<string, KvgChar>();
function kvg(ch: string): KvgChar {
  let c = svgCache.get(ch);
  if (!c) {
    const f = path.join(DATA_SRC, 'kanjivg', hex(ch) + '.svg');
    if (!fs.existsSync(f)) throw new Error(`Falta el SVG de ${ch}: ejecuta npm run data:fetch`);
    c = parseKanjiVG(fs.readFileSync(f, 'utf8'));
    svgCache.set(ch, c);
  }
  return c;
}
const strokesOf = (ch: string) => kvg(ch).strokes.map((d) => ({ d, pts: samplePath(d) }));

// ── Kana ────────────────────────────────────────────────────────────────────
function buildKana() {
  const mn = YAML.parse(fs.readFileSync(path.join(CONTENT, 'kana/mnemonics.yaml'), 'utf8')) as {
    hira: Record<string, Gloss>;
    kata: Record<string, Gloss>;
  };
  const basic = [
    ...HIRAGANA.map((k) => ({ ...k, script: 'hira' as const, mnemonic: mn.hira[k.char] })),
    ...KATAKANA.map((k) => ({ ...k, script: 'kata' as const, mnemonic: mn.kata[k.char] })),
  ];
  const items = basic.map((k) =>
    KanaItem.parse({
      id: `kana.${k.char}`,
      char: k.char,
      script: k.script,
      romaji: k.romaji,
      originKanji: k.origin,
      group: k.group,
      mnemonic: k.mnemonic,
      kind: 'basic',
      strokes: strokesOf(k.char),
    }),
  );
  // 濁音・半濁音・小さい字: mnemotecnia generada a partir del kana base
  const byChar = new Map(basic.map((k) => [k.char, k]));
  const derivedMn = (d: { char: string; base: string; romaji: string; kind: string }): Gloss => {
    const b = byChar.get(d.base);
    if (d.char === 'ー')
      return {
        es: 'Raya de vocal larga (solo katakana): alarga la vocal anterior, como en コーヒー (kōhī).',
        en: 'Long-vowel mark (katakana only): it lengthens the previous vowel, as in コーヒー (kōhī).',
      };
    if (d.kind === 'dakuten')
      return {
        es: `${d.base} (${b?.romaji}) con dakuten ゛: la consonante se vuelve sonora → ${d.romaji}.`,
        en: `${d.base} (${b?.romaji}) with dakuten ゛: the consonant becomes voiced → ${d.romaji}.`,
      };
    if (d.kind === 'handakuten')
      return {
        es: `${d.base} (${b?.romaji}) con handakuten ゜ (un circulito): h → p → ${d.romaji}.`,
        en: `${d.base} (${b?.romaji}) with handakuten ゜ (a small circle): h → p → ${d.romaji}.`,
      };
    if (d.base === 'つ' || d.base === 'ツ')
      return {
        es: `${d.char} pequeño (促音): no se lee; marca una pausa breve que dobla la consonante siguiente, como en きって (kitte).`,
        en: `Small ${d.char} (促音): it isn't read; it marks a short pause that doubles the next consonant, as in きって (kitte).`,
      };
    return {
      es: `${d.base} en pequeño (拗音): se lee pegado al kana anterior terminado en i: き + ${d.char} = k${d.romaji}.`,
      en: `Small ${d.base} (拗音): read together with the previous i-kana: き + ${d.char} = k${d.romaji}.`,
    };
  };
  for (const d of [
    ...DERIVED_HIRA.map((x) => ({ ...x, script: 'hira' as const })),
    ...DERIVED_KATA.map((x) => ({ ...x, script: 'kata' as const })),
  ]) {
    const b = byChar.get(d.base);
    items.push(
      KanaItem.parse({
        id: `kana.${d.char}`,
        char: d.char,
        script: d.script,
        romaji: d.romaji,
        originKanji: b?.origin ?? d.char,
        group: b?.group ?? 99,
        mnemonic: derivedMn(d),
        kind: d.kind,
        base: d.base,
        strokes: strokesOf(d.char),
      }),
    );
  }
  // origen detallado de cada kana (documento «Origen de hiragana y katakana»)
  const orig = YAML.parse(fs.readFileSync(path.join(CONTENT, 'kana/origin.yaml'), 'utf8')) as {
    hira: Record<string, Record<string, unknown>>;
    kata: Record<string, Record<string, unknown>>;
  };
  const hiraBySound = new Map(HIRAGANA.map((h, i) => [KATAKANA[i]!.char, h]));
  for (const it of items) {
    if (it.kind !== 'basic') continue;
    const o = (it.script === 'hira' ? orig.hira : orig.kata)[it.char];
    if (!o) throw new Error(`origin.yaml: falta ${it.char}`);
    if (o.kanji !== it.originKanji)
      throw new Error(`origin.yaml: ${it.char} viene de ${String(o.kanji)}, la tabla dice ${it.originKanji}`);
    const rest = { ...o };
    delete rest.kanji;
    const h = it.script === 'kata' ? hiraBySound.get(it.char) : undefined;
    it.origin = KanaItem.shape.origin.parse({
      ...rest,
      reading: String(rest.reading),
      sound: String(rest.sound ?? ''),
      ...(h ? { hiraChar: h.char, hiraKanji: h.origin } : {}),
    });
  }
  // diferencias imprenta / a mano (KG-07); los kana con dakuten heredan la de su base
  const print = YAML.parse(fs.readFileSync(path.join(CONTENT, 'kana/print-forms.yaml'), 'utf8')) as Record<
    string,
    { es: string; en: string }
  >;
  for (const it of items) {
    const note = print[it.char] ?? print[it.char.normalize('NFD')[0]!];
    if (note) it.printNote = note;
  }
  write('kana.json', items);
  return items;
}

// ── Temas ───────────────────────────────────────────────────────────────────
function buildThemes() {
  const dir = path.join(CONTENT, 'themes');
  const themes: Theme[] = [];
  for (const d of fs.readdirSync(dir).sort()) {
    const tdir = path.join(dir, d);
    if (!fs.statSync(tdir).isDirectory()) continue;
    const meta = ThemeMeta.parse(YAML.parse(fs.readFileSync(path.join(tdir, 'meta.yaml'), 'utf8')));
    const stars = fs
      .readdirSync(tdir)
      .filter((f) => /^star\d\.yaml$/.test(f))
      .sort()
      .map((f) => {
        const raw = YAML.parse(fs.readFileSync(path.join(tdir, f), 'utf8')) as Record<string, unknown>;
        const sf = StarFile.parse(raw);
        sf.words.forEach((w) => {
          w.themes = [sf.theme];
          w.star = sf.star;
        });
        sf.phrases.forEach((p) => {
          p.theme = sf.theme;
          p.star = sf.star;
        });
        return sf;
      });
    themes.push({ ...meta, stars });
  }
  const index: ThemeIndexEntry[] = themes.map(({ stars, ...m }) => ({
    ...m,
    starsAvailable: stars.map((s) => s.star),
  }));
  write('themes/index.json', index);
  return themes;
}

// ── Kanji ───────────────────────────────────────────────────────────────────
const isHan = (c: string) => /\p{Script=Han}/u.test(c);

function componentName(ch: string, dic: Record<string, KdEntry>): Gloss {
  if (RADICAL_NAMES[ch]) return RADICAL_NAMES[ch];
  const e = dic[ch];
  if (e && (e.es[0] || e.en[0])) return { es: e.es[0] ?? e.en[0]!, en: e.en[0] ?? e.es[0]! };
  return { es: ch, en: ch };
}

function buildKanji(themes: Theme[]) {
  const dic = loadKanjidic();
  const survRaw = YAML.parse(fs.readFileSync(path.join(CONTENT, 'survival.yaml'), 'utf8')) as {
    words: unknown[];
  };
  const survival = survRaw.words.map((w) => SurvivalWord.parse(w));
  write('survival.json', survival);
  const survChars = new Set(survival.flatMap((w) => [...w.surface].filter(isHan)));
  const etym = YAML.parse(fs.readFileSync(path.join(CONTENT, 'kanji/etymology.yaml'), 'utf8')) as Record<string, Gloss>;
  const overrides = YAML.parse(fs.readFileSync(path.join(CONTENT, 'kanji/overrides.yaml'), 'utf8')) as Record<
    string,
    { keyword?: Gloss; culture?: Gloss }
  >;

  // palabras de los temas por kanji (para ejemplos y orden)
  const themeWords = themes.flatMap((t) => t.stars.flatMap((s) => s.words));
  const themeFreq = new Map<string, number>();
  for (const w of themeWords) for (const c of w.surface) if (isHan(c)) themeFreq.set(c, (themeFreq.get(c) ?? 0) + 1);

  const gradeOf = (c: string) => dic[c]?.g ?? 99;
  // kanji de los temas fuera de 1º–3º (私, 英…): también se pueden practicar en Fude
  const themeChars = new Set(
    themes
      .flatMap((t) => t.stars.flatMap((s) => [...s.words.map((w) => w.surface), ...s.phrases.map((p) => p.ja)]))
      .flatMap((x) => [...x].filter(isHan)),
  );
  const chars = Object.keys(dic).filter((c) => (dic[c]!.g ?? 99) <= 3 || survChars.has(c) || themeChars.has(c));
  const phonOf = new Map<string, string>();
  for (const c of chars) {
    const p = findPhon(kvg(c));
    if (p && p !== c) phonOf.set(c, p);
  }
  // familias: componente fonético con ≥ 2 miembros dentro del conjunto
  const fam = new Map<string, string[]>();
  for (const [c, p] of phonOf) fam.set(p, [...(fam.get(p) ?? []), c]);
  const inSet = new Set(chars);
  const families = [...fam.entries()]
    .map(([phon, m]) => [phon, inSet.has(phon) ? [phon, ...m] : m] as const)
    .filter(([, m]) => m.length >= 2)
    .map(([phon, members]) => ({
      id: phon,
      phonetic: phon,
      reading: dic[phon]?.on[0] ?? '',
      members: [...members].sort((a, b) => (a === phon ? -1 : b === phon ? 1 : gradeOf(a) - gradeOf(b))),
    }));
  write('families.json', families);
  const famIds = new Set(families.map((f) => f.id));

  const items = chars.map((c) => {
    const e = dic[c]!;
    const kv = kvg(c);
    const comps = topComponents(kv)
      .map((g) => g.element!)
      .filter((el) => el !== c);
    const phon = phonOf.get(c);
    const maxGrade = Math.max(e.g ?? 6, 1);
    const okWord = (s: string) => [...s].filter(isHan).every((k) => gradeOf(k) <= maxGrade);
    const fromThemes = themeWords
      .filter((w) => w.surface.includes(c))
      .map((w) => [w.surface, w.kana, w.gloss.es] as [string, string, string]);
    const fromDic = e.w.filter(([s]) => s !== c && okWord(s));
    const words = [...fromThemes, ...fromDic].filter((w, i, a) => a.findIndex((x) => x[0] === w[0]) === i).slice(0, 3);
    const type = phon ? 'phonosemantic' : comps.length === 0 ? 'pictograph' : 'ideograph';
    const grade = Math.min(e.g ?? 6, 6);
    return {
      id: `kanji.${c}`,
      char: c,
      grade,
      order: 0,
      strokeCount: kv.strokes.length,
      keyword: overrides[c]?.keyword ?? { es: e.es[0] ?? e.en[0] ?? c, en: e.en[0] ?? c },
      meanings: { es: e.es.slice(0, 5), en: e.en.slice(0, 5) },
      type,
      components: [...new Set(comps)].map((ch) => ({
        char: ch,
        name: componentName(ch, dic),
        ...(ch === phon ? { role: 'phonetic' as const } : {}),
      })),
      ...(phon && famIds.has(phon) ? { phoneticFamily: phon } : famIds.has(c) ? { phoneticFamily: c } : {}),
      on: e.on,
      kun: e.kun,
      words,
      ...(etym[c] ? { etymology: etym[c] } : {}),
      ...(overrides[c]?.culture ? { culture: overrides[c].culture } : {}),
      ...(findRadical(kv) ? { radical: findRadical(kv) } : {}),
      ...(survChars.has(c) ? { survival: true } : {}),
      strokes: kv.strokes.map((d) => ({ d, pts: samplePath(d) })),
    };
  });

  // orden dentro de cada curso: topológico por componentes, luego frecuencia en temas y general
  const byChar = new Map(items.map((k) => [k.char, k]));
  const depth = new Map<string, number>();
  const depthOf = (c: string, seen = new Set<string>()): number => {
    if (depth.has(c)) return depth.get(c)!;
    if (seen.has(c)) return 0;
    seen.add(c);
    const k = byChar.get(c)!;
    const deps = k.components.map((x) => x.char).filter((x) => byChar.has(x) && gradeOf(x) === gradeOf(c));
    const d = deps.length ? 1 + Math.max(...deps.map((x) => depthOf(x, seen))) : 0;
    depth.set(c, d);
    return d;
  };
  const sorted = [...items].sort(
    (a, b) =>
      gradeOf(a.char) - gradeOf(b.char) ||
      depthOf(a.char) - depthOf(b.char) ||
      (themeFreq.get(b.char) ?? 0) - (themeFreq.get(a.char) ?? 0) ||
      (dic[a.char]!.f ?? 9999) - (dic[b.char]!.f ?? 9999),
  );
  sorted.forEach((k, i) => (k.order = i));
  const valid = sorted.map((k) => KanjiItem.parse(k));
  for (const g of [1, 2, 3])
    write(
      `kanji/grade-${g}.json`,
      valid.filter((k) => gradeOf(k.char) === g),
    );
  write(
    'kanji/survival.json',
    valid.filter((k) => gradeOf(k.char) > 3),
  );
  return valid;
}

/** Rōmaji de palabras y frases + fichas de diccionario (motor de Kantoro) + partículas. */
async function buildDict(themes: Theme[]) {
  const parts = YAML.parse(fs.readFileSync(path.join(CONTENT, 'grammar/particles.yaml'), 'utf8')) as {
    particles: unknown[];
  };
  write(
    'particles.json',
    parts.particles.map((x) => Particle.parse(x)),
  );
  const eng = await loadEngine();
  if (!eng) {
    console.warn(
      '⚠ Sin datos de Kantoro en data-src/kantoro: se conservan rōmaji y fichas anteriores (npm run data:fetch).',
    );
    const prev = path.join(OUT, 'themes');
    for (const t of themes) {
      const f = path.join(prev, `${t.id}.json`);
      if (!fs.existsSync(f)) continue;
      const old = JSON.parse(fs.readFileSync(f, 'utf8')) as Theme;
      const rom = new Map(old.stars.flatMap((s) => [...s.words, ...s.phrases]).map((x) => [x.id, x.romaji]));
      t.stars.forEach((s) => [...s.words, ...s.phrases].forEach((x) => (x.romaji = rom.get(x.id) ?? x.romaji)));
    }
    return;
  }
  const cards: Record<string, DictCard> = {};
  for (const t of themes)
    for (const s of t.stars) {
      for (const w of s.words) {
        const c = await wordCard(eng, w.surface, w.kana);
        w.romaji = c.r;
        cards[w.id] = c;
      }
      for (const p of s.phrases) p.romaji = await phraseRomaji(eng, p.ja);
    }
  write('dict.json', cards);
}

// ── Grupos de Fude ───────────────────────────────────────────────────────────
function buildGroups(kanji: KanjiItemT[]) {
  const groups: FudeGroup[] = [];
  const t = (es: string, en: string) => ({ es, en });
  const kanaTitle: Record<string, [string, string]> = {
    basic: ['Fila', 'Row'],
    dakuten: ['Con dakuten ゛', 'With dakuten ゛'],
    handakuten: ['Con handakuten ゜', 'With handakuten ゜'],
    small: ['Kana pequeños', 'Small kana'],
  };
  for (const gdef of KANA_GROUPS) {
    const [es, en] = kanaTitle[gdef.kind]!;
    const script = gdef.script === 'hira' ? t('Hiragana', 'Hiragana') : t('Katakana', 'Katakana');
    groups.push(
      FudeGroup.parse({
        id: gdef.id,
        script: gdef.script,
        ja: gdef.ja,
        title: t(`${script.es} · ${es} ${gdef.ja}`, `${script.en} · ${en} ${gdef.ja}`),
        chars: [...gdef.chars],
        kind: gdef.kind,
      }),
    );
  }
  // 1º: grupos temáticos redactados
  const g1 = YAML.parse(fs.readFileSync(path.join(CONTENT, 'kanji/groups-grade1.yaml'), 'utf8')) as {
    groups: { id: string; chars: string; title: Gloss }[];
  };
  const grade1 = new Set(kanji.filter((k) => k.grade === 1).map((k) => k.char));
  const used = new Set<string>();
  for (const gr of g1.groups) {
    for (const c of gr.chars) {
      if (!grade1.has(c)) throw new Error(`groups-grade1: ${c} no es de 1º`);
      if (used.has(c)) throw new Error(`groups-grade1: ${c} repetido`);
      used.add(c);
    }
    groups.push(
      FudeGroup.parse({
        id: gr.id,
        script: 'kanji',
        ja: gr.chars,
        title: gr.title,
        chars: [...gr.chars],
        grade: 1,
        kind: 'kanji',
      }),
    );
  }
  const missing = [...grade1].filter((c) => !used.has(c));
  if (missing.length) throw new Error(`groups-grade1: faltan ${missing.join('')}`);
  // 2º y 3º: por radical (familias de significado), en el orden de aprendizaje
  for (const grade of [2, 3]) {
    const list = kanji.filter((k) => k.grade === grade).sort((a, b) => a.order - b.order);
    const byRad = new Map<string, KanjiItemT[]>();
    for (const k of list) {
      const r = k.radical && k.radical !== k.char ? k.radical : '';
      byRad.set(r, [...(byRad.get(r) ?? []), k]);
    }
    const chunks: { rad: string; ks: KanjiItemT[] }[] = [];
    const rest: KanjiItemT[] = [];
    for (const [rad, ks] of byRad) {
      if (!rad || ks.length < 3) {
        rest.push(...ks);
        continue;
      }
      for (let i = 0; i < ks.length; i += 5) {
        const part = ks.slice(i, i + 5);
        if (part.length >= 3) chunks.push({ rad, ks: part });
        else if (chunks.at(-1)?.rad === rad && chunks.at(-1)!.ks.length + part.length <= 6)
          chunks.at(-1)!.ks.push(...part);
        else rest.push(...part);
      }
    }
    rest.sort((a, b) => a.order - b.order);
    for (let i = 0; i < rest.length; i += 5) chunks.push({ rad: '', ks: rest.slice(i, i + 5) });
    chunks.sort((a, b) => Math.min(...a.ks.map((k) => k.order)) - Math.min(...b.ks.map((k) => k.order)));
    const radName = (r: string) => RADICAL_NAMES[r] ?? kanji.find((k) => k.char === r)?.keyword ?? { es: r, en: r };
    chunks.forEach((ch, i) => {
      const chars = ch.ks.map((k) => k.char);
      const n = radName(ch.rad);
      groups.push(
        FudeGroup.parse({
          id: `g${grade}-${i + 1}`,
          script: 'kanji',
          ja: chars.join(''),
          title: ch.rad
            ? t(`Con ${ch.rad} (${n.es})`, `With ${ch.rad} (${n.en})`)
            : t(`Kanji de ${grade}º · ${i + 1}`, `Grade ${grade} kanji · ${i + 1}`),
          chars,
          grade,
          kind: 'kanji',
        }),
      );
    });
  }
  write('groups.json', groups);
  console.log(`  Grupos: ${groups.length}`);
}

async function buildKanaWords() {
  const raw = YAML.parse(fs.readFileSync(path.join(CONTENT, 'kana/words.yaml'), 'utf8')) as {
    words: { w: string; es: string; en: string }[];
  };
  const eng = await loadEngine();
  const seen = new Set<string>();
  const out: KanaWord[] = [];
  for (const x of raw.words) {
    if (seen.has(x.w)) continue;
    seen.add(x.w);
    // palabra a palabra (sin segmentar dentro): あお → ao; la partícula を se escribe «o»
    const romaji = eng
      ? x.w
          .split(' ')
          .map((p) => eng.kanaToRomaji(p.replace(/を$/, '')) + (p.endsWith('を') ? ' o' : ''))
          .join(' ')
      : '';
    out.push(KanaWord.parse({ w: x.w, gloss: { es: String(x.es), en: String(x.en) }, romaji }));
  }
  write('kana-words.json', out);
}

// ── Exámenes oficiales (KG-09) ─────────────────────────────────────────────────
function buildJlpt() {
  const dir = path.join(CONTENT, 'jlpt');
  const y = (f: string) => YAML.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Record<string, unknown>;
  const k = y('n5-kanji.yaml') as Record<string, string>;
  const pack = JlptPack.parse({
    kanji: [...`${k.grade1}${k.grade2}${k.grade3}`],
    mock: MockFile.parse(y('n5-mock.yaml')),
    diagnostic: (y('diagnostic.yaml').questions as unknown[]).map((q) => DiagQuestion.parse(q)),
  });
  write('jlpt-n5.json', pack);
}

async function main() {
  console.log('Construyendo public/data…');
  const kana = buildKana();
  const themes = buildThemes();
  buildJlpt();
  await buildDict(themes);
  for (const t of themes) write(`themes/${t.id}.json`, t);
  // el orden de los kanji (y con él los grupos de Fude y el progreso guardado) solo depende de los temas de viaje
  const kanji = buildKanji(themes.filter((t) => t.track !== 'jlpt'));
  buildGroups(kanji);
  await buildKanaWords();
  const g = (n: number) => kanji.filter((k) => k.grade === n && !(k.survival && k.grade > 3)).length;
  console.log(
    `Kana: ${kana.length} · Kanji: 1º ${g(1)} · 2º ${g(2)} · 3º ${g(3)} · total ${kanji.length} · Temas: ${themes.length}`,
  );
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
