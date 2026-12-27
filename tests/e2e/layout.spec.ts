// The layout release of the responsiveness pass (decision 41): what each size of screen is promised.
import { expect, test, type Page } from '@playwright/test';
import { boot, call, state } from './helpers';

type Point = { x: number; y: number };
type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };

async function open(page: Page): Promise<string[]> {
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(2400); // the island assembles
  // The opening notice goes at a tap; the island under it is what is being measured.
  const banner = page.getByTestId('prepare-banner');
  if (await banner.count()) await banner.dispatchEvent('pointerdown', { bubbles: true });
  return problems;
}

/** Where the island's road and building tiles are on the screen, and which pieces of interface lie over any of them. */
const survey = (page: Page) =>
  page.evaluate(() => {
    const g = (window as never as { __game: { sim: { map: { tiles: { x: number; z: number; type: string }[] } }; tileScreen(x: number, z: number): Point } }).__game;
    const pts = g.sim.map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'PATH').map((t) => g.tileScreen(t.x, t.z));
    const shown = (el: Element): boolean => {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.pointerEvents !== 'none';
    };
    const pieces = [...document.querySelectorAll('.hud .panel, .hud .btn, .hud .slot, .hud .bar-tool')].filter(shown);
    const over: Record<string, number> = {};
    for (const p of pts)
      for (const el of pieces) {
        const r = el.getBoundingClientRect();
        if (p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom) {
          const name = (el as HTMLElement).dataset.testid ?? el.className;
          over[name] = (over[name] ?? 0) + 1;
          break;
        }
      }
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    return { over, box: { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }, w: innerWidth, h: innerHeight };
  });

const rect = (page: Page, sel: string): Promise<Rect> =>
  page.locator(sel).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  });

/** True when a press in the middle of the element would reach it (nothing lies over it, and it is on the screen). */
const reachable = (page: Page, testid: string): Promise<boolean> =>
  page.getByTestId(testid).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && (hit === el || el.contains(hit));
  });

const TOWERS = ['archer', 'catapult', 'frost', 'storm', 'sun', 'arcane', 'bell', 'tide', 'hourglass', 'crane'];

/** The bars as a player needs them: every tower and both tools whole, on the screen and big enough for a finger. */
async function expectBars(page: Page): Promise<void> {
  const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  for (const id of [...TOWERS.map((t) => `slot-${t}`), 'place-mode', 'tower-info', 'play', 'pause', 'speed', 'endless-switch']) {
    const r = await rect(page, `[data-testid="${id}"]`);
    expect(r.width, `${id} is wide enough for a finger`).toBeGreaterThanOrEqual(43.5);
    expect(r.height, `${id} is tall enough for a finger`).toBeGreaterThanOrEqual(43.5);
    expect(r.left >= 0 && r.top >= 0 && r.right <= w + 0.5 && r.bottom <= h + 0.5, `${id} is whole on the screen`).toBe(true);
    expect(await reachable(page, id), `${id} can be pressed`).toBe(true);
  }
  // The Favour bar holds all five of its buttons, and does not lie on the towers.
  const favour = await rect(page, '[data-testid="favour"]'), bar = await rect(page, '.towerbar');
  for (const id of ['spell-gust', 'marshal']) {
    const b = page.getByTestId(id);
    if (!(await b.count())) continue;
    const r = await rect(page, `[data-testid="${id}"]`);
    expect(r.left >= favour.left - 0.5 && r.right <= favour.right + 0.5, `${id} is inside the Favour bar`).toBe(true);
  }
  const apart = favour.right <= bar.left + 0.5 || favour.bottom <= bar.top + 0.5 || bar.right <= favour.left + 0.5 || bar.bottom <= favour.top + 0.5;
  expect(apart, 'the Favour bar and the tower bar do not overlap').toBe(true);
  expect(await page.locator('.towerbar').evaluate((el) => el.scrollWidth - el.clientWidth), 'the tower bar does not scroll sideways').toBeLessThanOrEqual(1);
}

