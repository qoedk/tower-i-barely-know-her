import { expect, test } from '@playwright/test';
import { advanceUntil, boot, call, state, reopen } from './helpers';

test('Greece: prepare, countdown, wave 1, autosave, reload and continue', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'start', 'greece', 'medium');
  await expect(page.getByTestId('prepare-banner')).toBeVisible();
  let s = await state(page);
  expect(s.phase).toBe('prepare');
  expect(s.enemies.length).toBe(0);
  expect(await call(page, 'place', 'archer', 8, 11)).toBe(true);
  expect(await call(page, 'place', 'archer', 9, 11)).toBe(true);
  expect(await call(page, 'place', 'frost', 9, 9), 'cannot afford a third tower on 300 coins').toBe(false);
  await page.getByTestId('play').click();
  await expect(page.getByTestId('countdown')).toBeVisible();
  s = await state(page);
  expect(s.phase).toBe('countdown');
  await call(page, 'advance', 180); // three of the five seconds; the live loop keeps ticking too
  expect((await state(page)).enemies.length).toBe(0);
  s = await advanceUntil(page, (x) => x.wave === 2);
  expect(await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('tibkh:profile')))), 'the run is autosaved into the profile').toContain('waveIndex');
  const before = { wave: s.wave, coins: s.coins, lives: s.lives, towers: s.towers.map((t) => `${t.def}@${t.x},${t.z}:${t.tier}`) };
  await reopen(page);
  await expect(page.getByTestId('continue')).toBeVisible();
  await page.getByTestId('continue').click();
  await page.waitForFunction(() => (window as never as { __game: { state(): { phase: string | null } } }).__game.state().phase !== null);
  s = await state(page);
  expect({ wave: s.wave, coins: s.coins, lives: s.lives, towers: s.towers.map((t) => `${t.def}@${t.x},${t.z}:${t.tier}`) }).toEqual(before);
  expect(problems).toEqual([]);
});

test('Greece on Super Easy can be won; losing shows the defeat card', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'start', 'greece', 'superEasy', 11);
  for (const [x, z] of [[8, 11], [9, 11], [12, 9], [14, 9], [10, 9], [11, 7], [14, 7], [12, 7]] as const) {
    await call(page, 'place', 'archer', x, z);
    const s = await state(page);
    const id = s.towers[s.towers.length - 1]!.id;
    for (let i = 0; i < 4; i++) await call(page, 'upgrade', id);
  }
  await call(page, 'play');
  await advanceUntil(page, (x) => x.phase === 'victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 10_000 });
  await call(page, 'start', 'greece', 'hard', 3);
  await call(page, 'play');
  await advanceUntil(page, (x) => x.phase === 'defeat');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '0', { timeout: 10_000 });
  expect(problems).toEqual([]);
});
