/**
 * Texto → voz. v1: speechSynthesis ja-JP (PLAN §6.1 lo deja como reserva; el audio pregenerado
 * queda pendiente del spike de TTS, ver docs/decisions.md).
 */
let voice: SpeechSynthesisVoice | undefined;

function pickVoice(): SpeechSynthesisVoice | undefined {
  if (voice) return voice;
  const vs = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices() : [];
  voice =
    vs.find((v) => v.lang === 'ja-JP' && /Google|Kyoko|O-ren|Haruka|Nanami/i.test(v.name)) ??
    vs.find((v) => v.lang.startsWith('ja'));
  return voice;
}
if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = () => (voice = undefined);

export const ttsAvailable = (): boolean => typeof speechSynthesis !== 'undefined';

export function speak(text: string, rate = 1, pitch = 1): Promise<void> {
  return new Promise((resolve) => {
    if (!ttsAvailable()) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = rate;
    u.pitch = pitch;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
    // algunos navegadores no disparan onend
    setTimeout(resolve, 600 + (text.length * 350) / rate);
  });
}

/** Tono por hablante en los guiones de escucha: narrador, hombre y mujer (una sola voz del sistema). */
const PITCH: Record<string, number> = { N: 1, M: 0.75, F: 1.35 };

let scriptRun = 0;
/**
 * Lee un guion de líneas «N: …» / «M: …» / «F: …» con una pausa entre réplicas.
 * Devuelve false si se interrumpió (otra llamada o `stopSpeaking`).
 */
export async function speakScript(lines: string[], rate = 0.9): Promise<boolean> {
  const run = ++scriptRun;
  for (const line of lines) {
    if (run !== scriptRun) return false;
    const m = /^([NMF]): (.*)$/.exec(line);
    await speak(m ? m[2]! : line, rate, PITCH[m?.[1] ?? 'N']);
    await new Promise((r) => setTimeout(r, 450));
  }
  return run === scriptRun;
}

export function stopSpeaking(): void {
  scriptRun++;
  if (ttsAvailable()) speechSynthesis.cancel();
}
