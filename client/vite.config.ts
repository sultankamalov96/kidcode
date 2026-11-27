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
      const list = files.filter((f) => !/(sw\.js|precache\.json|\.htaccess|_redirects|_headers)$/.test(f) && !f.endsWith('.map'));
      writeFileSync(join(dir, 'precache.json'), JSON.stringify(list));
      if (process.env.VITE_STATIC === '1') {
        // Netlify и Cloudflare Pages: адреса /help, /privacy отдают index.html; заголовки безопасности
        writeFileSync(join(dir, '_redirects'), '/*  /index.html  200\n');
        writeFileSync(join(dir, '_headers'), [
          '/*',
          "  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
          '  X-Content-Type-Options: nosniff',
          '  Referrer-Policy: strict-origin-when-cross-origin',
          '  Permissions-Policy: microphone=(self), camera=(), geolocation=()',
          '/sw.js',
          '  Cache-Control: no-cache',
          '/index.html',
          '  Cache-Control: no-cache',
          '/assets/*',
          '  Cache-Control: public, max-age=31536000, immutable',
          '',
        ].join('\n'));
      }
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
