import { expect, test } from '@playwright/test';

// Только для сборки без сервера (порт 4174)
test.skip(({ baseURL }) => !baseURL?.includes('4174'), 'проверка статической сборки');

test('без сервера: облако, видеоуроки и обратная связь скрыты, к API запросов нет', async ({ page }) => {
  const api: string[] = [];
  page.on('request', (r) => r.url().includes('/api/') && api.push(r.url()));
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Видеоуроки' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Обратная связь' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Сохранить' }).first().click();
  await expect(page.getByRole('button', { name: 'Сохранить на компьютер' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Сохранить в облако' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Закрыть' }).click();
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  await expect(page.getByRole('button', { name: 'Открыть из облака' })).toHaveCount(0);
  expect(api).toEqual([]);
});
