import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';

// Everything lives in files in the app's own data folder (Capacitor Filesystem, Directory.Data):
// Capacitor's docs warn that the OS may clear localStorage and IndexedDB, files it does not.
// In a browser (development, tests) the same plugin keeps them in IndexedDB.
const dir = Directory.Data;
const ROOT = 'lernhof';

// One write at a time per file, so a quick second save never lands before the first.
const queues = new Map<string, Promise<void>>();

export async function readJson<T>(path: string): Promise<T | null> {
  for (const p of [path, `${path}.tmp`]) {
    try {
      const { data } = await Filesystem.readFile({ path: `${ROOT}/${p}`, directory: dir, encoding: Encoding.UTF8 });
      return JSON.parse(typeof data === 'string' ? data : await data.text()) as T;
    } catch {
      // Missing, or cut off by a crash: try the next copy.
    }
  }
  return null;
}

// Write to a temporary file, then put it in place: a phone that dies mid-write keeps the old
// file or the new one, never half of one.
export function writeJson(path: string, value: unknown): Promise<void> {
  const data = JSON.stringify(value);
  const run = async () => {
    const full = `${ROOT}/${path}`;
    await Filesystem.writeFile({ path: `${full}.tmp`, data, directory: dir, encoding: Encoding.UTF8, recursive: true });
    await Filesystem.deleteFile({ path: full, directory: dir }).catch(() => undefined);
    await Filesystem.rename({ from: `${full}.tmp`, to: full, directory: dir, toDirectory: dir });
  };
  const next = (queues.get(path) ?? Promise.resolve()).then(run, run);
  queues.set(path, next);
  return next;
}

export async function removeFile(path: string): Promise<void> {
  for (const p of [path, `${path}.tmp`])
    await Filesystem.deleteFile({ path: `${ROOT}/${p}`, directory: dir }).catch(() => undefined);
}
