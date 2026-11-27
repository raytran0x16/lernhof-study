import { Capacitor } from '@capacitor/core';
import { type Key, tr } from '../i18n';

// The server's API as the app sees it. In the phone app every call goes to the server with the
// phone's own token; on the web the page and the API share one address, and the browser sends
// the owner's cookie.
export const SERVER = 'https://lernhof-study.vercel.app';
export const native = Capacitor.isNativePlatform();
const base = native ? SERVER : '';

export class Offline extends Error {}
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

let token: string | null = null;
export const setToken = (t: string | null) => {
  token = t;
};

async function call<T>(method: string, path: string, body?: unknown, timeout = 20_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res: Response;
  try {
    res = await fetch(base + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(native && token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      credentials: native ? 'omit' : 'same-origin',
      cache: 'no-store',
      signal: ctrl.signal,
    });
  } catch {
    throw new Offline();
  } finally {
    clearTimeout(timer);
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    // an empty or non-JSON answer (a proxy's error page): only the status counts
  }
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string } | null)?.error ?? 'http');
  return data as T;
}

export type ServerDeck = { id: string; version: string; title: string; rev: number; bytes: number; deleted: boolean; prev: number | null };
export type DeviceRow = { id: string; kind: 'web' | 'phone'; name: string; createdAt: number; seenAt: number; self: boolean };

export const api = {
  me: () => call<{ id: string; kind: 'web' | 'phone' }>('GET', '/api/me'),
  signIn: (password: string) => call<{ ok: true }>('POST', '/api/auth/sign-in', { password }),
  signOut: () => call<{ ok: true }>('POST', '/api/auth/sign-out', {}),
  pair: () => call<{ code: string; expiresAt: number }>('POST', '/api/pair', {}),
  claim: (code: string, name: string) => call<{ token: string }>('POST', '/api/pair/claim', { code, name }),
  devices: () => call<{ devices: DeviceRow[] }>('GET', '/api/devices'),
  removeDevice: (id: string) => call<{ ok: true }>('DELETE', `/api/devices/${id}`),
  decks: () => call<{ decks: ServerDeck[] }>('GET', '/api/decks'),
  deck: (id: string) => call<{ rev: number; deck: unknown }>('GET', `/api/decks/${id}`, undefined, 60_000),
  putDeck: (id: string, json: string) => call<{ rev: number }>('PUT', `/api/decks/${id}`, json, 60_000),
  deleteDeck: (id: string) => call<{ rev: number | null }>('DELETE', `/api/decks/${id}`),
  pushProgress: (id: string, p: unknown) => call<{ rev: number; progress: unknown }>('POST', `/api/progress/${id}`, p),
};
export type Remote = Pick<typeof api, 'decks' | 'deck' | 'putDeck' | 'deleteDeck' | 'pushProgress'>;

// What a person reads when a call fails.
const KNOWN = ['wrong_password', 'too_many', 'bad_code', 'signed_out', 'too_many_codes', 'storage_full', 'too_many_decks', 'not_configured'];
export function failText(e: unknown): string {
  if (e instanceof Offline) return tr('err.offline');
  if (e instanceof ApiError)
    return KNOWN.includes(e.code) ? tr(`err.${e.code}` as Key) : tr('err.server', { status: e.status, code: e.code });
  return tr('err.unknown');
}
