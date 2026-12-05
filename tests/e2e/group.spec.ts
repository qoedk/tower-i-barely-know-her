// Decision 35: Fastest targeting, Downgrade, many towers at once, the Marshal, buttons that stay put, and the Endless switch.
import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { boot, call, state, reopen } from './helpers';

type Point = { x: number; y: number };
type TowerState = { id: number; def: string; x: number; z: number; tier: number; power: string | null; targeting: string; autoCast: boolean };
type Box = { x: number; y: number; width: number; height: number };

/** Set SHOT_DIR to keep JPEG screenshots of the panels (looked at by whoever changes them). */
const SHOTS = process.env.SHOT_DIR;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.jpg`, type: 'jpeg', quality: 85 });
}

const towers = async (page: Page): Promise<TowerState[]> => (await state(page)).towers as unknown as TowerState[];
const coins = async (page: Page): Promise<number> => (await state(page)).coins;
const said = (page: Page): Locator => page.getByTestId('announcer');
const setCoins = (page: Page, n: number): Promise<void> =>
  page.evaluate((v) => {
    const g = (window as never as { __game: { sim: { coins: number }; advance(n: number): void } }).__game;
    g.sim.coins = v;
    g.advance(0);
  }, n);

/** Start Greece on Super Easy and build `defs` on tiles that nothing of the interface covers. Returns where each stands on screen. */
async function stage(page: Page, defs: string[]): Promise<{ problems: string[]; at: Point[] }> {
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(2400); // the island assembles
  const at = await page.evaluate((list) => {
    const g = (window as never as { __game: { freeTiles(n: number): { x: number; z: number }[]; tileScreen(x: number, z: number): Point; place(t: string, x: number, z: number): boolean; dev(a: string, n?: number): boolean } }).__game;
    g.dev('coins', 20000);
    const w = window.innerWidth, h = window.innerHeight, out: Point[] = [];
    const tiles = g.freeTiles(400).map((tl) => ({ tl, p: g.tileScreen(tl.x, tl.z) }));
    // A phone's sheet covers the lower island, so the towers go on its topmost tiles; a desktop keeps clear of
    // the bars below and of where the panel opens on the right.
    const ok = (p: Point): boolean => (w < 620 ? p.x > 24 && p.x < w - 24 : p.x > 24 && p.x < w - 320 && p.y > h * 0.16 && p.y < h * 0.7);
    if (w < 620) tiles.sort((a, b) => a.p.y - b.p.y || a.p.x - b.p.x);
    for (const { tl, p } of tiles) {
      if (out.length >= list.length) break;
      if (!ok(p) || document.elementFromPoint(p.x, p.y)?.tagName !== 'CANVAS') continue;
      if (g.place(list[out.length]!, tl.x, tl.z)) out.push(p);
    }
    return out;
  }, defs);
  expect(at.length, 'room for every tower').toBe(defs.length);
  return { problems, at };
}

const box = async (el: Locator): Promise<Box> => {
  const b = (await el.boundingBox())!;
  return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, width: Math.round(b.width * 10) / 10, height: Math.round(b.height * 10) / 10 };
};

const SEVEN = ['archer', 'archer', 'archer', 'sun', 'catapult', 'crane', 'frost'];

test.describe('desktop, 1280×720', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('a double click on a tower selects every tower; one click still selects one; the panel counts them', async ({ page }) => {
    const { problems, at } = await stage(page, SEVEN);
    const group = page.getByTestId('group-panel'), single = page.getByTestId('tower-panel');
    // One click: that tower, at once.
    await page.mouse.click(at[0]!.x, at[0]!.y);
    await expect(single).toBeVisible();
    await expect(group).toHaveCount(0);
    await page.waitForTimeout(600);
    // Two clicks in quick succession: all seven, each with its outline and tick.
    await page.mouse.dblclick(at[3]!.x, at[3]!.y);
    await expect(group).toBeVisible();
    await expect(single).toHaveCount(0);
    await expect(page.getByTestId('group-count')).toHaveText('7 towers selected');
    await expect(page.getByTestId('group-marks')).toHaveAttribute('data-count', '7');
    await expect(page.locator('.groupmarks .badge')).toHaveCount(7);
    await expect(said(page)).toContainText('7 towers selected');
    expect(await call<number[]>(page, 'group')).toHaveLength(7);
    await shot(page, 'group-1280x720');
    // "Only this kind" is a visible two-way switch, started from the tower that was double-clicked.
    // (The lone Sun offers no "only this kind"; the Archers do.)
    await expect(page.getByTestId('scope-kind')).toHaveCount(0);
    await page.getByTestId('deselect').click();
    await expect(group).toHaveCount(0);
    await page.waitForTimeout(500);
    await page.mouse.dblclick(at[0]!.x, at[0]!.y);
    await page.getByTestId('scope-kind').click();
    await expect(page.getByTestId('group-count')).toHaveText('3 towers selected');
    await expect(page.getByTestId('scope-kind')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('scope-all').click();
    await expect(page.getByTestId('group-count')).toHaveText('7 towers selected');
    // A click on empty ground lets go; so does picking a tower to build; the panel's button selects all again.
    await page.mouse.click(at[1]!.x, at[1]!.y);
    await expect(single).toBeVisible();
    await page.getByTestId('select-all').click();
    await expect(group).toBeVisible();
    await page.getByTestId('slot-archer').click();
    await expect(group).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(problems).toEqual([]);
  });

  test('Upgrade each spends the shown total, cheapest first as far as the coins go, and leaves towers at the fork for a choice', async ({ page }) => {
    const { problems } = await stage(page, SEVEN);
    const all = await towers(page);
    for (let i = 0; i < 4; i++) await call(page, 'upgrade', all[6]!.id); // the Frost Obelisk waits at the fork
    await call(page, 'selectAll');
    await expect(page.getByTestId('upgrade-all-count')).toHaveText('6 of 6');
    await expect(page.getByTestId('group-fork-note')).toContainText('1 at the fork');
    const shown = Number(await page.getByTestId('upgrade-all-cost').textContent());
    const before = await coins(page);
    const place = await box(page.getByTestId('upgrade-all'));
    await page.getByTestId('upgrade-all').click();
    expect(before - (await coins(page))).toBe(shown);
    expect((await towers(page)).map((t) => t.tier)).toEqual([1, 1, 1, 1, 1, 1, 4]);
    await expect(said(page)).toContainText(`Upgraded 6 of 6 for ${shown} coins. 1 at the fork`);
    // A thin purse: only the cheapest are reached, and the button says how many before it is pressed.
    await setCoins(page, 200);
    const count = (await page.getByTestId('upgrade-all-count').textContent())!;
    const can = Number(count.split(' ')[0]);
    expect(can).toBeGreaterThan(0);
    expect(can).toBeLessThan(6);
    const cost = Number(await page.getByTestId('upgrade-all-cost').textContent());
    await page.getByTestId('upgrade-all').click();
    expect(await coins(page)).toBe(200 - cost);
    const tiers = await towers(page);
    expect(tiers.filter((t) => t.tier === 2).length).toBe(can);
    // The Archers' second tier is the cheapest on the island, so they went first.
    expect(tiers.filter((t) => t.tier === 2).every((t) => t.def === 'archer')).toBe(true);
    // The box has not moved for any of it.
    expect(await box(page.getByTestId('upgrade-all'))).toEqual(place);
    // Downgrade each: the shown refund is what comes back.
    const refund = Number(await page.getByTestId('downgrade-all-refund').textContent());
    const purse = await coins(page);
    await page.getByTestId('downgrade-all').click();
    expect((await coins(page)) - purse).toBe(refund);
    expect(await box(page.getByTestId('upgrade-all'))).toEqual(place);
    expect(problems).toEqual([]);
  });

  test('one target for all, "mixed" when they differ, auto-cast for all, and Sell all only on a second press', async ({ page }) => {
    const { problems, at } = await stage(page, SEVEN);
    const all = await towers(page);
    for (let i = 0; i < 4; i++) await call(page, 'upgrade', all[0]!.id);
    await call(page, 'choose', all[0]!.id, 'active');
    await call(page, 'selectAll');
    const now = page.getByTestId('group-target');
    await expect(now).toHaveAttribute('data-mode', 'first');
    for (const mode of ['first', 'last', 'strongest', 'weakest', 'nearest', 'fastest']) await expect(page.getByTestId(`target-all-${mode}`)).toBeVisible();
    await page.getByTestId('target-all-fastest').click();
    expect((await towers(page)).map((t) => t.targeting)).toEqual(Array(7).fill('fastest'));
    await expect(now).toHaveAttribute('data-mode', 'fastest');
    await expect(page.getByTestId('target-all-fastest')).toHaveAttribute('aria-pressed', 'true');
    await expect(said(page)).toContainText('All 7 now target: Fastest');
    // One tower set by hand: its own panel shows the new mode (and Fastest is in the cycle), and the group says "mixed".
    await page.mouse.click(at[1]!.x, at[1]!.y);
    await expect(page.getByTestId('targeting')).toContainText('Fastest');
    await page.getByTestId('targeting').click();
    await expect(page.getByTestId('targeting')).toContainText('First');
    await page.getByTestId('select-all').click();
    await expect(now).toHaveAttribute('data-mode', 'mixed');
    await expect(now).toContainText('mixed');
    // Auto-cast for every tower that has an ACTIVE power.
    const auto = page.getByTestId('auto-cast-all');
    await auto.check();
    expect((await towers(page)).filter((t) => t.autoCast).map((t) => t.id)).toEqual([all[0]!.id]);
    await auto.uncheck();
    expect((await towers(page)).filter((t) => t.autoCast)).toHaveLength(0);
    // Sell all: the first press only asks.
    const sell = page.getByTestId('sell-all');
    await sell.click();
    await expect(sell).toContainText('Sure?');
    expect(await towers(page)).toHaveLength(7);
    // The second press, given within five seconds, means it. (A machine drawing slowly may need to be asked again.)
    for (let n = 0; n < 4 && (await towers(page)).length; n++) await sell.click();
    expect(await towers(page)).toHaveLength(0);
    await expect(page.getByTestId('group-panel')).toHaveCount(0);
    expect(problems).toEqual([]);
  });

  test('Downgrade returns half of what the level cost, and half of the superpower, which opens the fork again', async ({ page }) => {
    const { problems, at } = await stage(page, ['archer', 'sun']);
    const [archer] = await towers(page);
    await page.mouse.click(at[0]!.x, at[0]!.y);
    const down = page.getByTestId('downgrade'), up = page.getByTestId('upgrade');
    // Tier 0: nothing to take back, and the button says why.
    await expect(down).toHaveAttribute('aria-disabled', 'true');
    await expect(down).toHaveAccessibleName(/nothing to take back at tier 0/);
    await shot(page, 'single-1280x720-tier0');
    let purse = await coins(page);
    await up.click();
    const cost = purse - (await coins(page));
    expect(cost).toBeGreaterThan(0);
    await expect(down).toHaveAttribute('aria-disabled', 'false');
    await expect(down).toHaveAccessibleName(new RegExp(`${Math.floor(cost / 2)} coins back`));
    purse = await coins(page);
    await down.click();
    expect((await coins(page)) - purse).toBe(Math.floor(cost / 2));
    expect((await towers(page))[0]!.tier).toBe(0);
    await expect(said(page)).toContainText(`back to tier 0. ${Math.floor(cost / 2)} coins returned`);
    // Up to the fork, choose, and undo the choice.
    for (let i = 0; i < 4; i++) await up.click();
    await page.getByTestId('open-fork').click();
    await expect(page.getByTestId('fork')).toContainText('Downgrade gives the power up again');
    purse = await coins(page);
    await page.getByTestId('choose-active').click();
    const power = purse - (await coins(page));
    await page.getByTestId('auto-cast').check();
    await shot(page, 'single-1280x720');
    await expect(down).toContainText('Give up power');
    purse = await coins(page);
    await down.click();
    const now = (await towers(page)).find((t) => t.id === archer!.id)!;
    expect([now.tier, now.power, now.autoCast]).toEqual([4, null, false]);
    expect((await coins(page)) - purse).toBe(Math.floor(power / 2));
    await expect(said(page)).toContainText('The choice is open again');
    await expect(page.getByTestId('unleash')).toHaveCount(0);
    // The fork is open again: the other power can be had.
    await page.getByTestId('open-fork').click();
    await page.getByTestId('choose-alwaysOn').click();
    expect((await towers(page))[0]!.power).toBe('alwaysOn');
    expect(problems).toEqual([]);
  });

  test('the Marshal spreads the targets, says what he did, and does nothing the second time', async ({ page }) => {
    const { problems, at } = await stage(page, ['archer', 'archer', 'archer', 'sun', 'catapult', 'crane', 'archer', 'frost']);
    const button = page.getByTestId('marshal');
    await expect(button).toHaveAccessibleName(/The Marshal: spread the targets of every tower\. No Favour, no cooldown, key M/);
    const favour = (await state(page) as unknown as { favour: number }).favour;
    await button.click();
    const modes = (await towers(page)).map((t) => t.targeting);
    const aiming = modes.slice(0, 7);
    expect(new Set(aiming)).toEqual(new Set(['first', 'last', 'strongest', 'fastest']));
    for (const m of ['first', 'last', 'strongest', 'fastest']) expect(aiming.filter((x) => x === m).length).toBeLessThanOrEqual(3);
    expect(modes[7]).toBe('first');
    await expect(said(page)).toContainText(/The Marshal has had a word: \d First, \d Last, \d Strongest, \d Fastest\. 1 never take aim/);
    await expect(page.locator('.toast')).toContainText('The Marshal has had a word');
    expect((await state(page) as unknown as { favour: number }).favour).toBe(favour);
    // Each tower's own panel shows its new mode.
    await page.mouse.click(at[0]!.x, at[0]!.y);
    const first = (await towers(page))[0]!;
    await expect(page.getByTestId('targeting')).toHaveAccessibleName(new RegExp(first.targeting, 'i'));
    // Again, with nothing changed: nothing moves, and he says so.
    await page.keyboard.press('m');
    await expect(said(page)).toContainText('Already in order: nothing moved');
    expect((await towers(page)).map((t) => t.targeting)).toEqual(modes);
    // With a group selected he arranges only the group, and the panel keeps his report.
    await page.getByTestId('select-all').click();
    await page.getByTestId('scope-kind').click();
    await page.getByTestId('target-all-weakest').click();
    await page.getByTestId('group-marshal').click();
    await expect(page.getByTestId('marshal-note')).toContainText('The Marshal has had a word');
    const after = await towers(page);
    expect(after.filter((t) => t.def === 'archer').every((t) => t.targeting !== 'weakest')).toBe(true);
    expect(after.filter((t) => t.def !== 'archer').map((t) => t.targeting)).toEqual(modes.filter((_, i) => after[i]!.def !== 'archer'));
    expect(problems).toEqual([]);
  });

  test('keyboard only: Ctrl+A, then U, J, T, M and X twice act on every tower; Escape lets go', async ({ page }) => {
    const { problems } = await stage(page, SEVEN);
    await page.keyboard.press('Control+a');
    await expect(page.getByTestId('group-panel')).toBeVisible();
    await expect(said(page)).toContainText('7 towers selected. U upgrades each');
    await page.keyboard.press('u');
    expect((await towers(page)).map((t) => t.tier)).toEqual(Array(7).fill(1));
    await page.keyboard.press('j');
    expect((await towers(page)).map((t) => t.tier)).toEqual(Array(7).fill(0));
    await expect(said(page)).toContainText('Downgraded 7 towers');
    await page.keyboard.press('t');
    expect((await towers(page)).map((t) => t.targeting)).toEqual(Array(7).fill('last'));
    await page.keyboard.press('m');
    expect(new Set((await towers(page)).map((t) => t.targeting)).size).toBeGreaterThanOrEqual(4);
    // Every control of the panel can be reached with Tab and shows where focus is.
    const seen = new Set<string>();
    for (let n = 0; n < 60; n++) {
      await page.keyboard.press('Tab');
      const id = await page.evaluate(() => (document.activeElement?.closest('[data-testid="group-panel"]') ? (document.activeElement.getAttribute('data-testid') ?? '') : ''));
      if (id) {
        seen.add(id);
        expect(await page.evaluate(() => { const s = getComputedStyle(document.activeElement!); return s.outlineStyle !== 'none' || s.boxShadow !== 'none'; }), `focus shows on ${id}`).toBe(true);
      }
    }
    for (const id of ['deselect', 'upgrade-all', 'downgrade-all', 'target-all-fastest', 'group-marshal', 'sell-all']) expect([...seen], id).toContain(id);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('group-panel')).toHaveCount(0);
    await expect(said(page)).toContainText('Selection cleared');
    // One tower: the bracket selects it, J has nothing to take back at tier 0 and says so.
    await page.keyboard.press(']');
    await expect(page.getByTestId('tower-panel')).toBeVisible();
    await page.keyboard.press('u');
    await page.keyboard.press('j');
    await expect(said(page)).toContainText('back to tier 0');
    await page.keyboard.press('j');
    await expect(said(page)).toContainText('Nothing to take back at tier 0');
    // X on a group asks first.
    await page.keyboard.press('Control+a');
    await page.keyboard.press('x');
    await expect(said(page)).toContainText('Press again to confirm');
    expect(await towers(page)).toHaveLength(7);
    for (let n = 0; n < 4 && (await towers(page)).length; n++) await page.keyboard.press('x');
    expect(await towers(page)).toHaveLength(0);
    expect(problems).toEqual([]);
  });
});

/** Upgrade one tower from tier 0 through the fork and a power, checking that neither step button ever moves. */
async function stepsStayPut(page: Page, at: Point, tap: boolean): Promise<void> {
  if (tap) await page.touchscreen.tap(at.x, at.y);
  else await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  const up = page.locator('[data-testid="tower-panel"] [data-slot="upgrade"]'), down = page.locator('[data-testid="tower-panel"] [data-slot="downgrade"]');
  const press = (el: Locator): Promise<void> => (tap ? el.tap() : el.click());
  const upAt = await box(up), downAt = await box(down);
  expect(upAt.width).toBeGreaterThan(80);
  expect(upAt.height).toBeGreaterThanOrEqual(44);
  const same = async (when: string): Promise<void> => {
    expect(await box(up), `Upgrade, ${when}`).toEqual(upAt);
    expect(await box(down), `Downgrade, ${when}`).toEqual(downAt);
  };
  for (let tier = 1; tier <= 4; tier++) {
    await press(up);
    await expect.poll(async () => (await towers(page)).some((t) => t.tier === tier)).toBe(true);
    await same(`tier ${tier}`);
  }
  // At the fork the same box opens the choice; afterwards it stays, saying she is fully grown.
  await expect(up).toHaveAttribute('data-testid', 'open-fork');
  await press(up);
  await press(page.getByTestId('choose-active'));
  await expect(page.getByTestId('unleash')).toBeVisible();
  await same('with an ACTIVE power');
  await expect(up).toBeDisabled();
  await expect(up).toContainText('Fully grown');
  await press(down);
  await same('back at the fork');
  await press(up);
  await press(page.getByTestId('choose-alwaysOn'));
  await same('with an ALWAYS-ON power');
  // And all the way down again.
  for (let i = 0; i < 5; i++) {
    await press(down);
    await same(`down ${i + 1}`);
  }
  await expect(down).toHaveAttribute('aria-disabled', 'true');
}

test.describe('Upgrade and Downgrade never move', () => {
  for (const [w, h] of [[1280, 720], [412, 915], [390, 844], [360, 740]] as const) {
    test(`${w}×${h}: the same two boxes for every tier, the fork and both powers, and for a second kind of tower`, async ({ browser }) => {
      const phone = w < 620;
      const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: phone });
      const page = await context.newPage();
      const { problems, at } = await stage(page, ['archer', 'hourglass']);
      await stepsStayPut(page, at[0]!, phone);
      const first = await box(page.locator('[data-slot="upgrade"]'));
      await page.getByTestId('close-panel').click();
      await page.waitForTimeout(500);
      // The Hourglass has the longest descriptions in the game; its buttons are where the Archer's were.
      await stepsStayPut(page, at[1]!, phone);
      expect(await box(page.locator('[data-slot="upgrade"]'))).toEqual(first);
      // The group panel keeps "Upgrade each" in that same box.
      await page.getByTestId('select-all').click();
      expect(await box(page.locator('[data-slot="upgrade"]'))).toEqual(first);
      expect(problems).toEqual([]);
      await context.close();
    });
  }
});

for (const [w, h] of [[412, 915], [390, 844], [360, 740]] as const) {
  test.describe(`touch, ${w}×${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true });

    test('double tap → group panel → one target for all → deselect, with the bars no taller and the island no more covered', async ({ page }) => {
      const { problems, at } = await stage(page, SEVEN);
      const bars = await box(page.locator('.bars'));
      // 201 px is what the two bars measured before the Marshal joined the Favour row.
      expect(bars.height, 'the bars keep their height with a fifth power in the Favour row').toBe(201);
      for (const id of ['spell-gust', 'spell-fallingStar', 'spell-stillness', 'champion', 'marshal', 'endless-switch']) {
        const b = await box(page.getByTestId(id));
        expect(b.x, id).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, id).toBeLessThanOrEqual(w);
        expect(b.width, id).toBeGreaterThanOrEqual(40);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      // One tap: one tower, straight away.
      await page.touchscreen.tap(at[0]!.x, at[0]!.y);
      await expect(page.getByTestId('tower-panel')).toBeVisible();
      const single = await box(page.getByTestId('tower-panel'));
      if (w === 412) await shot(page, 'single-412x915');
      await page.getByTestId('close-panel').tap();
      await page.waitForTimeout(500);
      // Two taps: all of them.
      // (The second lands on the tower although the first opened the sheet over it. Two taps are a matter of
      // timing, so a machine that was busy drawing between them is asked again.)
      const group = page.getByTestId('group-panel');
      for (let n = 0; n < 3 && !(await group.count()); n++) {
        if (n) await page.waitForTimeout(700);
        await page.touchscreen.tap(at[2]!.x, at[2]!.y);
        await page.touchscreen.tap(at[2]!.x, at[2]!.y);
        await page.waitForTimeout(300);
      }
      await expect(group).toBeVisible();
      await expect(page.getByTestId('group-count')).toHaveText('7 towers selected');
      if (w === 412) await shot(page, 'group-412x915');
      // A sheet above the bars that covers no more of the island than the single panel may.
      const sheet = await box(group);
      // (The single panel's own bottom edge, which is where it has always been.)
      expect(sheet.y + sheet.height).toBeLessThanOrEqual(bars.y + 6);
      expect(sheet.height).toBeLessThanOrEqual(h * 0.4 + 1);
      expect(sheet.y + sheet.height).toBeCloseTo(single.y + single.height, 0);
      expect(await box(page.locator('.bars'))).toEqual(bars);
      await page.getByTestId('target-all-strongest').tap();
      expect((await towers(page)).map((t) => t.targeting)).toEqual(Array(7).fill('strongest'));
      await page.getByTestId('marshal').tap();
      expect(new Set((await towers(page)).map((t) => t.targeting)).size).toBeGreaterThanOrEqual(4);
      // Sell all needs a held finger: a tap does nothing.
      await page.getByTestId('sell-all').tap();
      expect(await towers(page)).toHaveLength(7);
      await page.getByTestId('deselect').tap();
      await expect(group).toHaveCount(0);
      // A tap away from every tower also lets go.
      await page.getByTestId('hud').evaluate(() => (window as never as { __game: { selectAll(): void } }).__game.selectAll());
      await expect(group).toBeVisible();
      // (Anywhere on the stage that is not a tower: here, the sky above the island.)
      const empty = { x: w / 2, y: h * 0.3 };
      expect(await page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.tagName, empty)).toBe('CANVAS');
      await page.touchscreen.tap(empty.x, empty.y);
      await expect(group).toHaveCount(0);
      expect(problems).toEqual([]);
    });
  });
}

test.describe('the Endless switch', () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true });
  const profile = (page: Page): Promise<{ won: number; xp: number; cleared: string[]; run: boolean }> =>
    page.evaluate(() => {
      const p = (window as never as { __game: { game: { meta: { profile: { value: { stats: { stagesWon: number }; xp: number; cleared: string[]; run: unknown } } } } } }).__game.game.meta.profile.value;
      return { won: p.stats.stagesWon, xp: p.xp, cleared: p.cleared, run: !!p.run };
    });
  /** Fell everything until the wave counter has moved on, or the stage is over. */
  async function clearWave(page: Page): Promise<void> {
    const from = (await state(page)).wave;
    for (let i = 0; i < 300; i++) {
      const s = await state(page);
      if (s.wave !== from || s.phase === 'victory' || s.phase === 'between') return;
      await call(page, 'advance', 120);
      await call(page, 'dev', 'killAll');
    }
  }

  test('on mid-stage: wave 10 banks the win once and play runs on; off again: the wave in hand is the last', async ({ page }) => {
    const problems = await boot(page, '&dev=1'); // the dev commands, on a difficulty that keeps score
    await call(page, 'profile', 'Keeps going', 0);
    await call(page, 'settings', { autoStart: false, reducedMotion: true });
    await call(page, 'start', 'greece', 'easy', 7);
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(1500);
    const sw = page.getByTestId('endless-switch');
    await expect(sw).toHaveRole('switch');
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await expect(sw).toHaveAccessibleName(/Keep going: endless waves after wave 10, key E/);
    await expect(page.getByTestId('wave')).toHaveText('Wave 1 of 10');
    const start = await profile(page);
    await call(page, 'dev', 'invulnerable');
    await call(page, 'dev', 'jumpWave', 9);
    await call(page, 'play');
    await call(page, 'advance', 400);
    // Turned on while a wave is in progress, with a finger.
    await sw.tap();
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    await expect(said(page)).toContainText('Keeping going');
    await expect(page.getByTestId('wave')).toHaveText('Wave 9');
    expect((await state(page) as unknown as { endless: boolean }).endless).toBe(true);
    await clearWave(page);
    await call(page, 'play');
    await clearWave(page);
    // Wave 10 has fallen: no results card, the win is in the profile, and wave 11 is next.
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('results')).toHaveCount(0);
    const banked = await profile(page);
    expect(banked.won).toBe(start.won + 1);
    expect(banked.cleared).toContain('greece');
    expect(banked.xp).toBeGreaterThan(start.xp);
    expect((await state(page)).wave).toBe(11);
    expect((await state(page)).phase).toBe('between');
    await expect(page.locator('.toast')).toContainText('Ten waves down');
    await expect(page.getByTestId('wave')).toHaveText('Wave 11');
    await call(page, 'play');
    await call(page, 'advance', 400);
    expect((await state(page)).phase).toMatch(/countdown|wave/);
    // Off, from the keyboard this time: "finish after this wave".
    await page.keyboard.press('e');
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    await expect(said(page)).toContainText('Last wave, then');
    await expect(page.getByTestId('wave')).toHaveText('Wave 11');
    await clearWave(page);
    await expect(page.getByTestId('results')).toBeVisible();
    await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1');
    await expect(page.getByTestId('results')).toContainText('wave 11');
    const end = await profile(page);
    // Counted once: the stage was won at wave 10 and not again now.
    expect(end.won).toBe(banked.won);
    expect(end.run).toBe(false);
    expect(await page.evaluate(() => (window as never as { __game: { game: { meta: { profile: { value: { endless: Record<string, number> } } } } } }).__game.game.meta.profile.value.endless.greece)).toBe(11);
    expect(problems).toEqual([]);
  });

  test('off at wave 10 the stage ends as it always did; the switch is kept by a saved run', async ({ page }) => {
    const problems = await boot(page);
    await call(page, 'profile', 'Stops', 0);
    await call(page, 'settings', { autoStart: false, reducedMotion: true });
    await call(page, 'start', 'greece', 'superEasy', 7);
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(1500);
    const sw = page.getByTestId('endless-switch');
    await call(page, 'dev', 'jumpWave', 3);
    await call(page, 'play');
    await call(page, 'advance', 300);
    await sw.tap();
    await expect(sw).toHaveAttribute('aria-checked', 'true');
    // Leave, reload the page, and Continue: the switch is as it was left.
    await call(page, 'goto', 'title');
    await reopen(page);
    await expect(page.locator('html[data-booted="1"]')).toBeAttached({ timeout: 60_000 });
    await page.getByTestId('continue').click();
    await expect(page.getByTestId('hud')).toBeVisible();
    await expect(page.getByTestId('endless-switch')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('wave')).toHaveText('Wave 3');
    // Turned off before the tenth wave: ten waves it is, and the results come as they always did.
    await page.getByTestId('endless-switch').tap();
    await expect(said(page)).toContainText('Ten waves it is');
    await expect(page.getByTestId('wave')).toHaveText('Wave 3 of 10');
    await call(page, 'dev', 'jumpWave', 10);
    await call(page, 'play');
    await clearWave(page);
    expect((await state(page)).phase).toBe('victory');
    await expect(page.getByTestId('results')).toBeVisible();
    await expect(page.getByTestId('wave')).toHaveText('Wave 10 of 10');
    expect(problems).toEqual([]);
  });
});
