import { expect, test, type Page } from '@playwright/test';
import { boot, call, state } from './helpers';

interface Cursor { x: number; z: number; sx: number; sy: number; state: string }
type Tile = { x: number; z: number };

const cursor = (page: Page): Promise<Cursor | null> => call<Cursor | null>(page, 'cursor');

async function press(page: Page, key: string): Promise<Cursor> {
  const before = (await cursor(page))!;
  await page.keyboard.press(key);
  await expect.poll(async () => { const c = await cursor(page); return !!c && (c.x !== before.x || c.z !== before.z); }).toBe(true);
  return (await cursor(page))!;
}

/** Walk the cursor to a tile with the arrow keys alone, using what the game showed each key to do. */
async function walkTo(page: Page, keys: Record<string, Tile>, to: Tile): Promise<void> {
  for (let n = 0; n < 80; n++) {
    const c = (await cursor(page))!;
    if (c.x === to.x && c.z === to.z) return;
    const key = Object.keys(keys).find((k) => {
      const d = keys[k]!;
      return (d.x !== 0 && Math.sign(to.x - c.x) === d.x) || (d.z !== 0 && Math.sign(to.z - c.z) === d.z);
    })!;
    await press(page, key);
  }
  throw new Error(`cursor never reached ${to.x},${to.z}`);
}

test('a tower can be placed, locked in, selected and upgraded with the keyboard alone', async ({ page }) => {
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  await call(page, 'dev', 'coins', 1000);
  const slot = page.getByTestId('slot-archer');
  const mark = page.getByTestId('tile-cursor');
  const said = page.getByTestId('announcer');

  // Picking a tower from the keyboard brings out the tile cursor, and says so.
  await page.keyboard.press('1');
  await expect(slot).toHaveAttribute('aria-pressed', 'true');
  await expect(mark).toBeVisible();
  await expect(said).toContainText('Archer in hand');

  // Each arrow moves one tile, in the direction pressed as the screen shows it.
  const keys: Record<string, Tile> = {};
  const want: Record<string, (a: Cursor, b: Cursor) => boolean> = {
    ArrowUp: (a, b) => b.sy < a.sy, ArrowRight: (a, b) => b.sx > a.sx, ArrowDown: (a, b) => b.sy > a.sy, ArrowLeft: (a, b) => b.sx < a.sx,
  };
  for (const key of Object.keys(want)) {
    const a = (await cursor(page))!;
    const b = await press(page, key);
    expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z), key).toBe(1);
    expect(want[key]!(a, b), `${key} moves that way on screen`).toBe(true);
    keys[key] = { x: b.x - a.x, z: b.z - a.z };
  }
  expect(new Set(Object.values(keys).map((d) => `${d.x},${d.z}`)).size).toBe(4);

  // The road is refused, in words and by the cursor's state, and nothing is built.
  const road = await page.evaluate(() => {
    const g = (window as never as { __game: { sim: { map: { tiles: { x: number; z: number; type: string }[] } } } }).__game;
    const tl = g.sim.map.tiles.find((o) => o.type === 'PATH')!;
    return { x: tl.x, z: tl.z };
  });
  await walkTo(page, keys, road);
  await expect(mark).toHaveAttribute('data-state', 'blocked');
  await page.keyboard.press('Enter');
  await expect(said).toContainText('Cannot build here: that is the road.');
  expect((await state(page)).towers.length).toBe(0);

  // A free tile takes it; the cursor is drawn where the game says that tile is.
  const first = (await call<Tile[]>(page, 'freeTiles', 1))[0]!;
  await walkTo(page, keys, first);
  await expect(mark).toHaveAttribute('data-state', 'build');
  const at = await call<{ x: number; y: number }>(page, 'tileScreen', first.x, first.z);
  const c = (await cursor(page))!;
  expect(Math.hypot(c.sx - at.x, c.sy - at.y)).toBeLessThan(60);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).towers.length).toBe(1);
  await expect(said).toContainText('Archer placed');
  await expect(slot).toHaveAttribute('aria-pressed', 'false');
  await expect(mark).toBeVisible();

  // A double press locks the tower in: Enter (or Space) places, and it stays in hand.
  await page.waitForTimeout(500);
  await expect(async () => {
    await page.keyboard.press('1');
    await page.keyboard.press('1');
    await expect(page.getByTestId('place-mode')).toHaveAttribute('aria-checked', 'true', { timeout: 500 });
  }).toPass({ timeout: 30_000, intervals: [600] });
  await expect(said).toContainText('Many: each Enter places another');
  for (let n = 2; n <= 3; n++) {
    await walkTo(page, keys, (await call<Tile[]>(page, 'freeTiles', 1))[0]!);
    await page.keyboard.press(n === 2 ? 'Enter' : 'Space');
    await expect.poll(async () => (await state(page)).towers.length).toBe(n);
    await expect(slot).toHaveAttribute('aria-pressed', 'true');
  }
  await page.keyboard.press('Escape');
  await expect(slot).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('place-mode')).toHaveAttribute('aria-checked', 'false');

  // Enter on a tower's tile selects it; U upgrades it.
  const tower = (await state(page)).towers[0]!;
  await walkTo(page, keys, tower);
  await expect(mark).toHaveAttribute('data-state', 'tower');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  await expect(said).toContainText('Selected');
  await page.keyboard.press('u');
  await expect.poll(async () => (await state(page)).towers.find((o) => o.id === tower.id)!.tier).toBe(1);

  // The brackets step through the towers, and the panel's buttons are a Tab away.
  await page.keyboard.press(']');
  await expect.poll(async () => { const k = (await cursor(page))!; return k.x === tower.x && k.z === tower.z; }).toBe(false);
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  let reached = false;
  for (let n = 0; n < 40 && !reached; n++) {
    await page.keyboard.press('Tab');
    reached = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'targeting');
  }
  expect(reached).toBe(true);

  // Escape lets go of the tower, then of the cursor, and only then would it pause.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tower-panel')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(mark).toHaveCount(0);
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  expect(problems).toEqual([]);
});
