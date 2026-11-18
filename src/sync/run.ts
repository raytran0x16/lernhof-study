import { Deck } from '../deck/schema';
import type { Progress } from '../engine/progress';
import { compareVersions, mergeProgress } from '../engine/sync';
import { ProgressSchema } from '../store/backup';
import type { Remote } from './api';

// One sync: the server holds the library (decks and, per deck, the merged progress); each device
// keeps a full copy and works offline, then sends what changed and takes what others changed.
//
// Per deck the device remembers the server's revision it last saw of the deck (rev) and of its
// progress (prev), whether the deck was imported here since (dirty) and whether progress
// changed here since (pdirty). Decks removed here wait in `deletes` until the server hears.
export type DeckMeta = { rev: number | null; prev: number | null; dirty: boolean; pdirty: boolean };
export type Meta = { decks: Record<string, DeckMeta>; deletes: string[]; last: number | null };
export const emptyMeta = (): Meta => ({ decks: {}, deletes: [], last: null });
export const freshMeta = (): DeckMeta => ({ rev: null, prev: null, dirty: true, pdirty: true });

export type Local = {
  decks: () => Deck[];
  progress: (id: string) => Progress;
  changes: (id: string) => number; // goes up with every local answer or mark
  putDeck: (deck: Deck) => Promise<void>; // add or replace, keeping progress by question id
  dropDeck: (id: string) => Promise<void>;
  putProgress: (id: string, p: Progress) => Promise<void>;
};
export type Report = { pulled: number; pushed: number; removed: number; tooBig: string[] };

const MAX_DECK_BYTES = 4_000_000; // the server's limit per request
const size = (s: string) => new TextEncoder().encode(s).length;

export async function runSync(local: Local, remote: Remote, meta: Meta): Promise<Report> {
  const report: Report = { pulled: 0, pushed: 0, removed: 0, tooBig: [] };
  for (const id of [...meta.deletes]) {
    await remote.deleteDeck(id);
    meta.deletes = meta.deletes.filter((x) => x !== id);
  }
  const list = (await remote.decks()).decks;
  const server = new Map(list.map((d) => [d.id, d]));

  const pull = async (id: string, m: DeckMeta) => {
    const r = await remote.deck(id);
    const parsed = Deck.safeParse(r.deck); // the server is checked like any file
    if (!parsed.success) return;
    await local.putDeck(parsed.data);
    m.rev = r.rev;
    m.dirty = false;
    report.pulled++;
  };

  for (const deck of local.decks()) {
    const id = deck.deck.id;
    const m = (meta.decks[id] ??= freshMeta());
    const s = server.get(id);
    const live = s && !s.deleted ? s : undefined;
    if (s?.deleted && m.rev !== null && !m.dirty) {
      // Removed on another device after this one had it.
      await local.dropDeck(id);
      delete meta.decks[id];
      report.removed++;
      continue;
    }
    if (live && !m.dirty) {
      if (live.rev !== m.rev) await pull(id, m);
      continue;
    }
    // A deck first met here and on the server (imported on both before pairing): the newer
    // version wins, the server's on a tie. Otherwise a deck imported here goes up.
    if (live && m.rev === null && compareVersions(live.version, deck.deck.version) >= 0) {
      await pull(id, m);
      continue;
    }
    const json = JSON.stringify(deck);
    if (size(json) > MAX_DECK_BYTES) {
      report.tooBig.push(deck.deck.title);
      continue;
    }
    m.rev = (await remote.putDeck(id, json)).rev;
    m.dirty = false;
    report.pushed++;
  }

  const here = new Set(local.decks().map((d) => d.deck.id));
  for (const s of list) {
    if (s.deleted || here.has(s.id)) continue;
    const m: DeckMeta = { rev: null, prev: null, dirty: false, pdirty: false };
    meta.decks[s.id] = m;
    await pull(s.id, m);
  }

  for (const deck of local.decks()) {
    const id = deck.deck.id;
    const m = meta.decks[id];
    if (!m || m.rev === null) continue; // not on the server (too big)
    const sp = server.get(id)?.prev ?? null;
    if (!m.pdirty && sp === m.prev) continue;
    const before = local.changes(id);
    const r = await remote.pushProgress(id, local.progress(id));
    const parsed = ProgressSchema.safeParse(r.progress);
    if (!parsed.success) continue;
    // Merged again with what is here now: an answer given while the request ran stays.
    await local.putProgress(id, mergeProgress(local.progress(id), parsed.data as Progress));
    m.prev = r.rev;
    if (local.changes(id) === before) m.pdirty = false;
  }
  meta.last = Date.now();
  return report;
}
