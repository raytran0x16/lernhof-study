import type { IncomingMessage, ServerResponse } from 'node:http';
import { type Env, handle } from './api';

// Node's (req, res) around the Web Request → Response handler: Vercel's Node.js runtime calls it
// on the server, Vite's dev server calls it on this laptop.
const LIMIT = 4_500_000;

export async function nodeHandler(req: IncomingMessage, res: ServerResponse, env: Env) {
  const one = (h: string | string[] | undefined) => (Array.isArray(h) ? h[0] : h);
  const host = one(req.headers['x-forwarded-host']) ?? one(req.headers.host) ?? 'localhost';
  const proto = one(req.headers['x-forwarded-proto']) ?? 'http';
  const url = new URL(req.url ?? '/', `${proto}://${host}`);
  const chunks: Buffer[] = [];
  let size = 0;
  if (req.method !== 'GET' && req.method !== 'HEAD')
    for await (const c of req as AsyncIterable<Buffer>) {
      size += c.length;
      if (size > LIMIT) {
        res.writeHead(413, { 'content-type': 'application/json' }).end('{"error":"too_large"}');
        return;
      }
      chunks.push(c);
    }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const response = await handle(
    new Request(url, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }),
    env,
  );
  res.statusCode = response.status;
  response.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await response.arrayBuffer()));
}
