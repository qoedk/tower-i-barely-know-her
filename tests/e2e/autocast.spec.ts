import { expect, test, type Page } from '@playwright/test';
import { boot, call, state, reopen } from './helpers';

// Auto-cast through the real interface (decision 34). The owner's report came from a phone, where the switch sat
// on the last row of a short tower panel, out of sight, and was off unless found; so this runs at phone size.
test.use({ viewport: { width: 390, height: 844 } });

interface TowerBits { id: number; autoCast: boolean; powerCd: number; power: string | null; storm: number }
const towers = (page: Page): Promise<TowerBits[]> =>
  page.evaluate(() =>
    (window as never as { __game: { sim: { towers: { id: number; autoCast: boolean; powerCd: number; power: string | null; s: Record<string, number> }[] } } }).__game.sim.towers
      .map((t) => ({ id: t.id, autoCast: t.autoCast, powerCd: t.powerCd, power: t.power, storm: t.s.stormUntil ?? 0 })));
const select = (page: Page, id: number): Promise<void> =>
  page.evaluate((i) => (window as never as { __game: { game: { session: { select(n: number): void } } } }).__game.game.session.select(i), id);
/** A purse and a later wave to play: neither is what is being tested. */
const prepare = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const s = (window as never as { __game: { sim: { coins: number; invulnerable: boolean; devEnabled: boolean } } }).__game.sim;
    s.coins = 20000;
    s.invulnerable = true;
    s.devEnabled = true;
  });

/** Raise the selected tower to tier 4 and take its ACTIVE power, all with the panel's own buttons. */
async function takeActive(page: Page): Promise<void> {
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByTestId('upgrade').click();
  await page.getByTestId('open-fork').click();
  await expect(page.getByTestId('fork')).toBeVisible();
}

test('an ACTIVE power chosen on a phone fires by itself in the next wave, and the switch beside Unleash turns that off', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Tester');
  await call(page, 'start', 'greece', 'medium', 3);
  await expect(page.getByTestId('prepare-banner')).toBeVisible();
  await prepare(page);
  expect(await call(page, 'place', 'archer', 8, 11)).toBe(true);
  const id = (await state(page)).towers[0]!.id;
  await select(page, id);
  await takeActive(page);
  // The fork says what will happen before the player commits.
  await expect(page.getByTestId('fork-auto')).toContainText('Auto: on');
  await page.getByTestId('choose-active').click();
  await expect(page.getByTestId('fork')).toHaveCount(0);

  // The switch is on, says so in words, and is in view without scrolling the panel.
  const sw = page.getByTestId('auto-cast');
  await expect(sw).toBeVisible();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(sw).toHaveText('Auto: on');
  const panel = (await page.getByTestId('tower-panel').boundingBox())!, box = (await sw.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(panel.y);
  expect(box.y + box.height).toBeLessThanOrEqual(panel.y + panel.height);
  expect(box.height, 'a finger-sized target').toBeGreaterThanOrEqual(40);
  expect(await page.getByTestId('tower-panel').evaluate((el) => el.scrollTop)).toBe(0);
  expect((await towers(page))[0]).toMatchObject({ power: 'active', autoCast: true, powerCd: 0 });

  // Nothing selected, nothing tapped: play a crowded wave and Arrowstorm comes down on its own.
  await page.getByTestId('close-panel').click();
  await call(page, 'dev', 'jumpWave', 6);
  await page.getByTestId('play').click();
  let fired = false;
  for (let t = 0; t < 60 * 90 && !fired; t += 120) {
    await call(page, 'advance', 120);
    const tw = (await towers(page))[0]!;
    fired = tw.powerCd > 0 && tw.storm > 0;
  }
  expect(fired, 'the power was used and its arrows began to fall, with no tap').toBe(true);
  expect((await state(page)).wave).toBe(6);

  // Switched off on the tower, a recharged power waits for the player.
  await select(page, id);
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect(sw).toHaveText('Auto: off');
  await call(page, 'dev', 'recharge');
  await call(page, 'advance', 600);
  expect((await towers(page))[0]).toMatchObject({ autoCast: false, powerCd: 0 });
  await expect(page.getByTestId('unleash')).toBeEnabled();

  // The wave's opening autosave carries the switch as it was when Play was pressed: on.
  await reopen(page);
  await page.getByTestId('continue').click();
  await page.waitForFunction(() => (window as never as { __game: { state(): { phase: string | null } } }).__game.state().phase !== null);
  expect((await towers(page))[0]).toMatchObject({ power: 'active', autoCast: true });
  expect(problems).toEqual([]);
});

test('the setting: on for a new player, switched on once for an old save, and it sets the towers of the stage in hand', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Tester');
  await page.getByTestId('title-settings').click();
  await expect(page.getByTestId('set-auto-cast')).toHaveAttribute('aria-checked', 'true');

  // A settings file written by 1.2.1: no marker, auto-cast off because that was the default.
  await page.evaluate(() => {
    const file = JSON.parse(localStorage.getItem('tibkh:settings')!);
    delete file.autoCastRev;
    file.settings.autoCast = false;
    localStorage.setItem('tibkh:settings', JSON.stringify(file));
    localStorage.removeItem('tibkh:settings.bak');
  });
  await reopen(page);
  await page.waitForFunction(() => '__game' in window);
  await page.getByTestId('title-settings').click();
  await expect(page.getByTestId('set-auto-cast')).toHaveAttribute('aria-checked', 'true');
  // Off by the player's own hand stays off.
  await page.getByTestId('set-auto-cast').click();
  await expect(page.getByTestId('set-auto-cast')).toHaveAttribute('aria-checked', 'false');
  await reopen(page);
  await page.waitForFunction(() => '__game' in window);
  await page.getByTestId('title-settings').click();
  await expect(page.getByTestId('set-auto-cast')).toHaveAttribute('aria-checked', 'false');

  // With the setting off a new power waits for the player, and the fork says so.
  await call(page, 'start', 'greece', 'medium', 3);
  await expect(page.getByTestId('prepare-banner')).toBeVisible();
  await prepare(page);
  expect(await call(page, 'place', 'frost', 8, 11)).toBe(true);
  const id = (await state(page)).towers[0]!.id;
  await select(page, id);
  await takeActive(page);
  await expect(page.getByTestId('fork-auto')).toContainText('Auto: off');
  await page.getByTestId('choose-active').click();
  await expect(page.getByTestId('auto-cast')).toHaveAttribute('aria-checked', 'false');

  // Changing the setting from the pause menu switches the tower already standing.
  await page.getByTestId('close-panel').click();
  await page.getByTestId('pause').first().click();
  await page.getByTestId('open-settings').click();
  await page.getByTestId('set-auto-cast').click();
  await expect(page.getByTestId('set-auto-cast')).toHaveAttribute('aria-checked', 'true');
  expect((await towers(page))[0]).toMatchObject({ autoCast: true });
  await page.getByTestId('close-settings').click();
  expect(problems).toEqual([]);
});
