// Decision 39: water forms. The tile decides: a tower placed on open water is built as its water form, for the four
// towers that have one; any other tower is refused there, and says why.
import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { boot, state } from './helpers';

type Point = { x: number; y: number };
type Spot = Point & { tx: number; tz: number };
type TowerState = { id: number; def: string; x: number; z: number; water: boolean };

/** Set SHOT_DIR to keep JPEG screenshots (looked at by whoever changes the water forms). */
const SHOTS = process.env.SHOT_DIR;
async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.jpg`, type: 'jpeg', quality: 85 });
}

const towers = async (page: Page): Promise<TowerState[]> => (await state(page)).towers as unknown as TowerState[];
const said = (page: Page): Locator => page.getByTestId('announcer');
const toast = (page: Page): Locator => page.locator('.toast');

/**
 * Start the Floating Gardens (water on every side) and find tiles to press: open water for `tower`, and open ground.
 * Each is somewhere nothing of the interface covers, and a press there lands on that very tile.
 */
async function stage(page: Page, tower: string): Promise<{ problems: string[]; water: Spot[]; land: Spot[] }> {
  const problems = await boot(page, '&world=aztec&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(2400); // the island assembles
  const found = await page.evaluate((id) => {
    type Tile = { x: number; z: number };
    const g = (window as never as { __game: {
      waterTiles(t: string, n: number): Tile[]; freeTiles(n: number): Tile[]; tileScreen(x: number, z: number): Point; dev(a: string, n?: number): boolean;
      game: { session: { view: { pickTile(x: number, y: number): Tile | null } } };
    } }).__game;
    g.dev('coins', 20000);
    const w = window.innerWidth, h = window.innerHeight;
    const clear = (p: Point): boolean => p.x > 24 && p.x < w - (w < 620 ? 24 : 330) && p.y > h * 0.16 && p.y < h * (w < 620 ? 0.5 : 0.7);
    const pressable = (list: Tile[]): Spot[] => {
      const out: Spot[] = [];
      for (const tl of list) {
        const p = g.tileScreen(tl.x, tl.z);
        // The water lies a little under the tile's own level; aim at where it is drawn.
        // Firefox hands a press over in whole pixels, and beside a bank one pixel can be the next tile: only spots
        // that still pick this tile two pixels to every side are used, and they are pressed on a whole pixel.
        const q = { x: Math.round(p.x), y: Math.round(p.y) };
        const same = [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]].every(([dx, dy]) => {
          const hit = g.game.session.view.pickTile(q.x + dx!, q.y + dy!);
          return hit?.x === tl.x && hit?.z === tl.z;
        });
        if (!clear(q) || document.elementFromPoint(q.x, q.y)?.tagName !== 'CANVAS' || !same) continue;
        out.push({ x: q.x, y: q.y, tx: tl.x, tz: tl.z });
      }
      return out;
    };
    return { water: pressable(g.waterTiles(id, 200)), land: pressable(g.freeTiles(200)) };
  }, tower);
  expect(found.water.length, 'open water to press').toBeGreaterThanOrEqual(3);
  expect(found.land.length, 'open ground to press').toBeGreaterThanOrEqual(1);
  return { problems, ...found };
}

test.describe('desktop, 1280×720', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('an Archer put on water is a Ballista barge; a Catapult is refused there with a reason; Shift with the number is water only', async ({ page }) => {
    const { problems, water, land } = await stage(page, 'archer');
    // The tile decides: the ordinary Archer from the bar, a click on the water.
    await page.getByTestId('slot-archer').click();
    await page.mouse.click(water[0]!.x, water[0]!.y);
    let all = await towers(page);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ def: 'archer', x: water[0]!.tx, z: water[0]!.tz, water: true });
    await expect(said(page)).toContainText('Ballista barge placed');
    // It is selected and named as what it is, and still counts as an Archer.
    await page.mouse.click(water[0]!.x, water[0]!.y);
    await expect(page.getByTestId('tower-panel')).toContainText('Ballista barge');
    await expect(page.getByTestId('water-form')).toContainText('Archer');
    await shot(page, 'water-barge-1280x720');
    await page.keyboard.press('Escape');
    // The same Archer on land is an Archer.
    await page.getByTestId('slot-archer').click();
    await page.mouse.click(land[0]!.x, land[0]!.y);
    all = await towers(page);
    expect(all).toHaveLength(2);
    expect(all[1]).toMatchObject({ def: 'archer', water: false });
    // A tower with no water form is refused on water, in words a sighted player sees and a screen reader says.
    await page.getByTestId('slot-catapult').click();
    await page.mouse.click(water[1]!.x, water[1]!.y);
    expect(await towers(page)).toHaveLength(2);
    await expect(toast(page)).toContainText('Catapult has no water form');
    await expect(said(page)).toContainText('Cannot build here');
    await page.keyboard.press('Escape');
    // Shift with the number: water only. Land is refused until Shift and the number let it go again.
    await page.keyboard.press('Shift+Digit1');
    await expect(toast(page)).toContainText('Water only');
    await page.mouse.click(land[1 % land.length]!.x, land[1 % land.length]!.y);
    expect(await towers(page)).toHaveLength(2);
    await page.mouse.click(water[2]!.x, water[2]!.y);
    all = await towers(page);
    expect(all).toHaveLength(3);
    expect(all[2]).toMatchObject({ def: 'archer', water: true });
    // The card says there is a water form and what changes.
    await page.keyboard.press('1');
    await page.keyboard.press('i');
    await expect(page.getByTestId('card-water')).toContainText('Ballista barge');
    await page.keyboard.press('Escape');
    expect(problems).toEqual([]);
  });
});

test.describe('phone, 412×915', () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true });

  test('a tap on water offers the water form and builds it; a tower that cannot float is refused with a message', async ({ page }) => {
    const { problems, water } = await stage(page, 'frost');
    await page.getByTestId('slot-frost').tap();
    await page.touchscreen.tap(water[0]!.x, water[0]!.y);
    const confirm = page.getByTestId('confirm-place');
    await expect(confirm).toBeEnabled();
    await confirm.tap();
    const all = await towers(page);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ def: 'frost', x: water[0]!.tx, z: water[0]!.tz, water: true });
    await expect(said(page)).toContainText('Fishing boat placed');
    await shot(page, 'water-boat-412x915');
    // A Storm Spire has no water form: the tick is greyed and the reason is on screen.
    await page.getByTestId('slot-storm').tap();
    await page.touchscreen.tap(water[1]!.x, water[1]!.y);
    await expect(page.getByTestId('confirm-place')).toBeDisabled();
    await expect(toast(page)).toContainText('Storm Spire has no water form');
    expect(await towers(page)).toHaveLength(1);
    expect(problems).toEqual([]);
  });
});
