/**
 * Texto → voz con speechSynthesis (ja-JP). PLAN §6.1 lo deja como reserva; el audio pregenerado
 * queda pendiente del spike de TTS (docs/decisions.md).
 *
 * KG-11/KG-12: en Chrome para Android la voz no sonaba. Precauciones que toma este módulo:
 * - no llama a cancel() justo antes de speak(): Android descarta la frase siguiente; solo cancela si
 *   hay algo sonando y deja una pausa corta antes de hablar;
 * - espera a que el sistema cargue las voces (la primera llamada a getVoices() suele volver vacía);
 * - reanuda el sintetizador si quedó en pausa (pasa al volver de segundo plano);
 * - guarda la frase en curso para que el recolector de basura no la corte;
 * - comprueba que de verdad empieza a sonar y, si no, avisa (`ttsIssue`) con los pasos para instalar
 *   la voz japonesa del sistema.
 */
import { signal } from '@preact/signals';

/** Problema detectado: no hay voz japonesa en el sistema, o la frase no llegó a sonar. */
export type TtsIssue = 'noVoice' | 'silent';
export const ttsIssue = signal<TtsIssue | undefined>(undefined);
/** Nombre de la voz japonesa elegida (para Ajustes). */
export const ttsVoiceName = signal<string | undefined>(undefined);

const synth = (): SpeechSynthesis | undefined =>
  typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : undefined;

export const ttsAvailable = (): boolean => !!synth();

const isJa = (v: SpeechSynthesisVoice): boolean => /^ja([-_]|$)/i.test(v.lang);

/** Elige la voz japonesa: primero las conocidas por su calidad, después las locales, después cualquiera. */
export function pickJapaneseVoice(vs: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const ja = vs.filter(isJa);
  return (
    ja.find((v) => /Google|Kyoko|O-ren|Otoya|Haruka|Nanami|Ayumi|Ichiro|Sayaka/i.test(v.name) && v.localService) ??
    ja.find((v) => v.localService) ??
    ja.find((v) => /Google|Kyoko|O-ren|Haruka|Nanami/i.test(v.name)) ??
    ja[0]
  );
}

let voices: SpeechSynthesisVoice[] = [];
function loadVoices(): void {
  const s = synth();
  if (!s) return;
  voices = s.getVoices();
  ttsVoiceName.value = pickJapaneseVoice(voices)?.name;
}
const s0 = synth();
if (s0) {
  loadVoices();
  s0.addEventListener?.('voiceschanged', loadVoices);
}

/** Espera (como mucho `ms`) a que el sistema publique sus voces. */
let waitedVoices = false;
async function voicesReady(ms: number): Promise<void> {
  const s = synth();
  if (!s || voices.length) return;
  loadVoices();
  // solo se espera una vez: un sistema sin voces no debe retrasar cada frase
  if (voices.length || waitedVoices) return;
  waitedVoices = true;
  await new Promise<void>((resolve) => {
    const done = () => {
      s.removeEventListener?.('voiceschanged', done);
      clearTimeout(t);
      resolve();
    };
    const t = setTimeout(done, ms);
    s.addEventListener?.('voiceschanged', done);
  });
  loadVoices();
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Pausa entre cancel() y speak(): menos que esto y Android se traga la frase. */
const CANCEL_GAP = 160;
let cancelledAt = 0;
let current: SpeechSynthesisUtterance | undefined;
let turn = 0;

function cancelNow(): void {
  const s = synth();
  if (!s) return;
  if (s.speaking || s.pending) {
    s.cancel();
    cancelledAt = Date.now();
  }
  current = undefined;
}

/**
 * iOS solo deja hablar después de una primera frase dentro de un toque: al primer toque en la app se
 * «despierta» el sintetizador con una frase muda.
 */
function unlockOnFirstTouch(): void {
  if (typeof document === 'undefined' || !synth()) return;
  const unlock = () => {
    const s = synth();
    if (!s || s.speaking) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    s.speak(u);
  };
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
}
unlockOnFirstTouch();

/** Lee `text` en japonés. Resuelve al terminar (o al interrumpirse). */
export async function speak(text: string, rate = 1, pitch = 1): Promise<void> {
  const s = synth();
  const say = text.trim();
  if (!s || !say) return;
  const me = ++turn;
  cancelNow();
  const wait = CANCEL_GAP - (Date.now() - cancelledAt);
  if (wait > 0) await sleep(wait);
  await voicesReady(1200);
  if (me !== turn) return;
  const voice = pickJapaneseVoice(voices);
  if (voices.length && !voice) ttsIssue.value = 'noVoice';
  if (s.paused) s.resume();

  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(say);
    u.lang = voice?.lang.replace('_', '-') ?? 'ja-JP';
    if (voice) u.voice = voice;
    u.rate = rate;
    u.pitch = pitch;
    let started = false;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(guard);
      clearTimeout(watchdog);
      if (current === u) current = undefined;
      resolve();
    };
    u.onstart = () => {
      started = true;
      if (ttsIssue.value === 'silent') ttsIssue.value = undefined;
    };
    u.onend = finish;
    u.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled' && me === turn)
        ttsIssue.value = voice ? 'silent' : 'noVoice';
      finish();
    };
    current = u;
    s.speak(u);
    // no empezó a sonar: el motor del sistema no tiene la voz o está bloqueado
    const watchdog = setTimeout(() => {
      if (!started && !finished && me === turn) ttsIssue.value = voice || !voices.length ? 'silent' : 'noVoice';
    }, 4000);
    // algunos navegadores no disparan onend
    const guard = setTimeout(finish, 2500 + (say.length * 350) / rate);
  });
}

/** Prueba de Ajustes: una frase corta. */
export const testVoice = (): Promise<void> => speak('こんにちは。きみごです。');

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
    await sleep(450);
  }
  return run === scriptRun;
}

export function stopSpeaking(): void {
  scriptRun++;
  turn++;
  cancelNow();
}
