// v1.2.1 (decision 32): picking a tower never opens its card, and One / Many is a switch beside the tower bar.
import { expect, test, type Page } from '@playwright/test';
import { boot, call, press, state } from './helpers';

type Tile = { x: number; z: number };
type Point = { x: number; y: number };

/** Screen positions of free building tiles, spread over the island. */
const spots = (page: Page): Promise<Point[]> =>
  page.evaluate(() => {
    const g = (window as never as { __game: { freeTiles(n: number): Tile[]; tileScreen(x: number, z: number): Point } }).__game;
    return g.freeTiles(40).map((t) => g.tileScreen(t.x, t.z));
  });

const towers = async (page: Page): Promise<number> => (await state(page)).towers.length;

/** Everything that could lie over the island while a tower is in hand. None of it may be there. */
async function expectClearStage(page: Page): Promise<void> {
  for (const id of ['cancel-action', 'tower-card', 'prepare-banner', 'stage-warning', 'slot-held', 'tutorial']) await expect(page.getByTestId(id), id).toHaveCount(0);
  await expect(page.locator('.toast')).toHaveCount(0);
  // Nothing of the interface but the top rows and the bars is on the screen at all.
  const loose = await page.evaluate(() => {
    const top = document.querySelector('.hud-top')!.getBoundingClientRect().bottom, bars = document.querySelector('.bars')!.getBoundingClientRect().top;
    return [...document.querySelectorAll('.hud .panel, .hud .btn')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.bottom > top + 1 && r.top < bars - 1; })
      .map((el) => el.getAttribute('data-testid') ?? el.className);
  });
  expect(loose, 'interface floating over the island').toEqual([]);
}

