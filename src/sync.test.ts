import { describe, expect, it } from 'vitest';
import sample from '../samples/sap-mm-demo.deck.json';
import type { Deck } from './deck/schema';
import { keepProgress } from './engine/merge';
import { emptyProgress, type Progress, rateScenario, record, setRead, toggleMark } from './engine/progress';
import { canon, compareVersions, mergeProgress } from './engine/sync';
import type { Remote, ServerDeck } from './sync/api';
import { emptyMeta, type Local, type Meta, runSync } from './sync/run';

const deck = sample as unknown as Deck;
const v = (version: string): Deck => ({ ...deck, deck: { ...deck.deck, version } });

describe('mergeProgress', () => {
  it('keeps the later answer per question and every exam once', () => {
    const a = record(record(emptyProgress(), 'org-001', true, 100), 'org-002', false, 300);
    const b = record(record(emptyProgress(), 'org-002', true, 200), 'org-003', true, 50);
    const exam = { id: 'e1', templateId: 't', set: null, qids: [], answers: {}, score: 1, count: 1, passScore: 1, passed: true, criticalWrong: 0, seconds: 1, at: 5 };
    const m = mergeProgress({ ...a, exams: [exam] }, { ...b, exams: [exam, { ...exam, id: 'e2', at: 9 }] });
    expect(Object.keys(m.q).sort()).toEqual(['org-001', 'org-002', 'org-003']);
    expect(m.q['org-002'].last).toBe(0); // answered at 300 beats 200
    expect(m.exams.map((e) => e.id)).toEqual(['e2', 'e1']);
    expect(canon(mergeProgress(m, m))).toBe(canon(m));
  });

  it('keeps the bookmark changed last, and an old mark from either side', () => {
    const answered = record(emptyProgress(), 'org-001', true, 100);
    const marked = toggleMark(answered, 'org-001', 500);
    const unmarked = toggleMark(marked, 'org-001', 900);
    expect(mergeProgress(marked, answered).q['org-001'].mark).toBe(true);
    expect(mergeProgress(marked, unmarked).q['org-001'].mark).toBeUndefined();
    const legacy: Progress = { v: 1, q: { 'org-001': { n: 0, ok: 0, last: 0, streak: 0, at: 0, mark: true } }, exams: [] };
    expect(mergeProgress(answered, legacy).q['org-001']).toMatchObject({ n: 1, mark: true });
  });

  it('keeps the read mark and the scenario verdict changed last (1.2), and adds none to old progress', () => {
    const a = rateScenario(setRead(emptyProgress(), 'org', true, 100), 'p2p-s01', false, 100);
    const b = rateScenario(setRead(emptyProgress(), 'org', false, 200), 'p2p-s01', true, 50);
    const m = mergeProgress(a, b);
    expect(m.r?.org).toEqual({ done: 0, at: 200 });
    expect(m.s?.['p2p-s01']).toMatchObject({ last: 0, at: 100 });
    expect(canon(mergeProgress(m, m))).toBe(canon(m));
    const old = record(emptyProgress(), 'org-001', true, 1);
    expect(mergeProgress(old, old)).toEqual(old);
  });

  it('compares versions number by number', () => {
    expect(compareVersions('1.10.0', '1.9.2')).toBeGreaterThan(0);
    expect(compareVersions('2026-11-18.1', '2026-11-18.1')).toBe(0);
  });
});

// A server in memory with the real one's rules (revisions, tombstones, merged progress).
function fakeServer() {
  const decks = new Map<string, { deck: Deck | null; rev: number }>();
  const progress = new Map<string, { p: Progress; rev: number }>();
  const remote: Remote = {
    decks: async () => ({
      decks: [...decks].map(([id, d]): ServerDeck => ({
        id,
        version: d.deck?.deck.version ?? '',
        title: d.deck?.deck.title ?? '',
        rev: d.rev,
        bytes: 0,
        deleted: !d.deck,
        prev: progress.get(id)?.rev ?? null,
      })),
    }),
    deck: async (id) => ({ rev: decks.get(id)!.rev, deck: structuredClone(decks.get(id)!.deck) }),
    putDeck: async (id, json) => {
      const rev = (decks.get(id)?.rev ?? 0) + 1;
      decks.set(id, { deck: JSON.parse(json), rev });
      return { rev };
    },
    deleteDeck: async (id) => {
      const d = decks.get(id);
      if (!d?.deck) return { rev: null };
      decks.set(id, { deck: null, rev: d.rev + 1 });
      progress.delete(id);
      return { rev: d.rev + 1 };
    },
    pushProgress: async (id, p) => {
      const old = progress.get(id);
      const merged = old ? mergeProgress(old.p, p as Progress) : (p as Progress);
      if (old && canon(merged) === canon(old.p)) return { rev: old.rev, progress: structuredClone(merged) };
      const rev = (old?.rev ?? 0) + 1;
      progress.set(id, { p: merged, rev });
      return { rev, progress: structuredClone(merged) };
    },
  };
  return { remote, decks, progress };
}

