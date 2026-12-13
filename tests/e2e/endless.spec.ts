// The way out of a long endless run (backlog, owner report 2 Dec): late in a run a tower is nearly always selected,
// and pausing then showed only the small pill with Resume on it, so there was no way to the map.
import { expect, test } from '@playwright/test';
import { boot, call, state } from './helpers';

test('well past wave 10 with a tower selected, pause still leads to the map', async ({ page }) => {
  const problems = await boot(page, '&dev=1');
  await call(page, 'profile', 'Far along', 0);
  await call(page, 'settings', { autoStart: false, reducedMotion: true });
  await call(page, 'start', 'greece', 'easy', 7, true);
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(1500);
  await call(page, 'dev', 'invulnerable');
  await call(page, 'dev', 'coins', 5000);
  // An Archer on a tile in open view, clear of the bars and of where the tower panel opens.
  const at = await page.evaluate(() => {
    const g = (window as never as { __game: { freeTiles(n: number): { x: number; z: number }[]; tileScreen(x: number, z: number): { x: number; y: number }; place(t: string, x: number, z: number): boolean } }).__game;
    const w = window.innerWidth, h = window.innerHeight;
    for (const tl of g.freeTiles(400)) {
      const p = g.tileScreen(tl.x, tl.z);
      if (p.x > 24 && p.x < w - 320 && p.y > h * 0.16 && p.y < h * 0.7 && document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS' && g.place('archer', tl.x, tl.z)) return p;
    }
    return null;
  });
  expect(at).not.toBeNull();
  await call(page, 'dev', 'jumpWave', 24);
  await call(page, 'play');
  await call(page, 'advance', 600);
  expect((await state(page)).wave).toBe(24);
  await expect(page.getByTestId('wave')).toHaveText('Wave 24');

  // The tower is picked out on the board, as a player upgrading it would have it.
  await page.mouse.click(at!.x, at!.y);
  await expect(page.getByTestId('tower-panel')).toBeVisible();

  // Paused with it in hand, the stage stays in view under the pill, and the pill opens the full menu.
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause-pill')).toBeVisible();
  await expect(page.getByTestId('quit')).toHaveCount(0);
  await page.getByTestId('pause-menu-open').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  expect((await state(page) as unknown as { paused: boolean }).paused).toBe(true);
  await page.getByTestId('quit').click();
  await expect(page.getByTestId('world-greece')).toBeVisible({ timeout: 20_000 });
  expect(problems).toEqual([]);
});
