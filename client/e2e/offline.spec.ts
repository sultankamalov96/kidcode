import { expect, test } from '@playwright/test';

// Офлайн-режим из ТЗ: после первой загрузки редактор открывается без интернета.
// Работает только на собранной версии (service worker регистрируется в production).
test('после первой загрузки редактор открывается без интернета', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
  const cached = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    for (let i = 0; i < 60; i++) {
      const keys = await caches.keys();
      if (keys.length && (await (await caches.open(keys[0])).keys()).length > 20) return true;
      await new Promise((r) => setTimeout(r, 250));
    }
    return false;
  });
  expect(cached).toBe(true);
  await page.reload();
  await expect(page.locator('.stage')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.stage')).toBeVisible();
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click();
  await expect(page.locator('.script .block')).toHaveCount(1);
  await context.setOffline(false);
});
