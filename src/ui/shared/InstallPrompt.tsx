/** Ventana flotante que propone instalar KimiGo, con sus ventajas. */
import { useEffect, useRef } from 'preact/hooks';
import { dismissInstall, installEvent, installNow, isIOS, showInstall } from '../../app/install.ts';
import { t, type Key } from '../../i18n/index.ts';
import { LogoMark } from './Logo.tsx';

const BENEFITS: [string, Key][] = [
  ['🏠', 'install.b.home'],
  ['⛶', 'install.b.full'],
  ['✈️', 'install.b.offline'],
  ['⚡', 'install.b.fast'],
  ['🛡️', 'install.b.safe'],
];

export function InstallPrompt() {
  const first = useRef<HTMLButtonElement>(null);
  const open = showInstall.value;
  useEffect(() => {
    if (open) first.current?.focus();
  }, [open]);
  if (!open) return null;
  const ios = !installEvent.value && isIOS();
  return (
    <div
      class="sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-title"
      onKeyDown={(e) => e.key === 'Escape' && dismissInstall()}
    >
      <div class="back" onClick={dismissInstall} />
      <div class="panel install">
        <div class="row" style={{ gap: 14 }}>
          <LogoMark size={56} />
          <div>
            <h2 id="install-title" style={{ margin: 0 }}>
              {t('install.title')}
            </h2>
            <div class="small muted">{t('install.subtitle')}</div>
          </div>
        </div>
        <ul class="benefits">
          {BENEFITS.map(([ico, key]) => (
            <li key={key}>
              <span aria-hidden="true">{ico}</span>
              {t(key)}
            </li>
          ))}
        </ul>
        {ios ? (
          <>
            <p class="feedback mid small" style={{ margin: '0 0 14px' }}>
              {t('install.ios')}
            </p>
            <button ref={first} class="btn block" onClick={dismissInstall}>
              {t('install.ok')}
            </button>
          </>
        ) : (
          <div class="btn-grid">
            <button class="btn ghost" onClick={dismissInstall}>
              {t('install.later')}
            </button>
            <button ref={first} class="btn yolk" onClick={() => void installNow()}>
              {t('install.cta')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
