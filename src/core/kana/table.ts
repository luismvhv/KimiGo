/**
 * Tabla de kana básicos (46 + 46): rōmaji Hepburn, kanji de origen y grupo de aprendizaje.
 * Grupos de hiragana: por facilidad de trazo (PLAN §4.3). Katakana: por filas del 五十音,
 * emparejado con el hiragana del mismo sonido.
 */
export interface KanaDef {
  char: string;
  romaji: string;
  origin: string;
  group: number;
}

// [kana, rōmaji, kanji de origen]
const HIRA: [string, string, string][] = [
  ['あ', 'a', '安'],
  ['い', 'i', '以'],
  ['う', 'u', '宇'],
  ['え', 'e', '衣'],
  ['お', 'o', '於'],
  ['か', 'ka', '加'],
  ['き', 'ki', '幾'],
  ['く', 'ku', '久'],
  ['け', 'ke', '計'],
  ['こ', 'ko', '己'],
  ['さ', 'sa', '左'],
  ['し', 'shi', '之'],
  ['す', 'su', '寸'],
  ['せ', 'se', '世'],
  ['そ', 'so', '曽'],
  ['た', 'ta', '太'],
  ['ち', 'chi', '知'],
  ['つ', 'tsu', '川'],
  ['て', 'te', '天'],
  ['と', 'to', '止'],
  ['な', 'na', '奈'],
  ['に', 'ni', '仁'],
  ['ぬ', 'nu', '奴'],
  ['ね', 'ne', '祢'],
  ['の', 'no', '乃'],
  ['は', 'ha', '波'],
  ['ひ', 'hi', '比'],
  ['ふ', 'fu', '不'],
  ['へ', 'he', '部'],
  ['ほ', 'ho', '保'],
  ['ま', 'ma', '末'],
  ['み', 'mi', '美'],
  ['む', 'mu', '武'],
  ['め', 'me', '女'],
  ['も', 'mo', '毛'],
  ['や', 'ya', '也'],
  ['ゆ', 'yu', '由'],
  ['よ', 'yo', '与'],
  ['ら', 'ra', '良'],
  ['り', 'ri', '利'],
  ['る', 'ru', '留'],
  ['れ', 're', '礼'],
  ['ろ', 'ro', '呂'],
  ['わ', 'wa', '和'],
  ['を', 'wo', '遠'],
  ['ん', 'n', '无'],
];

const KATA: [string, string, string][] = [
  ['ア', 'a', '阿'],
  ['イ', 'i', '伊'],
  ['ウ', 'u', '宇'],
  ['エ', 'e', '江'],
  ['オ', 'o', '於'],
  ['カ', 'ka', '加'],
  ['キ', 'ki', '幾'],
  ['ク', 'ku', '久'],
  ['ケ', 'ke', '介'],
  ['コ', 'ko', '己'],
  ['サ', 'sa', '散'],
  ['シ', 'shi', '之'],
  ['ス', 'su', '須'],
  ['セ', 'se', '世'],
  ['ソ', 'so', '曽'],
  ['タ', 'ta', '多'],
  ['チ', 'chi', '千'],
  ['ツ', 'tsu', '川'],
  ['テ', 'te', '天'],
  ['ト', 'to', '止'],
  ['ナ', 'na', '奈'],
  ['ニ', 'ni', '二'],
  ['ヌ', 'nu', '奴'],
  ['ネ', 'ne', '祢'],
  ['ノ', 'no', '乃'],
  ['ハ', 'ha', '八'],
  ['ヒ', 'hi', '比'],
  ['フ', 'fu', '不'],
  ['ヘ', 'he', '部'],
  ['ホ', 'ho', '保'],
  ['マ', 'ma', '末'],
  ['ミ', 'mi', '三'],
  ['ム', 'mu', '牟'],
  ['メ', 'me', '女'],
  ['モ', 'mo', '毛'],
  ['ヤ', 'ya', '也'],
  ['ユ', 'yu', '由'],
  ['ヨ', 'yo', '与'],
  ['ラ', 'ra', '良'],
  ['リ', 'ri', '利'],
  ['ル', 'ru', '流'],
  ['レ', 're', '礼'],
  ['ロ', 'ro', '呂'],
  ['ワ', 'wa', '和'],
  ['ヲ', 'wo', '乎'],
  ['ン', 'n', '尓'],
];

/** Grupos de hiragana por facilidad de trazo (1–8). */
export const HIRA_GROUPS: string[] = [
  'くしつへのい',
  'こりてとにけ',
  'たなはほまも',
  'さきちらそろ',
  'るれわねぬめ',
  'あおすむよゆ',
  'うえかせや',
  'んひふみを',
];

/** Grupos de katakana: filas del 五十音 (9–18). */
export const KATA_GROUPS: string[] = [
  'アイウエオ',
  'カキクケコ',
  'サシスセソ',
  'タチツテト',
  'ナニヌネノ',
  'ハヒフヘホ',
  'マミムメモ',
  'ヤユヨ',
  'ラリルレロ',
  'ワヲン',
];

function groupOf(char: string): number {
  const h = HIRA_GROUPS.findIndex((g) => g.includes(char));
  if (h >= 0) return h + 1;
  const k = KATA_GROUPS.findIndex((g) => g.includes(char));
  if (k >= 0) return HIRA_GROUPS.length + k + 1;
  throw new Error(`kana sin grupo: ${char}`);
}

