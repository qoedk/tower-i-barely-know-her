import { expect, test } from '@playwright/test';
import { advanceUntil, boot, call, state } from './helpers';

/** What the art review added: the live title diorama, map vignettes drawn from the real maps, and two flow fixes. */

test('the title shows a live diorama and the map draws every island from its own map', async ({ page }) => {
  const problems = await boot(page);
  await expect(page.getByTestId('title')).toBeVisible();
  // The stage canvas is handed to the diorama, and the drawn vignette steps aside for it.
  await expect(page.locator('#stage.diorama')).toBeAttached();
  await expect(page.locator('.title-art')).toHaveCount(0);
  await call(page, 'profile', 'Art', 0);
  await call(page, 'goto', 'map');
  await expect(page.locator('#stage.diorama')).toHaveCount(0);
  // The worlds that are built (decision 44: the further shores join one at a time; the rest are cards that say "soon").
  const built = '.island-card:not([data-state="soon"]) svg.island';
  const counts = await page.locator(built).evaluateAll((list) => list.map((svg) => svg.querySelectorAll('polygon').length));
  expect(counts.length).toBeGreaterThanOrEqual(7);
  for (const n of counts) expect(n, 'each card is a real island, not a stock shape').toBeGreaterThan(150);
  // No two islands share an outline.
  const boxes = await page.locator(built).evaluateAll((list) => list.map((svg) => svg.getAttribute('viewBox')));
  expect(new Set(boxes).size).toBe(counts.length);
  await expect(page.locator(`${built}.flat`)).toHaveCount(counts.length - 1);
  expect(problems).toEqual([]);
});

test('settings changed during a stage reach the view at once', async ({ page }) => {
  await boot(page);
  await call(page, 'start', 'greece', 'superEasy', 5);
  const read = (): Promise<{ damageNumbers: boolean; reducedMotion: boolean; theatre: string; colourBlind: boolean }> =>
    page.evaluate(() => {
      const s = (window as never as { __game: { game: { session: { view: { settings: Record<string, unknown> } } } } }).__game.game.session.view.settings;
      return { damageNumbers: !!s.damageNumbers, reducedMotion: !!s.reducedMotion, theatre: String(s.theatre), colourBlind: !!s.colourBlind };
    });
  const before = await read();
  await call(page, 'settings', { damageNumbers: !before.damageNumbers, reducedMotion: !before.reducedMotion, theatre: 'petals', colourBlind: !before.colourBlind });
  await expect.poll(read).toEqual({ damageNumbers: !before.damageNumbers, reducedMotion: !before.reducedMotion, theatre: 'petals', colourBlind: !before.colourBlind });
});

test('Play endless on a won run carries the same defence on into wave 11', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Endless', 0);
  await call(page, 'start', 'greece', 'superEasy', 7);
  expect(await call(page, 'place', 'archer', 8, 11)).toBe(true);
  await call(page, 'dev', 'jumpWave', 10);
  await call(page, 'play');
  for (let i = 0; i < 200 && (await state(page)).phase !== 'victory'; i++) {
    await call(page, 'advance', 120);
    await call(page, 'dev', 'killAll');
  }
  const won = await state(page);
  expect(won.phase).toBe('victory');
  await page.getByTestId('play-endless').click();
  await expect(page.getByTestId('results')).toHaveCount(0);
  const next = await state(page);
  expect(next.wave).toBe(11);
  expect(next.towers.map((t) => `${t.def}@${t.x},${t.z}`)).toEqual(won.towers.map((t) => `${t.def}@${t.x},${t.z}`));
  expect(next.coins).toBe(won.coins);
  expect(next.lives).toBe(won.lives);
  // And it really is endless: the next wave can be played and cleared without the stage ending.
  await call(page, 'play');
  await advanceUntil(page, (s) => s.wave >= 11 && s.phase === 'wave', 60 * 30);
  expect(problems).toEqual([]);
});
