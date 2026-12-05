/** Término pulsable (ⓘ) que despliega una explicación breve: On'yomi, Kun'yomi… (KG-03). */
import { useState } from 'preact/hooks';
import { t, type Key } from '../../i18n/index.ts';

export function InfoTerm({ label, title, text }: { label: string; title: Key; text: Key }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        class="info-term"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title={t('reading.more')}
      >
        {label} <span aria-hidden="true">ⓘ</span>
      </button>
      {open && (
        <span class="info-pop" role="note">
          <b>{t(title)}</b>
          <br />
          {t(text)}
        </span>
      )}
    </>
  );
}

export const OnLabel = () => <InfoTerm label="On'yomi:" title="reading.on.title" text="reading.on.text" />;
export const KunLabel = () => <InfoTerm label="Kun'yomi:" title="reading.kun.title" text="reading.kun.text" />;
