// The Hanging Gardens of Babylon (decision 56): an ancient wonder, reached from its own chapter on the map.
import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

interface Named { name: string; count?: number; userData: { level?: number }; instanceMatrix?: { array: ArrayLike<number> } }
interface Debug {
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  state(): { phase: string | null; wave: number; world: string; towers: { id: number }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] } };
  game: {
    session: {
      view: {
        canvas: HTMLCanvasElement;
        scene: { getObjectByName(name: string): Named | undefined };
        assemble(): Promise<void>;
        toScreen(x: number, y: number, z: number): { x: number; y: number };
        pickTile(x: number, y: number): { x: number; z: number } | null;
      };
    } | null;
  };
}

/** Stand a strong mixed defence beside the road, wherever it runs. */
const defend = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.dev('coins', 200_000);
    const road = g.sim.map.tiles.filter((t) => t.type === 'PATH');
    const spots = g.freeTiles(400).map((t) => ({ t, n: road.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) <= 2.5).length })).sort((a, b) => b.n - a.n);
    ['archer', 'storm', 'frost', 'archer', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'storm', 'archer'].forEach((id, i) => {
      const at = spots[i * 3]?.t;
      if (!at || !g.place(id, at.x, at.z)) return;
      const towers = g.state().towers;
      for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
    });
    return g.state().towers.length;
  });

/** How far the sluice boards are up, as the view last drew it, and how many fords show water. */
const fords = (page: Page): Promise<{ level: number; sheets: number } | null> =>
  page.evaluate(() => {
    const o = (window as never as { __game: Debug }).__game.game.session?.view.scene.getObjectByName('babylon-fords');
    return o ? { level: o.userData.level ?? -1, sheets: o.count ?? -1 } : null;
  });
const screw = (page: Page): Promise<number[] | null> =>
  page.evaluate(() => {
    const o = (window as never as { __game: Debug }).__game.game.session?.view.scene.getObjectByName('babylon-screw');
    return o?.instanceMatrix ? Array.from(o.instanceMatrix.array).slice(12, 15) : null;
  });

test('the Hanging Gardens: a wonder on the map, open on Super Easy, the water runs, every tile picks true and it can be won', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: false });
  await call(page, 'goto', 'map');
  // It stands in the chapter of the ancient wonders, not among the doors off the map, and says what opens it.
  const card = page.getByTestId('wonders').getByTestId('bonus-babylon');
  await expect(card).toHaveAttribute('data-state', 'locked');
  await expect(card).toContainText('Wonder');
  await expect(card).toContainText('Clear Kanagawa to find it');
  await expect(page.getByTestId('bonus-stages').getByTestId('bonus-babylon')).toHaveCount(0);
  await card.click();
  await expect(page.getByTestId('briefing-title')).toHaveText('Watered Daily, Uphill');
  await expect(page.getByTestId('bonus-note')).toBeVisible();
  await expect(page.getByTestId('boss-does-miniBoss')).toContainText('Toss');
  await expect(page.getByTestId('boss-does-boss')).toContainText('The long neck');
  await expect(page.getByTestId('difficulty-medium')).toBeDisabled();
  await expect(page.getByTestId('difficulty-superEasy')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.state().world)).toBe('babylon');

  expect(await defend(page)).toBeGreaterThanOrEqual(8);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

  // The garden is alive: water on every fall, and the screw turning.
  await expect.poll(() => fords(page)).toEqual({ level: 0, sheets: 0 });
  const before = (await screw(page))!;
  await expect.poll(async () => {
    const now = (await screw(page))!;
    return Math.hypot(now[0]! - before[0]!, now[1]! - before[1]!, now[2]! - before[2]!);
  }, { timeout: 60_000 }).toBeGreaterThan(0.02);

  // A pointer on the centre of any buildable tile picks that tile: nothing in the garden is in the way.
  const wrong = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    const v = g.game.session!.view, box = v.canvas.getBoundingClientRect();
    return g.sim.map.tiles
      .filter((t) => t.type === 'BUILD' || t.type === 'HIGH')
      .filter((t) => {
        const p = v.toScreen(t.x, t.y, t.z);
        const hit = v.pickTile(p.x + box.left, p.y + box.top);
        return !hit || hit.x !== t.x || hit.z !== t.z;
      })
      .map((t) => `${t.x},${t.z}`);
  });
  expect(wrong, 'tiles whose centre picks another tile').toEqual([]);

  // The Watering, called by hand: the warning is said, the boards lift, and all four fords run.
  await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.play();
    g.advance(60 * 6);
    g.dev('stageEvent');
    g.advance(30);
  });
  await expect(page.getByTestId('stage-warning')).toContainText('sluice boards');
  await page.evaluate(() => (window as never as { __game: Debug }).__game.advance(60 * 5));
  await expect.poll(() => fords(page), { timeout: 30_000 }).toEqual({ level: 1, sheets: 4 });

  const end = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    for (let i = 0; i < 900; i++) {
      const s = g.state();
      if (s.phase === 'victory' || s.phase === 'defeat') break;
      g.advance(240);
    }
    return g.state().phase;
  });
  expect(end).toBe('victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
  await expect(page.getByTestId('results').getByTestId('bonus-note')).toBeVisible();
  await expect(page.getByTestId('result-xp')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('under reduced motion the screw and the falls hold still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: true });
  await call(page, 'start', 'babylon', 'superEasy', 4);
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect.poll(() => screw(page)).not.toBeNull();
  const a = (await screw(page))!;
  await page.waitForTimeout(1500);
  expect(await screw(page)).toEqual(a);
  expect(problems).toEqual([]);
});
