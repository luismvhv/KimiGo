import { useEffect } from 'preact/hooks';
import { speak } from '../../engines/tts/index.ts';
import { t } from '../../i18n/index.ts';

export function Speaker({ text, slow = true, auto = false }: { text: string; slow?: boolean; auto?: boolean }) {
  useEffect(() => {
    if (auto) void speak(text);
  }, [text, auto]);
  return (
    <span class="row">
      <button
        type="button"
        class="icon-btn"
        onClick={() => speak(text)}
        aria-label={t('common.listen')}
        title={t('common.listen')}
      >
        🔊
      </button>
      {slow && (
        <button
          type="button"
          class="icon-btn"
          onClick={() => speak(text, 0.7)}
          aria-label={t('common.slow')}
          title={t('common.slow')}
        >
          🐢
        </button>
      )}
    </span>
  );
}
