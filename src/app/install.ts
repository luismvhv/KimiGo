/**
 * Instalar la app (PWA): captura el aviso nativo de instalación (Chrome en Android y escritorio)
 * y decide cuándo proponerlo. En iOS no existe ese aviso: se explica cómo añadirla a la pantalla de inicio.
 */
import { signal } from '@preact/signals';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'kimigo.install.dismissedAt';
const SNOOZE_MS = 14 * 24 * 3600 * 1000;

export const installEvent = signal<BeforeInstallPromptEvent | undefined>(undefined);
export const installed = signal(false);
export const showInstall = signal(false);

export const isStandalone = (): boolean =>
  matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;

/** iPhone/iPad en Safari: no hay aviso nativo, pero sí «Añadir a pantalla de inicio». */
export const isIOS = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** ¿Se puede ofrecer la instalación en este navegador? */
export const canInstall = (): boolean => !isStandalone() && !installed.value && (!!installEvent.value || isIOS());

const snoozed = () => {
  try {
    return Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < SNOOZE_MS;
  } catch {
    return false;
  }
};

/** Se llama al arrancar, antes de nada, para no perder el evento. */
export function listenInstall(): void {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // la app muestra su propia ventana
    installEvent.value = e as BeforeInstallPromptEvent;
  });
  addEventListener('appinstalled', () => {
    installed.value = true;
    installEvent.value = undefined;
    showInstall.value = false;
  });
}

/** Propone instalar unos segundos después de entrar (si procede y no se pospuso). */
export function scheduleInstallPrompt(delay = 4000): void {
  setTimeout(() => {
    if (canInstall() && !snoozed()) showInstall.value = true;
  }, delay);
}

export async function installNow(): Promise<boolean> {
  const ev = installEvent.value;
  if (!ev) return false;
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  installEvent.value = undefined; // el evento solo sirve una vez
  showInstall.value = false;
  if (outcome === 'accepted') installed.value = true;
  else dismissInstall();
  return outcome === 'accepted';
}

export function dismissInstall(): void {
  showInstall.value = false;
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* sin almacenamiento: no pasa nada */
  }
}
