import { useEffect, useRef, useState } from 'react';
import type { Deck, ExamTemplate } from '../../deck/schema';
import { type Answer, isAnswered, isRight } from '../../engine/answer';
import { type ExamSession, scoreExam, startExam, templatesOf } from '../../engine/exam';
import { type Attempt, MAX_ATTEMPTS, record, toggleMark } from '../../engine/progress';
import { useData } from '../../store/app-data';
import { DeckTabs, Empty, Icon, TopBar } from '../parts';
import { QuestionView } from '../question';
import { go } from '../router';

export const setLabel = (set: number | null) => (set === null ? 'Đề ngẫu nhiên' : `Đề ${set}`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const rule = (t: ExamTemplate) => `${t.count} câu · ${t.minutes} phút · đạt từ ${t.passScore} câu`;

// Thi thử: per template a random draw and the fixed sets, each with its last score.
export function ExamList({ deck }: { deck: Deck }) {
  const data = useData();
  const id = deck.deck.id;
  const attempts = data.progress(id).exams;
  return (
    <div className="screen with-tabs">
      <TopBar title="Thi thử" sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        {templatesOf(deck).map((t) => {
          const sets = t.fixedSets ?? 0;
          return (
            <section key={t.id} className="card">
              <h2>{t.title}</h2>
              <p className="muted">{rule(t)}</p>
              <button type="button" className="btn primary block" onClick={() => go(`/d/${id}/x/${t.id}/r`)}>
                <Icon name="shuffle" /> Tạo đề ngẫu nhiên
              </button>
              {sets > 0 && (
                <div className="sets">
                  {Array.from({ length: sets }, (_, i) => i + 1).map((n) => {
                    const last = attempts.find((a) => a.templateId === t.id && a.set === n);
                    return (
                      <button key={n} type="button" className={`set ${last ? (last.passed ? 'ok' : 'ko') : ''}`} onClick={() => go(`/d/${id}/x/${t.id}/${n}`)}>
                        <strong>Đề {n}</strong>
                        <span>{last ? `${last.score}/${last.count}` : 'Chưa thi'}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </main>
      <DeckTabs id={id} here="exams" />
    </div>
  );
}

// Hướng dẫn thi: the rules, how it is graded, and whether it moves on by itself.
export function ExamIntro({ deck, templateId, set }: { deck: Deck; templateId: string; set: number | null }) {
  const data = useData();
  const t = templatesOf(deck).find((x) => x.id === templateId);
  const [instant, setInstant] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  if (!t) return <Empty>Không có cấu trúc đề này.</Empty>;
  const begin = () => {
    if (data.exam && !confirm('Bạn đang có một bài thi làm dở. Bỏ bài đó để bắt đầu bài mới?')) return;
    data.setExam(startExam(deck, t, set, { instant, autoNext }));
    go('/exam', { replace: true });
  };
  return (
    <div className="screen">
      <TopBar title={setLabel(set)} sub={t.title} backTo={`/d/${deck.deck.id}/exams`} />
      <main className="content">
        <section className="card">
          <ul className="facts">
            <li>
              <strong>{t.count}</strong> câu hỏi
            </li>
            <li>
              Đạt từ <strong>{t.passScore}</strong> câu đúng
            </li>
            <li>
              <strong>{t.minutes}</strong> phút
            </li>
          </ul>
        </section>
        <section className="card">
          <h2>Cách chấm</h2>
          <div className="segmented" role="radiogroup" aria-label="Cách chấm">
            <button type="button" role="radio" aria-checked={!instant} onClick={() => setInstant(false)}>
              Chấm khi nộp bài
            </button>
            <button type="button" role="radio" aria-checked={instant} onClick={() => setInstant(true)}>
              Chấm ngay khi chọn
            </button>
          </div>
          <label className="switch">
            <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />
            <span>Tự chuyển câu sau khi chọn</span>
          </label>
        </section>
        <button type="button" className="btn primary block big-btn" onClick={begin}>
          <Icon name="play" /> Bắt đầu thi
        </button>
      </main>
    </div>
  );
}

// Làm bài: the clock, the grid of every question's state, and submitting (by hand or when time ends).
export function ExamRun() {
  const data = useData();
  const s = data.exam;
  const deck = s ? data.deck(s.deckId) : undefined;
  const t = deck && s ? templatesOf(deck).find((x) => x.id === s.templateId) : undefined;
  const [now, setNow] = useState(Date.now());
  const [grid, setGrid] = useState(false);
  const submitted = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(i);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const submit = (session: ExamSession) => {
    if (!deck || !t || submitted.current) return;
    submitted.current = true;
    const attempt = scoreExam(deck, t, session);
    const byId = new Map(deck.questions.map((q) => [q.id, q]));
    data.setProgress(deck.deck.id, (p) => {
      let next = p;
      // Exam answers count in the shared state too; questions left blank do not.
      for (const id of session.qids) if (isAnswered(session.answers[id])) next = record(next, id, isRight(byId.get(id)!, session.answers[id]));
      return { ...next, exams: [attempt, ...next.exams].slice(0, MAX_ATTEMPTS) };
    });
    data.setExam(null);
    go(`/d/${deck.deck.id}/r/${attempt.id}`, { replace: true });
  };

  const left = s ? Math.max(0, Math.ceil((s.deadline - now) / 1000)) : 0;
  useEffect(() => {
    if (s && left === 0) submit(s);
  });

  if (!s || !deck || !t) return <Empty>Không có bài thi nào đang làm.</Empty>;

  const byId = new Map(deck.questions.map((q) => [q.id, q]));
  const qid = s.qids[s.index];
  const q = byId.get(qid);
  const update = (change: Partial<ExamSession>) => data.setExam({ ...s, ...change });
  const goTo = (i: number) => update({ index: Math.min(Math.max(0, i), s.qids.length - 1) });
  const unanswered = s.qids.filter((x) => !isAnswered(s.answers[x])).length;

  const answer = (a: Answer) => {
    const next: ExamSession = {
      ...s,
      answers: { ...s.answers, [qid]: a },
      locked: s.instant ? [...s.locked, qid] : s.locked,
    };
    data.setExam(next);
    if (s.autoNext && s.index < s.qids.length - 1 && (s.instant || q?.type === 'single')) {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => data.setExam({ ...next, index: next.index + 1 }), s.instant ? 1200 : 350);
    }
  };

  return (
    <div className="screen exam">
      <header className="topbar exam-bar">
        <button type="button" className="icon-btn" aria-label="Rời màn hình thi (bài vẫn được giữ)" onClick={() => go(`/d/${deck.deck.id}/exams`, { replace: true })}>
          <Icon name="back" />
        </button>
        <div className={`clock${left < 60 ? ' low' : ''}`} role="timer" aria-label="Thời gian còn lại">
          <Icon name="timer" /> {clock(left)}
        </div>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            if (unanswered && !confirm(`Còn ${unanswered} câu chưa làm. Nộp bài?`)) return;
            submit(s);
          }}
        >
          Nộp bài
        </button>
      </header>
      <div className={`cells exam-grid${grid ? ' open' : ''}`}>
        {s.qids.map((x, i) => {
          const done = isAnswered(s.answers[x]);
          const shown = s.instant && s.locked.includes(x);
          const cls = shown ? (isRight(byId.get(x)!, s.answers[x]) ? 'right' : 'wrong') : done ? 'done' : '';
          return (
            <button key={x} type="button" className={`cell ${cls}${i === s.index ? ' current' : ''}`} onClick={() => goTo(i)}>
              {i + 1}
              {s.marked.includes(x) && <i className="dot" />}
            </button>
          );
        })}
      </div>
      <button type="button" className="grid-toggle" onClick={() => setGrid((g) => !g)} aria-expanded={grid}>
        {grid ? 'Thu gọn' : `Xem cả ${s.qids.length} câu`} · đã làm {s.qids.length - unanswered}/{s.qids.length}
      </button>
      <main className="content">
        {q ? (
          <QuestionView
            key={qid}
            q={q}
            number={s.index + 1}
            answer={s.answers[qid]}
            reveal={s.instant && s.locked.includes(qid)}
            commit={s.instant ? 'confirm' : 'draft'}
            onAnswer={answer}
            marked={s.marked.includes(qid)}
            onMark={() => update({ marked: s.marked.includes(qid) ? s.marked.filter((x) => x !== qid) : [...s.marked, qid] })}
          />
        ) : (
          <Empty>Câu này không còn trong bộ đề.</Empty>
        )}
      </main>
      <nav className="pager">
        <button type="button" className="btn" disabled={s.index === 0} onClick={() => goTo(s.index - 1)}>
          <Icon name="back" /> Câu trước
        </button>
        <button type="button" className="btn" disabled={s.index === s.qids.length - 1} onClick={() => goTo(s.index + 1)}>
          Câu sau <Icon name="next" />
        </button>
      </nav>
    </div>
  );
}

type Show = 'all' | 'right' | 'wrong';

// Kết quả: passed or not and why, the time, then every question to review.
export function ExamResult({ deck, attemptId }: { deck: Deck; attemptId: string }) {
  const data = useData();
  const id = deck.deck.id;
  const a = data.progress(id).exams.find((x) => x.id === attemptId);
  const [show, setShow] = useState<Show>('all');
  if (!a) return <Empty>Không tìm thấy bài thi này.</Empty>;
  const t = templatesOf(deck).find((x) => x.id === a.templateId);
  const byId = new Map(deck.questions.map((q) => [q.id, q]));
  const rows = a.qids.map((qid, i) => ({ qid, i, q: byId.get(qid), right: byId.has(qid) && isRight(byId.get(qid)!, a.answers[qid]) }));
  const visible = rows.filter((r) => show === 'all' || (show === 'right' ? r.right : !r.right));
  return (
    <div className="screen">
      <TopBar title="Kết quả" sub={`${t?.title ?? ''} · ${setLabel(a.set)}`} backTo={`/d/${id}/exams`} />
      <main className="content">
        <section className={`card verdict-card ${a.passed ? 'ok' : 'ko'}`}>
          <p className="verdict-word">{a.passed ? 'ĐẠT' : 'KHÔNG ĐẠT'}</p>
          <p>{reason(a)}</p>
          {a.criticalWrong > 0 && (
            <button type="button" className="btn small" onClick={() => go(`/d/${id}/core`)}>
              <Icon name="core" /> Sai {a.criticalWrong} câu cốt lõi · ôn kiến thức cốt lõi
            </button>
          )}
          <ul className="facts row">
            <li>
              <strong>
                {a.score}/{a.count}
              </strong>
              điểm
            </li>
            <li>
              <strong>{clock(a.seconds)}</strong>
              thời gian
            </li>
            <li>
              <strong>{a.passScore}</strong>
              cần đạt
            </li>
          </ul>
        </section>
        <div className="segmented" role="radiogroup" aria-label="Lọc câu">
          {(
            [
              ['all', `Tất cả ${rows.length}`],
              ['right', `Đúng ${rows.filter((r) => r.right).length}`],
              ['wrong', `Sai ${rows.filter((r) => !r.right).length}`],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="radio" aria-checked={show === k} onClick={() => setShow(k)}>
              {label}
            </button>
          ))}
        </div>
        <ul className="review-list">
          {visible.map((r) => (
            <li key={r.qid}>
              <button type="button" className="review-row" onClick={() => go(`/d/${id}/r/${a.id}/${r.i}`)}>
                <span className={`mark-dot ${r.right ? 'right' : 'wrong'}`}>
                  <Icon name={r.right ? 'check' : 'wrong'} />
                </span>
                <span className="review-text">
                  <b>Câu {r.i + 1}</b>
                  {r.q?.critical && <Icon name="core" />} {r.q ? r.q.prompt : '(câu đã bị bỏ khỏi bộ đề)'}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="row-btns">
          <button type="button" className="btn primary" onClick={() => go(`/d/${id}/x/${a.templateId}/${a.set ?? 'r'}`, { replace: true })}>
            Thi lại
          </button>
          <button type="button" className="btn" onClick={() => go(`/d/${id}/exams`, { replace: true })}>
            Đóng
          </button>
        </div>
      </main>
    </div>
  );
}

// Since 1.2 only the score decides. An attempt made before could still have failed on a critical
// question with enough points: it says so, since its verdict was stored then.
function reason(a: Attempt) {
  if (a.passed) return `Đúng ${a.score} trên ${a.count} câu.`;
  if (a.score >= a.passScore) return 'Trượt theo luật điểm liệt của bản cũ.';
  return `Chưa đủ điểm: ${a.score}/${a.count}, cần ${a.passScore}.`;
}

// Xem lại một câu: what was chosen (red), the right answer (green), why, and the source.
export function ExamReview({ deck, attemptId, index }: { deck: Deck; attemptId: string; index: number }) {
  const data = useData();
  const id = deck.deck.id;
  const p = data.progress(id);
  const a = p.exams.find((x) => x.id === attemptId);
  if (!a) return <Empty>Không tìm thấy bài thi này.</Empty>;
  const qid = a.qids[index];
  const q = deck.questions.find((x) => x.id === qid);
  const open = (i: number) => go(`/d/${id}/r/${a.id}/${i}`, { replace: true });
  return (
    <div className="screen">
      <TopBar title={`Xem lại câu ${index + 1}/${a.qids.length}`} sub={setLabel(a.set)} backTo={`/d/${id}/r/${a.id}`} />
      <main className="content">
        {q ? (
          <QuestionView
            key={qid}
            q={q}
            number={index + 1}
            answer={a.answers[qid]}
            reveal
            commit="confirm"
            marked={!!p.q[qid]?.mark}
            onMark={() => data.setProgress(id, (pr) => toggleMark(pr, qid))}
          />
        ) : (
          <Empty>Câu này đã bị bỏ khỏi bộ đề.</Empty>
        )}
      </main>
      <nav className="pager">
        <button type="button" className="btn" disabled={index === 0} onClick={() => open(index - 1)}>
          <Icon name="back" /> Câu trước
        </button>
        <button type="button" className="btn" disabled={index >= a.qids.length - 1} onClick={() => open(index + 1)}>
          Câu sau <Icon name="next" />
        </button>
      </nav>
    </div>
  );
}
