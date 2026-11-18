import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The app is a static bundle inside the APK (Capacitor's webDir): no server, no network.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist', target: 'es2022', sourcemap: false },
  test: { include: ['src/**/*.test.ts'] },
});
