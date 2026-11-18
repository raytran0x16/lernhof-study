import type { Deck } from '../deck/schema';
import type { Progress } from './progress';

// A deck imported again (same deck.id, a newer file from Claude): questions are matched by id, so
// progress stays on every id still there; states of removed ids go. The summary tells what changed.
export type MergeSummary = { from: string; to: string; added: number; changed: number; removed: number };

export function mergeSummary(old: Deck, next: Deck): MergeSummary {
  const before = new Map(old.questions.map((q) => [q.id, JSON.stringify(q)]));
  const after = new Set(next.questions.map((q) => q.id));
  let added = 0;
  let changed = 0;
  for (const q of next.questions) {
    const was = before.get(q.id);
    if (was === undefined) added++;
    else if (was !== JSON.stringify(q)) changed++;
  }
  const removed = [...before.keys()].filter((id) => !after.has(id)).length;
  return { from: old.deck.version, to: next.deck.version, added, changed, removed };
}

export function keepProgress(p: Progress, next: Deck): Progress {
  const ids = new Set(next.questions.map((q) => q.id));
  return { ...p, q: Object.fromEntries(Object.entries(p.q).filter(([id]) => ids.has(id))) };
}
