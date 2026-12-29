/** Aviso discreto cuando la voz japonesa no suena (KG-11/KG-12) y guía para arreglarlo en Ajustes. */
import { useEffect, useRef } from 'preact/hooks';
import { testVoice, ttsAvailable, ttsIssue, ttsVoiceName } from '../../engines/tts/index.ts';
import { t } from '../../i18n/index.ts';

/** Línea bajo los botones de audio: solo aparece si se detectó un problema. */
export function TtsHint() {
  const issue = ttsIssue.value;
  if (!issue) return null;
  return (
    <p class="small tts-hint" role="status">
      🔇 {t(issue === 'noVoice' ? 'tts.issue.noVoice' : 'tts.issue.silent')} <a href="#/settings?voz">{t('tts.fix')}</a>
    </p>
  );
}

/** Tarjeta de Ajustes: voz detectada, prueba y pasos por sistema. */
export function TtsSettings() {
  const ref = useRef<HTMLDivElement>(null);
  // llegada desde «Cómo arreglarlo»: lleva la tarjeta a la vista
  useEffect(() => {
    if (location.hash.endsWith('?voz')) ref.current?.scrollIntoView({ block: 'start' });
  }, []);
  if (!ttsAvailable()) return <p class="small bad-text">{t('mock.noTts')}</p>;
  const name = ttsVoiceName.value;
  const issue = ttsIssue.value;
  return (
    <div class="card stack" id="voz" ref={ref}>
      <h3 style={{ margin: 0 }}>{t('tts.title')}</h3>
      <p class={`small ${issue ? 'bad-text' : 'muted'}`} style={{ margin: 0 }}>
        {issue === 'noVoice'
          ? t('tts.issue.noVoice')
          : issue === 'silent'
            ? t('tts.issue.silentLong')
            : name
              ? t('tts.voice', { name })
              : t('tts.voice.unknown')}
      </p>
      <button class="btn" onClick={() => void testVoice()}>
        ▶ {t('tts.test')}
      </button>
      <details open={!!issue}>
        <summary class="small">{t('tts.help.title')}</summary>
        <ol class="small tts-steps">
          <li>{t('tts.help.volume')}</li>
          <li>{t('tts.help.android')}</li>
          <li>{t('tts.help.ios')}</li>
          <li>{t('tts.help.desktop')}</li>
          <li>{t('tts.help.restart')}</li>
        </ol>
      </details>
    </div>
  );
}
