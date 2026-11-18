import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

// One bundle for both places: inside the APK (Capacitor's webDir, opened from the phone's own
// files) and on the web server (Vercel), where /api is the server's function.
export default defineConfig(({ mode }) => ({
  plugins: [react(), devApi(loadEnv(mode, process.cwd(), ''))],
  base: './',
  build: { outDir: 'dist', target: 'es2022', sourcemap: false },
  test: { include: ['src/**/*.test.ts', 'server/**/*.test.ts'] },
}));

// `pnpm dev` answers /api with the same handler as the server, on the Neon "dev" branch
// (DATABASE_URL and OWNER_PASSWORD_HASH in .env.local, which git never sees).
function devApi(env: Record<string, string>): Plugin {
  return {
    name: 'lernhof-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (!req.url?.startsWith('/api/')) return next();
        const { nodeHandler } = await server.ssrLoadModule('/server/node.ts');
        await nodeHandler(req, res, env);
      });
    },
  };
}
