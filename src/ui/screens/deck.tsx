import type { CSSProperties } from 'react';
import type { Deck } from '../../deck/schema';
import { countsOf, type Filter, hasCore, readCounts, scenarioStatus, type Scope } from '../../engine/progress';
import { useData } from '../../store/app-data';
import { Bar, DeckTabs, Empty, Icon, TopBar } from '../parts';
import { go } from '../router';

// Scopes travel in the address as one word: all, critical, wrong, marked or t~<topic id>.
export const scopeToken = (s: Scope) => (s.kind === 'topic' ? `t~${s.topicId}` : s.kind);
export function scopeOf(token: string): Scope {
  if (token.startsWith('t~')) return { kind: 'topic', topicId: token.slice(2) };
  if (token === 'critical' || token === 'wrong' || token === 'marked') return { kind: token };
  return { kind: 'all' };
}
export const study = (deckId: string, scope: Scope, filter: Filter = 'all', start = 0) =>
  go(`/d/${deckId}/s/${scopeToken(scope)}/${filter}${start ? `?i=${start}` : ''}`);

export function scopeTitle(deck: Deck, s: Scope) {
  switch (s.kind) {
    case 'all':
      return 'Tất cả câu hỏi';
    case 'critical':
      return 'Câu hỏi cốt lõi';
    case 'wrong':
      return 'Câu đang sai';
    case 'marked':
      return 'Câu đã đánh dấu';
    case 'topic':
      return deck.topics.find((t) => t.id === s.topicId)?.title ?? 'Chủ đề';
  }
}

export function NoDeck() {
  return (
    <div className="screen">
      <TopBar title="Không tìm thấy bộ đề" backTo="/" />
      <Empty>Bộ đề này không còn trên máy.</Empty>
    </div>
  );
}

// Tổng quan: how far the reading, the questions and the interview have come, and the ways in.
// Reading comes first (owner, 2026-11-18: learning is reading, not drilling like the demo app).
export function DeckHome({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const c = countsOf(deck.questions, p);
  const reading = readCounts(deck, p);
  const scenarios = deck.scenarios ?? [];
  const passed = scenarios.filter((x) => scenarioStatus(p.s?.[x.id]) === 'passed').length;
  return (
    <div className="screen with-tabs">
      <TopBar
        title={deck.deck.title}
        sub={[deck.deck.project, `v${deck.deck.version}`].filter(Boolean).join(' · ')}
        backTo="/"
        right={
          <button
            type="button"
            className="icon-btn"
            aria-label="Xóa bộ đề"
            onClick={async () => {
              const where = data.link === 'linked' ? ' trên mọi máy đã đồng bộ' : '';
              if (confirm(`Xóa "${deck.deck.title}" và toàn bộ tiến độ của nó${where}?`)) {
                await data.removeDeck(id);
                go('/', { replace: true });
              }
            }}
          >
            <Icon name="trash" />
          </button>
        }
      />
      <main className="content">
        <section className="card hero">
          {deck.deck.description && <p className="muted">{deck.deck.description}</p>}
          <ul className="progress-rows">
            {reading.total > 0 && (
              <li>
                <span>
                  <Icon name="book" /> Đọc
                </span>
                <strong>
                  {reading.read}/{reading.total} module
                </strong>
                <span className="meter" style={{ '--v': `${(reading.read / reading.total) * 100}%` } as CSSProperties} />
              </li>
            )}
            <li>
              <span>
                <Icon name="check" /> Câu hỏi
              </span>
              <strong>
                {c.right}/{c.total} đúng
              </strong>
              <Bar c={c} thin />
            </li>
            {scenarios.length > 0 && (
              <li>
                <span>
                  <Icon name="chat" /> Phỏng vấn
                </span>
                <strong>
                  {passed}/{scenarios.length} đạt
                </strong>
                <span className="meter right" style={{ '--v': `${(passed / scenarios.length) * 100}%` } as CSSProperties} />
              </li>
            )}
          </ul>
        </section>
        <div className="tiles">
          <button type="button" className="tile" onClick={() => go(`/d/${id}/topics`)}>
            <Icon name="book" /> Đọc tài liệu
          </button>
          <button type="button" className="tile" disabled={!hasCore(deck)} onClick={() => go(`/d/${id}/core`)}>
            <Icon name="core" /> Kiến thức cốt lõi
          </button>
          <button type="button" className="tile" onClick={() => go(`/d/${id}/exams`)}>
            <Icon name="timer" /> Thi thử
          </button>
          <button type="button" className="tile" onClick={() => go(`/d/${id}/interview`)}>
            <Icon name="chat" /> Phỏng vấn {scenarios.length > 0 && <span className="badge soft">{scenarios.length}</span>}
          </button>
          <button type="button" className="tile" disabled={!c.wrong} onClick={() => study(id, { kind: 'wrong' })}>
            <Icon name="wrong" /> Câu đang sai {c.wrong > 0 && <span className="badge">{c.wrong}</span>}
          </button>
          <button type="button" className="tile" disabled={!c.marked} onClick={() => study(id, { kind: 'marked' })}>
            <Icon name="flag" /> Đánh dấu {c.marked > 0 && <span className="badge warn">{c.marked}</span>}
          </button>
        </div>
      </main>
      <DeckTabs id={id} here="home" />
    </div>
  );
}
