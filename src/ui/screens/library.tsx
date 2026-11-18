import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useRef, useState } from 'react';
import { parseDeck } from '../../deck/parse';
import type { Deck } from '../../deck/schema';
import type { MergeSummary } from '../../engine/merge';
import { countsOf, readCounts } from '../../engine/progress';
import { makeBackup, readBackup } from '../../store/backup';
import { useData } from '../../store/app-data';
import { native } from '../../sync/api';
import { Bar, Empty, Icon, TopBar } from '../parts';
import { go } from '../router';
import { SyncCard, SyncLine } from './sync';

// Thư viện: every deck imported, the exam left half-way, and the way to add a deck.
export function Library() {
  const data = useData();
  const exam = data.exam;
  const examDeck = exam && data.deck(exam.deckId);
  return (
    <div className="screen">
      <TopBar
        title="Lernhof"
        sub="Thư viện"
        right={
          <button type="button" className="icon-btn" aria-label="Cài đặt" onClick={() => go('/settings')}>
            <Icon name="gear" />
          </button>
        }
      />
      <main className="content">
        {/* The phone needs no account (owner, 2026-11-18): it opens on the library, and syncing
            with the web is only an option in Settings. */}
        <SyncLine />
        {examDeck && (
          <button type="button" className="banner" onClick={() => go('/exam')}>
            <Icon name="timer" />
            <span>
              <strong>Bài thi đang làm dở</strong>
              <small>{examDeck.deck.title}</small>
            </span>
            <span className="banner-go">Tiếp tục</span>
          </button>
        )}
        {data.decks.length === 0 ? (
          <Empty>
            Chưa có bộ đề nào. Trong Claude project, gõ <b>@GenDeck</b>, tải file <code>.json</code> về, rồi bấm
            <b> Thêm bộ đề</b>. App cũng nhận course pack của Lernhof.{native ? ' Muốn bộ đề nhập trên web tự về máy này: Cài đặt → Đồng bộ với web.' : ''}
          </Empty>
        ) : (
          <ul className="deck-list">
            {data.decks.map((d) => {
              const c = countsOf(d.questions, data.progress(d.deck.id));
              const reading = readCounts(d, data.progress(d.deck.id));
              return (
                <li key={d.deck.id}>
                  <button type="button" className="deck-card" onClick={() => go(`/d/${d.deck.id}`)}>
                    <span className="deck-top">
                      {d.deck.project && <span className="chip">{d.deck.project}</span>}
                      <span className="muted">v{d.deck.version}</span>
                    </span>
                    <strong className="deck-title">{d.deck.title}</strong>
                    <Bar c={c} thin />
                    <span className="deck-meta">
                      {reading.total > 0 && `${reading.read}/${reading.total} module đã đọc · `}
                      {c.right}/{c.total} câu đúng
                      {c.wrong > 0 && <span className="pill ko">{c.wrong} đang sai</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <button type="button" className="fab" onClick={() => go('/import')}>
        <Icon name="plus" /> Thêm bộ đề
      </button>
    </div>
  );
}

type Outcome =
  | { kind: 'problems'; problems: string[] }
  | { kind: 'added'; deck: Deck; note?: string }
  | { kind: 'updated'; deck: Deck; summary: MergeSummary; note?: string };

// Import a deck from a file (a .json from the Claude app, Drive, Telegram, …) or pasted text.
export function ImportScreen() {
  const data = useData();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const take = async (raw: string) => {
    setBusy(true);
    try {
      const r = parseDeck(raw);
      if (!r.ok) return setOutcome({ kind: 'problems', problems: r.problems });
      const old = data.deck(r.deck.deck.id);
      if (old && r.deck.deck.version < old.deck.version) {
        const yes = confirm(`File này là version ${r.deck.deck.version}, cũ hơn bản đang có (${old.deck.version}). Vẫn nhập?`);
        if (!yes) return setOutcome(null);
      }
      const summary = await data.importDeck(r.deck);
      setOutcome(summary ? { kind: 'updated', deck: r.deck, summary, note: r.note } : { kind: 'added', deck: r.deck, note: r.note });
      setText('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <TopBar title="Thêm bộ đề" backTo="/" />
      <main className="content">
        <section className="card">
          <h2>Từ file</h2>
          <p className="muted">File .json mà @GenDeck tạo (hoặc course pack của Lernhof). Nhập lại cùng bộ đề thì tiến độ được giữ theo id câu hỏi.</p>
          <input
            ref={input}
            type="file"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) await take(await f.text());
            }}
          />
          <button type="button" className="btn primary block" disabled={busy} onClick={() => input.current?.click()}>
            <Icon name="file" /> Chọn file
          </button>
        </section>
        <section className="card">
          <h2>Hoặc dán nội dung</h2>
          <textarea
            className="paste"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Dán cả khối ```json … ``` từ Claude cũng được'}
            spellCheck={false}
            aria-label="Nội dung JSON"
          />
          <button type="button" className="btn block" disabled={busy || !text.trim()} onClick={() => take(text)}>
            Nhập nội dung đã dán
          </button>
        </section>

        {outcome?.kind === 'problems' && (
          <section className="card problems" role="alert">
            <h2>Chưa nhập được</h2>
            <p className="muted">Gửi danh sách này cho Claude (@GenDeck update) để sửa file:</p>
            <ul>
              {outcome.problems.map((p, i) => (
                <li key={i}>
                  <code>{p}</code>
                </li>
              ))}
            </ul>
          </section>
        )}
        {(outcome?.kind === 'added' || outcome?.kind === 'updated') && (
          <section className="card success" role="status">
            <h2>{outcome.kind === 'added' ? 'Đã thêm bộ đề' : 'Đã cập nhật bộ đề'}</h2>
            <p>
              <strong>{outcome.deck.deck.title}</strong> · {outcome.deck.topics.length} module
              {outcome.deck.topics.some((t) => t.lesson) && ` (${outcome.deck.topics.filter((t) => t.lesson).length} có bài đọc)`} ·{' '}
              {outcome.deck.questions.length} câu hỏi
              {(outcome.deck.scenarios?.length ?? 0) > 0 && ` · ${outcome.deck.scenarios!.length} tình huống phỏng vấn`}
            </p>
            {outcome.kind === 'updated' && (
              <p className="muted">
                v{outcome.summary.from} → v{outcome.summary.to}: thêm {outcome.summary.added}, sửa {outcome.summary.changed}, bỏ{' '}
                {outcome.summary.removed} (câu hỏi và tình huống). Tiến độ các phần còn lại được giữ.
              </p>
            )}
            {outcome.note && <p className="muted">{outcome.note}</p>}
            <button type="button" className="btn primary block" onClick={() => go(`/d/${outcome.deck.deck.id}`, { replace: true })}>
              Mở bộ đề
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

// Settings: a backup out and back in, and wiping everything.
export function SettingsScreen() {
  const data = useData();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const exportAll = async () => {
    const backup = makeBackup(data.decks, Object.fromEntries(data.decks.map((d) => [d.deck.id, data.progress(d.deck.id)])));
    const name = `lernhof-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const json = JSON.stringify(backup);
    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: name, files: [uri], dialogTitle: 'Lưu bản sao lưu' }).catch(() => undefined);
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
    setMessage(`Đã tạo ${name}.`);
  };

  return (
    <div className="screen">
      <TopBar title="Cài đặt" backTo="/" />
      <main className="content">
        <SyncCard />
        <section className="card">
          <h2>Sao lưu</h2>
          <p className="muted">Một file chứa mọi bộ đề và tiến độ. Lưu nó vào Drive hoặc gửi cho chính mình, để chuyển sang máy khác hoặc cài lại app.</p>
          <button type="button" className="btn primary block" onClick={exportAll} disabled={!data.decks.length}>
            Xuất bản sao lưu
          </button>
          <input
            ref={input}
            type="file"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const r = readBackup(await f.text());
              if (!r.ok) return setProblems(r.problems);
              setProblems([]);
              if (!confirm(`Khôi phục ${r.backup.decks.length} bộ đề từ bản sao lưu? Dữ liệu hiện tại sẽ được thay bằng bản này.`)) return;
              await data.restore(r.backup);
              setMessage('Đã khôi phục bản sao lưu.');
            }}
          />
          <button type="button" className="btn block" onClick={() => input.current?.click()}>
            Khôi phục từ file
          </button>
          {message && <p className="ok-text" role="status">{message}</p>}
          {problems.length > 0 && (
            <ul className="problems" role="alert">
              {problems.map((p, i) => (
                <li key={i}>
                  <code>{p}</code>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2>Quyền riêng tư</h2>
          <p className="muted">
            Bộ đề và tiến độ nằm trong bộ nhớ riêng của app và học được khi không có mạng. Khi đã ghép nối, app chỉ nói chuyện với
            máy chủ của bạn ({'lernhof-study.vercel.app'}) qua HTTPS: không quảng cáo, không bên thứ ba, không sao lưu lên Google.
          </p>
        </section>
        <section className="card">
          <h2>Xóa dữ liệu</h2>
          <button
            type="button"
            className="btn danger block"
            disabled={!data.decks.length}
            onClick={async () => {
              const linked = data.link === 'linked';
              if (
                confirm(
                  linked
                    ? 'Xóa bản sao trên máy này? Máy chủ vẫn giữ bộ đề và tiến độ, lần đồng bộ sau sẽ tải lại.'
                    : 'Xóa mọi bộ đề và tiến độ trên máy này? Không hoàn tác được.',
                )
              ) {
                await data.wipe();
                setMessage('Đã xóa toàn bộ dữ liệu.');
              }
            }}
          >
            <Icon name="trash" /> Xóa toàn bộ
          </button>
        </section>
        <p className="muted center">Lernhof Study 1.2.0</p>
      </main>
    </div>
  );
}
