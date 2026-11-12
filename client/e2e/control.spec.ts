import { expect, test } from '@playwright/test';

const project = {
  format: 'kidcode-project', version: 1, title: 'Контрольный', activeSceneId: 's1',
  scenes: [
    {
      id: 's1', background: { type: 'library', id: 'stadium' }, texts: [],
      characters: [
        { id: 'hero', name: 'Герой', image: { type: 'library', id: 'boy' }, start: { x: 4, y: 10, angle: 0, scale: 100, visible: true }, sounds: [],
          scripts: [
            { id: 'a', x: 20, y: 40, blocks: [{ type: 'START_TAP' }, { type: 'HOP', value: 6 }] },
            { id: 'b', x: 20, y: 140, blocks: [{ type: 'START_BUMP' }, { type: 'GO_SCENE', value: 2 }] },
            { id: 'c', x: 300, y: 60, blocks: [{ type: 'START_FLAG' }, { type: 'REPEAT', value: 2, children: [{ type: 'REPEAT', value: 3, children: [{ type: 'TURN_CW', value: 1 }] }, { type: 'SAY', value: 'Салам! Үй, көл, жаң' }] }, { type: 'END' }] },
          ] },
        { id: 'ball', name: 'Мяч', image: { type: 'library', id: 'ball' }, start: { x: 14, y: 10, angle: 0, scale: 40, visible: true }, sounds: [],
          scripts: [{ id: 'd', x: 20, y: 40, blocks: [{ type: 'START_FLAG' }, { type: 'MOVE_LEFT', value: 1 }, { type: 'FOREVER' }] }] },
      ],
    },
    { id: 's2', background: { type: 'library', id: 'space' }, texts: [{ id: 't', text: 'Бум! Ой, ңөү', x: 10, y: 4, size: 'large', color: '#ffffff' }], characters: [] },
  ],
};

test('контрольный проект: мяч в цикле, столкновение открывает вторую сцену с надписью', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.stage')).toBeVisible();
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Открыть с компьютера' }).click();
  await (await chooser).setFiles({ name: 'control.kidcode', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)) });
  await expect(page.locator('.char-card')).toHaveCount(2);
  await page.screenshot({ path: 'e2e/out/control-code.png' });

  await page.getByRole('button', { name: 'Старт', exact: true }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'e2e/out/control-run.png' });
  // Мяч катится 4 клетки в секунду: через ~2,5 с он у героя → сцена 2
  await expect(page.locator('.scene-card').nth(1)).toHaveClass(/on/, { timeout: 6000 });
  await expect(page.locator('.stage-text')).toHaveText('Бум! Ой, ңөү');
  await page.screenshot({ path: 'e2e/out/control-scene2.png' });
});

test('контрольный проект: прыжок по клику уводит от столкновения', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Открыть' }).first().click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Открыть с компьютера' }).click();
  await (await chooser).setFiles({ name: 'control.kidcode', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project)) });
  await expect(page.locator('.char-card')).toHaveCount(2);
  await page.getByRole('button', { name: 'Старт', exact: true }).click();
  const hero = page.locator('.sprite').first();
  // Прыгаем, когда мяч в двух клетках от героя: мяч стартует в 14, герой в 4, скорость 4 кл/с
  await page.waitForTimeout(1700);
  const hb = (await hero.boundingBox())!;
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.waitForTimeout(1500);
  await expect(page.locator('.scene-card').first()).toHaveClass(/on/);
});
