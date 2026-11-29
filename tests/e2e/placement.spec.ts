import { expect, test, type Page } from '@playwright/test';
import { boot, call, state } from './helpers';

/** Click the centre of a tile through the real canvas. */
async function clickTile(page: Page, tile: { x: number; z: number }): Promise<void> {
  const p = await call<{ x: number; y: number }>(page, 'tileScreen', tile.x, tile.z);
  await page.mouse.click(p.x, p.y);
}

test('one click places once; a double click locks the tower in until cancelled', async ({ page }) => {
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  const slot = page.getByTestId('slot-archer');

  // A single click arms one placement and then lets go.
  await slot.click();
  await expect(slot).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('slot-held')).toHaveCount(0);
  await page.waitForTimeout(500);
  await clickTile(page, (await call<{ x: number; z: number }[]>(page, 'freeTiles', 1))[0]!);
  await expect.poll(async () => (await state(page)).towers.length).toBe(1);
  await expect(slot).toHaveAttribute('aria-pressed', 'false');

  // A double click locks it in: each tile click places another.
  await slot.dblclick();
  await expect(page.getByTestId('slot-held')).toBeVisible();
  for (let n = 2; n <= 4; n++) {
    await clickTile(page, (await call<{ x: number; z: number }[]>(page, 'freeTiles', 1))[0]!);
    await expect.poll(async () => (await state(page)).towers.length).toBe(n);
    await expect(slot).toHaveAttribute('aria-pressed', 'true');
  }

  // Escape puts it away.
  await page.keyboard.press('Escape');
  await expect(slot).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('slot-held')).toHaveCount(0);
  expect(problems).toEqual([]);
});
