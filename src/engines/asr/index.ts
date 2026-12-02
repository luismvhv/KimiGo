/**
 * Voz → texto detrás de una interfaz común (PLAN §6.1, §8.1). v1: Web Speech en modo de una sola frase
 * con N mejores alternativas. Los adaptadores de Cloud STT y Vosk llegan en F6.
 */
export interface AsrResult {
  alternatives: string[];
}

export interface AsrEngine {
  id: 'webspeech' | 'cloud' | 'vosk';
  available(): boolean;
  recognizeOnce(opts?: { maxAlternatives?: number; signal?: AbortSignal }): Promise<AsrResult>;
}

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

const Ctor = (): (new () => SR) | undefined => {
  const w = globalThis as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const webSpeech: AsrEngine = {
  id: 'webspeech',
  available: () => !!Ctor(),
  recognizeOnce({ maxAlternatives = 5, signal } = {}) {
    return new Promise((resolve, reject) => {
      const C = Ctor();
      if (!C) return reject(new Error('unsupported'));
      const rec = new C();
      rec.lang = 'ja-JP';
      rec.continuous = false; // una frase por sesión: Chrome Android repite resultados en continuo
      rec.interimResults = false;
      rec.maxAlternatives = maxAlternatives;
      let done = false;
      rec.onresult = (e) => {
        done = true;
        const r = e.results[0];
        const alts: string[] = [];
        if (r) for (let i = 0; i < r.length; i++) alts.push(r[i]!.transcript);
        resolve({ alternatives: alts });
      };
      rec.onerror = (e) => {
        if (!done) reject(new Error(e.error));
        done = true;
      };
      rec.onend = () => {
        if (!done) resolve({ alternatives: [] });
        done = true;
      };
      signal?.addEventListener('abort', () => rec.abort());
      rec.start();
    });
  },
};

export const asr = (): AsrEngine => webSpeech;
