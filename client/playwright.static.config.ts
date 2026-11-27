// Проверка сборки без сервера: npm run build:static && npx playwright test -c playwright.static.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testIgnore: ['cloud.spec.ts'],
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4174', locale: 'ru-RU' },
  webServer: { command: 'npx vite preview --outDir dist-static --port 4174 --strictPort', port: 4174, reuseExistingServer: false },
  projects: [{ name: 'static', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, locale: 'ru-RU' } }],
});
