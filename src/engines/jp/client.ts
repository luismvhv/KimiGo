/** Cliente del worker del motor japonés. Carga diferida: solo se arranca al primer uso. */
import { pronounce, type TokenLike } from './pronounce.ts';
import { kataToHira } from '../../core/jp/kana.ts';

let worker: Worker | undefined;
let seq = 0;
const pending = new Map<number, (r: { toks?: TokenLike[]; err?: string }) => void>();
let readyP: Promise<number> | undefined;

function start(): Promise<number> {
  if (readyP) return readyP;
  readyP = new Promise((resolve, reject) => {
    worker = new Worker(new URL(`${import.meta.env.BASE_URL}jp-worker.js`, location.href));
    worker.onmessage = (ev: MessageEvent) => {
      const m = ev.data as { ev?: string; ms?: number; error?: string; id?: number; toks?: TokenLike[]; err?: string };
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
