import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import { Deck } from '../src/deck/schema';
import { canon, mergeProgress } from '../src/engine/sync';
import type { Progress } from '../src/engine/progress';
import { ProgressSchema } from '../src/store/backup';
import { isToken, newCode, newToken, normaliseCode, sha256, showCode, verifyPassword } from './auth';

// The whole API of Lernhof Study's server: one owner, their decks and each deck's progress.
// The web app signs in with the owner's password (a cookie); a phone pairs once with a code made
// on the web and then sends its own token. Every deck and progress is checked with the same
// schema as the app's import, because a request can come from anywhere.

export type Env = { DATABASE_URL?: string; OWNER_PASSWORD_HASH?: string };
type Sql = NeonQueryFunction<false, false>;
type Device = { id: string; kind: 'web' | 'phone' };

// The phone app's WebView origins (Capacitor on Android, and on iOS later). They get CORS
// without credentials: a phone proves itself with its bearer token, never with a cookie.
const APP_ORIGINS = ['https://localhost', 'capacitor://localhost'];
const COOKIE = '__Host-lhs';
// The owner signs in on the web once a year (2026-11-18: "it only runs on my devices, no logins"):
// the phone needs no account at all, and the password stays because the web is public.
const WEB_DAYS = 365;
const MAX_DECK_BYTES = 4_000_000; // a Vercel Function takes at most 4.5 MB per request
const MAX_DECKS = 200;
const MAX_TOTAL_BYTES = 400_000_000; // Neon's free plan holds 0.5 GB

class Fail extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly detail?: unknown,
  ) {
    super(code);
  }
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });

export async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const origin = req.headers.get('origin');
  const cors: Record<string, string> =
    origin && APP_ORIGINS.includes(origin)
      ? {
          'access-control-allow-origin': origin,
          'access-control-allow-headers': 'authorization, content-type',
          'access-control-allow-methods': 'GET, POST, PUT, DELETE',
          'access-control-max-age': '600',
          vary: 'origin',
        }
      : {};
  if (req.method === 'OPTIONS') return new Response(null, { status: cors['access-control-allow-origin'] ? 204 : 403, headers: cors });
  // Vercel's route sends /api/<path> to the one function; the path may come as ?__path=.
  const sub = url.searchParams.get('__path');
  const path = (sub !== null ? `/api/${sub}` : url.pathname).replace(/\/+$/, '');
  let res: Response;
  try {
    res = await route(req, url, path, env);
  } catch (e) {
    if (e instanceof Fail) res = json(e.status, { error: e.code, ...(e.detail ? { detail: e.detail } : {}) });
    else {
      console.error(e);
      res = json(500, { error: 'server' });
    }
  }
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}

async function route(req: Request, url: URL, path: string, env: Env): Promise<Response> {
  if (path === '/api/health') return json(200, { ok: true });
  if (!env.DATABASE_URL || !env.OWNER_PASSWORD_HASH) throw new Fail(503, 'not_configured');
  const sql = neon(env.DATABASE_URL);
  const is = (method: string, p: string) => req.method === method && path === p;
  const deckId = path.match(/^\/api\/(decks|progress)\/([a-z0-9][a-z0-9._-]{0,79})$/)?.[2];

  if (is('POST', '/api/auth/sign-in')) return signIn(req, sql, env.OWNER_PASSWORD_HASH);
  if (is('POST', '/api/pair/claim')) return claim(req, sql);

  const me = await who(req, url, sql);
  if (is('GET', '/api/me')) return json(200, me);
  if (is('POST', '/api/auth/sign-out')) {
    await sql`delete from devices where id = ${me.id}::uuid`;
    return json(200, { ok: true }, { 'set-cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0` });
  }

  if (is('POST', '/api/pair')) {
    webOnly(me);
    const [{ n }] = await sql`select count(*)::int as n from pair_codes where expires_at > now()`;
    if (n >= 5) throw new Fail(429, 'too_many_codes');
    const code = newCode();
    const [row] = await sql.transaction([
      sql`delete from pair_codes where expires_at <= now()`,
      sql`insert into pair_codes (code_hash, expires_at) values (decode(${sha256(code)}, 'hex'), now() + interval '10 minutes') returning expires_at`,
    ]).then((r) => r[1]);
    return json(200, { code: showCode(code), expiresAt: new Date(row.expires_at).getTime() });
  }
  if (is('GET', '/api/devices')) {
    webOnly(me);
    const rows = await sql`select id::text, kind, name, created_at, seen_at from devices
      where expires_at is null or expires_at > now() order by seen_at desc`;
    return json(200, {
      devices: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        name: r.name,
        createdAt: new Date(r.created_at).getTime(),
        seenAt: new Date(r.seen_at).getTime(),
        self: r.id === me.id,
      })),
    });
  }
  const removeDevice = path.match(/^\/api\/devices\/([0-9a-f-]{36}|self)$/)?.[1];
  if (req.method === 'DELETE' && removeDevice) {
    const id = removeDevice === 'self' ? me.id : removeDevice;
    if (me.kind !== 'web' && id !== me.id) throw new Fail(403, 'web_only');
    await sql`delete from devices where id = ${id}::uuid`;
    return json(200, { ok: true });
  }

  if (is('GET', '/api/decks')) {
    const rows = await sql`select d.id, d.version, d.title, d.rev, d.bytes, d.deleted_at is not null as deleted, p.rev as prev
      from decks d left join progress p on p.deck_id = d.id order by d.title`;
    return json(200, { decks: rows });
  }
  if (deckId && path.startsWith('/api/decks/')) {
    if (req.method === 'GET') {
      const [row] = await sql`select rev, body from decks where id = ${deckId} and deleted_at is null`;
      if (!row) throw new Fail(404, 'no_deck');
      return json(200, { rev: row.rev, deck: row.body });
    }
    if (req.method === 'PUT') return putDeck(req, sql, deckId);
    if (req.method === 'DELETE') {
      const [, done] = await sql.transaction([
        sql`delete from progress where deck_id = ${deckId}`,
        sql`update decks set body = null, bytes = 0, deleted_at = now(), updated_at = now(), rev = rev + 1
          where id = ${deckId} and deleted_at is null returning rev`,
      ]);
      return json(200, { rev: done[0]?.rev ?? null });
    }
  }
  if (deckId && path.startsWith('/api/progress/') && req.method === 'POST') return pushProgress(req, sql, deckId);
  throw new Fail(404, 'no_route');
}

