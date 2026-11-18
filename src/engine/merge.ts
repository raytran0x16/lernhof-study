import type { Deck } from '../deck/schema';
import type { Progress } from './progress';

// A deck imported again (same deck.id, a newer file from Claude): questions, modules and scenarios
// are matched by id, so progress stays on every id still there; states of removed ids go. The
// summary tells what changed in the questions and the scenarios.
export type MergeSummary = { from: string; to: string; added: number; changed: number; removed: number };

export function mergeSummary(old: Deck, next: Deck): MergeSummary {
  const items = (d: Deck) => [...d.questions, ...(d.scenarios ?? []).map((x) => ({ ...x, id: `scenario:${x.id}` }))];
  const before = new Map(items(old).map((q) => [q.id, JSON.stringify(q)]));
  const after = new Set(items(next).map((q) => q.id));
  let added = 0;
  let changed = 0;
  for (const q of items(next)) {
    const was = before.get(q.id);
    if (was === undefined) added++;
    else if (was !== JSON.stringify(q)) changed++;
  }
  const removed = [...before.keys()].filter((id) => !after.has(id)).length;
  return { from: old.deck.version, to: next.deck.version, added, changed, removed };
}

export function keepProgress(p: Progress, next: Deck): Progress {
  const ids = new Set(next.questions.map((q) => q.id));
  const topics = new Set(next.topics.map((t) => t.id));
  const scenarios = new Set((next.scenarios ?? []).map((x) => x.id));
  const only = <T,>(m: Record<string, T> | undefined, keep: Set<string>) =>
    m && Object.fromEntries(Object.entries(m).filter(([id]) => keep.has(id)));
  const r = only(p.r, topics);
  const s = only(p.s, scenarios);
  const { r: _r, s: _s, ...rest } = p;
  return {
    ...rest,
    q: Object.fromEntries(Object.entries(p.q).filter(([id]) => ids.has(id))),
    ...(r ? { r } : {}),
    ...(s ? { s } : {}),
  };
}
