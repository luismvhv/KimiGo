import { useEffect, useState } from 'preact/hooks';
import { exportBackup, importBackup, persist, wipe } from '../../db/index.ts';
import { boot, profile, saveProfile } from '../../app/store.ts';
import { t } from '../../i18n/index.ts';
import { Account } from './Account.tsx';
import { TtsSettings } from '../shared/TtsHelp.tsx';
import { canInstall, showInstall } from '../../app/install.ts';
import { toast } from '../shared/Toast.tsx';
import type { Mode } from '../../core/pace/index.ts';

export const VERSION = __APP_VERSION__;

export function Settings() {
  const p = profile.value;
  const [persisted, setPersisted] = useState<boolean | undefined>();
  useEffect(() => void persist().then(setPersisted), []);
  if (!p) return null;

  const download = async () => {
    const blob = new Blob([await exportBackup()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kimigo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const upload = async (e: Event) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      await importBackup(await f.text());
      await boot();
      toast(t('settings.imported'));
    } catch (err) {
      toast(String((err as Error).message));
    }
  };

  return (
    <div class="stack">
      <h1>{t('settings.title')}</h1>
      <Account />
      {canInstall() && (
        <button class="item" onClick={() => (showInstall.value = true)}>
          <span class="ico">📲</span>
          <span>
            <span class="t">{t('install.settings')}</span>
            <div class="s">{t('install.subtitle')}</div>
          </span>
        </button>
      )}
      <div class="card">
        <div class="field">
          <span class="field-label" id="lang-label">
            {t('settings.uiLang')}
          </span>
          <div class="seg seg-wide" role="group" aria-labelledby="lang-label">
            {(['es', 'en'] as const).map((l) => (
              <button key={l} aria-pressed={p.uiLang === l} onClick={() => saveProfile({ uiLang: l })}>
                {l === 'es' ? 'Español' : 'English'}
              </button>
            ))}
          </div>
        </div>
        <label class="field">
          <span>{t('settings.dailyMinutes')}</span>
          <input
            type="number"
            min={10}
            max={240}
            step={5}
            value={p.dailyMinutes}
            onChange={(e) => saveProfile({ dailyMinutes: Number((e.target as HTMLInputElement).value) || 60 })}
          />
        </label>
        <label class="field">
          <span>{t('settings.mode')}</span>
          <select value={p.mode} onChange={(e) => saveProfile({ mode: (e.target as HTMLSelectElement).value as Mode })}>
            <option value="calm">{t('settings.mode.calm')}</option>
            <option value="normal">{t('settings.mode.normal')}</option>
            <option value="turbo">{t('settings.mode.turbo')}</option>
          </select>
        </label>
        <label class="check">
          <input
            type="checkbox"
            checked={!!p.romajiInDojo}
            onChange={(e) => saveProfile({ romajiInDojo: (e.target as HTMLInputElement).checked })}
          />
          <span>
            {t('settings.romajiDojo')}
            <div class="small muted">{t('settings.romajiDojoNote')}</div>
          </span>
        </label>
        <label class="check">
          <input
            type="checkbox"
            checked={p.romajiTrainingWheels}
            onChange={(e) => saveProfile({ romajiTrainingWheels: (e.target as HTMLInputElement).checked })}
          />
          <span>
            {t('settings.romaji')}
            <div class="small muted">{t('settings.romajiNote')}</div>
          </span>
        </label>
      </div>

      <TtsSettings />

      <div class="card">
        <h3 style={{ marginTop: 0 }}>{t('settings.backup')}</h3>
        <p class="small muted">
          {t('settings.persist')}: {persisted ? t('settings.persist.on') : t('settings.persist.off')}
        </p>
        <div class="btn-grid">
          <button class="btn" onClick={download}>
            {t('settings.export')}
          </button>
          <label class="btn ghost">
            {t('settings.import')}
            <input type="file" accept="application/json" class="hidden" onChange={upload} />
          </label>
          <button
            class="btn ghost danger wide"
            onClick={async () => {
              if (!confirm(t('settings.resetConfirm'))) return;
              await wipe();
              await boot();
            }}
          >
            {t('settings.reset')}
          </button>
        </div>
      </div>

      <a class="item" href="#/credits">
        <span class="ico">©</span>
        <span class="t">{t('settings.credits')}</span>
      </a>
      <p class="small muted center">{t('settings.version', { v: VERSION })}</p>
    </div>
  );
}

export function Credits() {
  const rows: [string, string, string][] = [
    [
      'KanjiVG',
      'Ulrich Apel y colaboradores — trazos y componentes',
      'CC BY-SA 3.0 (los datos derivados de public/data se publican como CC BY-SA)',
    ],
    ['Klee One', 'Fontworks — letra escolar (教科書体) de Fude, recortada', 'SIL Open Font License 1.1'],
    ['KANJIDIC2 · JMdict', 'Electronic Dictionary Research and Development Group (EDRDG), vía Kantoro', 'CC BY-SA 4.0'],
    ['Lista 学年別漢字配当表', 'MEXT, 2020', 'Lista pública'],
    ['kuromoji.js + IPADIC', 'Motor japonés de Kantoro', 'Apache 2.0 + licencia NAIST'],
    ['Kantoro', 'luismvhv/Kantoro — motor de análisis y transcripción', '—'],
    ['ts-fsrs', 'open-spaced-repetition', 'MIT'],
    ['WanaKana', 'WaniKani', 'MIT'],
    ['Dexie.js', 'David Fahlander', 'Apache 2.0'],
    ['Preact · Signals', 'Preact team', 'MIT'],
    ['Zod', 'Colin McDonnell', 'MIT'],
  ];
  return (
    <div class="stack">
      <h1>{t('credits.title')}</h1>
      <div class="list">
        {rows.map(([n, who, lic]) => (
          <div class="card flat" key={n}>
            <b>{n}</b>
            <div class="small">{who}</div>
            <div class="small muted">{lic}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
