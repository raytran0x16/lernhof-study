// Builds the deployment in Vercel's Build Output API v3 shape (.vercel/output), so the build
// decides exactly what is served: the web app as static files and one Node.js function for /api.
// https://vercel.com/docs/build-output-api/v3
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const out = '.vercel/output';
rmSync(out, { recursive: true, force: true });

await build({ logLevel: 'warn' }); // the app → dist/ (vite.config.ts)
cpSync('dist', `${out}/static`, { recursive: true });

const fn = `${out}/functions/api.func`;
await build({
  configFile: false,
  logLevel: 'warn',
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: 'server/vercel.ts',
    outDir: fn,
    emptyOutDir: true,
    target: 'node22',
    minify: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'index.mjs' } },
  },
});
writeFileSync(`${fn}/package.json`, JSON.stringify({ type: 'module' }));
writeFileSync(
  `${fn}/.vc-config.json`,
  JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 30 }),
);

const security = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};
mkdirSync(out, { recursive: true });
writeFileSync(
  `${out}/config.json`,
  JSON.stringify(
    {
      version: 3,
      routes: [
        { src: '/(.*)', headers: security, continue: true },
        { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
        { src: '/api/(.*)', dest: '/api?__path=$1' },
        { handle: 'filesystem' },
      ],
    },
    null,
    2,
  ),
);
console.log('Build output ready in', out);
