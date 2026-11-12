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

test('8–9. QR-ссылка учителя: копия проекта и задание «Повтори» с образцом', async ({ page, browser }) => {
  const nick = 'teach' + Date.now().toString().slice(-8);
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
  // Учитель открывает заготовку «Мультик про кота» и сохраняет в облако
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  await page.getByRole('button', { name: 'Новый проект' }).click();
  await page.locator('.tpl-card', { hasText: 'Мультик про кота' }).click();
  await page.getByRole('button', { name: 'Сохранить' }).first().click();
  await page.getByRole('button', { name: 'Сохранить в облако' }).click();
  await page.locator('.auth input').fill(nick);
  for (const d of '135790') await page.locator('.numpad-keys button', { hasText: d }).click();
  await page.locator('.modal .btn.primary').click();
  await expect(page.locator('.toast')).toHaveText('Проект сохранён в облако');

  await page.getByRole('button', { name: 'Открыть' }).first().click();
  await page.getByRole('button', { name: 'Открыть из облака' }).click();
  await page.getByRole('button', { name: 'Поделиться: QR-код' }).click();
  await expect(page.locator('.qr')).toBeVisible();
  const copyLink = await page.locator('.share-link input').inputValue();
  expect(copyLink).toMatch(/\?share=[a-f0-9]{32}$/);
  await page.getByRole('button', { name: 'Задание «Повтори»' }).click();
  const repeatLink = await page.locator('.share-link input').inputValue();
  expect(repeatLink).toMatch(/&mode=repeat$/);
  await page.screenshot({ path: 'e2e/out/share.png' });

  // Ученик сканирует «копию»: все блоки на месте
  const s1 = await (await browser.newContext({ locale: 'ru-RU', viewport: { width: 1280, height: 720 } })).newPage();
  await s1.goto(copyLink);
  await expect(s1.locator('.toast')).toHaveText('Открыта копия проекта учителя');
  await expect(s1.locator('.script')).toHaveCount(1);
  expect(new URL(s1.url()).search).toBe('');

  // Ученик сканирует «Повтори»: персонажи без блоков, образец играет
  const s2 = await (await browser.newContext({ locale: 'ru-RU', viewport: { width: 1280, height: 720 } })).newPage();
  await s2.goto(repeatLink);
  await expect(s2.locator('.sample-canvas')).toBeVisible();
  await s2.waitForTimeout(1200);
  await s2.screenshot({ path: 'e2e/out/repeat-sample.png' });
  await s2.getByRole('button', { name: 'Закрыть' }).click();
  await expect(s2.locator('.char-card')).toHaveCount(2);
  await expect(s2.locator('.script')).toHaveCount(0);
  await expect(s2.getByRole('button', { name: 'Образец' })).toBeVisible();
  await s2.screenshot({ path: 'e2e/out/repeat-student.png' });

  // Учитель закрывает доступ — ссылка перестаёт работать
  await page.getByRole('button', { name: 'Закрыть доступ по ссылке' }).click();
  const s3 = await (await browser.newContext({ locale: 'ru-RU' })).newPage();
  await s3.goto(copyLink);
  await expect(s3.locator('.toast.error')).toContainText('Ссылка не работает');
});