test.describe('touch, 412×915', () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true });

  test('a tap only picks; a held finger, or the i button and a tap, shows the card; its close button and a tap elsewhere put it away', async ({ page }) => {
    const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(2400); // the island assembles
    const card = page.getByTestId('tower-card');
    const archer = page.getByTestId('slot-archer'), catapult = page.getByTestId('slot-catapult');
    const info = page.getByTestId('tower-info');

    // A tap picks the tower and shows no card, however long one waits; the island is clear to build on.
    await archer.tap();
    await expect(archer).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(900);
    await expect(card).toHaveCount(0);
    await expectClearStage(page);
    // The way out is on the tower itself: tap it again.
    await expect(page.getByTestId('slot-cancel')).toBeVisible();
    await expect(archer).toHaveAccessibleName(/in hand, press again to put it away/);
    await archer.tap();
    await expect(archer).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('prepare-banner')).toBeVisible();

    // A finger that lifts early, or strays, is not a long press.
    await press(page, 'slot-catapult', 150);
    await press(page, 'slot-catapult', 650, { stray: 24 });
    await page.waitForTimeout(600);
    await expect(card).toHaveCount(0);

    // A long press shows the card and picks nothing, whether or not the browser sends a click when the finger lifts.
    for (const click of [false, true]) {
      await press(page, 'slot-catapult', 650, { click });
      await expect(card).toHaveAttribute('data-tower', 'catapult');
      await expect(catapult).toHaveAttribute('aria-pressed', 'false');
      await expect(catapult).toHaveAttribute('aria-describedby', 'tower-card');
      await expect(page.getByTestId('announcer')).toContainText('Catapult: what it is');
      // A sheet above the bars: inside the screen, clear of the Favour bar and every tower, with its own way out.
      const box = (await card.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(412);
      expect(box.y + box.height).toBeLessThanOrEqual((await page.getByTestId('favour').boundingBox())!.y + 1);
      expect(box.y).toBeGreaterThan((await page.getByTestId('wave').boundingBox())!.y);
      if (click) await page.getByTestId('card-close').tap();
      else await page.touchscreen.tap(206, 300); // open sky: a tap anywhere else
      await expect(card).toHaveCount(0);
    }
    expect(await towers(page)).toBe(0);
    await expect(page.getByTestId('tower-panel')).toHaveCount(0);

    // The press that puts the card away still does what it was for: here it picks the Archer.
    await press(page, 'slot-catapult', 650);
    await expect(card).toHaveCount(1);
    await archer.tap();
    await expect(card).toHaveCount(0);
    await expect(archer).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(500); // longer than the double-press window: this is "put it away", not "Many"
    await archer.tap();
    await expect(archer).toHaveAttribute('aria-pressed', 'false');

    // The menu a long press would bring up is refused, and the slot cannot be selected as text.
    expect(await catapult.evaluate((el) => !el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))).toBe(true);
    expect(await catapult.evaluate((el) => getComputedStyle(el).userSelect)).toBe('none');
    expect(await page.evaluate(() => getComputedStyle(document.body).touchAction)).toBe('none');

    // Info mode: the i button is pressed, and a tap on a slot shows that tower's card instead of picking it.
    await expect(info).toHaveAccessibleName('Tower info');
    await expect(info).toHaveAttribute('aria-pressed', 'false');
    await info.tap();
    await expect(info).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('slot-frost').tap();
    await expect(card).toHaveAttribute('data-tower', 'frost');
    await page.getByTestId('slot-storm').tap();
    await expect(card).toHaveAttribute('data-tower', 'storm');
    for (const id of ['frost', 'storm']) await expect(page.getByTestId(`slot-${id}`)).toHaveAttribute('aria-pressed', 'false');
    // A tap elsewhere puts the card away and leaves info mode on; the card's close button leaves info mode too.
    await page.touchscreen.tap(206, 300);
    await expect(card).toHaveCount(0);
    await expect(info).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('slot-frost').tap();
    await expect(card).toHaveAttribute('data-tower', 'frost');
    await page.getByTestId('card-close').tap();
    await expect(card).toHaveCount(0);
    await expect(info).toHaveAttribute('aria-pressed', 'false');
    // Pressing the button again leaves it as well, and then a tap picks as usual.
    await info.tap();
    await info.tap();
    await expect(info).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('slot-frost').tap();
    await expect(page.getByTestId('slot-frost')).toHaveAttribute('aria-pressed', 'true');
    await expect(card).toHaveCount(0);

    // With a tower in hand and the card called up, the next touch puts the card away and builds nothing, wherever
    // it lands (the sheet may lie over the tile); the tile is then chosen and confirmed as always.
    await press(page, 'slot-frost', 650, { click: true });
    await expect(card).toHaveAttribute('data-tower', 'frost');
    await expect(page.getByTestId('slot-frost')).toHaveAttribute('aria-pressed', 'true');
    const at = (await spots(page))[18]!;
    await page.touchscreen.tap(at.x, at.y);
    await expect(card).toHaveCount(0);
    expect(await towers(page), 'a tap alone places nothing').toBe(0);
    await expect(page.getByTestId('slot-frost')).toHaveAttribute('aria-pressed', 'true');
    await page.touchscreen.tap(at.x, at.y);
    await page.getByTestId('confirm-place').tap();
    await expect.poll(() => towers(page)).toBe(1);
    expect(problems).toEqual([]);
  });

  test('One or Many is a switch by the towers: Many keeps the tower in hand, One lets go, a double tap is the shortcut, and no banner says so', async ({ page }) => {
    const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(2400);
    const mode = page.getByTestId('place-mode'), slot = page.getByTestId('slot-archer');
    const at = await spots(page);
    const build = async (i: number): Promise<void> => {
      await page.touchscreen.tap(at[i]!.x, at[i]!.y);
      await page.getByTestId('confirm-place').tap();
    };

    // One by default, said in a word and an icon as well as by the switch's state.
    await expect(mode).toHaveRole('switch');
    await expect(mode).toHaveAttribute('aria-checked', 'false');
    await expect(mode).toHaveText('One');
    await expect(mode).toHaveAccessibleName('Place towers: One');
    const oneIcon = await mode.locator('path').getAttribute('d');

    // Many: three taps, each confirmed, place three towers and the Archer never leaves the hand.
    await mode.tap();
    await expect(mode).toHaveAttribute('aria-checked', 'true');
    await expect(mode).toHaveText('Many');
    expect(await mode.locator('path').getAttribute('d')).not.toBe(oneIcon);
    await expect(page.getByTestId('announcer')).toContainText('Many: the tower stays in hand');
    await slot.tap();
    await page.waitForTimeout(500);
    for (const [i, n] of [[12, 1], [20, 2], [28, 3]] as const) {
      await build(i);
      await expect.poll(() => towers(page)).toBe(n);
      await expect(slot).toHaveAttribute('aria-pressed', 'true');
      await expectClearStage(page);
    }

    // Back to One with the tower still in hand: the next one is put down and let go.
    await mode.tap();
    await expect(mode).toHaveAttribute('aria-checked', 'false');
    await expect(slot).toHaveAttribute('aria-pressed', 'true');
    await build(16);
    await expect.poll(() => towers(page)).toBe(4);
    await expect(slot).toHaveAttribute('aria-pressed', 'false');

    // A double tap is the shortcut: it turns the switch to Many for as long as that tower is held.
    const box = (await slot.boundingBox())!;
    await page.waitForTimeout(500);
    // (Two taps that a busy machine delivers too far apart pick the tower up and put it away: try the pair again.)
    await expect(async () => {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(mode).toHaveAttribute('aria-checked', 'true', { timeout: 500 });
    }).toPass({ timeout: 30_000, intervals: [600] });
    await expect(slot).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('tower-card')).toHaveCount(0);
    for (const [i, n] of [[24, 5], [32, 6]] as const) {
      await build(i);
      await expect.poll(() => towers(page)).toBe(n);
    }
    await expectClearStage(page);
    // Putting the tower away drops a Many that came from the shortcut.
    await page.waitForTimeout(500);
    await slot.tap();
    await expect(slot).toHaveAttribute('aria-pressed', 'false');
    await expect(mode).toHaveAttribute('aria-checked', 'false');

    // A Many set by hand is the player's choice: it outlives the cross by the tile, the tower and the stage.
    await mode.tap();
    await slot.tap();
    await page.touchscreen.tap(at[36]!.x, at[36]!.y);
    await page.getByTestId('cancel-place').tap();
    await expect(slot).toHaveAttribute('aria-pressed', 'false');
    await expect(mode).toHaveAttribute('aria-checked', 'true');
    await call(page, 'start', 'greece', 'superEasy', 2);
    await expect(page.getByTestId('hud')).toBeVisible();
    await expect(page.getByTestId('place-mode')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('place-mode').tap();
    await expect(page.getByTestId('place-mode')).toHaveAttribute('aria-checked', 'false');
    expect(problems).toEqual([]);
  });
});

