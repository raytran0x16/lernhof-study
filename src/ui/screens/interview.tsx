import { useState } from 'react';
import type { Deck, Scenario } from '../../deck/schema';
import { MOCK_SIZE, pickMock } from '../../engine/interview';
import { rateScenario, scenarioStatus, type SStatus } from '../../engine/progress';
import { useData } from '../../store/app-data';
import { DeckTabs, Empty, Icon, TopBar } from '../parts';
import { back, go } from '../router';

// Phỏng vấn (1.2, owner 2026-11-18: "interview practice on real scenarios, apart from the test"):
// a situation and the interviewer's question; the learner answers (typed or aloud), then compares
// with the model answer, ticks the points they made and rates themself. No answer is checked by the
// app and nothing leaves the phone: the verdict is the learner's own, kept per scenario.

const STATUS_TEXT: Record<SStatus, string> = { new: 'Chưa làm', passed: 'Đạt', failed: 'Chưa đạt' };
type Show = 'all' | 'new' | 'failed';

export function InterviewList({ deck, topic, filter }: { deck: Deck; topic: string | null; filter: string | null }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const [show, setShow] = useState<Show>(filter === 'new' || filter === 'failed' ? filter : 'all');
  const all = deck.scenarios ?? [];
  const status = (x: Scenario) => scenarioStatus(p.s?.[x.id]);
  const n = { passed: all.filter((x) => status(x) === 'passed').length, failed: all.filter((x) => status(x) === 'failed').length };
  const groups = deck.topics
    .filter((t) => !topic || t.id === topic)
    .map((t) => ({ t, items: all.filter((x) => x.topicId === t.id && (show === 'all' || status(x) === show)) }))
    .filter((g) => g.items.length);
  return (
    <div className="screen with-tabs">
      <TopBar title="Phỏng vấn" sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        {!all.length ? (
          <Empty>
            Bộ đề này chưa có tình huống phỏng vấn. Trong Claude, gõ <b>@GenDeck update</b> kèm file cũ để thêm tình huống thực tế
            (schema v2).
          </Empty>
        ) : (
          <>
            <section className="card hero">
              <h2>Buổi phỏng vấn thử</h2>
              <p className="muted">
                {Math.min(MOCK_SIZE, all.length)} tình huống ngẫu nhiên liên tiếp, ưu tiên những tình huống chưa làm và chưa đạt. Trả
                lời như đang ngồi trước người phỏng vấn, rồi so với đáp án mẫu.
              </p>
              <button type="button" className="btn primary block" onClick={() => go(`/d/${id}/iv/~mock`)}>
                <Icon name="play" /> Bắt đầu
              </button>
              <ul className="legend">
                <li className="right">{n.passed} đạt</li>
                <li className="wrong">{n.failed} chưa đạt</li>
                <li>{all.length - n.passed - n.failed} chưa làm</li>
              </ul>
            </section>
            <div className="segmented" role="radiogroup" aria-label="Lọc tình huống">
              {(
                [
                  ['all', 'Tất cả'],
                  ['new', 'Chưa làm'],
                  ['failed', 'Chưa đạt'],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={show === k} onClick={() => setShow(k)}>
                  {label}
                </button>
              ))}
            </div>
            {topic && (
              <button type="button" className="sync-line" onClick={() => go(`/d/${id}/interview`, { replace: true })}>
                Đang xem một module · xem mọi module
              </button>
            )}
            {groups.length === 0 && <Empty>Không có tình huống nào ở đây.</Empty>}
            {groups.map(({ t, items }) => (
              <section key={t.id} className="scenario-group">
                <h2 className="section">{t.title}</h2>
                <ul className="review-list">
                  {items.map((x) => (
                    <li key={x.id}>
                      <button type="button" className="review-row" onClick={() => go(`/d/${id}/iv/${x.id}`)}>
                        <span className={`mark-dot ${status(x) === 'passed' ? 'right' : status(x) === 'failed' ? 'wrong' : 'fresh'}`}>
                          <Icon name={status(x) === 'passed' ? 'check' : status(x) === 'failed' ? 'wrong' : 'chat'} />
                        </span>
                        <span className="review-text">
                          <b>{x.title}</b> {x.question}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
      <DeckTabs id={id} here="interview" />
    </div>
  );
}

type Turn = { text: string; revealed: boolean; ticked: number[]; verdict?: boolean };
const blank = (): Turn => ({ text: '', revealed: false, ticked: [] });

// What the learner typed waits on this device until they rate themself, in case Android closes the
// app while they look something up. A convenience only: no storage, no draft.
const draftKey = (deck: string, sid: string) => `lhs-iv:${deck}:${sid}`;
function readDraft(deck: string, sid: string) {
  try {
    return localStorage.getItem(draftKey(deck, sid)) ?? '';
  } catch {
    return '';
  }
}
function writeDraft(deck: string, sid: string, text: string) {
  try {
    if (text) localStorage.setItem(draftKey(deck, sid), text);
    else localStorage.removeItem(draftKey(deck, sid));
  } catch {
    // Storage blocked: the answer stays on screen only.
  }
}

export function ScenarioRun({ deck, sid }: { deck: Deck; sid: string }) {
  const data = useData();
  const id = deck.deck.id;
  const mock = sid === '~mock';
  const all = deck.scenarios ?? [];
  // The list is fixed when the round starts, like a study round.
  const [ids] = useState(() => (mock ? pickMock(all, data.progress(id)) : all.map((x) => x.id)));
  const [index, setIndex] = useState(() => (mock ? 0 : Math.max(0, ids.indexOf(sid))));
  const [turns, setTurns] = useState<Record<string, Turn>>({});
  const byId = new Map(all.map((x) => [x.id, x]));
  const home = `/d/${id}/interview`;

  if (!ids.length || (!mock && !byId.has(sid)))
    return (
      <div className="screen">
        <TopBar title="Phỏng vấn" backTo={home} />
        <Empty>Không có tình huống này.</Empty>
      </div>
    );

  if (index >= ids.length) return <MockEnd deck={deck} ids={ids} turns={turns} />;

  const x = byId.get(ids[index])!;
  const turn = turns[x.id] ?? { ...blank(), text: readDraft(id, x.id) };
  const set = (change: Partial<Turn>) => setTurns((m) => ({ ...m, [x.id]: { ...turn, ...change } }));
  const topic = deck.topics.find((t) => t.id === x.topicId);
  const enough = Math.ceil(x.keyPoints.length * 0.7);
  const rate = (passed: boolean) => {
    set({ verdict: passed });
    writeDraft(id, x.id, '');
    data.setProgress(id, (p) => rateScenario(p, x.id, passed));
  };
  const last = index === ids.length - 1;

  return (
    <div className="screen">
      <TopBar title={mock ? 'Phỏng vấn thử' : 'Phỏng vấn'} sub={`${index + 1} / ${ids.length} · ${topic?.title ?? ''}`} backTo={home} />
      <main className="content">
        <article className="scenario">
          <h2>{x.title}</h2>
          <section className="situation">
            <span className="label">Bối cảnh</span>
            <p>{x.situation}</p>
          </section>
          <blockquote className="ask">
            <span className="label">
              <Icon name="chat" /> Người phỏng vấn hỏi
            </span>
            <p>{x.question}</p>
          </blockquote>
          <label className="field">
            <span>Câu trả lời của bạn</span>
            <textarea
              className="answer-box"
              value={turn.text}
              onChange={(e) => {
                set({ text: e.target.value });
                writeDraft(id, x.id, e.target.value);
              }}
              readOnly={turn.verdict !== undefined}
              placeholder="Gõ các ý chính, hoặc trả lời to thành tiếng rồi bấm Xem đáp án mẫu."
              rows={6}
            />
          </label>
          {!turn.revealed ? (
            <button type="button" className="btn primary block big-btn" onClick={() => set({ revealed: true })}>
              <Icon name="eye" /> Xem đáp án mẫu
            </button>
          ) : (
            <>
              <section className="card">
                <h2>Ý cần có</h2>
                <p className="muted small">Chạm vào những ý bạn đã nêu.</p>
                <ul className="checklist">
                  {x.keyPoints.map((k, i) => {
                    const on = turn.ticked.includes(i);
                    return (
                      <li key={i}>
                        <button
                          type="button"
                          className={`check-row${on ? ' on' : ''}`}
                          aria-pressed={on}
                          disabled={turn.verdict !== undefined}
                          onClick={() => set({ ticked: on ? turn.ticked.filter((t) => t !== i) : [...turn.ticked, i] })}
                        >
                          <span className={`tick${on ? ' on' : ''}`} aria-hidden />
                          <span>{k}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className={turn.ticked.length >= enough ? 'ok-text' : 'muted'}>
                  Bạn nêu được {turn.ticked.length}/{x.keyPoints.length} ý{turn.ticked.length >= enough ? ', đủ để đạt.' : ` (cần khoảng ${enough} để đạt).`}
                </p>
              </section>
              <section className="card">
                <h2>Đáp án mẫu</h2>
                <p className="explain">{x.modelAnswer}</p>
                {x.source?.startsWith('https://') && (
                  <a className="source" href={x.source} target="_blank" rel="noopener noreferrer">
                    <Icon name="link" /> Nguồn: {new URL(x.source).hostname}
                  </a>
                )}
              </section>
              {x.followUps && x.followUps.length > 0 && (
                <section className="card">
                  <h2>Người phỏng vấn có thể hỏi tiếp</h2>
                  <ul className="follow-ups">
                    {x.followUps.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </section>
              )}
              {turn.verdict === undefined ? (
                <section className="card">
                  <h2>Bạn tự chấm</h2>
                  <div className="row-btns">
                    <button type="button" className={`btn${turn.ticked.length < enough ? ' danger' : ''}`} onClick={() => rate(false)}>
                      Chưa đạt
                    </button>
                    <button type="button" className={`btn${turn.ticked.length >= enough ? ' primary' : ''}`} onClick={() => rate(true)}>
                      <Icon name="check" /> Đạt
                    </button>
                  </div>
                </section>
              ) : (
                <section className={`verdict ${turn.verdict ? 'ok' : 'ko'}`} aria-live="polite">
                  <strong>{turn.verdict ? 'Đạt' : 'Chưa đạt'}</strong>
                  <p>{turn.verdict ? 'Đã lưu. Tình huống này sẽ ít xuất hiện hơn trong buổi phỏng vấn thử.' : 'Đã lưu. Tình huống này sẽ được hỏi lại trước trong buổi phỏng vấn thử.'}</p>
                  <button type="button" className="btn small" onClick={() => setTurns((m) => ({ ...m, [x.id]: blank() }))}>
                    Trả lời lại
                  </button>
                </section>
              )}
            </>
          )}
        </article>
      </main>
      <nav className="pager">
        <button type="button" className="btn" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
          <Icon name="back" /> Trước
        </button>
        <button
          type="button"
          className={`btn ${turn.verdict !== undefined ? 'primary' : ''}`}
          onClick={() => (last && !mock ? back(home) : setIndex((i) => i + 1))}
        >
          {last ? 'Kết thúc' : turn.verdict !== undefined ? 'Tình huống tiếp' : 'Bỏ qua'} <Icon name="next" />
        </button>
      </nav>
    </div>
  );
}

function MockEnd({ deck, ids, turns }: { deck: Deck; ids: string[]; turns: Record<string, Turn> }) {
  const id = deck.deck.id;
  const byId = new Map((deck.scenarios ?? []).map((x) => [x.id, x]));
  const rated = ids.filter((x) => turns[x]?.verdict !== undefined);
  const passed = rated.filter((x) => turns[x]?.verdict).length;
  return (
    <div className="screen">
      <TopBar title="Xong buổi phỏng vấn" sub={deck.deck.title} backTo={`/d/${id}/interview`} />
      <main className="content">
        <section className="card hero center">
          <p className="big">
            {passed}
            <small>/{ids.length} tình huống đạt</small>
          </p>
          {rated.length < ids.length && <p className="muted">{ids.length - rated.length} tình huống bỏ qua, chưa chấm.</p>}
        </section>
        <ul className="review-list">
          {ids.map((x) => {
            const v = turns[x]?.verdict;
            return (
              <li key={x}>
                <button type="button" className="review-row" onClick={() => go(`/d/${id}/iv/${x}`)}>
                  <span className={`mark-dot ${v === undefined ? 'fresh' : v ? 'right' : 'wrong'}`}>
                    <Icon name={v === undefined ? 'chat' : v ? 'check' : 'wrong'} />
                  </span>
                  <span className="review-text">
                    <b>{byId.get(x)?.title ?? x}</b> {v === undefined ? 'Bỏ qua' : STATUS_TEXT[v ? 'passed' : 'failed']}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="row-btns">
          <button type="button" className="btn primary" onClick={() => go(`/d/${id}/iv/~mock?n=${Date.now()}`, { replace: true })}>
            Phỏng vấn lại
          </button>
          <button type="button" className="btn" onClick={() => go(`/d/${id}/interview`, { replace: true })}>
            Xong
          </button>
        </div>
      </main>
    </div>
  );
}