// The device behind a request: a phone's bearer token or the web app's cookie. A cookie only
// counts on a change sent from this site itself (Origin), so another site cannot act for it.
async function who(req: Request, url: URL, sql: Sql): Promise<Device> {
  const auth = req.headers.get('authorization');
  const bearer = auth?.startsWith('Bearer ') ? auth.slice(7) : null;
  const cookie = bearer ? null : readCookie(req.headers.get('cookie'), COOKIE);
  const token = bearer ?? cookie;
  if (!token || !isToken(token)) throw new Fail(401, 'signed_out');
  const kind = bearer ? 'phone' : 'web';
  if (kind === 'web' && req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== url.host) throw new Fail(403, 'origin');
  }
  const [row] = await sql`update devices set seen_at = now()
    where token_hash = decode(${sha256(token)}, 'hex') and kind = ${kind} and (expires_at is null or expires_at > now())
    returning id::text, kind`;
  if (!row) throw new Fail(401, 'signed_out');
  return { id: row.id, kind: row.kind };
}

function webOnly(me: Device) {
  if (me.kind !== 'web') throw new Fail(403, 'web_only');
}

function readCookie(header: string | null, name: string): string | null {
  for (const part of header?.split(';') ?? []) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

// The client's address as Vercel's edge saw it (x-real-ip is set by Vercel, not by the client).
const clientIp = (req: Request) => req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';

// Failed sign-ins and pairing codes are counted per address and in total for 15 minutes.
async function limited(sql: Sql, keys: [string, number][]) {
  for (const [key, max] of keys) {
    const [{ n }] = await sql`select count(*)::int as n from hits where key = ${key} and at > now() - interval '15 minutes'`;
    if (n >= max) throw new Fail(429, 'too_many');
  }
}
const miss = (sql: Sql, keys: string[]) =>
  sql.transaction([sql`delete from hits where at < now() - interval '1 day'`, ...keys.map((k) => sql`insert into hits (key) values (${k})`)]);

async function body<T>(req: Request, max: number): Promise<{ raw: string; data: T }> {
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > max) throw new Fail(413, 'too_large');
  try {
    return { raw, data: JSON.parse(raw) as T };
  } catch {
    throw new Fail(400, 'not_json');
  }
}

async function signIn(req: Request, sql: Sql, hash: string) {
  const ip = clientIp(req);
  await limited(sql, [[`signin:${ip}`, 5], ['signin:*', 30]]);
  const { data } = await body<{ password?: unknown }>(req, 2000);
  const password = typeof data?.password === 'string' ? data.password.trim() : '';
  if (!(await verifyPassword(password, hash))) {
    await miss(sql, [`signin:${ip}`, 'signin:*']);
    throw new Fail(401, 'wrong_password');
  }
  const token = newToken();
  await sql`insert into devices (token_hash, kind, name, expires_at)
    values (decode(${sha256(token)}, 'hex'), 'web', ${browserName(req.headers.get('user-agent') ?? '')}, now() + make_interval(days => ${WEB_DAYS}))`;
  return json(200, { ok: true }, { 'set-cookie': `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${WEB_DAYS * 86400}` });
}