// A device: its decks, progress and sync memory, as the DataProvider keeps them.
function device() {
  let decks: Deck[] = [];
  const prog: Record<string, Progress> = {};
  const changes = new Map<string, number>();
  const meta: Meta = emptyMeta();
  const local: Local = {
    decks: () => decks,
    progress: (id) => prog[id] ?? emptyProgress(),
    changes: (id) => changes.get(id) ?? 0,
    putDeck: async (d) => {
      decks = decks.some((x) => x.deck.id === d.deck.id) ? decks.map((x) => (x.deck.id === d.deck.id ? d : x)) : [...decks, d];
      prog[d.deck.id] = keepProgress(prog[d.deck.id] ?? emptyProgress(), d);
    },
    dropDeck: async (id) => {
      decks = decks.filter((x) => x.deck.id !== id);
      delete prog[id];
    },
    putProgress: async (id, p) => {
      prog[id] = p;
    },
  };
  return {
    local,
    meta,
    get decks() {
      return decks;
    },
    prog,
    import: async (d: Deck) => {
      await local.putDeck(d);
      meta.decks[d.deck.id] = { ...(meta.decks[d.deck.id] ?? { rev: null, prev: null }), dirty: true, pdirty: true };
    },
    answer: (id: string, qid: string, right: boolean, at: number) => {
      prog[id] = record(prog[id] ?? emptyProgress(), qid, right, at);
      changes.set(id, (changes.get(id) ?? 0) + 1);
      meta.decks[id].pdirty = true;
    },
    remove: async (id: string) => {
      await local.dropDeck(id);
      if (meta.decks[id]?.rev != null) meta.deletes.push(id);
      delete meta.decks[id];
    },
  };
}

describe('runSync', () => {
  it('brings a deck imported on the web to the phone, and both answer sets back to both', async () => {
    const s = fakeServer();
    const web = device();
    const phone = device();
    await web.import(deck);
    expect(await runSync(web.local, s.remote, web.meta)).toMatchObject({ pushed: 1 });
    expect(await runSync(phone.local, s.remote, phone.meta)).toMatchObject({ pulled: 1 });
    expect(phone.decks).toHaveLength(1);

    // Offline on the phone, at the laptop meanwhile.
    phone.answer(deck.deck.id, 'org-001', true, 1000);
    web.answer(deck.deck.id, 'org-002', false, 2000);
    await runSync(phone.local, s.remote, phone.meta);
    await runSync(web.local, s.remote, web.meta);
    await runSync(phone.local, s.remote, phone.meta);
    for (const d of [web, phone]) expect(Object.keys(d.prog[deck.deck.id].q).sort()).toEqual(['org-001', 'org-002']);

    // Nothing changed: nothing is sent.
    expect(await runSync(phone.local, s.remote, phone.meta)).toEqual({ pulled: 0, pushed: 0, removed: 0, tooBig: [] });
  });

  it('takes a newer version from the web and keeps the phone’s progress', async () => {
    const s = fakeServer();
    const web = device();
    const phone = device();
    await web.import(v('1.0.0'));
    await runSync(web.local, s.remote, web.meta);
    await runSync(phone.local, s.remote, phone.meta);
    phone.answer(deck.deck.id, 'org-001', true, 1000);
    await web.import(v('1.1.0'));
    await runSync(web.local, s.remote, web.meta);
    await runSync(phone.local, s.remote, phone.meta);
    expect(phone.decks[0].deck.version).toBe('1.1.0');
    expect(phone.prog[deck.deck.id].q['org-001'].last).toBe(1);
  });

  it('lets the newer version win when both had the deck before pairing', async () => {
    const s = fakeServer();
    const web = device();
    const phone = device();
    await web.import(v('1.2.0'));
    await runSync(web.local, s.remote, web.meta);
    await phone.import(v('1.0.0'));
    phone.answer(deck.deck.id, 'org-003', true, 50);
    await runSync(phone.local, s.remote, phone.meta);
    expect(phone.decks[0].deck.version).toBe('1.2.0');
    expect(s.decks.get(deck.deck.id)!.deck!.deck.version).toBe('1.2.0');
    expect(s.progress.get(deck.deck.id)!.p.q['org-003']).toBeDefined();
  });

  it('removes a deck everywhere, and an import after that brings it back', async () => {
    const s = fakeServer();
    const web = device();
    const phone = device();
    await web.import(deck);
    await runSync(web.local, s.remote, web.meta);
    await runSync(phone.local, s.remote, phone.meta);
    await web.remove(deck.deck.id);
    await runSync(web.local, s.remote, web.meta);
    expect(await runSync(phone.local, s.remote, phone.meta)).toMatchObject({ removed: 1 });
    expect(phone.decks).toHaveLength(0);
    await phone.import(deck);
    await runSync(phone.local, s.remote, phone.meta);
    await runSync(web.local, s.remote, web.meta);
    expect(web.decks).toHaveLength(1);
  });

  it('keeps a deck too big for the server on the device only', async () => {
    const s = fakeServer();
    const phone = device();
    const big = { ...deck, deck: { ...deck.deck, description: 'x'.repeat(4_100_000) } } as Deck;
    await phone.import(big);
    expect((await runSync(phone.local, s.remote, phone.meta)).tooBig).toEqual([deck.deck.title]);
    expect(s.decks.size).toBe(0);
    expect(phone.decks).toHaveLength(1);
  });
});
