import type { Deck } from '../../deck/schema';
import { countsOf, type Filter, inScope, percent, type Scope, statusOf } from '../../engine/progress';
import { useData } from '../../store/app-data';
import { Bar, DeckTabs, Empty, Icon, Ring, TopBar } from '../parts';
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
      return 'Câu điểm liệt';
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

// Tổng quan: the whole deck's progress and the six ways in, like the driving-licence app's home.
export function DeckHome({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const c = countsOf(deck.questions, p);
  const critical = deck.questions.filter((q) => q.critical).length;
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
          <p className="big">
            {c.learned}
            <small>/{c.total} câu đã học</small>
          </p>
          <Bar c={c} />
          <ul className="legend">
            <li className="right">{c.right} đúng</li>
            <li className="wrong">{c.wrong} sai</li>
            <li>{c.fresh} chưa học</li>
          </ul>
          {deck.deck.description && <p className="muted">{deck.deck.description}</p>}
        </section>
        <div className="tiles">
          <button type="button" className="tile" onClick={() => go(`/d/${id}/topics`)}>
            <Icon name="book" /> Học theo chủ đề
          </button>
          <button type="button" className="tile" onClick={() => go(`/d/${id}/exams`)}>
            <Icon name="timer" /> Thi thử
          </button>
          <button type="button" className="tile" disabled={!c.wrong} onClick={() => study(id, { kind: 'wrong' })}>
            <Icon name="wrong" /> Đang sai {c.wrong > 0 && <span className="badge">{c.wrong}</span>}
          </button>
          <button type="button" className="tile" disabled={!c.marked} onClick={() => study(id, { kind: 'marked' })}>
            <Icon name="flag" /> Đánh dấu {c.marked > 0 && <span className="badge warn">{c.marked}</span>}
          </button>
          {critical > 0 && (
            <button type="button" className="tile" onClick={() => go(`/d/${id}/t/~critical`)}>
              <Icon name="bolt" /> Câu điểm liệt <span className="badge soft">{critical}</span>
            </button>
          )}
          <button type="button" className="tile" disabled={!c.fresh} onClick={() => study(id, { kind: 'all' }, 'new')}>
            <Icon name="play" /> Học câu mới
          </button>
        </div>
      </main>
      <DeckTabs id={id} here="home" />
    </div>
  );
}

// Học theo chủ đề: each topic with where its questions sit in the deck and how it is going.
export function Topics({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const pos = new Map(deck.questions.map((q, i) => [q.id, i + 1]));
  const rows = [
    ...(deck.questions.some((q) => q.critical) ? [{ key: '~critical', title: 'Câu điểm liệt', range: 'Gom từ mọi chủ đề', qs: inScope(deck, p, { kind: 'critical' }), critical: true }] : []),
    ...deck.topics.map((t) => {
      const qs = inScope(deck, p, { kind: 'topic', topicId: t.id });
      const nums = qs.map((q) => pos.get(q.id)!);
      return { key: t.id, title: t.title, range: qs.length ? `Câu ${Math.min(...nums)} – ${Math.max(...nums)}` : 'Chưa có câu', qs, critical: false };
    }),
  ];
  return (
    <div className="screen with-tabs">
      <TopBar title="Học theo chủ đề" sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        <ul className="topic-list">
          {rows.map((r) => {
            const c = countsOf(r.qs, p);
            return (
              <li key={r.key}>
                <button type="button" className="topic-row" onClick={() => go(`/d/${id}/t/${r.key}`)}>
                  <span className="topic-title">
                    {r.critical && <Icon name="bolt" />}
                    {r.title}
                  </span>
                  <span className="muted">{r.range}</span>
                  <Bar c={c} thin />
                  <span className="topic-meta">
                    {c.learned}/{c.total} đã học · <span className="ok-text">{c.right} đúng</span> · <span className="ko-text">{c.wrong} sai</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </main>
      <DeckTabs id={id} here="topics" />
    </div>
  );
}

// One topic: two rings, the three filters with their counts, and every question as a square.
export function TopicDetail({ deck, topic }: { deck: Deck; topic: string }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const scope: Scope = topic === '~critical' ? { kind: 'critical' } : { kind: 'topic', topicId: topic };
  const qs = inScope(deck, p, scope);
  const c = countsOf(qs, p);
  const pos = new Map(deck.questions.map((q, i) => [q.id, i + 1]));
  const description = scope.kind === 'topic' ? deck.topics.find((t) => t.id === topic)?.description : 'Sai một câu điểm liệt là trượt cả bài thi.';
  return (
    <div className="screen">
      <TopBar title={scopeTitle(deck, scope)} sub={`${qs.length} câu`} backTo={`/d/${id}/topics`} />
      <main className="content">
        <section className="card rings">
          <Ring value={percent(c.learned, c.total)} label="Đã học" tone="accent" />
          <Ring value={percent(c.right, c.total)} label="Trả lời đúng" tone="right" />
        </section>
        {description && <p className="muted">{description}</p>}
        <div className="filters">
          {(
            [
              ['all', 'Tất cả', c.total],
              ['new', 'Chưa học', c.fresh],
              ['wrong', 'Đang sai', c.wrong],
            ] as const
          ).map(([f, label, n]) => (
            <button key={f} type="button" className="filter" disabled={!n} onClick={() => study(id, scope, f)}>
              <strong>{n}</strong>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn primary block" disabled={!qs.length} onClick={() => study(id, scope, c.fresh ? 'new' : 'all')}>
          <Icon name="play" /> Vào học
        </button>
        <h2 className="section">Các câu</h2>
        <div className="cells">
          {qs.map((q, i) => (
            <button key={q.id} type="button" className={`cell ${statusOf(p.q[q.id])}`} onClick={() => study(id, scope, 'all', i)} aria-label={`Câu ${pos.get(q.id)}`}>
              {pos.get(q.id)}
              {p.q[q.id]?.mark && <i className="dot" />}
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
