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

export function speak(text: string, rate = 1): Promise<void> {
  return new Promise((resolve) => {
    if (!ttsAvailable()) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    const v = pickVoice();
    if (v) u.voice = v;
    u.rate = rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
    // algunos navegadores no disparan onend
    setTimeout(resolve, 600 + (text.length * 350) / rate);
  });
}
