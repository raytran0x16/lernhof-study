import type { Deck, Lesson, Topic } from '../../deck/schema';
import { countsOf, hasCore, inScope, isRead, percent, readCounts, type Scope, scenarioStatus, setRead, statusOf } from '../../engine/progress';
import { useData } from '../../store/app-data';
import { Bar, DeckTabs, Empty, Icon, Ring, TopBar } from '../parts';
import { go } from '../router';
import { study } from './deck';

// Học (1.2, owner 2026-11-18): learning is reading the material, condensed to its core, module by
// module; answering questions comes after, on the module's second view. A deck without readings
// (schema v1) still lists its modules and opens straight on their questions.

export function Learn({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const reading = readCounts(deck, p);
  return (
    <div className="screen with-tabs">
      <TopBar title="Học" sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        {deck.overview && (
          <button type="button" className="lead-card" onClick={() => go(`/d/${id}/overview`)}>
            <span className="lead-kicker">
              <Icon name="eye" /> Cốt lõi của toàn bộ tài liệu
            </span>
            <span className="clamp-3">{deck.overview.summary}</span>
            <span className="lead-go">
              Đọc tổng quan <Icon name="next" />
            </span>
          </button>
        )}
        {hasCore(deck) && (
          <button type="button" className="banner info" onClick={() => go(`/d/${id}/core`)}>
            <Icon name="core" />
            <span>
              <strong>Kiến thức cốt lõi</strong>
              <small>Mọi ý phải nắm chắc, gom từ các module, để ôn nhanh.</small>
            </span>
            <span className="banner-go">Ôn</span>
          </button>
        )}
        {reading.total > 0 && (
          <p className="muted small">
            Đã đọc {reading.read}/{reading.total} module
          </p>
        )}
        <ol className="module-list">
          {deck.topics.map((t, i) => {
            const qs = inScope(deck, p, { kind: 'topic', topicId: t.id });
            const c = countsOf(qs, p);
            const scenarios = (deck.scenarios ?? []).filter((x) => x.topicId === t.id).length;
            const read = isRead(p, t.id);
            return (
              <li key={t.id}>
                <button type="button" className="module-row" onClick={() => go(`/d/${id}/t/${t.id}`)}>
                  <span className={`module-no${read ? ' done' : ''}`}>{read ? <Icon name="check" /> : i + 1}</span>
                  <span className="module-body">
                    <strong>{t.title}</strong>
                    {(t.lesson?.summary ?? t.description) && <span className="clamp-2 muted">{t.lesson?.summary ?? t.description}</span>}
                    <span className="topic-meta">
                      {t.lesson && <span className={`pill ${read ? 'ok' : 'soft'}`}>{read ? 'Đã đọc' : 'Chưa đọc'}</span>}
                      {qs.length > 0 && (
                        <span>
                          {c.right}/{c.total} câu đúng
                        </span>
                      )}
                      {scenarios > 0 && <span>{scenarios} tình huống</span>}
                    </span>
                    {qs.length > 0 && <Bar c={c} thin />}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </main>
      <DeckTabs id={id} here="learn" />
    </div>
  );
}

// One module: its reading first ("Đọc hiểu"), its questions on the second view ("Luyện câu hỏi").
export function ModulePage({ deck, topic, view }: { deck: Deck; topic: string; view: string | null }) {
  const id = deck.deck.id;
  const index = deck.topics.findIndex((t) => t.id === topic);
  const t = deck.topics[index];
  if (!t)
    return (
      <div className="screen">
        <TopBar title="Không có module này" backTo={`/d/${id}/topics`} />
        <Empty>Module này không còn trong bộ đề.</Empty>
      </div>
    );
  const practice = !t.lesson || view === 'practice';
  const nQuestions = deck.questions.filter((q) => q.topicId === t.id).length;
  const here = `/d/${id}/t/${t.id}`;
  return (
    <div className="screen">
      <TopBar title={t.title} sub={`Module ${index + 1}/${deck.topics.length}`} backTo={`/d/${id}/topics`} />
      <main className="content">
        {t.lesson && (
          <div className="segmented" role="radiogroup" aria-label="Phần của module">
            <button type="button" role="radio" aria-checked={!practice} onClick={() => go(here, { replace: true })}>
              Đọc hiểu
            </button>
            <button type="button" role="radio" aria-checked={practice} onClick={() => go(`${here}?v=practice`, { replace: true })}>
              Luyện câu hỏi · {nQuestions}
            </button>
          </div>
        )}
        {practice ? <Practice deck={deck} scope={{ kind: 'topic', topicId: t.id }} description={t.description} /> : <Reading deck={deck} index={index} lesson={t.lesson!} />}
      </main>
    </div>
  );
}

function Reading({ deck, index, lesson }: { deck: Deck; index: number; lesson: Lesson }) {
  const data = useData();
  const id = deck.deck.id;
  const t = deck.topics[index];
  const read = isRead(data.progress(id), t.id);
  const next = deck.topics[index + 1];
  const nQuestions = deck.questions.filter((q) => q.topicId === t.id).length;
  const nScenarios = (deck.scenarios ?? []).filter((x) => x.topicId === t.id).length;
  return (
    <>
      <p className="lead">{lesson.summary}</p>
      <section className="card core-card">
        <h2>
          <Icon name="core" /> Kiến thức cốt lõi
        </h2>
        <KeyPoints points={lesson.keyPoints} />
      </section>
      {lesson.sections?.map((s, i) => (
        <section key={i} className="reading">
          <h2>{s.heading}</h2>
          <p>{s.body}</p>
        </section>
      ))}
      {lesson.terms && lesson.terms.length > 0 && (
        <section className="card">
          <h2>Thuật ngữ</h2>
          <dl className="terms">
            {lesson.terms.map((x, i) => (
              <div key={i}>
                <dt>{x.term}</dt>
                <dd>{x.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <Sources urls={lesson.sources} />
      <button
        type="button"
        className={`btn block big-btn ${read ? '' : 'primary'}`}
        aria-pressed={read}
        onClick={() => data.setProgress(id, (p) => setRead(p, t.id, !read))}
      >
        <Icon name="check" /> {read ? 'Đã đọc xong · bấm để đánh dấu chưa đọc' : 'Đã đọc xong'}
      </button>
      <div className="row-btns">
        <button type="button" className="btn" disabled={!nQuestions} onClick={() => go(`/d/${id}/t/${t.id}?v=practice`, { replace: true })}>
          Luyện {nQuestions} câu
        </button>
        <button type="button" className="btn" disabled={!nScenarios} onClick={() => go(`/d/${id}/interview?t=${t.id}`)}>
          {nScenarios} tình huống
        </button>
      </div>
      {next && (
        <button type="button" className="next-module" onClick={() => go(`/d/${id}/t/${next.id}`, { replace: true })}>
          <small>Module tiếp theo</small>
          <strong>{next.title}</strong>
          <Icon name="next" />
        </button>
      )}
    </>
  );
}

export function KeyPoints({ points }: { points: string[] }) {
  return (
    <ol className="key-points">
      {points.map((k, i) => (
        <li key={i}>{k}</li>
      ))}
    </ol>
  );
}

function Sources({ urls }: { urls?: string[] }) {
  const safe = (urls ?? []).filter((u) => u.startsWith('https://'));
  if (!safe.length) return null;
  return (
    <section className="sources">
      {safe.map((u) => (
        <a key={u} className="source" href={u} target="_blank" rel="noopener noreferrer">
          <Icon name="link" /> {new URL(u).hostname}
        </a>
      ))}
    </section>
  );
}

// A scope's questions: two rings, the three filters with their counts, every question as a square.
export function Practice({ deck, scope, description }: { deck: Deck; scope: Scope; description?: string }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const qs = inScope(deck, p, scope);
  const c = countsOf(qs, p);
  const pos = new Map(deck.questions.map((q, i) => [q.id, i + 1]));
  if (!qs.length) return <Empty>Module này chưa có câu hỏi.</Empty>;
  return (
    <>
      <section className="card rings">
        <Ring value={percent(c.learned, c.total)} label="Đã làm" tone="accent" />
        <Ring value={percent(c.right, c.total)} label="Trả lời đúng" tone="right" />
      </section>
      {description && <p className="muted">{description}</p>}
      <div className="filters">
        {(
          [
            ['all', 'Tất cả', c.total],
            ['new', 'Chưa làm', c.fresh],
            ['wrong', 'Đang sai', c.wrong],
          ] as const
        ).map(([f, label, n]) => (
          <button key={f} type="button" className="filter" disabled={!n} onClick={() => study(id, scope, f)}>
            <strong>{n}</strong>
            {label}
          </button>
        ))}
      </div>
      <button type="button" className="btn primary block" onClick={() => study(id, scope, c.fresh ? 'new' : 'all')}>
        <Icon name="play" /> Bắt đầu luyện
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
    </>
  );
}

// Cốt lõi của toàn bộ tài liệu: the overview, then each module in one line, to open it.
export function OverviewPage({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  if (!deck.overview)
    return (
      <div className="screen">
        <TopBar title="Tổng quan tài liệu" backTo={`/d/${id}/topics`} />
        <Empty>Bộ đề này chưa có phần tổng quan.</Empty>
      </div>
    );
  return (
    <div className="screen">
      <TopBar title="Tổng quan tài liệu" sub={deck.deck.title} backTo={`/d/${id}/topics`} />
      <main className="content">
        <p className="lead">{deck.overview.summary}</p>
        <section className="card core-card">
          <h2>
            <Icon name="core" /> Ý chính của cả tài liệu
          </h2>
          <KeyPoints points={deck.overview.keyPoints} />
        </section>
        <h2 className="section">Đi qua từng module</h2>
        <ol className="module-list">
          {deck.topics.map((t, i) => (
            <li key={t.id}>
              <ModuleLink deck={deck} topic={t} n={i + 1} read={isRead(p, t.id)} />
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}

function ModuleLink({ deck, topic, n, read }: { deck: Deck; topic: Topic; n: number; read: boolean }) {
  return (
    <button type="button" className="module-row" onClick={() => go(`/d/${deck.deck.id}/t/${topic.id}`)}>
      <span className={`module-no${read ? ' done' : ''}`}>{read ? <Icon name="check" /> : n}</span>
      <span className="module-body">
        <strong>{topic.title}</strong>
        {(topic.lesson?.summary ?? topic.description) && <span className="clamp-2 muted">{topic.lesson?.summary ?? topic.description}</span>}
      </span>
    </button>
  );
}

// Kiến thức cốt lõi (replaces "Câu điểm liệt", owner 2026-11-18): every core idea of the material
// on one page to skim before an exam or an interview, then the core questions to practise.
export function CorePage({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const core = inScope(deck, p, { kind: 'critical' });
  const c = countsOf(core, p);
  const modules = deck.topics.filter((t) => t.lesson);
  const sc = (deck.scenarios ?? []).filter((x) => scenarioStatus(p.s?.[x.id]) === 'failed').length;
  return (
    <div className="screen">
      <TopBar title="Kiến thức cốt lõi" sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        {!hasCore(deck) ? (
          <Empty>
            Bộ đề này chưa có kiến thức cốt lõi. Trong Claude, gõ <b>@GenDeck update</b> kèm file cũ để thêm phần đọc (schema v2).
          </Empty>
        ) : (
          <>
            <p className="muted">Những ý phải nắm chắc, gom từ mọi module. Đọc lướt trước khi thi thử hay phỏng vấn.</p>
            {deck.overview && (
              <section className="card core-card">
                <h2>
                  <Icon name="eye" /> Toàn bộ tài liệu
                </h2>
                <KeyPoints points={deck.overview.keyPoints} />
              </section>
            )}
            {modules.map((t) => (
              <section key={t.id} className="card">
                <button type="button" className="card-link" onClick={() => go(`/d/${id}/t/${t.id}`)}>
                  <h2>{t.title}</h2>
                  <Icon name="next" />
                </button>
                <KeyPoints points={t.lesson!.keyPoints} />
              </section>
            ))}
            {core.length > 0 && (
              <section className="card">
                <h2>Câu hỏi cốt lõi</h2>
                <p className="muted">
                  {core.length} câu hỏi về các ý trên · {c.right} đúng · {c.wrong} đang sai
                </p>
                <Bar c={c} />
                <button type="button" className="btn primary block" onClick={() => study(id, { kind: 'critical' }, c.fresh ? 'new' : 'all')}>
                  <Icon name="play" /> Luyện câu cốt lõi
                </button>
              </section>
            )}
            {sc > 0 && (
              <button type="button" className="btn block" onClick={() => go(`/d/${id}/interview?f=failed`)}>
                <Icon name="chat" /> {sc} tình huống phỏng vấn chưa đạt
              </button>
            )}
          </>
        )}
      </main>
    </div>
  );
}
