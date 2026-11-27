import { z } from 'zod';
import { Deck } from '../deck/schema';
import { describe } from '../deck/parse';
import { MAX_ATTEMPTS, type Progress } from '../engine/progress';

// A backup is one JSON file: every deck and its progress. It is read back with the same strict
// checks as an import, because a file can come from anywhere.
const QState = z.strictObject({
  n: z.int().min(0),
  ok: z.int().min(0),
  last: z.union([z.literal(0), z.literal(1)]),
  streak: z.int().min(0),
  at: z.number().min(0),
  mark: z.literal(true).optional(),
  mt: z.number().min(0).optional(),
});
const AnswerValue = z.union([z.int().min(0), z.array(z.int().min(0)).max(8), z.string().max(1000)]);
const Attempt = z.strictObject({
  id: z.string().max(40),
  templateId: z.string().max(80),
  set: z.int().min(0).nullable(),
  qids: z.array(z.string().max(80)).max(200),
  answers: z.record(z.string().max(80), AnswerValue),
  score: z.int().min(0),
  count: z.int().min(0),
  passScore: z.int().min(0),
  passed: z.boolean(),
  criticalWrong: z.int().min(0),
  seconds: z.int().min(0),
  at: z.number().min(0),
});
const ReadState = z.strictObject({ done: z.union([z.literal(0), z.literal(1)]), at: z.number().min(0) });
const SState = z.strictObject({
  n: z.int().min(0),
  ok: z.int().min(0),
  last: z.union([z.literal(0), z.literal(1)]),
  at: z.number().min(0),
});
export const ProgressSchema = z.strictObject({
  v: z.literal(1),
  q: z.record(z.string().max(80), QState),
  exams: z.array(Attempt).max(MAX_ATTEMPTS),
  r: z.record(z.string().max(80), ReadState).optional(), // 1.2: modules read
  s: z.record(z.string().max(80), SState).optional(), // 1.2: interview scenarios
});
const Backup = z.strictObject({
  kind: z.literal('lernhof-backup'),
  v: z.literal(1),
  at: z.number(),
  decks: z.array(Deck).max(200),
  progress: z.record(z.string().max(80), ProgressSchema),
  projects: z.array(z.string().trim().min(1).max(100)).max(200).optional(), // 1.3
});
export type Backup = z.infer<typeof Backup>;

export const makeBackup = (decks: Deck[], progress: Record<string, Progress>, projects: string[] = []): Backup => ({
  kind: 'lernhof-backup',
  v: 1,
  at: Date.now(),
  decks,
  progress,
  ...(projects.length ? { projects } : {}),
});

export function readBackup(raw: string): { ok: true; backup: Backup } | { ok: false; problems: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, problems: ['File sao lưu không phải JSON hợp lệ / not valid JSON.'] };
  }
  const r = Backup.safeParse(data);
  return r.success ? { ok: true, backup: r.data } : { ok: false, problems: describe(r.error) };
}