const SIZES = [
  { name: 'the narrowest phone upright', width: 320, height: 568, touch: true },
  { name: 'small phone upright', width: 360, height: 640, touch: true },
  { name: 'large phone upright', width: 430, height: 932, touch: true },
  { name: "the owner's phone upright", width: 412, height: 915, touch: true },
  { name: 'small phone on its side', width: 568, height: 320, touch: true },
  { name: 'phone on its side', width: 740, height: 360, touch: true },
  { name: "the owner's phone on its side", width: 915, height: 412, touch: true },
  { name: 'small tablet upright', width: 640, height: 900, touch: true },
  { name: 'tablet upright', width: 768, height: 1024, touch: true },
  { name: 'tablet on its side', width: 1024, height: 768, touch: true },
  { name: 'narrow window', width: 940, height: 700, touch: false },
  { name: 'laptop', width: 1366, height: 768, touch: false },
  { name: 'wide desktop', width: 2400, height: 1000, touch: false },
];

for (const size of SIZES) {
  test.describe(`${size.name}, ${size.width}×${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch });

    test('every tower and control is whole and reachable, and nothing lies over the road or the building ground', async ({ page }) => {
      const problems = await open(page);
      await expectBars(page);
      const s = await survey(page);
      expect(s.over, 'interface over the island').toEqual({});
      expect(s.box.left).toBeGreaterThanOrEqual(0);
      expect(s.box.right).toBeLessThanOrEqual(s.w);
      // With a tower in hand it is the same: nothing may cover the island while placing.
      await page.getByTestId('slot-archer').click();
      await page.waitForTimeout(300);
      expect((await survey(page)).over, 'interface over the island while placing').toEqual({});
      expect(problems).toEqual([]);
    });
  });
}

for (const size of [
  { width: 915, height: 412 },
  { width: 740, height: 360 },
]) {
  test.describe(`a phone on its side, ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true });

    test('the bars stand down the sides and the island has the height of the screen', async ({ page }) => {
      await open(page);
      const s = await survey(page);
      // The road and building ground span about 62% of the height (the cliffs below and the monument above take
      // most of the rest); with bars along the top and bottom the whole island had 232 of 412 px.
      expect((s.box.bottom - s.box.top) / s.h, 'the island uses the height').toBeGreaterThan(0.58);
      const bar = await rect(page, '.towerbar'), favour = await rect(page, '[data-testid="favour"]'), wave = await rect(page, '.wave-card');
      expect(bar.left, 'towers down the right').toBeGreaterThan(s.box.right);
      expect(favour.right, 'Favour down the left').toBeLessThan(s.box.left + 1);
      expect(wave.bottom, 'the wave card along the top').toBeLessThan(s.box.top + 1);
    });

    test('a selected tower: its panel leaves Play alone, and the island steps aside so the tower is not under it', async ({ page }) => {
      await open(page);
      // The building tile furthest to the right is the one a right-hand panel would hide.
      const tile = await page.evaluate(() => {
        const g = (window as never as { __game: { freeTiles(n: number): { x: number; z: number }[]; tileScreen(x: number, z: number): Point } }).__game;
        return g.freeTiles(400).map((t) => ({ ...t, sx: g.tileScreen(t.x, t.z).x })).sort((a, b) => b.sx - a.sx)[0]!;
      });
      await call(page, 'place', 'archer', tile.x, tile.z);
      const at = await call<Point>(page, 'tileScreen', tile.x, tile.z);
      await page.touchscreen.tap(at.x, at.y - 4);
      await expect(page.getByTestId('tower-panel')).toBeVisible();
      const panel = await rect(page, '[data-testid="tower-panel"]');
      await expect.poll(async () => (await call<Point>(page, 'tileScreen', tile.x, tile.z)).x, { message: 'the selected tower is clear of the panel', timeout: 8000 }).toBeLessThan(panel.left - 20);
      expect(await reachable(page, 'play'), 'Play can still be pressed').toBe(true);
      const play = await rect(page, '[data-testid="play"]');
      expect(play.right).toBeLessThanOrEqual(panel.left);
      // Closing the panel puts the island back exactly.
      await page.getByTestId('close-panel').tap();
      await expect.poll(async () => Math.abs((await call<Point>(page, 'tileScreen', tile.x, tile.z)).x - at.x), { timeout: 5000 }).toBeLessThan(0.6);
    });
  });
}