for (const [w, h] of [[360, 740], [390, 844], [412, 915]] as const) {
  test.describe(`portrait ${w}×${h}`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true });

    test('the switch and the i button fit beside two rows of five without widening or raising the bars, and no tile is under them', async ({ page }) => {
      const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
      await expect(page.getByTestId('hud')).toBeVisible();
      await page.waitForTimeout(2400);
      await page.getByTestId('slot-archer').tap();
      const ids = ['archer', 'catapult', 'frost', 'storm', 'sun', 'arcane', 'bell', 'tide', 'hourglass', 'crane'];
      const boxes = await Promise.all(ids.map((id) => page.getByTestId(`slot-${id}`).boundingBox()));
      // Two rows of five, every slot a fair target.
      expect(new Set(boxes.map((b) => Math.round(b!.y))).size).toBe(2);
      for (const b of boxes) expect(b!.width).toBeGreaterThanOrEqual(44);
      const bar = (await page.locator('.towerbar').boundingBox())!;
      expect(bar.height, 'two rows of 54 and their padding, as before').toBeLessThanOrEqual(130);
      for (const id of ['place-mode', 'tower-info']) {
        const b = (await page.getByTestId(id).boundingBox())!;
        expect(b.width, id).toBeGreaterThanOrEqual(44);
        expect(b.height, id).toBeGreaterThanOrEqual(44);
        expect(b.x, id).toBeGreaterThan(Math.max(...boxes.map((s) => s!.x + s!.width)));
        expect(b.x + b.width, id).toBeLessThanOrEqual(bar.x + bar.width);
        expect(b.y, id).toBeGreaterThanOrEqual(bar.y);
        expect(b.y + b.height, id).toBeLessThanOrEqual(bar.y + bar.height);
      }
      expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.querySelector('.towerbar')!.scrollWidth - document.querySelector('.towerbar')!.clientWidth])).toEqual([w, 0]);
      // Every tile a tower could stand on is between the top rows and the bars, with a tower in hand.
      const covered = await page.evaluate(() => {
        const g = (window as never as { __game: { sim: { map: { tiles: { x: number; z: number; type: string }[] } }; tileScreen(x: number, z: number): Point } }).__game;
        const top = document.querySelector('.hud-top')!.getBoundingClientRect().bottom, bars = document.querySelector('.bars')!.getBoundingClientRect().top;
        return g.sim.map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'HIGH').map((t) => g.tileScreen(t.x, t.z)).filter((p) => p.y < top || p.y > bars || p.x < 0 || p.x > window.innerWidth).length;
      });
      expect(covered).toBe(0);
      await expectClearStage(page);
      expect(problems).toEqual([]);
    });
  });
}

test('desktop: a click picks without a card, a resting mouse shows it and a passing one does not, and I opens it from the keyboard', async ({ page }) => {
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  const card = page.getByTestId('tower-card');
  const archer = page.getByTestId('slot-archer'), catapult = page.getByTestId('slot-catapult');
  // Count every time a card is put on the page, however briefly.
  await page.evaluate(() => {
    const w = window as never as { cardsShown: number };
    w.cardsShown = 0;
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof Element && (n.id === 'tower-card' || n.querySelector('#tower-card'))) w.cardsShown++;
    }).observe(document.getElementById('ui')!, { childList: true, subtree: true });
  });
  const shown = (): Promise<number> => page.evaluate(() => (window as never as { cardsShown: number }).cardsShown);

  // A click picks the tower. No card comes, although the mouse is still resting on the slot.
  await archer.click();
  await expect(archer).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(900);
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('cancel-action')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(archer).toHaveAttribute('aria-pressed', 'false');

  // A mouse passing over the bar shows nothing: it is on each slot for a moment and gone. (The pass is made inside
  // the page, a fifth of a second a slot, so that a busy machine cannot turn it into a rest.)
  await page.mouse.move(640, 300);
  await page.evaluate(async () => {
    const at = { pointerType: 'mouse', pointerId: 1, isPrimary: true };
    for (const el of document.querySelectorAll('.towerbar .slot')) {
      el.dispatchEvent(new PointerEvent('pointerenter', at));
      await new Promise((r) => setTimeout(r, 200));
      el.dispatchEvent(new PointerEvent('pointerleave', at));
    }
  });
  await page.waitForTimeout(700);
  expect(await shown(), 'cards shown so far').toBe(0);

  // Resting on a slot does, after a moment, and leaving takes it away again.
  await catapult.hover();
  await expect(card).toHaveAttribute('data-tower', 'catapult');
  await expect(catapult).toHaveAttribute('aria-describedby', 'tower-card');
  await expect(catapult).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.move(640, 300);
  await expect(card).toHaveCount(0);
  await expect(catapult).not.toHaveAttribute('aria-describedby', 'tower-card');
  // A click on a slot whose card is showing puts the card away and picks: it never pins the card.
  await catapult.hover();
  await expect(card).toHaveCount(1);
  await catapult.click();
  await expect(card).toHaveCount(0);
  await expect(catapult).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(700);
  await expect(card).toHaveCount(0);
  await page.mouse.move(640, 300);

  // Keyboard: number keys and focus show nothing; I shows the card of the tower in hand, Esc closes it first.
  const before = await shown();
  await page.keyboard.press('Escape');
  await page.keyboard.press('3');
  await expect(page.getByTestId('slot-frost')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('slot-storm').focus();
  await page.waitForTimeout(700);
  expect(await shown()).toBe(before);
  await page.getByTestId('slot-storm').blur();
  await page.keyboard.press('i');
  await expect(card).toHaveAttribute('data-tower', 'frost');
  await expect(page.getByTestId('announcer')).toContainText('Frost');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('slot-frost')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('slot-frost')).toHaveAttribute('aria-pressed', 'false');
  // I on a slot in focus describes that slot and picks nothing; I again puts the card away.
  await page.getByTestId('slot-storm').focus();
  await page.keyboard.press('i');
  await expect(card).toHaveAttribute('data-tower', 'storm');
  await expect(page.getByTestId('slot-storm')).toHaveAttribute('aria-describedby', 'tower-card');
  await expect(page.getByTestId('slot-storm')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('i');
  await expect(card).toHaveCount(0);
  // The keys are written down where the others are.
  await page.getByTestId('hud-settings').click();
  await expect(page.getByTestId('stage-settings')).toContainText('I shows what the tower in focus or in hand is');
  expect(problems).toEqual([]);
});
