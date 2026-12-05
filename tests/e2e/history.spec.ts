import { expect, test } from '@playwright/test';
import { boot, call, state } from './helpers';

test('the address follows the screen and Back and Forward move between screens', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile');
  await page.getByTestId('title-play').click();
  await expect(page).toHaveURL(/page=profiles/);
  await call(page, 'goto', 'map');
  await expect(page).toHaveURL(/page=map/);
  await page.getByTestId('open-shop').click();
  await expect(page).toHaveURL(/page=shop/);
  await page.goBack();
  await expect(page.getByTestId('map')).toBeVisible();
  await page.goForward();
  await expect(page.getByTestId('shop')).toBeVisible();

  // The game's own Back steps back through history, so the browser's Back does not return to the shop.
  await page.getByTestId('back').click();
  await expect(page).toHaveURL(/page=map/);
  await page.goBack();
  await expect(page).toHaveURL(/page=profiles/);
  await expect(page.getByTestId('profiles')).toBeVisible();
  await page.goForward();

  await page.getByTestId('world-greece').click();
  await expect(page).toHaveURL(/page=briefing&map=greece/);
  await page.reload();
  await expect(page.getByTestId('briefing')).toBeVisible({ timeout: 60_000 });

  // Back out of a stage saves it; Forward continues it.
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/page=stage&map=greece/);
  await page.goBack();
  await expect(page.getByTestId('briefing')).toBeVisible();
  await page.goForward();
  await expect.poll(async () => (await state(page)).screen).toBe('stage');
  await page.reload();
  await expect(page.locator('html[data-booted="1"]')).toBeAttached({ timeout: 60_000 });
  await expect.poll(async () => (await state(page)).screen).toBe('stage');
  expect(problems).toEqual([]);
});
