import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Пишет dist/precache.json — список всех файлов сборки для service worker */
function precacheList(): Plugin {
  return {
    name: 'kidcode-precache',
    apply: 'build',
    writeBundle(opts) {
      const dir = opts.dir!;
      const files: string[] = [];
      const walk = (d: string) => {
        for (const f of readdirSync(d)) {
          const p = join(d, f);
          if (statSync(p).isDirectory()) walk(p);
          else files.push('/' + p.slice(dir.length + 1).split('\\').join('/'));
        }
      };
      walk(dir);
      const list = files.filter((f) => !/(sw\.js|precache\.json|\.htaccess)$/.test(f) && !f.endsWith('.map'));
      writeFileSync(join(dir, 'precache.json'), JSON.stringify(list));
    },
  };
}

// В разработке запросы /api проксируются на PHP: KIDCODE_API=http://127.0.0.1:8080 (см. server/README)
const apiProxy = {
  '/api': {
    target: process.env.KIDCODE_API ?? 'http://127.0.0.1:8080',
    changeOrigin: true,
    rewrite: (p: string) => (process.env.KIDCODE_API_PREFIX ?? '') + p,
  },
};

export default defineConfig({
  plugins: [react(), precacheList()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 600,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
