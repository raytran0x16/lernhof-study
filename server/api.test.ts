import { readFileSync } from 'node:fs';
import { neon } from '@neondatabase/serverless';
import { beforeAll, describe, expect, it } from 'vitest';
import sample from '../samples/sap-mm-demo.deck.json';
import { type Env, handle } from './api';

// The server against a real database: Neon's "dev" branch (TEST_DATABASE_URL in .env.local),
// emptied first. Skipped where that file is missing.
const env: Env & { TEST_DATABASE_URL?: string } = {};
try {
  for (const line of readFileSync('.env.local', 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) (env as Record<string, string>)[m[1]] = m[2];
  }
} catch {
  // no .env.local: the suite is skipped
}
const password = (() => {
  try {
    return readFileSync(`${process.env.HOME}/.config/lernhof-study/owner-password.txt`, 'utf8').trim();
  } catch {
    return '';
  }
})();
const ready = Boolean(env.TEST_DATABASE_URL && env.OWNER_PASSWORD_HASH && password);
const db = { DATABASE_URL: env.TEST_DATABASE_URL, OWNER_PASSWORD_HASH: env.OWNER_PASSWORD_HASH };
const SITE = 'http://study.test';
const ip = `10.0.0.${Math.floor(Math.random() * 250)}`;

type Opts = { body?: unknown; cookie?: string; token?: string; origin?: string | null; method?: string };
async function call(method: string, path: string, o: Opts = {}) {
  const headers: Record<string, string> = { 'x-real-ip': ip };
  if (o.body !== undefined) headers['content-type'] = 'application/json';
  if (o.cookie) headers.cookie = o.cookie;
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  if (o.origin !== null) headers.origin = o.origin ?? SITE;
  const res = await handle(
    new Request(SITE + path, { method, headers, body: o.body === undefined ? undefined : typeof o.body === 'string' ? o.body : JSON.stringify(o.body) }),
    db,
  );
  const text = await res.text();
  return { status: res.status, headers: res.headers, data: text ? JSON.parse(text) : null };
}

