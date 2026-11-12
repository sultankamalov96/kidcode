import { expect, test } from '@playwright/test';

// Нужен запущенный API: KIDCODE_API=http://127.0.0.1:8089 npx playwright test e2e/cloud.spec.ts
test.skip(!process.env.KIDCODE_API, 'нет сервера API');

test('проект сохраняется в облако и открывается по прозвищу и коду на другом устройстве', async ({ page, browser }) => {
  const nick = 'test' + Date.now().toString().slice(-8);
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click();
  await page.getByRole('button', { name: 'Добавить сцену' }).click();
  await page.getByRole('button', { name: 'Добавить сцену' }).click();

  await page.getByRole('button', { name: 'Сохранить' }).first().click();
  await page.getByRole('button', { name: 'Сохранить в облако' }).click();
  await expect(page.getByText('Запиши прозвище и код')).toBeVisible();
  await page.locator('.auth input').fill(nick);
  for (const d of '246813') await page.locator('.numpad-keys button', { hasText: d }).click();
  await page.locator('.modal .btn.primary').click();
  await expect(page.locator('.toast')).toHaveText('Проект сохранён в облако');

  // «Планшет»: новый контекст без локальных данных
  const ctx = await browser.newContext({ locale: 'ru-RU', viewport: { width: 1180, height: 820 }, hasTouch: true });
  const tab = await ctx.newPage();
  await tab.goto('/');
  await expect(tab.locator('.stage')).toBeVisible();
  await tab.getByRole('button', { name: 'Открыть' }).first().click();
  await tab.getByRole('button', { name: 'Открыть из облака' }).click();
  await tab.getByRole('button', { name: 'Войти' }).first().click();
  await tab.locator('.auth input').fill(nick);
  await tab.locator('.modal-head h2').click();
  for (const d of '246813') await tab.keyboard.press(d);
  await tab.keyboard.press('Enter');
  await expect(tab.locator('.cloud-card')).toHaveCount(1);
  await expect(tab.locator('.cloud-card img')).toBeVisible();
  await tab.locator('.cloud-open').click();
  await expect(tab.locator('.scene-card')).toHaveCount(3);
  await tab.locator('.scene-card').first().click();
  await expect(tab.locator('.script .block')).toHaveCount(1);
  await tab.screenshot({ path: 'e2e/out/tablet.png' });
  await ctx.close();
});
