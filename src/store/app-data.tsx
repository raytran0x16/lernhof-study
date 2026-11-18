import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Deck } from '../deck/schema';
import type { ExamSession } from '../engine/exam';
import { keepProgress, mergeSummary, type MergeSummary } from '../engine/merge';
import { emptyProgress, type Progress } from '../engine/progress';
import { ProgressSchema, type Backup } from './backup';
import { readJson, removeFile, writeJson } from './files';

// The app's whole state, loaded once at start: the decks, each deck's progress and the exam being
// taken (kept on disk too, so Android closing the app mid-exam loses nothing).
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
};

const Ctx = createContext<Data | null>(null);
export const useData = () => {
  const d = useContext(Ctx);
  if (!d) throw new Error('useData outside <DataProvider>');
  return d;
};

const deckPath = (id: string) => `decks/${id}.json`;
const progressPath = (id: string) => `progress/${id}.json`;

export function DataProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [progress, setProgressMap] = useState<Record<string, Progress>>({});
  const [exam, setExamState] = useState<ExamSession | null>(null);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const latest = useRef(progress);
  latest.current = progress;

  useEffect(() => {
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
      setDecks(loaded);
      setProgressMap(prog);
      setExamState(await readJson<ExamSession>('exam.json'));
      setReady(true);
    })();
  }, []);

  // Saved half a second after the last answer, and at once when the app goes to the background.
  const flush = useCallback((id: string) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
    const p = latest.current[id];
    if (p) void writeJson(progressPath(id), p);
  }, []);
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') for (const id of [...timers.current.keys()]) flush(id);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [flush]);

  const setProgress = useCallback(
    (id: string, change: (p: Progress) => Progress) => {
      setProgressMap((m) => {
        const next = { ...m, [id]: change(m[id] ?? emptyProgress()) };
        latest.current = next;
        return next;
      });
      const t = timers.current.get(id);
      if (t) clearTimeout(t);
      timers.current.set(id, setTimeout(() => flush(id), 500));
    },
    [flush],
  );

  const saveIndex = (list: Deck[]) => writeJson('index.json', list.map((d) => d.deck.id));

  const importDeck = useCallback(
    async (deck: Deck) => {
      const id = deck.deck.id;
      const old = decks.find((d) => d.deck.id === id);
      const summary = old ? mergeSummary(old, deck) : null;
      const p = keepProgress(latest.current[id] ?? emptyProgress(), deck);
      await writeJson(deckPath(id), deck);
      await writeJson(progressPath(id), p);
      const list = old ? decks.map((d) => (d.deck.id === id ? deck : d)) : [...decks, deck];
      await saveIndex(list);
      setDecks(list);
      setProgressMap((m) => ({ ...m, [id]: p }));
      return summary;
    },
    [decks],
  );

  const removeDeck = useCallback(
    async (id: string) => {
      const list = decks.filter((d) => d.deck.id !== id);
      await saveIndex(list);
      await removeFile(deckPath(id));
      await removeFile(progressPath(id));
      setDecks(list);
      setProgressMap(({ [id]: _, ...rest }) => rest);
      if (exam?.deckId === id) {
        setExamState(null);
        await removeFile('exam.json');
      }
    },
    [decks, exam],
  );

  const setExam = useCallback((s: ExamSession | null) => {
    setExamState(s);
    void (s ? writeJson('exam.json', s) : removeFile('exam.json'));
  }, []);

  const restore = useCallback(async (b: Backup) => {
    for (const d of b.decks) {
      await writeJson(deckPath(d.deck.id), d);
      await writeJson(progressPath(d.deck.id), keepProgress((b.progress[d.deck.id] as Progress) ?? emptyProgress(), d));
    }
    await saveIndex(b.decks);
    setDecks(b.decks);
    setProgressMap(Object.fromEntries(b.decks.map((d) => [d.deck.id, keepProgress((b.progress[d.deck.id] as Progress) ?? emptyProgress(), d)])));
  }, []);

  const wipe = useCallback(async () => {
    for (const d of decks) {
      await removeFile(deckPath(d.deck.id));
      await removeFile(progressPath(d.deck.id));
    }
    await removeFile('exam.json');
    await saveIndex([]);
    setDecks([]);
    setProgressMap({});
    setExamState(null);
  }, [decks]);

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
    }),
    [ready, decks, progress, setProgress, importDeck, removeDeck, exam, setExam, restore, wipe],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
