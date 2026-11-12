import { expect, test, type Page } from '@playwright/test';

async function fresh(page: Page) {
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
  // Если осталось автосохранение — начинаем новый
  const restoreNew = page.getByRole('button', { name: /Начать новый|Жаңысын|Start new/ });
  if (await restoreNew.isVisible().catch(() => false)) await restoreNew.click();
}

async function dragTo(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 10, from.y + 10, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
}

test('редактор помещается в 1280×720 без прокрутки', async ({ page }) => {
  await fresh(page);
  const scroll = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
  expect(scroll.w).toBeLessThanOrEqual(1280);
  expect(scroll.h).toBeLessThanOrEqual(720);
  await page.screenshot({ path: 'e2e/out/editor.png' });
});

test('скрипт из 3 блоков собирается перетаскиванием и запускается флагом', async ({ page }) => {
  await fresh(page);
  const ws = page.locator('.ws-content');
  const box = (await ws.boundingBox())!;
  // Флаг из категории «События»
  const flag = page.locator('.pal-block').first();
  const fb = (await flag.boundingBox())!;
  await dragTo(page, { x: fb.x + 20, y: fb.y + 20 }, { x: box.x + 60, y: box.y + 60 });
  await expect(page.locator('.script')).toHaveCount(1);
  // «Движение» → «Вправо», ставим вплотную справа — должно состыковаться
  await page.locator('.cat').nth(1).click();
  const right = page.locator('.pal-block').first();
  const rb = (await right.boundingBox())!;
  const sb = (await page.locator('.script').first().boundingBox())!;
  await dragTo(page, { x: rb.x + 20, y: rb.y + 20 }, { x: sb.x + 64 + 20 + 6, y: box.y + 60 + 8 });
  await expect(page.locator('.script')).toHaveCount(1);
  await expect(page.locator('.script .block')).toHaveCount(2);
  // Клик по блоку палитры добавляет в конец последнего скрипта
  await page.locator('.pal-block').nth(2).click(); // «Вверх»
  await expect(page.locator('.script .block')).toHaveCount(3);
  await page.screenshot({ path: 'e2e/out/script.png' });

  const cat = page.locator('.sprite').first();
  const before = await cat.getAttribute('transform');
  await page.getByRole('button', { name: 'Старт', exact: true }).click();
  await page.waitForTimeout(150);
  await expect(page.locator('.script .block.active')).toHaveCount(1);
  await page.waitForTimeout(800);
  expect(await cat.getAttribute('transform')).not.toBe(before);
});

test('блок удаляется перетаскиванием на палитру, отмена возвращает его', async ({ page }) => {
  await fresh(page);
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click();
  await expect(page.locator('.script .block')).toHaveCount(1);
  const b = (await page.locator('.script .block').first().boundingBox())!;
  const pal = (await page.locator('.palette').boundingBox())!;
  await dragTo(page, { x: b.x + 30, y: b.y + 20 }, { x: pal.x + pal.width - 100, y: pal.y + 30 });
  await expect(page.locator('.script')).toHaveCount(0);
  await page.getByRole('button', { name: 'Отменить' }).click();
  await expect(page.locator('.script .block')).toHaveCount(1);
});

test('экранная цифровая клавиатура меняет число в блоке', async ({ page }) => {
  await fresh(page);
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click();
  await page.locator('.script .pill').first().click();
  await expect(page.locator('.numpad')).toBeVisible();
  await page.locator('.numpad-keys button', { hasText: '5' }).click();
  await page.locator('.numpad-keys button.ok').click();
  await expect(page.locator('.script .pill text').first()).toHaveText('5');
});

test('переключение языка меняет подписи, кыргызские буквы на месте', async ({ page }) => {
  await fresh(page);
  await page.locator('.lang select').first().selectOption('ky');
  await expect(page.getByRole('button', { name: 'Каарман кошуу' })).toBeVisible();
  await page.locator('.lang select').first().selectOption('en');
  await expect(page.getByRole('button', { name: 'Add a character' })).toBeVisible();
  await page.locator('.lang select').first().selectOption('ru');
});

test('галерея персонажей: поиск на любом языке и добавление', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Добавить персонажа' }).click();
  expect(await page.locator('.gal-item:not(.special)').count()).toBeGreaterThanOrEqual(60);
  await page.getByPlaceholder('Поиск').fill('топоз');
  await expect(page.locator('.gal-item:not(.special)')).toHaveCount(1);
  await page.locator('.gal-item:not(.special)').first().click();
  await expect(page.locator('.char-card')).toHaveCount(2);
  await page.screenshot({ path: 'e2e/out/two-chars.png' });
});

test('повреждённый файл проекта не ломает редактор', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Открыть с компьютера' }).click();
  await (await chooser).setFiles({ name: 'bad.kidcode', mimeType: 'application/json', buffer: Buffer.from('{"format":"kidcode-project","version":1,"scenes":[{"characters":[{"image":{"type":"custom","data":"javascript:alert(1)"}}]}]}') });
  await expect(page.locator('.toast.error')).toBeVisible();
  await expect(page.locator('.char-card')).toHaveCount(1);
});

test('SVG со скриптом загружается как картинка и не исполняется', async ({ page }) => {
  await fresh(page);
  let alerted = false;
  page.on('dialog', async (d) => { alerted = true; await d.dismiss(); });
  await page.getByRole('button', { name: 'Добавить персонажа' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Загрузить своего' }).click();
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" onload="alert(1)"><script>alert(2)</script><circle cx="50" cy="50" r="40" fill="red"/></svg>';
  await (await chooser).setFiles({ name: 'evil.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
  await expect(page.locator('.char-card')).toHaveCount(2);
  const href = await page.locator('.sprite image').last().getAttribute('href');
  expect(href?.startsWith('data:image/png;base64,')).toBe(true);
  expect(alerted).toBe(false);
});

test('после перезагрузки редактор предлагает восстановить проект', async ({ page }) => {
  await fresh(page);
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click();
  await page.waitForTimeout(2600); // автосохранение через 2 с
  page.on('dialog', (d) => d.accept());
  await page.reload();
  await expect(page.getByRole('button', { name: 'Продолжить' })).toBeVisible();
  await page.getByRole('button', { name: 'Продолжить' }).click();
  await expect(page.locator('.script .block')).toHaveCount(1);
});

test('сохранение в файл и открытие без потерь', async ({ page }) => {
  await fresh(page);
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click();
  await page.getByRole('button', { name: 'Добавить сцену' }).click();
  await page.getByRole('button', { name: 'Сохранить' }).first().click();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Сохранить на компьютер' }).click();
  const file = await (await dl).path();
  expect((await dl).suggestedFilename()).toMatch(/\.kidcode$/);
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  await page.getByRole('button', { name: 'Новый проект' }).click();
  await page.locator('.tpl-card', { hasText: 'Пустой проект' }).click();
  await expect(page.locator('.scene-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Открыть с компьютера' }).click();
  await (await chooser).setFiles(file!);
  await expect(page.locator('.scene-card')).toHaveCount(2);
  await page.locator('.scene-card').first().click();
  await expect(page.locator('.script .block')).toHaveCount(1);
});

test('страницы справки и для родителей открываются', async ({ page }) => {
  await page.goto('/help');
  await expect(page.locator('.help-card')).toHaveCount(32);
  await page.screenshot({ path: 'e2e/out/help.png', fullPage: false });
  await page.goto('/privacy');
  await expect(page.locator('h1')).toHaveText('Родителям и учителям');
});

test('на экране уже 768 px показывается заглушка', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await page.goto('/');
  await expect(page.locator('.mobile-stub')).toBeVisible();
});
