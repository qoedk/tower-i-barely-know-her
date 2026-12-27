import { expect, test } from '@playwright/test';
import type { Game } from '../../src/app/game';
import { boot, call, state } from './helpers';

type TestWindow = Window & { __game: { game: Game } };

test('a curiosity cannot be seen, picked or collected before play or during pause', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile');
  await call(page, 'settings', { reducedMotion: true, muted: true });
  await call(page, 'start', 'greece', 'superEasy', 12);
  await expect(page.getByTestId('hud')).toBeVisible();
  const spot = () => call<{ x: number; y: number; visible: boolean }>(page, 'eggScreen', 0);
  const { x, y } = await spot();
  const hit = () => page.evaluate(([cx, cy]) =>
    (window as unknown as TestWindow).__game.game.session!.view.pickEgg(cx, cy), [x, y] as const);
  await call(page, 'hud', false);
  for (const phase of ['prepare', 'wave']) {
    await expect.poll(async () => (await state(page)).phase).toBe(phase);
    expect((await spot()).visible).toBe(false);
    expect(await hit()).toBe(-1);
    expect(await call(page, 'clickEgg', 0)).toBe(false);
    await page.mouse.click(x, y);
    expect((await state(page)).eggs[0]).toBe(false);
    if (phase === 'prepare') {
      await call(page, 'play');
      await call(page, 'play');
      await expect.poll(async () => (await spot()).visible).toBe(true);
      await call(page, 'pause', true);
    }
  }
  await call(page, 'pause', false);
  await expect.poll(hit).toBe(0);
  const pos = await spot();
  await page.mouse.click(pos.x, pos.y);
  await expect.poll(async () => (await state(page)).eggs[0]).toBe(true);
  expect(await hit()).toBe(-1);
  expect(problems).toEqual([]);
});

test('Restart chooses new places and Continue retains those choices', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile');
  await call(page, 'settings', { reducedMotion: true, muted: true });
  await call(page, 'start', 'greece', 'superEasy', 12);
  const [first, second] = await page.evaluate(() => {
    const game = (window as unknown as TestWindow).__game.game;
    const before = game.session!.sim.eggSpot;
    game.restart();
    game.saveNow();
    return [before, game.session!.sim.eggSpot] as const;
  });
  expect(second.every((n, i) => n !== first[i])).toBe(true);
  await expect(page).toHaveURL(/page=stage&map=greece/);
  await page.reload();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as TestWindow).__game.game.session!.sim.eggSpot)).toEqual(second);
  expect(problems).toEqual([]);
});