describe.skipIf(!ready)('server (Neon dev branch)', () => {
  let cookie = '';
  let token = '';

  beforeAll(async () => {
    const sql = neon(env.TEST_DATABASE_URL!);
    await sql.transaction([sql`delete from progress`, sql`delete from decks`, sql`delete from devices`, sql`delete from pair_codes`, sql`delete from hits`]);
  });

  it('refuses a wrong password, signs the owner in with a strict cookie', async () => {
    expect((await call('POST', '/api/auth/sign-in', { body: { password: 'nope' } })).status).toBe(401);
    const r = await call('POST', '/api/auth/sign-in', { body: { password } });
    expect(r.status).toBe(200);
    const set = r.headers.get('set-cookie')!;
    expect(set).toMatch(/^__Host-lhs=[A-Za-z0-9_-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict/);
    cookie = set.split(';')[0];
    expect((await call('GET', '/api/me', { cookie })).data.kind).toBe('web');
  });

  it('takes a cookie change only from this site', async () => {
    expect((await call('POST', '/api/pair', { cookie, body: {}, origin: 'https://evil.test' })).status).toBe(403);
    expect((await call('POST', '/api/pair', { cookie, body: {}, origin: null })).status).toBe(403);
    expect((await call('GET', '/api/decks')).status).toBe(401);
  });

  it('pairs a phone once with a code made on the web', async () => {
    const { data } = await call('POST', '/api/pair', { cookie, body: {} });
    expect(data.code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    expect((await call('POST', '/api/pair/claim', { body: { code: 'AAAA-AAAA' }, origin: 'https://localhost' })).status).toBe(400);
    const r = await call('POST', '/api/pair/claim', { body: { code: data.code.toLowerCase(), name: 'Pixel' }, origin: 'https://localhost' });
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('https://localhost');
    token = r.data.token;
    expect((await call('POST', '/api/pair/claim', { body: { code: data.code } })).status).toBe(400); // used once
    expect((await call('GET', '/api/me', { token })).data.kind).toBe('phone');
    expect((await call('POST', '/api/pair', { token, body: {} })).status).toBe(403); // a phone cannot make codes
  });

  it('answers the app’s CORS preflight and nobody else’s', async () => {
    const ok = await handle(new Request(`${SITE}/api/decks`, { method: 'OPTIONS', headers: { origin: 'https://localhost' } }), db);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('access-control-allow-headers')).toContain('authorization');
    const no = await handle(new Request(`${SITE}/api/decks`, { method: 'OPTIONS', headers: { origin: 'https://evil.test' } }), db);
    expect(no.status).toBe(403);
  });

  it('keeps decks checked like an import, and tells every device their revision', async () => {
    const bad = await call('PUT', '/api/decks/sap-mm-demo', { cookie, body: { ...sample, extra: 1 } });
    expect(bad.status).toBe(400);
    expect(bad.data.error).toBe('bad_deck');
    expect((await call('PUT', '/api/decks/other-id', { cookie, body: sample })).data.error).toBe('id_mismatch');
    expect((await call('PUT', '/api/decks/sap-mm-demo', { cookie, body: sample })).data.rev).toBe(1);
    const list = await call('GET', '/api/decks', { token });
    expect(list.data.decks).toEqual([
      expect.objectContaining({ id: 'sap-mm-demo', version: sample.deck.version, rev: 1, deleted: false, prev: null }),
    ]);
    const one = await call('GET', '/api/decks/sap-mm-demo', { token });
    expect(one.data.deck.questions).toHaveLength(sample.questions.length);
  });

  it('merges two devices’ progress instead of overwriting it', async () => {
    const q = (at: number, last: 0 | 1, extra = {}) => ({ n: 1, ok: last, last, streak: last, at, ...extra });
    const phone = { v: 1, q: { 'org-001': q(100, 1), 'org-002': q(300, 0) }, exams: [] };
    const web = { v: 1, q: { 'org-002': q(200, 1), 'org-003': q(50, 1, { mark: true, mt: 50 }) }, exams: [] };
    expect((await call('POST', '/api/progress/sap-mm-demo', { token, body: phone })).data.rev).toBe(1);
    const r = await call('POST', '/api/progress/sap-mm-demo', { cookie, body: web });
    expect(r.data.rev).toBe(2);
    expect(Object.keys(r.data.progress.q).sort()).toEqual(['org-001', 'org-002', 'org-003']);
    expect(r.data.progress.q['org-002'].at).toBe(300); // the later answer wins
    expect(r.data.progress.q['org-003'].mark).toBe(true);
    // Sending what the server has already changes nothing.
    expect((await call('POST', '/api/progress/sap-mm-demo', { token, body: r.data.progress })).data.rev).toBe(2);
    expect((await call('POST', '/api/progress/sap-mm-demo', { token, body: { v: 1, q: {}, exams: [], x: 1 } })).status).toBe(400);
  });

  it('deletes a deck everywhere with a tombstone, and a new upload brings it back', async () => {
    const del = await call('DELETE', '/api/decks/sap-mm-demo', { cookie });
    expect(del.data.rev).toBe(2);
    expect((await call('GET', '/api/decks', { token })).data.decks[0]).toMatchObject({ deleted: true, prev: null });
    expect((await call('GET', '/api/decks/sap-mm-demo', { token })).status).toBe(404);
    expect((await call('POST', '/api/progress/sap-mm-demo', { token, body: { v: 1, q: {}, exams: [] } })).status).toBe(404);
    expect((await call('PUT', '/api/decks/sap-mm-demo', { token, body: sample })).data.rev).toBe(3);
  });

  it('lists devices for the web only, and a removed phone is signed out', async () => {
    expect((await call('GET', '/api/devices', { token })).status).toBe(403);
    const { data } = await call('GET', '/api/devices', { cookie });
    const phone = data.devices.find((d: { kind: string }) => d.kind === 'phone');
    expect(phone.name).toBe('Pixel');
    expect((await call('DELETE', `/api/devices/${phone.id}`, { cookie })).status).toBe(200);
    expect((await call('GET', '/api/decks', { token })).status).toBe(401);
  });

  it('signs the web out', async () => {
    expect((await call('POST', '/api/auth/sign-out', { cookie, body: {} })).status).toBe(200);
    expect((await call('GET', '/api/me', { cookie })).status).toBe(401);
  });
});