test.describe("the owner's phone upright, 412×915", () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true });

  test("the tower's sheet opens and the island steps up, so the tower stays in view; closing it puts the island back", async ({ page }) => {
    await open(page);
    // The lowest building tile on the screen is the one the sheet would hide.
    const tile = await page.evaluate(() => {
      const g = (window as never as { __game: { freeTiles(n: number): { x: number; z: number }[]; tileScreen(x: number, z: number): Point } }).__game;
      return g.freeTiles(400).map((t) => ({ ...t, sy: g.tileScreen(t.x, t.z).y })).sort((a, b) => b.sy - a.sy)[0]!;
    });
    await call(page, 'place', 'archer', tile.x, tile.z);
    const at = await call<Point>(page, 'tileScreen', tile.x, tile.z);
    await page.touchscreen.tap(at.x, at.y - 4);
    await expect(page.getByTestId('tower-panel')).toBeVisible();
    const sheet = await rect(page, '[data-testid="tower-panel"]');
    await expect.poll(async () => (await call<Point>(page, 'tileScreen', tile.x, tile.z)).y, { message: 'the selected tower is above the sheet', timeout: 8000 }).toBeLessThan(sheet.top - 20);
    await page.waitForTimeout(600);
    // The island went up no further than the top bar: its highest ground is still below it.
    const s = await survey(page), top = await rect(page, '.hud-top');
    expect(s.box.top).toBeGreaterThan(top.bottom - 1);
    await page.getByTestId('close-panel').tap();
    await expect.poll(async () => Math.abs((await call<Point>(page, 'tileScreen', tile.x, tile.z)).y - at.y), { timeout: 5000 }).toBeLessThan(0.6);
  });

  test('many towers selected: the island gives the group panel all the room it has, and every button in it is 44 high', async ({ page }) => {
    await open(page);
    const tiles = await call<{ x: number; z: number }[]>(page, 'freeTiles', 40);
    for (const i of [3, 12, 22, 30]) await call(page, 'place', 'archer', tiles[i]!.x, tiles[i]!.z);
    const before = await survey(page);
    await call(page, 'selectAll');
    await expect(page.getByTestId('group-panel')).toBeVisible();
    await expect.poll(async () => (await survey(page)).box.top, { message: 'the island went up', timeout: 8000 }).toBeLessThan(before.box.top - 20);
    await page.waitForTimeout(800);
    const after = await survey(page), top = await rect(page, '.hud-top');
    expect(after.box.top, 'and stopped at the top bar').toBeGreaterThan(top.bottom - 1);
    const small = await page.locator('[data-testid="group-panel"] button').evaluateAll((els) =>
      els.map((el) => ({ id: (el as HTMLElement).dataset.testid ?? el.textContent, h: el.getBoundingClientRect().height, w: el.getBoundingClientRect().width })).filter((b) => b.h > 0 && (b.h < 43.5 || b.w < 43.5)),
    );
    expect(small, 'buttons under 44 px').toEqual([]);
    expect((await state(page)).towers.length).toBe(4);
  });
});

test.describe('a very wide screen, 2400×1000', () => {
  test.use({ viewport: { width: 2400, height: 1000 } });

  test('the bars keep to the middle 2200 px, round the island', async ({ page }) => {
    await open(page);
    const top = await rect(page, '.hud-top'), bottom = await rect(page, '.hud-bottom');
    for (const r of [top, bottom]) {
      expect(r.left).toBeCloseTo(100, 0);
      expect(r.right).toBeCloseTo(2300, 0);
    }
  });
});

test('a selected tower never covers Play or the wave count on a small landscape screen', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  const problems = await open(page);
  await call(page, 'place', 'archer', 8, 11);
  const tile = await call<Point>(page, 'tileScreen', 8, 11);
  await page.mouse.click(tile.x, tile.y - 4);
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  for (const textSize of [1, 1.3]) {
    await call(page, 'settings', { textSize });
    for (const [width, height] of [[568, 320], [640, 360], [740, 360]] as const) {
      await page.setViewportSize({ width, height });
      const left = await rect(page, '.stat-row');
      const right = await rect(page, '.tpanel');
      const wave = await rect(page, '.wave-card');
      expect(wave.left).toBeGreaterThanOrEqual(left.right);
      expect(wave.right).toBeLessThanOrEqual(right.left);
      for (const id of ['play', 'endless-switch']) expect(await reachable(page, id), id).toBe(true);
    }
  }
  await page.getByTestId('play').click();
  await expect(page.getByTestId('send-next')).toBeVisible();
  expect(problems).toEqual([]);
});
