/** Cuenta (opcional): iniciar sesión con Google para guardar el progreso en la nube y en varios dispositivos. */
import { cloudUser, engine, signInWithGoogle, signOut, syncNow, syncState } from '../../app/cloud.ts';
import { t } from '../../i18n/index.ts';

export function SyncBadge() {
  const u = cloudUser.value;
  if (!u) return null;
  const s = syncState.value.status;
  const icon = s === 'syncing' ? '⟳' : s === 'error' ? '!' : s === 'offline' ? '⌁' : '✓';
  return (
    <a
      href="#/settings"
      class="avatar"
      title={t(`account.state.${s}` as 'account.state.ok')}
      aria-label={t(`account.state.${s}` as 'account.state.ok')}
    >
      {u.avatar ? (
        <img src={u.avatar} alt="" referrerpolicy="no-referrer" />
      ) : (
        <span>{(u.name ?? u.email ?? '?')[0]}</span>
      )}
      <i data-s={s}>{icon}</i>
    </a>
  );
}

export function Account() {
  const u = cloudUser.value;
  const st = syncState.value;
  return (
    <div class="card">
      <h3 style={{ marginTop: 0 }}>{t('account.title')}</h3>
      {!u ? (
        <>
          <p class="small muted">{t('account.intro')}</p>
          <button class="btn block gsi" onClick={() => void signInWithGoogle()}>
            <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
              <path
                fill="#FFC107"
                d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
              />
              <path
                fill="#FF3D00"
                d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
              />
              <path
                fill="#4CAF50"
                d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
              />
              <path
                fill="#1976D2"
                d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
              />
            </svg>
            {t('account.google')}
          </button>
          {st.status === 'error' && <p class="feedback bad small">{st.error}</p>}
        </>
      ) : (
        <>
          <div class="row">
            {u.avatar && (
              <img
                src={u.avatar}
                alt=""
                width={40}
                height={40}
                style={{ borderRadius: '50%' }}
                referrerpolicy="no-referrer"
              />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600 }}>{u.name ?? u.email}</div>
              {u.name && <div class="small muted">{u.email}</div>}
            </div>
          </div>
          <p class="small" style={{ margin: '10px 0' }}>
            {t(`account.state.${st.status}` as 'account.state.ok')}
            {st.at && st.status !== 'syncing' && ` · ${new Date(st.at).toLocaleTimeString()}`}
            {engine &&
              engine.pending > 0 &&
              st.status !== 'syncing' &&
              ` · ${t('account.pending', { n: engine.pending })}`}
          </p>
          {st.status === 'error' && <p class="feedback bad small">{st.error}</p>}
          <div class="row">
            <button class="btn small" disabled={st.status === 'syncing'} onClick={() => void syncNow()}>
              {t('account.syncNow')}
            </button>
            <button class="btn ghost small" onClick={() => void signOut()}>
              {t('account.signOut')}
            </button>
          </div>
          <p class="small muted" style={{ marginBottom: 0 }}>
            {t('account.note')}
          </p>
        </>
      )}
    </div>
  );
}
