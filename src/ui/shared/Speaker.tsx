import { useEffect, useState } from 'preact/hooks';
import { speak } from '../../engines/tts/index.ts';
import { t } from '../../i18n/index.ts';
import { TtsHint } from './TtsHelp.tsx';
import { useReview } from './review.ts';

export function Speaker({ text, slow = true, auto = false }: { text: string; slow?: boolean; auto?: boolean }) {
  // al revisar un paso ya hecho (KG-10) no se reproduce solo
  const reviewing = !!useReview();
  // el aviso de «no se oye» solo aparece tras pulsar: nunca mueve la pantalla mientras dibujas o respondes
  const [tapped, setTapped] = useState(false);
  useEffect(() => {
    if (auto && !reviewing) void speak(text);
  }, [text, auto]);
  const play = (rate?: number) => {
    setTapped(true);
    return speak(text, rate);
  };
  return (
    <span class="row speaker">
      <button
        type="button"
        class="icon-btn"
        onClick={() => play()}
        aria-label={t('common.listen')}
        title={t('common.listen')}
      >
        🔊
      </button>
      {slow && (
        <button
          type="button"
          class="icon-btn"
          onClick={() => play(0.7)}
          aria-label={t('common.slow')}
          title={t('common.slow')}
        >
          🐢
        </button>
      )}
      {tapped && <TtsHint />}
    </span>
  );
}
