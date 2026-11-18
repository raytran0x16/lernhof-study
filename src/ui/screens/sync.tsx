import { useEffect, useState } from 'react';
import { useData } from '../../store/app-data';
import { api, type DeviceRow, failText, native, SERVER } from '../../sync/api';
import { Icon } from '../parts';
import { go } from '../router';

// The pieces of syncing with the server: the web's sign-in, the status line, and the card in
// Settings (pairing on the phone; pairing codes, devices and sign-out on the web).

export function ago(t: number | null): string {
  if (!t) return 'chưa đồng bộ';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'vừa xong';
  if (s < 3600) return `${Math.round(s / 60)} phút trước`;
  if (s < 86400) return `${Math.round(s / 3600)} giờ trước`;
  return new Date(t).toLocaleDateString('vi-VN');
}

// A line under the library's title: what the sync is doing, so nobody wonders whether a deck
// imported on the web has reached the phone.
export function SyncLine() {
  const { link, sync } = useData();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  if (link !== 'linked') return null;
  const text = sync.busy ? 'Đang đồng bộ…' : sync.error ? 'Chưa đồng bộ được' : `Đã đồng bộ ${ago(sync.last)}`;
  return (
    <button type="button" className={`sync-line${sync.error ? ' warn' : ''}`} onClick={() => go('/settings')}>
      <Icon name={sync.error ? 'cloudOff' : 'cloud'} />
      {text}
    </button>
  );
}

export function SignInScreen() {
  const data = useData();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="screen">
      <main className="content sign-in">
        <h1 className="brand">Lernhof</h1>
        <p className="muted">Thư viện bộ đề của bạn. Bộ đề nhập ở đây sẽ tự về điện thoại đã ghép nối, và điện thoại vẫn học được khi không có mạng.</p>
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
            <span>Mật khẩu</span>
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
            Đăng nhập
          </button>
        </form>
      </main>
    </div>
  );
}

export function SyncCard() {
  const data = useData();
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
      {sync.busy ? 'Đang đồng bộ…' : `Lần cuối: ${ago(sync.last)}.`}
      {sync.error && <span className="ko-text block">{sync.error}</span>}
      {sync.note && <span className="block">{sync.note}</span>}
    </p>
  );

  if (native && link !== 'linked')
    return (
      <section className="card">
        <h2>Đồng bộ với web</h2>
        <p className="muted">
          Ghép nối một lần để tải bộ đề đã nhập trên web về máy này và lưu tiến độ lên máy chủ. Lấy mã trên web: <b>Cài đặt → Ghép nối điện thoại</b>.
        </p>
        {sync.error && <p className="ko-text">{sync.error}</p>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => data.connect(code));
          }}
        >
          <label className="field">
            <span>Mã ghép nối</span>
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
            Kết nối
          </button>
        </form>
        <p className="muted small">Máy chủ: {new URL(SERVER).host}</p>
      </section>
    );

  return (
    <section className="card">
      <h2>Đồng bộ</h2>
      {status}
      <button type="button" className="btn primary block" disabled={sync.busy} onClick={() => void data.syncNow()}>
        <Icon name="cloud" /> Đồng bộ ngay
      </button>
      {native ? (
        <button
          type="button"
          className="btn block"
          disabled={busy}
          onClick={() => {
            if (confirm('Ngắt kết nối máy này khỏi máy chủ? Bộ đề và tiến độ trên máy vẫn còn.')) void run(data.disconnect);
          }}
        >
          Ngắt kết nối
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
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() > pair.expiresAt) setPair(null);
      void load(); // the phone appears in the list once it used the code
    }, 3000);
    return () => clearInterval(t);
  }, [pair]);

  return (
    <>
      <h3>Ghép nối điện thoại</h3>
      {pair ? (
        <div className="pair-code" role="status">
          <strong>{pair.code}</strong>
          <span className="muted">
            Nhập mã này trong app trên điện thoại: Cài đặt → Đồng bộ với web. Hết hạn sau {Math.max(0, Math.ceil((pair.expiresAt - now) / 60000))} phút, dùng
            được một lần.
          </span>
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
          Tạo mã ghép nối
        </button>
      )}
      <h3>Thiết bị đang kết nối</h3>
      {devices === null ? (
        <p className="muted">Đang tải…</p>
      ) : (
        <ul className="devices">
          {devices.map((d) => (
            <li key={d.id}>
              <span>
                <strong>{d.name}</strong>
                <small className="muted">
                  {d.self ? 'Trình duyệt này · ' : ''}dùng lần cuối {ago(d.seenAt)}
                </small>
              </span>
              {!d.self && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    if (confirm(`Gỡ "${d.name}"? Máy đó sẽ ngừng đồng bộ cho đến khi ghép nối lại.`))
                      void api
                        .removeDevice(d.id)
                        .then(load)
                        .catch((e) => setError(failText(e)));
                  }}
                >
                  Gỡ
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
          if (confirm('Đăng xuất? Bản sao thư viện trong trình duyệt này sẽ được xóa; dữ liệu trên máy chủ vẫn còn.'))
            void data.signOut().then(() => go('/', { replace: true }));
        }}
      >
        Đăng xuất
      </button>
    </>
  );
}
