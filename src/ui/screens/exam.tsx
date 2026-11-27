import { useEffect, useRef, useState } from 'react';
import type { Deck, ExamTemplate } from '../../deck/schema';
import { type Answer, isAnswered, isRight } from '../../engine/answer';
import { type ExamSession, scoreExam, startExam, templatesOf } from '../../engine/exam';
import { type Attempt, MAX_ATTEMPTS, record, toggleMark } from '../../engine/progress';
import { tr, useI18n } from '../../i18n';
import { useData } from '../../store/app-data';
import { DeckTabs, Empty, Icon, TopBar } from '../parts';
import { QuestionView } from '../question';
import { go } from '../router';

export const setLabel = (set: number | null) => (set === null ? tr('exam.random') : tr('exam.set', { n: set }));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const rule = (x: ExamTemplate) => tr('exam.rule', { count: x.count, minutes: x.minutes, pass: x.passScore });
// The template made up for a deck without one is named in the app's language.
export const templateTitle = (x: ExamTemplate) => (x.id === 'default' ? tr('exam.defaultTitle', { n: x.count }) : x.title);

// Thi thử: per template a random draw and the fixed sets, each with its last score.
export function ExamList({ deck }: { deck: Deck }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const attempts = data.progress(id).exams;
  return (
    <div className="screen with-tabs">
      <TopBar title={t('exam.title')} sub={deck.deck.title} backTo={`/d/${id}`} />
      <main className="content">
        {templatesOf(deck).map((tpl) => {
          const sets = tpl.fixedSets ?? 0;
          return (
            <section key={tpl.id} className="card">
              <h2>{templateTitle(tpl)}</h2>
              <p className="muted">{rule(tpl)}</p>
              <button type="button" className="btn primary block" onClick={() => go(`/d/${id}/x/${tpl.id}/r`)}>
                <Icon name="shuffle" /> {t('exam.newRandom')}
              </button>
              {sets > 0 && (
                <div className="sets">
                  {Array.from({ length: sets }, (_, i) => i + 1).map((n) => {
                    const last = attempts.find((a) => a.templateId === tpl.id && a.set === n);
                    return (
                      <button key={n} type="button" className={`set ${last ? (last.passed ? 'ok' : 'ko') : ''}`} onClick={() => go(`/d/${id}/x/${tpl.id}/${n}`)}>
                        <strong>{t('exam.set', { n })}</strong>
                        <span>{last ? `${last.score}/${last.count}` : t('exam.notTaken')}</span>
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
  const { t } = useI18n();
  const tpl = templatesOf(deck).find((x) => x.id === templateId);
  const [instant, setInstant] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  if (!tpl) return <Empty>{t('exam.noTemplate')}</Empty>;
  const begin = () => {
    if (data.exam && !confirm(t('exam.discard'))) return;
    data.setExam(startExam(deck, tpl, set, { instant, autoNext }));
    go('/exam', { replace: true });
  };
  return (
    <div className="screen">
      <TopBar title={setLabel(set)} sub={templateTitle(tpl)} backTo={`/d/${deck.deck.id}/exams`} />
      <main className="content">
        <section className="card">
          <ul className="facts row">
            <li>
              <strong>{tpl.count}</strong>
              {t('exam.questions')}
            </li>
            <li>
              <strong>{tpl.passScore}</strong>
              {t('exam.toPass')}
            </li>
            <li>
              <strong>{tpl.minutes}</strong>
              {t('exam.minutes')}
            </li>
          </ul>
        </section>
        <section className="card">
          <h2>{t('exam.grading')}</h2>
          <div className="segmented" role="radiogroup" aria-label={t('exam.grading')}>
            <button type="button" role="radio" aria-checked={!instant} onClick={() => setInstant(false)}>
              {t('exam.gradeEnd')}
            </button>
            <button type="button" role="radio" aria-checked={instant} onClick={() => setInstant(true)}>
              {t('exam.gradeNow')}
            </button>
          </div>
          <label className="switch">
            <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />
            <span>{t('exam.autoNext')}</span>
          </label>
        </section>
        <button type="button" className="btn primary block big-btn" onClick={begin}>
          <Icon name="play" /> {t('exam.start')}
        </button>
      </main>
    </div>
  );
}

// Làm bài: the clock, the grid of every question's state, and submitting (by hand or when time ends).
export function ExamRun() {
  const data = useData();
  const { t, loc } = useI18n();
  const s = data.exam;
  const raw = s ? data.deck(s.deckId) : undefined;
  const deck = raw && loc(raw);
  const tpl = deck && s ? templatesOf(deck).find((x) => x.id === s.templateId) : undefined;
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
    if (!deck || !tpl || submitted.current) return;
    submitted.current = true;
    const attempt = scoreExam(deck, tpl, session);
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

  if (!s || !deck || !tpl) return <Empty>{t('exam.none')}</Empty>;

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
        <button type="button" className="icon-btn" aria-label={t('exam.leave')} onClick={() => go(`/d/${deck.deck.id}/exams`, { replace: true })}>
          <Icon name="back" />
        </button>
        <div className={`clock${left < 60 ? ' low' : ''}`} role="timer" aria-label={t('exam.timeLeft')}>
          <Icon name="timer" /> {clock(left)}
        </div>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            if (unanswered && !confirm(t('exam.submitConfirm', { n: unanswered }))) return;
            submit(s);
          }}
        >
          {t('exam.submit')}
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
        {grid ? t('exam.collapse') : t('exam.showAll', { n: s.qids.length })} · {t('exam.answered', { a: s.qids.length - unanswered, n: s.qids.length })}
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
          <Empty>{t('exam.qGone')}</Empty>
        )}
      </main>
      <nav className="pager">
        <button type="button" className="btn" disabled={s.index === 0} onClick={() => goTo(s.index - 1)}>
          <Icon name="back" /> {t('study.prev')}
        </button>
        <button type="button" className="btn" disabled={s.index === s.qids.length - 1} onClick={() => goTo(s.index + 1)}>
          {t('exam.nextQ')} <Icon name="next" />
        </button>
      </nav>
    </div>
  );
}

type Show = 'all' | 'right' | 'wrong';

// Kết quả: passed or not and why, the time, then every question to review.
export function ExamResult({ deck, attemptId }: { deck: Deck; attemptId: string }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const a = data.progress(id).exams.find((x) => x.id === attemptId);
  const [show, setShow] = useState<Show>('all');
  if (!a) return <Empty>{t('exam.attemptGone')}</Empty>;
  const tpl = templatesOf(deck).find((x) => x.id === a.templateId);
  const byId = new Map(deck.questions.map((q) => [q.id, q]));
  const rows = a.qids.map((qid, i) => ({ qid, i, q: byId.get(qid), right: byId.has(qid) && isRight(byId.get(qid)!, a.answers[qid]) }));
  const visible = rows.filter((r) => show === 'all' || (show === 'right' ? r.right : !r.right));
  return (
    <div className="screen">
      <TopBar title={t('exam.result')} sub={`${tpl ? templateTitle(tpl) : ''} · ${setLabel(a.set)}`} backTo={`/d/${id}/exams`} />
      <main className="content">
        <section className={`card verdict-card ${a.passed ? 'ok' : 'ko'}`}>
          <p className="verdict-word">{a.passed ? t('exam.passed') : t('exam.failed')}</p>
          <p>{reason(a)}</p>
          {a.criticalWrong > 0 && (
            <button type="button" className="btn small" onClick={() => go(`/d/${id}/core`)}>
              <Icon name="core" /> {t('exam.coreWrong', { n: a.criticalWrong })}
            </button>
          )}
          <ul className="facts row">
            <li>
              <strong>
                {a.score}/{a.count}
              </strong>
              {t('exam.score')}
            </li>
            <li>
              <strong>{clock(a.seconds)}</strong>
              {t('exam.time')}
            </li>
            <li>
              <strong>{a.passScore}</strong>
              {t('exam.needed')}
            </li>
          </ul>
        </section>
        <div className="segmented" role="radiogroup" aria-label={t('exam.filterAria')}>
          {(
            [
              ['all', t('exam.all', { n: rows.length })],
              ['right', t('exam.rightN', { n: rows.filter((r) => r.right).length })],
              ['wrong', t('exam.wrongN', { n: rows.filter((r) => !r.right).length })],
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
                  <b>{t('q.number', { n: r.i + 1 })}</b>
                  {r.q?.critical && <Icon name="core" />} {r.q ? r.q.prompt : t('exam.removed')}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="row-btns">
          <button type="button" className="btn primary" onClick={() => go(`/d/${id}/x/${a.templateId}/${a.set ?? 'r'}`, { replace: true })}>
            {t('exam.retake')}
          </button>
          <button type="button" className="btn" onClick={() => go(`/d/${id}/exams`, { replace: true })}>
            {t('common.close')}
          </button>
        </div>
      </main>
    </div>
  );
}

// Since 1.2 only the score decides. An attempt made before could still have failed on a critical
// question with enough points: it says so, since its verdict was stored then.
function reason(a: Attempt) {
  if (a.passed) return tr('exam.reasonPass', { score: a.score, count: a.count });
  if (a.score >= a.passScore) return tr('exam.reasonOld');
  return tr('exam.reasonFail', { score: a.score, count: a.count, pass: a.passScore });
}

// Xem lại một câu: what was chosen (red), the right answer (green), why, and the source.
export function ExamReview({ deck, attemptId, index }: { deck: Deck; attemptId: string; index: number }) {
  const data = useData();
  const { t } = useI18n();
  const id = deck.deck.id;
  const p = data.progress(id);
  const a = p.exams.find((x) => x.id === attemptId);
  if (!a) return <Empty>{t('exam.attemptGone')}</Empty>;
  const qid = a.qids[index];
  const q = deck.questions.find((x) => x.id === qid);
  const open = (i: number) => go(`/d/${id}/r/${a.id}/${i}`, { replace: true });
  return (
    <div className="screen">
      <TopBar title={t('exam.review', { i: index + 1, n: a.qids.length })} sub={setLabel(a.set)} backTo={`/d/${id}/r/${a.id}`} />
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
          <Empty>{t('exam.reviewGone')}</Empty>
        )}
      </main>
      <nav className="pager">
        <button type="button" className="btn" disabled={index === 0} onClick={() => open(index - 1)}>
          <Icon name="back" /> {t('study.prev')}
        </button>
        <button type="button" className="btn" disabled={index >= a.qids.length - 1} onClick={() => open(index + 1)}>
          {t('exam.nextQ')} <Icon name="next" />
        </button>
      </nav>
    </div>
  );
}