function browserName(ua: string) {
  const browser = ua.match(/Edg|Firefox|Chrome|Safari/)?.[0]?.replace('Edg', 'Edge') ?? 'Trình duyệt';
  const os = ua.match(/Android|iPhone|iPad|Windows|Mac OS|Linux/)?.[0]?.replace('Mac OS', 'macOS') ?? '';
  return `Web · ${browser}${os ? ` · ${os}` : ''}`;
}

async function claim(req: Request, sql: Sql) {
  const ip = clientIp(req);
  await limited(sql, [[`pair:${ip}`, 10], ['pair:*', 50]]);
  const { data } = await body<{ code?: unknown; name?: unknown }>(req, 2000);
  const code = normaliseCode(typeof data?.code === 'string' ? data.code : '');
  const used = code.length === 8 ? await sql`delete from pair_codes where code_hash = decode(${sha256(code)}, 'hex') and expires_at > now() returning 1` : [];
  if (!used.length) {
    await miss(sql, [`pair:${ip}`, 'pair:*']);
    throw new Fail(400, 'bad_code');
  }
  const name = (typeof data?.name === 'string' ? data.name : '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80) || 'Điện thoại';
  const token = newToken();
  await sql`insert into devices (token_hash, kind, name) values (decode(${sha256(token)}, 'hex'), 'phone', ${name})`;
  return json(200, { token });
}

async function putDeck(req: Request, sql: Sql, id: string) {
  const { raw, data } = await body<unknown>(req, MAX_DECK_BYTES);
  const r = Deck.safeParse(data);
  if (!r.success) throw new Fail(400, 'bad_deck', r.error.issues.slice(0, 20).map((i) => `${i.path.join('.')}: ${i.message}`));
  if (r.data.deck.id !== id) throw new Fail(400, 'id_mismatch');
  const bytes = new TextEncoder().encode(raw).length;
  const [{ n, total }] = await sql`select count(*) filter (where deleted_at is null and id <> ${id})::int as n,
    coalesce(sum(bytes) filter (where id <> ${id}), 0)::float8 as total from decks`;
  if (n >= MAX_DECKS) throw new Fail(409, 'too_many_decks');
  if (total + bytes > MAX_TOTAL_BYTES) throw new Fail(409, 'storage_full');
  const [row] = await sql`insert into decks (id, version, title, body, bytes)
    values (${id}, ${r.data.deck.version}, ${r.data.deck.title}, ${JSON.stringify(r.data)}::jsonb, ${bytes})
    on conflict (id) do update set version = excluded.version, title = excluded.title, body = excluded.body,
      bytes = excluded.bytes, updated_at = now(), deleted_at = null, rev = decks.rev + 1
    returning rev`;
  return json(200, { rev: row.rev });
}

// Progress is merged, never overwritten: read, merge, write only if nobody wrote in between
// (rev), else read again. Two phones syncing at once both keep what they answered.
async function pushProgress(req: Request, sql: Sql, id: string) {
  const { data } = await body<unknown>(req, MAX_DECK_BYTES);
  const r = ProgressSchema.safeParse(data);
  if (!r.success) throw new Fail(400, 'bad_progress');
  const incoming = r.data as Progress;
  const [deck] = await sql`select 1 from decks where id = ${id} and deleted_at is null`;
  if (!deck) throw new Fail(404, 'no_deck');
  for (let i = 0; i < 5; i++) {
    const [row] = await sql`select body, rev from progress where deck_id = ${id}`;
    const merged = row ? mergeProgress(row.body as Progress, incoming) : incoming;
    if (row && canon(merged) === canon(row.body)) return json(200, { rev: row.rev, progress: merged });
    const done = row
      ? await sql`update progress set body = ${JSON.stringify(merged)}::jsonb, rev = rev + 1, updated_at = now()
          where deck_id = ${id} and rev = ${row.rev} returning rev`
      : await sql`insert into progress (deck_id, body) values (${id}, ${JSON.stringify(merged)}::jsonb)
          on conflict (deck_id) do nothing returning rev`;
    if (done.length) return json(200, { rev: done[0].rev, progress: merged });
  }
  throw new Fail(409, 'busy');
}
