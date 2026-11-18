import type { Deck, Question } from '../deck/schema';
import type { Answer } from './answer';

// One state per question, shared by every mode (study, exam, wrong, marked, stats): the core idea
// of the driving-licence app. Every screen is only a filter over this table.
export type QState = {
  n: number; // times answered
  ok: number; // times right
  last: 0 | 1; // last answer wrong (0) or right (1)
  streak: number; // right in a row, ending with the last answer
  at: number; // when last answered (ms)
  mark?: true; // bookmarked
  mt?: number; // when the bookmark last changed (ms), so two devices' marks merge by time
};

export type Attempt = {
  id: string;
  templateId: string;
  set: number | null; // a fixed set's number, or null for a random one
  qids: string[];
  answers: Record<string, Answer>;
  score: number;
  count: number;
  passScore: number;
  passed: boolean;
  criticalWrong: number;
  seconds: number;
  at: number;
};

export type Progress = {
  v: 1;
  q: Record<string, QState>;
  exams: Attempt[];
};

export const emptyProgress = (): Progress => ({ v: 1, q: {}, exams: [] });
export const MAX_ATTEMPTS = 300;

export type Status = 'new' | 'right' | 'wrong';
export const statusOf = (s: QState | undefined): Status => (!s || s.n === 0 ? 'new' : s.last ? 'right' : 'wrong');

export function record(p: Progress, qid: string, right: boolean, now = Date.now()): Progress {
  const s = p.q[qid];
  const next: QState = {
    ...(s ?? {}),
    n: (s?.n ?? 0) + 1,
    ok: (s?.ok ?? 0) + (right ? 1 : 0),
    last: right ? 1 : 0,
    streak: right ? (s?.streak ?? 0) + 1 : 0,
    at: now,
  };
  return { ...p, q: { ...p.q, [qid]: next } };
}

export function toggleMark(p: Progress, qid: string, now = Date.now()): Progress {
  const s = p.q[qid] ?? { n: 0, ok: 0, last: 0, streak: 0, at: 0 };
  const { mark, ...rest } = s;
  return { ...p, q: { ...p.q, [qid]: mark ? { ...rest, mt: now } : { ...rest, mark: true, mt: now } } };
}

// The places a study round can start from (deck home tiles and topic pages).
export type Scope = { kind: 'all' } | { kind: 'topic'; topicId: string } | { kind: 'critical' } | { kind: 'wrong' } | { kind: 'marked' };
export type Filter = 'all' | 'new' | 'wrong';

export function inScope(deck: Deck, p: Progress, scope: Scope): Question[] {
  switch (scope.kind) {
    case 'all':
      return deck.questions;
    case 'topic':
      return deck.questions.filter((q) => q.topicId === scope.topicId);
    case 'critical':
      return deck.questions.filter((q) => q.critical);
    case 'wrong':
      return deck.questions.filter((q) => statusOf(p.q[q.id]) === 'wrong');
    case 'marked':
      return deck.questions.filter((q) => p.q[q.id]?.mark);
  }
}

export const applyFilter = (qs: Question[], p: Progress, f: Filter) =>
  f === 'all' ? qs : qs.filter((q) => statusOf(p.q[q.id]) === f);

export type Counts = { total: number; learned: number; right: number; wrong: number; fresh: number; marked: number; ready: number };

// "ready" has a formula, unlike the original app's "safety index": right twice in a row, last time.
export function countsOf(qs: Question[], p: Progress): Counts {
  const c: Counts = { total: qs.length, learned: 0, right: 0, wrong: 0, fresh: 0, marked: 0, ready: 0 };
  for (const q of qs) {
    const s = p.q[q.id];
    const st = statusOf(s);
    if (st === 'new') c.fresh++;
    else c.learned++;
    if (st === 'right') c.right++;
    if (st === 'wrong') c.wrong++;
    if (s?.mark) c.marked++;
    if ((s?.streak ?? 0) >= 2) c.ready++;
  }
  return c;
}

export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);
