/**
 * Rōmaji de frases en tiempo de ejecución (lecciones generadas con IA, KG-11), con el criterio del
 * build: la segmentación y las partículas salen de los tokens de kuromoji (は→wa, へ→e, を→o solo
 * cuando lo son, también dentro de saludos como こんにちは), y la lectura de cada palabra, de las marcas
 * {base|lectura}. La conversión kana → rōmaji la hace el motor de Kantoro; aquí solo se planifica.
 */
import { kataToHira, parseRuby } from './kana.ts';

export interface RomajiTok {
  surface_form: string;
  pos?: string;
  pos_detail_1?: string;
  basic_form?: string;
  pronunciation?: string;
}

/** Cómo se une una parte a la anterior. */
export type RomajiJoin = ' ' | '' | '-';
/** Palabra que hay que convertir (`kana`) o texto ya resuelto (partícula o puntuación). */
export type RomajiPart = { kana: string; join: RomajiJoin } | { text: string; join: RomajiJoin };

const PARTICLE: Record<string, string> = { は: 'wa', へ: 'e', を: 'o' };
const SPOKEN: Record<string, string> = { は: 'わ', へ: 'え', を: 'お' };
const PUNCT: Record<string, string> = {
  '。': '.',
  '、': ',',
  '？': '?',
  '?': '?',
  '！': '!',
  '!': '!',
  '…': '...',
  '「': '"',
  '」': '"',
  '『': '"',
  '』': '"',
};
const HONORIFIC = new Set(['さん', 'さま', '様', 'くん', '君', 'ちゃん']);
/** Auxiliares que empiezan palabra: «desu», «gozaimasu», «ja arimasen». */
const AUX_WORD = new Set(['です', 'だ', 'ござる', 'ある']);
/** Partículas que se pegan al verbo: «tabete», «nonde», «ikeba». */
const GLUE_PARTICLE = new Set(['て', 'で', 'ば']);

function joinOf(t: RomajiTok, prev: RomajiTok | undefined): RomajiJoin {
  if (!prev) return ' ';
  if (prev.pos === '接頭詞') return '';
  if (t.pos === '助動詞') return AUX_WORD.has(t.basic_form ?? t.surface_form) ? ' ' : '';
  if (t.pos === '助詞') return t.pos_detail_1 === '接続助詞' && GLUE_PARTICLE.has(t.surface_form) ? '' : ' ';
  if (t.pos_detail_1 === '接尾') return HONORIFIC.has(t.surface_form) ? '-' : '';
  return ' ';
}

/** こんにちは → こんにちわ: aplica la lectura de partícula que el analizador da dentro de una palabra. */
function spoken(written: string, pron: string | undefined): string {
  if (!pron) return written;
  const p = kataToHira(pron);
  if (p.length !== written.length) return written;
  let out = '';
  for (let i = 0; i < written.length; i++) {
    const w = written[i]!;
    if (p[i] === w) out += w;
    else if (SPOKEN[w] === p[i]) out += p[i];
    else return written; // difiere en otra cosa (vocal larga «ー»…): se respeta lo escrito
  }
  return out;
}

/**
 * Plan de rōmaji de una frase. Devuelve undefined si los tokens no cubren exactamente la frase
 * (entonces se romaniza el kana completo, sin tratar las partículas).
 */
export function romajiPlan(ja: string, toks: RomajiTok[]): RomajiPart[] | undefined {
  const reading: string[] = [];
  const segStart: boolean[] = [];
  for (const s of parseRuby(ja.trim())) {
    [...s.text.normalize('NFKC')].forEach((c, i) => {
      reading.push(s.reading ? (i === 0 ? s.reading : '') : c);
      segStart.push(!s.reading || i === 0);
    });
  }
  const total = toks.reduce((n, t) => n + [...t.surface_form].length, 0);
  if (total !== reading.length) return undefined;

  const out: RomajiPart[] = [];
  let pos = 0;
  let group: RomajiTok[] = [];
  let pending = '';
  let prev: RomajiTok | undefined;
  for (const t of toks) {
    pending += reading.slice(pos, pos + [...t.surface_form].length).join('');
    pos += [...t.surface_form].length;
    group.push(t);
    if (pos < reading.length && !segStart[pos]) continue; // la marca sigue en el token siguiente
    const head = group[0]!;
    const last = out.at(-1);
    if (group.every((g) => g.pos === '記号')) {
      const text = group.map((g) => PUNCT[g.surface_form] ?? (/^\s+$/.test(g.surface_form) ? '' : g.surface_form));
      out.push({ text: text.join(''), join: '' });
    } else if (group.length === 1 && head.pos === '助詞' && PARTICLE[pending]) {
      out.push({ text: PARTICLE[pending]!, join: ' ' });
    } else {
      const kana = group.length === 1 ? spoken(pending, head.pronunciation) : pending;
      const join = joinOf(head, prev);
      // pegado a la palabra anterior: se convierte junto (待っ+て → matte, no ma’te)
      if (join === '' && last && 'kana' in last) last.kana += kana;
      else out.push({ kana, join });
    }
    prev = group.at(-1);
    group = [];
    pending = '';
  }
  return out;
}

/** Une el plan con las palabras ya convertidas (`rom[i]` para cada parte con `kana`, en orden). */
export function joinRomaji(parts: RomajiPart[], rom: string[]): string {
  let i = 0;
  let s = '';
  for (const p of parts) {
    const text = 'kana' in p ? (rom[i++] ?? '') : p.text;
    if (!text) continue;
    s += (s ? p.join : '') + text;
  }
  return s.trim();
}
