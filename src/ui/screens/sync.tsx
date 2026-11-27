import { useEffect, useState } from 'react';
import { LANGS } from '../../deck/schema';
import { DATE_LOCALE, tr, useI18n } from '../../i18n';
import { useData } from '../../store/app-data';
import { api, type DeviceRow, failText, native, SERVER } from '../../sync/api';
import { Icon } from '../parts';
import { go } from '../router';

// The pieces of syncing with the server: the web's sign-in, the status line, and the card in
// Settings (pairing on the phone; pairing codes, devices and sign-out on the web).

export function ago(t: number | null): string {
  if (!t) return tr('sync.never');
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return tr('sync.now');
  if (s < 3600) return tr('sync.min', { n: Math.round(s / 60) });
  if (s < 86400) return tr('sync.hours', { n: Math.round(s / 3600) });
  return new Date(t).toLocaleDateString(DATE_LOCALE[document.documentElement.lang as keyof typeof DATE_LOCALE] ?? 'vi-VN');
}

// A line under the library's title: what the sync is doing, so nobody wonders whether a deck
// imported on the web has reached the phone.
export function SyncLine() {
  const { link, sync } = useData();
  const { t } = useI18n();
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, []);
  if (link !== 'linked') return null;
  const text = sync.busy ? t('sync.busy') : sync.error ? t('sync.failed') : t('sync.ok', { ago: ago(sync.last) });
  return (
    <button type="button" className={`sync-line${sync.error ? ' warn' : ''}`} onClick={() => go('/settings')}>
      <Icon name={sync.error ? 'cloudOff' : 'cloud'} />
      {text}
    </button>
  );
}

export function SignInScreen() {
  const data = useData();
  const { t, lang, setLang } = useI18n();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="screen">
      <main className="content sign-in">
        <div className="segmented small" role="radiogroup" aria-label={t('lang.label')}>
          {LANGS.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
        <h1 className="brand">{t('app.name')}</h1>
        <p className="muted">{t('sync.signInIntro')}</p>
        <form
          className="card"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            try {
              await data.signIn(password);
            } catch (err) {
              setError(failText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="field">
            <span>{t('sync.password')}</span>
            <input
              type="password"
              autoComplete="current-password"
              autoCapitalize="none"
              spellCheck={false}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </label>
          {error && (
            <p className="ko-text" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary block" disabled={busy || !password.trim()}>
            {t('sync.signIn')}
          </button>
        </form>
      </main>
    </div>
  );
}

export function SyncCard() {
  const data = useData();
  const { t } = useI18n();
  const { link, sync } = data;
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await f();
    } catch (e) {
      setError(failText(e));
    } finally {
      setBusy(false);
    }
  };

  const status = (
    <p className="muted" role="status">
      {sync.busy ? t('sync.busy') : t('sync.last', { ago: ago(sync.last) })}
      {sync.error && <span className="ko-text block">{sync.error}</span>}
      {sync.note && <span className="block">{sync.note}</span>}
    </p>
  );

  if (native && link !== 'linked')
    return (
      <section className="card">
        <h2>{t('sync.withWeb')}</h2>
        <p className="muted">{t('sync.withWebBody')}</p>
        {sync.error && <p className="ko-text">{sync.error}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => data.connect(code));
          }}
        >
          <label className="field">
            <span>{t('sync.code')}</span>
            <input
              className="code-input"
              value={code}
              // Shown in capitals by CSS only: changing the value while Android's keyboard is still
              // composing drops what was typed (seen on Gboard: only "2C54" of "2C54-C3GG" stayed).
              onChange={(e) => setCode(e.target.value)}
              placeholder="ABCD-EFGH"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={12}
            />
          </label>
          {error && (
            <p className="ko-text" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn primary block" disabled={busy || code.replace(/[^A-Za-z0-9]/g, '').length !== 8}>
            {t('sync.connect')}
          </button>
        </form>
        <p className="muted small">{t('sync.server', { host: new URL(SERVER).host })}</p>
      </section>
    );

  return (
    <section className="card">
      <h2>{t('sync.title')}</h2>
      {status}
      <button type="button" className="btn primary block" disabled={sync.busy} onClick={() => void data.syncNow()}>
        <Icon name="cloud" /> {t('sync.syncNow')}
      </button>
      {native ? (
        <button
          type="button"
          className="btn block"
          disabled={busy}
          onClick={() => {
            if (confirm(t('sync.disconnectConfirm'))) void run(data.disconnect);
          }}
        >
          {t('sync.disconnect')}
        </button>
      ) : (
        <WebDevices />
      )}
      {error && (
        <p className="ko-text" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

// On the web: make a pairing code for a phone, see and remove devices, sign out.
function WebDevices() {
  const data = useData();
  const { t } = useI18n();
  const [devices, setDevices] = useState<DeviceRow[] | null>(null);
  const [pair, setPair] = useState<{ code: string; expiresAt: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const load = () =>
    api
      .devices()
      .then((r) => setDevices(r.devices))
      .catch((e) => setError(failText(e)));
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (!pair) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() > pair.expiresAt) setPair(null);
      void load(); // the phone appears in the list once it used the code
    }, 3000);
    return () => clearInterval(timer);
  }, [pair]);

  return (
    <>
      <h3>{t('sync.pairPhone')}</h3>
      {pair ? (
        <div className="pair-code" role="status">
          <strong>{pair.code}</strong>
          <span className="muted">{t('sync.pairBody', { n: Math.max(0, Math.ceil((pair.expiresAt - now) / 60000)) })}</span>
        </div>
      ) : (
        <button
          type="button"
          className="btn block"
          onClick={() =>
            api
              .pair()
              .then((p) => {
                setPair(p);
                setNow(Date.now());
              })
              .catch((e) => setError(failText(e)))
          }
        >
          {t('sync.makeCode')}
        </button>
      )}
      <h3>{t('sync.devices')}</h3>
      {devices === null ? (
        <p className="muted">{t('common.loading')}</p>
      ) : (
        <ul className="devices">
          {devices.map((d) => (
            <li key={d.id}>
              <span>
                <strong>{d.name}</strong>
                <small className="muted">
                  {d.self ? t('sync.thisBrowser') : ''}
                  {t('sync.lastUsed', { ago: ago(d.seenAt) })}
                </small>
              </span>
              {!d.self && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    if (confirm(t('sync.removeConfirm', { name: d.name })))
                      void api
                        .removeDevice(d.id)
                        .then(load)
                        .catch((e) => setError(failText(e)));
                  }}
                >
                  {t('sync.remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="ko-text" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="btn block"
        onClick={() => {
          if (confirm(t('sync.signOutConfirm')))
            void data.signOut().then(() => go('/', { replace: true }));
        }}
      >
        {t('sync.signOut')}
      </button>
    </>
  );
}
