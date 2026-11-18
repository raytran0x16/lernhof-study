import { type Attempt, MAX_ATTEMPTS, type Progress, type QState, type ReadState, type SState } from './progress';

// Rules shared by the phone, the web app and the server, so every copy of a deck's progress ends
// up the same whichever device syncs first.

// Two copies of one deck's progress become one. A question keeps the copy answered last (its
// counts come with it: counting answers on two devices separately cannot be summed without a log);
// its bookmark keeps the copy changed last, or either one when neither knows when (marks made
// before 1.1). Exams are the union by id, newest first. Read marks and scenario verdicts (1.2)
// keep the copy changed last.
export function mergeProgress(a: Progress, b: Progress): Progress {
  const q: Record<string, QState> = {};
  for (const id of new Set([...Object.keys(a.q), ...Object.keys(b.q)])) {
    const x = a.q[id];
    const y = b.q[id];
    if (!x || !y) {
      q[id] = (x ?? y)!;
      continue;
    }
    const answer = y.at > x.at || (y.at === x.at && y.n > x.n) ? y : x;
    const xt = x.mt ?? 0;
    const yt = y.mt ?? 0;
    const mark = xt === yt ? Boolean(x.mark || y.mark) : Boolean((yt > xt ? y : x).mark);
    const { mark: _m, mt: _t, ...rest } = answer;
    q[id] = { ...rest, ...(mark ? { mark: true as const } : {}), ...(Math.max(xt, yt) ? { mt: Math.max(xt, yt) } : {}) };
  }
  const seen = new Map<string, Attempt>();
  for (const e of [...a.exams, ...b.exams]) if (!seen.has(e.id)) seen.set(e.id, e);
  const exams = [...seen.values()].sort((m, n) => n.at - m.at).slice(0, MAX_ATTEMPTS);
  const r = latest<ReadState>(a.r, b.r, (x, y) => y.at > x.at || (y.at === x.at && y.done > x.done));
  const s = latest<SState>(a.s, b.s, (x, y) => y.at > x.at || (y.at === x.at && y.n > x.n));
  return { v: 1, q, exams, ...(r ? { r } : {}), ...(s ? { s } : {}) };
}

// Per key the copy `newer` prefers; nothing when neither side has the map (progress before 1.2).
function latest<T>(a: Record<string, T> | undefined, b: Record<string, T> | undefined, newer: (x: T, y: T) => boolean) {
  if (!a && !b) return undefined;
  const out: Record<string, T> = { ...a };
  for (const [k, y] of Object.entries(b ?? {})) {
    const x = out[k];
    out[k] = x === undefined || newer(x, y) ? y : x;
  }
  return out;
}

// JSON with sorted keys: PostgreSQL's jsonb reorders keys, so "did the merge change anything?"
// compares this form, never JSON.stringify of the two objects.
export function canon(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canon).join(',')}]`;
  if (x && typeof x === 'object')
    return `{${Object.keys(x)
      .sort()
      .filter((k) => (x as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canon((x as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(x);
}

// "1.10.0" is newer than "1.9.2": versions compare number by number, not as text.
export const compareVersions = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });
