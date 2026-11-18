import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';

// Secrets of the one owner: a password (only its scrypt hash lives on the server, in the
// OWNER_PASSWORD_HASH environment variable) and random tokens of 256 bits, one per device,
// of which the database keeps only the SHA-256.

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const isToken = (s: string) => /^[A-Za-z0-9_-]{43}$/.test(s);

// "scrypt:N:r:p:salt:hash" (base64url): OWASP's scrypt settings (N=2^15, r=8, p=3) need more
// than Node's default 32 MiB, so maxmem is set.
export function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [alg, n, r, p, salt, hash] = stored.trim().split(':');
  if (alg !== 'scrypt' || !salt || !hash) return Promise.resolve(false);
  const want = Buffer.from(hash, 'base64url');
  return new Promise((done) =>
    scrypt(password, Buffer.from(salt, 'base64url'), want.length, { N: +n, r: +r, p: +p, maxmem: 128 * 1024 * 1024 }, (err, got) =>
      done(!err && got.length === want.length && timingSafeEqual(got, want)),
    ),
  );
}

// A pairing code is typed on a phone: 8 characters without 0/O/1/I/L, shown as ABCD-EFGH,
// valid 10 minutes and once. 31^8 ≈ 8.5·10^11 against 10 guesses per address per 15 minutes.
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from({ length: 8 }, () => CODE[randomInt(CODE.length)]).join('');
export const normaliseCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const showCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;
