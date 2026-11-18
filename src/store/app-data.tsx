import { App as NativeApp } from '@capacitor/app';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Deck } from '../deck/schema';
import type { ExamSession } from '../engine/exam';
import { keepProgress, mergeSummary, type MergeSummary } from '../engine/merge';
import { emptyProgress, type Progress } from '../engine/progress';
import { api, ApiError, failText, native, Offline, setToken } from '../sync/api';
import { emptyMeta, freshMeta, type Local, type Meta, runSync } from '../sync/run';
import { ProgressSchema, type Backup } from './backup';
import { readJson, removeFile, writeJson } from './files';

// The app's whole state, loaded once at start: the decks, each deck's progress and the exam being
// taken (kept on disk too, so Android closing the app mid-exam loses nothing). Everything works
// offline; when this device is linked to the server (the web signed in, a phone paired) it syncs
// in the background: at start, after an import, a while after answers, when the app comes back.

// linked: signed in (web) or paired (phone); unlinked: not yet, or the server removed this device.
export type Link = 'checking' | 'linked' | 'unlinked';
export type SyncState = { busy: boolean; last: number | null; error: string | null; note: string | null };

type Data = {
  ready: boolean;
  decks: Deck[];
  deck: (id: string) => Deck | undefined;
  progress: (id: string) => Progress;
  setProgress: (id: string, change: (p: Progress) => Progress) => void;
  importDeck: (deck: Deck) => Promise<MergeSummary | null>;
  removeDeck: (id: string) => Promise<void>;
  exam: ExamSession | null;
  setExam: (s: ExamSession | null) => void;
  restore: (b: Backup) => Promise<void>;
  wipe: () => Promise<void>;
  link: Link;
  sync: SyncState;
  syncNow: () => Promise<void>;
  connect: (code: string) => Promise<void>; // phone: pair with a code made on the web
  disconnect: () => Promise<void>;
  signIn: (password: string) => Promise<void>; // web
  signOut: () => Promise<void>;
};

const Ctx = createContext<Data | null>(null);
export const useData = () => {
  const d = useContext(Ctx);
  if (!d) throw new Error('useData outside <DataProvider>');
  return d;
};

const deckPath = (id: string) => `decks/${id}.json`;
const progressPath = (id: string) => `progress/${id}.json`;
const AFTER_ANSWERS = 15_000;

// "Pixel 7" from Android WebView's user agent, so the web's device list says which phone it is.
const phoneName = () => navigator.userAgent.match(/Android [\d.]+; ([^;)]+?)(?: Build|\))/)?.[1]?.trim() || 'Điện thoại Android';

