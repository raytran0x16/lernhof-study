import type { Deck, ExamTemplate, Question } from '../deck/schema';
import { type Answer, isRight } from './answer';
import type { Attempt } from './progress';

// Mock exams: a template says how many questions, how many must be right, how long, how many per
// topic and whether one wrong critical question fails the exam. A fixed set ("Đề 3") is always the
// same draw (seeded by deck, template and number); a random one is a new draw each time.

// A deck without templates still gets one: up to 30 questions, 80 % to pass, a minute each, spread
// over the topics by their size, and the critical rule when the deck has critical questions.
export function templatesOf(deck: Deck): ExamTemplate[] {
  if (deck.examTemplates?.length) return deck.examTemplates;
  const count = Math.min(30, deck.questions.length);
  return [
    {
      id: 'default',
      title: `Thi thử ${count} câu`,
      count,
      passScore: Math.max(1, Math.ceil(count * 0.8)),
      minutes: count,
      failOnCriticalWrong: deck.questions.some((q) => q.critical),
      fixedSets: deck.questions.length > count ? 5 : 1,
    },
  ];
}

// FNV-1a then mulberry32: a small seeded generator, so a fixed set is the same on every phone.
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(xs: T[], next: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// How many questions each topic gives: the template's distribution, else by size (largest
// remainder, so the parts always add up to count).
export function quotas(deck: Deck, t: ExamTemplate): Map<string, number> {
  if (t.distribution) return new Map(Object.entries(t.distribution));
  const sizes = deck.topics.map((tp) => ({ id: tp.id, n: deck.questions.filter((q) => q.topicId === tp.id).length }));
  const total = sizes.reduce((s, x) => s + x.n, 0);
  const raw = sizes.map((x) => ({ ...x, want: (x.n / total) * t.count }));
  const out = new Map(raw.map((x) => [x.id, Math.floor(x.want)]));
  let left = t.count - [...out.values()].reduce((s, n) => s + n, 0);
  for (const x of [...raw].sort((a, b) => b.want - Math.floor(b.want) - (a.want - Math.floor(a.want)))) {
    if (left <= 0) break;
    if ((out.get(x.id) ?? 0) < x.n) {
      out.set(x.id, (out.get(x.id) ?? 0) + 1);
      left--;
    }
  }
  return out;
}

// Stratified sampling: each topic gives exactly its quota; the exam keeps the deck's topic order.
export function drawExam(deck: Deck, t: ExamTemplate, seed: number): string[] {
  const next = rng(seed);
  const want = quotas(deck, t);
  const ids: string[] = [];
  for (const topic of deck.topics) {
    const n = want.get(topic.id) ?? 0;
    if (!n) continue;
    const pool = deck.questions.filter((q) => q.topicId === topic.id);
    ids.push(...shuffle(pool, next).slice(0, n).map((q) => q.id));
  }
  return ids;
}

export const fixedSeed = (deckId: string, templateId: string, set: number) => hash(`${deckId}|${templateId}|${set}`);

export type ExamSession = {
  deckId: string;
  templateId: string;
  set: number | null;
  qids: string[];
  answers: Record<string, Answer>;
  locked: string[]; // answered and shown right away (instant grading)
  marked: string[];
  index: number;
  startedAt: number;
  deadline: number;
  instant: boolean; // grade each answer at once, or all at the end
  autoNext: boolean;
};

export function startExam(deck: Deck, t: ExamTemplate, set: number | null, opts: { instant: boolean; autoNext: boolean }, now = Date.now()): ExamSession {
  const seed = set === null ? crypto.getRandomValues(new Uint32Array(1))[0] : fixedSeed(deck.deck.id, t.id, set);
  return {
    deckId: deck.deck.id,
    templateId: t.id,
    set,
    qids: drawExam(deck, t, seed),
    answers: {},
    locked: [],
    marked: [],
    index: 0,
    startedAt: now,
    deadline: now + t.minutes * 60_000,
    ...opts,
  };
}

export function scoreExam(deck: Deck, t: ExamTemplate, s: ExamSession, now = Date.now()): Attempt {
  const byId = new Map<string, Question>(deck.questions.map((q) => [q.id, q]));
  let score = 0;
  let criticalWrong = 0;
  for (const id of s.qids) {
    const q = byId.get(id);
    if (!q) continue;
    const right = isRight(q, s.answers[id]);
    if (right) score++;
    else if (q.critical) criticalWrong++;
  }
  const failsCritical = t.failOnCriticalWrong === true && criticalWrong > 0;
  return {
    id: `${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`,
    templateId: t.id,
    set: s.set,
    qids: s.qids,
    answers: s.answers,
    score,
    count: s.qids.length,
    passScore: t.passScore,
    passed: score >= t.passScore && !failsCritical,
    criticalWrong,
    seconds: Math.round((Math.min(now, s.deadline) - s.startedAt) / 1000),
    at: now,
  };
}