export const HIRAGANA: KanaDef[] = HIRA.map(([char, romaji, origin]) => ({
  char,
  romaji,
  origin,
  group: groupOf(char),
}));
export const KATAKANA: KanaDef[] = KATA.map(([char, romaji, origin]) => ({
  char,
  romaji,
  origin,
  group: groupOf(char),
}));

// ── Kana derivados: 濁音 (dakuten), 半濁音 (handakuten) y pequeños (拗音・促音) ──────

export type KanaKind = 'basic' | 'dakuten' | 'handakuten' | 'small';

export interface DerivedKana {
  char: string;
  romaji: string;
  base: string;
  kind: Exclude<KanaKind, 'basic'>;
}

const DAKU_H = 'がぎぐげござじずぜぞだぢづでどばびぶべぼ';
const DAKU_BASE_H = 'かきくけこさしすせそたちつてとはひふへほ';
const DAKU_R = [
  'ga',
  'gi',
  'gu',
  'ge',
  'go',
  'za',
  'ji',
  'zu',
  'ze',
  'zo',
  'da',
  'ji',
  'zu',
  'de',
  'do',
  'ba',
  'bi',
  'bu',
  'be',
  'bo',
];
const HANDA_H = 'ぱぴぷぺぽ';
const HANDA_BASE_H = 'はひふへほ';
const HANDA_R = ['pa', 'pi', 'pu', 'pe', 'po'];
const SMALL_H = 'ゃゅょっ';
const SMALL_BASE_H = 'やゆよつ';
const SMALL_R = ['ya', 'yu', 'yo', '(pausa)'];

const toKata = (s: string) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

function derived(
  chars: string,
  bases: string,
  romaji: string[],
  kind: DerivedKana['kind'],
  kata: boolean,
): DerivedKana[] {
  return [...chars].map((c, i) => ({
    char: kata ? toKata(c) : c,
    base: kata ? toKata(bases[i]!) : bases[i]!,
    romaji: romaji[i]!,
    kind,
  }));
}

export const DERIVED_HIRA: DerivedKana[] = [
  ...derived(DAKU_H, DAKU_BASE_H, DAKU_R, 'dakuten', false),
  ...derived(HANDA_H, HANDA_BASE_H, HANDA_R, 'handakuten', false),
  ...derived(SMALL_H, SMALL_BASE_H, SMALL_R, 'small', false),
];
export const DERIVED_KATA: DerivedKana[] = [
  ...derived(DAKU_H, DAKU_BASE_H, DAKU_R, 'dakuten', true),
  ...derived(HANDA_H, HANDA_BASE_H, HANDA_R, 'handakuten', true),
  ...derived(SMALL_H, SMALL_BASE_H, SMALL_R, 'small', true),
  { char: 'ー', base: 'ー', romaji: '(vocal larga)', kind: 'small' },
];

// ── Grupos de aprendizaje: como en la escuela japonesa, por filas del 五十音 ────────

export interface KanaGroupDef {
  id: string;
  script: 'hira' | 'kata';
  /** nombre japonés del grupo: あ行, が行… */
  ja: string;
  chars: string;
  kind: KanaKind;
}

const ROWS: [string, string][] = [
  ['あ行', 'あいうえお'],
  ['か行', 'かきくけこ'],
  ['さ行', 'さしすせそ'],
  ['た行', 'たちつてと'],
  ['な行', 'なにぬねの'],
  ['は行', 'はひふへほ'],
  ['ま行', 'まみむめも'],
  ['や行', 'やゆよ'],
  ['ら行', 'らりるれろ'],
  ['わ行', 'わをん'],
];
const DERIVED_ROWS: [string, string, KanaKind][] = [
  ['が行', 'がぎぐげご', 'dakuten'],
  ['ざ行', 'ざじずぜぞ', 'dakuten'],
  ['だ行', 'だぢづでど', 'dakuten'],
  ['ば行', 'ばびぶべぼ', 'dakuten'],
  ['ぱ行', 'ぱぴぷぺぽ', 'handakuten'],
  ['小さい字', 'ゃゅょっ', 'small'],
];

function groupsFor(script: 'hira' | 'kata'): KanaGroupDef[] {
  const k = (s: string) => (script === 'kata' ? toKata(s) : s);
  const base = ROWS.map(([ja, chars]) => ({
    id: `${script}-${k(chars)[0]}`,
    script,
    ja: k(ja),
    chars: k(chars),
    kind: 'basic' as const,
  }));
  const der = DERIVED_ROWS.map(([ja, chars, kind]) => ({
    id: `${script}-${kind === 'small' ? 'small' : k(chars)[0]}`,
    script,
    ja: kind === 'small' ? (script === 'kata' ? '小さい字・ー' : ja) : k(ja),
    chars: kind === 'small' && script === 'kata' ? k(chars) + 'ー' : k(chars),
    kind,
  }));
  return [...base, ...der];
}

/** Orden de la ruta Kana: hiragana (清音 → 濁音 → 半濁音 → 小さい字) y después katakana. */
export const KANA_GROUPS: KanaGroupDef[] = [...groupsFor('hira'), ...groupsFor('kata')];
