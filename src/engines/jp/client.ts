/** Cliente del worker del motor japonés. Carga diferida: solo se arranca al primer uso. */
import { pronounce, type TokenLike } from './pronounce.ts';
import { kataToHira, stripRuby } from '../../core/jp/kana.ts';
import { joinRomaji, romajiPlan } from '../../core/jp/romaji.ts';

let worker: Worker | undefined;
let seq = 0;
type Reply = { toks?: TokenLike[]; rom?: string[]; err?: string };
const pending = new Map<number, (r: Reply) => void>();
let readyP: Promise<number> | undefined;

function start(): Promise<number> {
  if (readyP) return readyP;
  readyP = new Promise((resolve, reject) => {
    worker = new Worker(new URL(`${import.meta.env.BASE_URL}jp-worker.js`, location.href));
    worker.onmessage = (ev: MessageEvent) => {
      const m = ev.data as Reply & { ev?: string; ms?: number; error?: string; id?: number };
      if (m.ev === 'ready') resolve(m.ms ?? 0);
      else if (m.ev === 'error') reject(new Error(m.error));
      else if (m.id !== undefined) {
        pending.get(m.id)?.(m);
        pending.delete(m.id);
      }
    };
  });
  return readyP;
}

export const warmUp = (): Promise<number> => start();

export async function tokenize(text: string): Promise<TokenLike[]> {
  await start();
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, (r) => (r.err ? reject(new Error(r.err)) : resolve(r.toks ?? [])));
    worker!.postMessage({ id, text });
  });
}

/** Lector para la evaluación de speaking: texto (con kanji) → pronunciación en hiragana. */
export async function read(text: string): Promise<string> {
  try {
    return kataToHira(pronounce(await tokenize(text)));
  } catch {
    // sin motor: al menos katakana → hiragana
    return kataToHira(text);
  }
}

/** kana → rōmaji con el conversor de Kantoro (el mismo del build). */
export async function romanize(kana: string[]): Promise<string[]> {
  if (!kana.length) return [];
  // no necesita el diccionario: basta con que el worker exista
  void start().catch(() => undefined);
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, (r) => (r.err ? reject(new Error(r.err)) : resolve(r.rom ?? [])));
    worker!.postMessage({ id, op: 'romaji', kana });
  });
}

/**
 * Rōmaji de una frase con marcas {base|lectura} (o de una palabra en kana), como en el contenido
 * del build: «shumi wa nan desu ka.». Si el analizador no cuadra con la frase, convierte el kana tal cual.
 */
export async function phraseRomaji(ja: string, kana: string): Promise<string> {
  const plan = romajiPlan(ja, await tokenize(stripRuby(ja).normalize('NFKC')));
  if (!plan) return (await romanize([kana]))[0] ?? '';
  const words = plan.flatMap((p) => ('kana' in p ? [p.kana] : []));
  return joinRomaji(plan, await romanize(words));
}
