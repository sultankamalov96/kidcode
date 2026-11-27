import { expect, test, type Page } from '@playwright/test';

async function fresh(page: Page) {
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
}

test('1. заготовки: «Игра с мячом» открывается с персонажами и надписью', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  await page.getByRole('button', { name: 'Новый проект' }).click();
  await expect(page.locator('.tpl-card')).toHaveCount(9);
  await page.screenshot({ path: 'e2e/out/templates.png' });
  await page.locator('.tpl-card', { hasText: 'Игра с мячом' }).click();
  await expect(page.locator('.char-card')).toHaveCount(2);
  await expect(page.locator('.stage-text')).toHaveText('Нажимай на мальчика!');
  await expect(page.locator('.script')).toHaveCount(2);
});

test('2. долгое нажатие на блок произносит его название и не добавляет блок', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__spoken = [];
    const fake = { speak: (u: any) => (window as any).__spoken.push(u.text), cancel() {}, getVoices: () => [] };
    Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
    (window as any).SpeechSynthesisUtterance = function (this: any, t: string) { this.text = t; };
  });
  await fresh(page);
  await page.locator('.cat').nth(1).click();
  const b = (await page.locator('.pal-block').first().boundingBox())!;
  await page.mouse.move(b.x + 30, b.y + 30);
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => (window as any).__spoken)).toEqual(['Вправо']);
  await expect(page.locator('.script')).toHaveCount(0);
});

test('3. у кота два кадра, блок «Следующий кадр» меняет рисунок на сцене', async ({ page }) => {
  await fresh(page);
  await page.locator('.char-card').first().click();
  await page.getByRole('button', { name: 'Редактировать' }).click();
  await expect(page.locator('.frame-item')).toHaveCount(2);
  await page.screenshot({ path: 'e2e/out/frames.png' });
  await page.getByRole('button', { name: 'Закрыть' }).click();
  await page.locator('.cat').nth(2).click();
  await page.locator('.pal-block[aria-label="Следующий кадр"]').click();
  const img = page.locator('.sprite image').first();
  const before = await img.getAttribute('href');
  await page.locator('.script').first().click();
  await expect.poll(() => img.getAttribute('href')).not.toBe(before);
});

test('4. новые блоки есть в палитре, «Перейти в клетку» выбирает клетку на сетке', async ({ page }) => {
  await fresh(page);
  await page.locator('.cat').nth(1).click();
  await expect(page.locator('.pal-block[aria-label="Случайный шаг"]')).toBeVisible();
  await page.locator('.pal-block[aria-label="Перейти в клетку"]').click();
  await page.locator('.script .pill').first().click();
  await expect(page.locator('.cell-picker .cell')).toHaveCount(300);
  await page.screenshot({ path: 'e2e/out/cell-picker.png' });
  await page.locator('.cell[aria-label="3, 2"]').click();
  await expect(page.locator('.script .pill text').first()).toHaveText('3·2');
  await page.locator('.cat').nth(4).click();
  await expect(page.locator('.pal-block[aria-label="Ждать касания"]')).toBeVisible();
});

test('5. штамп-орнамент ставится в графическом редакторе', async ({ page }) => {
  await fresh(page);
  await page.getByRole('button', { name: 'Добавить персонажа' }).click();
  await page.getByRole('button', { name: 'Нарисовать' }).click();
  await page.getByRole('button', { name: 'Штампы' }).click();
  await page.getByRole('button', { name: 'Кочкор мүйүз (бараний рог)' }).click();
  const c = (await page.locator('.paint-canvas canvas.over').boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
  await page.getByRole('button', { name: 'Тундук' }).click();
  await page.mouse.click(c.x + c.width / 4, c.y + c.height / 4);
  await page.screenshot({ path: 'e2e/out/stamps.png' });
  await page.locator('.paint').getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.locator('.char-card')).toHaveCount(2);
});

test('6. запись видео сохраняет файл', async ({ page }) => {
  await fresh(page);
  await page.locator('.cat').nth(1).click();
  await page.locator('.cat').nth(0).click();
  await page.locator('.pal-block').first().click();
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click();
  const rec = page.locator('.run-btn.rec');
  await rec.click();
  await expect(rec).toHaveClass(/on/);
  await page.waitForTimeout(1500);
  const dl = page.waitForEvent('download');
  await rec.click();
  const d = await dl;
  expect(d.suggestedFilename()).toMatch(/\.(webm|mp4)$/);
  const fs = await import('node:fs');
  expect(fs.statSync((await d.path())!).size).toBeGreaterThan(5000);
});

test('7. первый запуск своей программы — праздник, второй — без него', async ({ page }) => {
  await fresh(page);
  await page.locator('.pal-block').first().click(); // флаг
  await page.locator('.cat').nth(1).click();
  await page.locator('.pal-block').first().click(); // вправо
  await page.getByRole('button', { name: 'Старт', exact: true }).click();
  await expect(page.locator('.celebrate')).toBeVisible();
  await page.screenshot({ path: 'e2e/out/celebrate.png' });
  await expect(page.locator('.celebrate')).toHaveCount(0, { timeout: 5000 });
  await page.getByRole('button', { name: 'Старт', exact: true }).click();
  await page.waitForTimeout(300);
  await expect(page.locator('.celebrate')).toHaveCount(0);
});
