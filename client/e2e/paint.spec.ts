import { expect, test } from '@playwright/test';

test('нарисовать персонажа: кисть, круг, выделение, отмена и сохранение', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
  await page.getByRole('button', { name: 'Добавить персонажа' }).click();
  await page.getByRole('button', { name: 'Нарисовать' }).click();
  await expect(page.locator('.paint')).toBeVisible();
  const c = (await page.locator('.paint-canvas canvas.over').boundingBox())!;
  const at = (fx: number, fy: number) => ({ x: c.x + c.width * fx, y: c.y + c.height * fy });

  await page.getByRole('button', { name: 'Круг' }).click();
  await page.getByRole('button', { name: 'Залитая' }).click();
  await page.locator('.paint-colors .swatch').nth(8).click();
  let p = at(0.3, 0.3); await page.mouse.move(p.x, p.y); await page.mouse.down();
  p = at(0.7, 0.7); await page.mouse.move(p.x, p.y, { steps: 5 }); await page.mouse.up();

  await page.getByRole('button', { name: 'Кисть' }).click();
  p = at(0.2, 0.8); await page.mouse.move(p.x, p.y); await page.mouse.down();
  p = at(0.8, 0.85); await page.mouse.move(p.x, p.y, { steps: 8 }); await page.mouse.up();

  // Выделить и сдвинуть кусок
  await page.getByRole('button', { name: 'Выделение' }).click();
  p = at(0.25, 0.25); await page.mouse.move(p.x, p.y); await page.mouse.down();
  p = at(0.5, 0.5); await page.mouse.move(p.x, p.y, { steps: 5 }); await page.mouse.up();
  p = at(0.4, 0.4); await page.mouse.move(p.x, p.y); await page.mouse.down();
  p = at(0.3, 0.45); await page.mouse.move(p.x, p.y, { steps: 5 }); await page.mouse.up();
  await page.screenshot({ path: 'e2e/out/paint.png' });

  // Отмена работает
  await page.locator('.paint').getByRole('button', { name: 'Отменить' }).click();
  await page.locator('.paint').getByRole('button', { name: 'Вернуть' }).click();

  await page.locator('.paint').getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.locator('.paint')).toHaveCount(0);
  await expect(page.locator('.char-card')).toHaveCount(2);
  const href = await page.locator('.sprite image').last().getAttribute('href');
  expect(href?.startsWith('data:image/png;base64,')).toBe(true);
});