export function DataProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [progress, setProgressMap] = useState<Record<string, Progress>>({});
  const [exam, setExamState] = useState<ExamSession | null>(null);
  const [link, setLink] = useState<Link>('checking');
  const [sync, setSync] = useState<SyncState>({ busy: false, last: null, error: null, note: null });

  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const latest = useRef(progress);
  const decksRef = useRef<Deck[]>([]);
  const meta = useRef<Meta>(emptyMeta());
  const changes = useRef(new Map<string, number>());
  const linked = useRef(false);
  const running = useRef(false);
  const again = useRef(false);
  const syncTimer = useRef<{ t: ReturnType<typeof setTimeout>; at: number } | null>(null);
  const retry = useRef(0); // ms until the next try after a failed sync, doubling up to 5 minutes

  const saveMeta = () => writeJson('sync.json', meta.current);
  const saveIndex = (list: Deck[]) => writeJson('index.json', list.map((d) => d.deck.id));
  const setLinked = (l: Link) => {
    linked.current = l === 'linked';
    setLink(l);
  };

  // --- local storage -------------------------------------------------------------------------

  const flush = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
    const p = latest.current[id];
    if (p) void writeJson(progressPath(id), p);
  }, []);

  const storeDeck = useCallback(async (deck: Deck) => {
    const id = deck.deck.id;
    const old = decksRef.current.find((d) => d.deck.id === id);
    const summary = old ? mergeSummary(old, deck) : null;
    const p = keepProgress(latest.current[id] ?? emptyProgress(), deck);
    await writeJson(deckPath(id), deck);
    await writeJson(progressPath(id), p);
    const list = old ? decksRef.current.map((d) => (d.deck.id === id ? deck : d)) : [...decksRef.current, deck];
    decksRef.current = list;
    latest.current = { ...latest.current, [id]: p };
    await saveIndex(list);
    setDecks(list);
    setProgressMap(latest.current);
    return summary;
  }, []);

  const dropDeck = useCallback(async (id: string) => {
    const list = decksRef.current.filter((d) => d.deck.id !== id);
    decksRef.current = list;
    const { [id]: _, ...rest } = latest.current;
    latest.current = rest;
    await saveIndex(list);
    await removeFile(deckPath(id));
    await removeFile(progressPath(id));
    setDecks(list);
    setProgressMap(rest);
    setExamState((e) => {
      if (e?.deckId !== id) return e;
      void removeFile('exam.json');
      return null;
    });
  }, []);

  const local: Local = useMemo(
    () => ({
      decks: () => decksRef.current,
      progress: (id) => latest.current[id] ?? emptyProgress(),
      changes: (id) => changes.current.get(id) ?? 0,
      putDeck: async (deck) => void (await storeDeck(deck)),
      dropDeck,
      putProgress: async (id, p) => {
        const deck = decksRef.current.find((d) => d.deck.id === id);
        const kept = deck ? keepProgress(p, deck) : p;
        latest.current = { ...latest.current, [id]: kept };
        setProgressMap(latest.current);
        await writeJson(progressPath(id), kept);
      },
    }),
    [storeDeck, dropDeck],
  );

  // --- sync ----------------------------------------------------------------------------------

  const syncNow = useCallback(async () => {
    if (!linked.current) return;
    if (running.current) {
      again.current = true;
      return;
    }
    if (syncTimer.current) clearTimeout(syncTimer.current.t);
    syncTimer.current = null;
    running.current = true;
    setSync((s) => ({ ...s, busy: true }));
    try {
      const r = await runSync(local, api, meta.current);
      retry.current = 0;
      setSync({
        busy: false,
        last: meta.current.last,
        error: null,
        note: r.tooBig.length ? `Lớn hơn 4 MB nên chỉ nằm trên máy này: ${r.tooBig.join(', ')}.` : null,
      });
    } catch (e) {
      const gone = e instanceof ApiError && e.status === 401;
      if (gone) {
        if (native) {
          setToken(null);
          await removeFile('device.json');
        }
        setLinked('unlinked');
      }
      setSync((s) => ({
        ...s,
        busy: false,
        error: gone ? (native ? 'Máy chủ đã gỡ điện thoại này. Ghép nối lại để đồng bộ.' : 'Phiên đăng nhập đã hết.') : failText(e),
      }));
      if (!(e instanceof Offline) && !(e instanceof ApiError)) console.error(e);
      // No network yet (Android says "online" before Wi-Fi is really up) or the server busy: try
      // again later by itself, so answers given offline reach the server without opening Settings.
      if (!gone) {
        retry.current = Math.min(retry.current ? retry.current * 2 : 20_000, 300_000);
        later.current(retry.current);
      }
    } finally {
      await saveMeta();
      running.current = false;
      if (again.current) {
        again.current = false;
        void syncNow();
      }
    }
  }, [local]);

  // A sync in `ms`, unless one is already due sooner.
  const later = useRef<(ms: number) => void>(() => undefined);
  const schedule = useCallback(
    (ms: number) => {
      if (!linked.current) return;
      const at = Date.now() + ms;
      if (syncTimer.current && syncTimer.current.at <= at) return;
      if (syncTimer.current) clearTimeout(syncTimer.current.t);
      syncTimer.current = { t: setTimeout(() => void syncNow(), ms), at };
    },
    [syncNow],
  );
  later.current = schedule;

  // --- start ---------------------------------------------------------------------------------

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; // StrictMode runs effects twice in development
    started.current = true;
    (async () => {
      const ids = (await readJson<string[]>('index.json')) ?? [];
      const loaded: Deck[] = [];
      const prog: Record<string, Progress> = {};
      for (const id of ids) {
        const d = await readJson<Deck>(deckPath(id));
        if (!d) continue;
        loaded.push(d);
        const p = ProgressSchema.safeParse(await readJson(progressPath(id)));
        prog[id] = p.success ? (p.data as Progress) : emptyProgress();
      }
      meta.current = (await readJson<Meta>('sync.json')) ?? emptyMeta();
      // Decks from before this device synced (app 1.0, or imported before pairing) go up first.
      for (const d of loaded) meta.current.decks[d.deck.id] ??= freshMeta();
      decksRef.current = loaded;
      latest.current = prog;
      setDecks(loaded);
      setProgressMap(prog);
      setExamState(await readJson<ExamSession>('exam.json'));
      setSync((s) => ({ ...s, last: meta.current.last }));
      setReady(true);

      if (native) {
        const device = await readJson<{ token: string }>('device.json');
        setToken(device?.token ?? null);
        setLinked(device?.token ? 'linked' : 'unlinked');
      } else {
        try {
          await api.me();
          setLinked('linked');
        } catch (e) {
          // Offline after signing in before: the copy here is usable, the sync waits.
          setLinked(e instanceof Offline && meta.current.last !== null ? 'linked' : 'unlinked');
        }
      }
      void syncNow();
    })();
  }, [syncNow]);

  useEffect(() => {
    const pending = () => Object.values(meta.current.decks).some((m) => m.pdirty || m.dirty) || meta.current.deletes.length > 0;
    const onVisible = () => {
      if (document.visibilityState === 'hidden') {
        for (const id of [...timers.current.keys()]) flush(id);
        if (pending()) void syncNow();
      } else schedule(500);
    };
    const onOnline = () => void syncNow();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    const resume = native ? NativeApp.addListener('resume', () => schedule(500)) : null;
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      void resume?.then((h) => h.remove());
    };
  }, [flush, syncNow, schedule]);

  // --- what screens call ---------------------------------------------------------------------

  // Saved half a second after the last answer, synced a while later.
  const setProgress = useCallback(
    (id: string, change: (p: Progress) => Progress) => {
      latest.current = { ...latest.current, [id]: change(latest.current[id] ?? emptyProgress()) };
      setProgressMap(latest.current);
      changes.current.set(id, (changes.current.get(id) ?? 0) + 1);
      const m = (meta.current.decks[id] ??= freshMeta());
      if (!m.pdirty) {
        m.pdirty = true;
        void saveMeta();
      }
      const t = timers.current.get(id);
      if (t) clearTimeout(t);
      timers.current.set(id, setTimeout(() => flush(id), 500));
      schedule(AFTER_ANSWERS);
    },
    [flush, schedule],
  );

  const importDeck = useCallback(
    async (deck: Deck) => {
      const id = deck.deck.id;
      const summary = await storeDeck(deck);
      const m = (meta.current.decks[id] ??= freshMeta());
      m.dirty = true;
      m.pdirty = true;
      meta.current.deletes = meta.current.deletes.filter((x) => x !== id);
      await saveMeta();
      schedule(300);
      return summary;
    },
    [storeDeck, schedule],
  );

  const removeDeck = useCallback(
    async (id: string) => {
      await dropDeck(id);
      if (meta.current.decks[id]?.rev != null) meta.current.deletes.push(id);
      delete meta.current.decks[id];
      await saveMeta();
      schedule(300);
    },
    [dropDeck, schedule],
  );

  const setExam = useCallback((s: ExamSession | null) => {
    setExamState(s);
    void (s ? writeJson('exam.json', s) : removeFile('exam.json'));
  }, []);

  // A backup's decks count as first met here: on the next sync the newer version of each wins,
  // and its progress is merged with the server's, never put over it.
  const restore = useCallback(
    async (b: Backup) => {
      for (const d of [...decksRef.current]) if (!b.decks.some((x) => x.deck.id === d.deck.id)) await dropDeck(d.deck.id);
      for (const d of b.decks) {
        const p = keepProgress((b.progress[d.deck.id] as Progress) ?? emptyProgress(), d);
        await writeJson(deckPath(d.deck.id), d);
        await writeJson(progressPath(d.deck.id), p);
        latest.current = { ...latest.current, [d.deck.id]: p };
        meta.current.decks[d.deck.id] = freshMeta();
      }
      decksRef.current = b.decks;
      await saveIndex(b.decks);
      await saveMeta();
      setDecks(b.decks);
      setProgressMap(latest.current);
      schedule(300);
    },
    [dropDeck, schedule],
  );

  const wipeLocal = useCallback(async () => {
    for (const d of decksRef.current) {
      await removeFile(deckPath(d.deck.id));
      await removeFile(progressPath(d.deck.id));
    }
    await removeFile('exam.json');
    decksRef.current = [];
    latest.current = {};
    meta.current = emptyMeta();
    await saveIndex([]);
    await saveMeta();
    setDecks([]);
    setProgressMap({});
    setExamState(null);
    setSync({ busy: false, last: null, error: null, note: null });
  }, []);

  // Wiping this device: a linked one takes the library back from the server on the next sync.
  const wipe = useCallback(async () => {
    await wipeLocal();
    schedule(300);
  }, [wipeLocal, schedule]);

  const connect = useCallback(
    async (code: string) => {
      const { token } = await api.claim(code, phoneName());
      await writeJson('device.json', { token });
      setToken(token);
      setLinked('linked');
      setSync((s) => ({ ...s, error: null }));
      await syncNow();
    },
    [syncNow],
  );

  const disconnect = useCallback(async () => {
    await api.removeDevice('self').catch(() => undefined);
    setToken(null);
    await removeFile('device.json');
    setLinked('unlinked');
    setSync((s) => ({ ...s, error: null }));
  }, []);

  const signIn = useCallback(
    async (password: string) => {
      await api.signIn(password);
      setLinked('linked');
      setSync((s) => ({ ...s, error: null }));
      await syncNow();
    },
    [syncNow],
  );

  // Signing out of the web leaves no copy of the library in this browser.
  const signOut = useCallback(async () => {
    await api.signOut().catch(() => undefined);
    setLinked('unlinked');
    await wipeLocal();
  }, [wipeLocal]);

  const value = useMemo<Data>(
    () => ({
      ready,
      decks,
      deck: (id) => decks.find((d) => d.deck.id === id),
      progress: (id) => progress[id] ?? emptyProgress(),
      setProgress,
      importDeck,
      removeDeck,
      exam,
      setExam,
      restore,
      wipe,
      link,
      sync,
      syncNow,
      connect,
      disconnect,
      signIn,
      signOut,
    }),
    [ready, decks, progress, setProgress, importDeck, removeDeck, exam, setExam, restore, wipe, link, sync, syncNow, connect, disconnect, signIn, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
