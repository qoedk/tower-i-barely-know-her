import { expect, test, type Page } from '@playwright/test';
import { boot, call, state } from './helpers';

/** Click the centre of a tile through the real canvas. */
async function clickTile(page: Page, tile: { x: number; z: number }): Promise<void> {
  const p = await call<{ x: number; y: number }>(page, 'tileScreen', tile.x, tile.z);
  await page.mouse.click(p.x, p.y);
}

test('one click places once; a double click turns the switch to Many until the tower is put away', async ({ page }) => {
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  const slot = page.getByTestId('slot-archer');
  const mode = page.getByTestId('place-mode');
  await expect(mode).toHaveAttribute('aria-checked', 'false');
  await expect(mode).toHaveText('One');

  // A single click arms one placement and then lets go.
  await slot.click();
  await expect(slot).toHaveAttribute('aria-pressed', 'true');
  await expect(mode).toHaveAttribute('aria-checked', 'false');
  await page.waitForTimeout(500);
  await clickTile(page, (await call<{ x: number; z: number }[]>(page, 'freeTiles', 1))[0]!);
  await expect.poll(async () => (await state(page)).towers.length).toBe(1);
  await expect(slot).toHaveAttribute('aria-pressed', 'false');

  // A double click is the shortcut for Many: the switch says so, and each tile click places another.
  await slot.dblclick();
  await expect(mode).toHaveAttribute('aria-checked', 'true');
  await expect(mode).toHaveText('Many');
  await expect(mode).toHaveAccessibleName('Place towers: Many');
  for (let n = 2; n <= 4; n++) {
    await clickTile(page, (await call<{ x: number; z: number }[]>(page, 'freeTiles', 1))[0]!);
    await expect.poll(async () => (await state(page)).towers.length).toBe(n);
    await expect(slot).toHaveAttribute('aria-pressed', 'true');
  }

  // Escape puts it away, and a Many that only came from the double click goes with it.
  await page.keyboard.press('Escape');
  await expect(slot).toHaveAttribute('aria-pressed', 'false');
  await expect(mode).toHaveAttribute('aria-checked', 'false');

  // Shift-click keeps the tower in hand without touching the switch; a right-click puts it away.
  await slot.click();
  const p = await call<{ x: number; y: number }>(page, 'tileScreen', ...Object.values((await call<{ x: number; z: number }[]>(page, 'freeTiles', 1))[0]!));
  await page.keyboard.down('Shift');
  await page.mouse.click(p.x, p.y);
  await page.keyboard.up('Shift');
  await expect.poll(async () => (await state(page)).towers.length).toBe(5);
  await expect(slot).toHaveAttribute('aria-pressed', 'true');
  await expect(mode).toHaveAttribute('aria-checked', 'false');
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await expect(slot).toHaveAttribute('aria-pressed', 'false');
  expect(problems).toEqual([]);
});
