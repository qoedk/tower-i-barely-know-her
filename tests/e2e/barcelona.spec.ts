import { expect, test } from '@playwright/test';
import { boot, call, state } from './helpers';

interface Debug {
  start(w: string, d: string, seed?: number): void;
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  waterTiles(tower: string, n: number): { x: number; z: number }[];
  state(): { phase: string | null; wave: number; towers: { id: number }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] }; towers: { water?: boolean }[] };
  game: {
    session: {
      view: {
        canvas: HTMLCanvasElement;
        assemble(): Promise<void>;
        toScreen(x: number, y: number, z: number): { x: number; y: number };
        pickTile(x: number, y: number): { x: number; z: number } | null;
      };
    } | null;
  };
}

test('Barcelona: on the map as a real island, opens, towers float off the beach, every build tile picks true, the fire-run is announced, and it can be won', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'goto', 'map');
  // Built, so its card is a real island drawn from its own map and no longer says "soon".
  const card = page.getByTestId('world-barcelona');
  await expect(card).toContainText('Barcelona');
  await expect(card).toContainText('The Unfinished Spires');
  await expect(card).not.toHaveAttribute('data-state', 'soon');
  expect(await card.locator('svg.island polygon').count()).toBeGreaterThan(150);

  const built = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.start('barcelona', 'superEasy', 21);
    g.dev('coins', 200_000);
    const road = g.sim.map.tiles.filter((t) => t.type === 'PATH');
    const spots = g
      .freeTiles(400)
      .map((t) => ({ t, n: road.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) <= 2.5).length }))
      .sort((a, b) => b.n - a.n);
    const raise = (): void => {
      const towers = g.state().towers;
      for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
    };
    const kinds = ['archer', 'storm', 'frost', 'catapult', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'tide', 'archer'];
    kinds.forEach((id, i) => {
      const at = spots[i * 3]?.t;
      if (at && g.place(id, at.x, at.z)) raise();
    });
    // The sea off the beach and the harbour take the four water forms, nearest the seafront road first.
    for (const [i, id] of ['archer', 'frost', 'archer', 'tide', 'archer', 'archer', 'bell', 'archer'].entries()) {
      const at = g.waterTiles(id, 24)[i * 2];
      if (at && g.place(id, at.x, at.z)) raise();
    }
    return { all: g.state().towers.length, afloat: g.sim.towers.filter((t) => t.water).length };
  });
  expect(built.all).toBeGreaterThanOrEqual(14);
  expect(built.afloat).toBeGreaterThanOrEqual(6);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);
  // A pointer on the centre of any buildable tile picks that tile: in the grid, on the beach, on the parapet and on the hill.
  const wrong = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    const v = g.game.session!.view,
      box = v.canvas.getBoundingClientRect();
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

  // The fire-run is announced before the sparks fly, in words and in a caption, and the draw calls hold while they do.
  await call(page, 'settings', { captions: true });
  await call(page, 'play');
  await call(page, 'advance', 330);
  await call(page, 'dev', 'stageEvent');
  await call(page, 'advance', 2);
  await expect(page.getByTestId('stage-warning')).toHaveText('Drums. The fire-run is coming down the Diagonal: Physical shots will be lost in the sparks.');
  await expect(page.getByTestId('captions')).toContainText('[the world stirs]');
  await call(page, 'advance', 300);
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

  const end = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    for (let i = 0; i < 900; i++) {
      const s = g.state();
      if (s.phase === 'victory' || s.phase === 'defeat') break;
      if (s.phase === 'between' || s.phase === 'prepare') g.play();
      g.advance(240);
    }
    return g.state().phase;
  });
  expect(end).toBe('victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
  expect((await state(page)).result?.won).toBe(true);
  expect(problems).toEqual([]);
});

test.describe('an upright phone, 412×915', () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true });

  test('the whole island is on the screen and every build tile can still be tapped', async ({ page }) => {
    const problems = await boot(page, '&world=barcelona&difficulty=superEasy&seed=4');
    const off = await page.evaluate(() => {
      const g = (window as never as { __game: Debug }).__game;
      const v = g.game.session!.view,
        box = v.canvas.getBoundingClientRect();
      return g.sim.map.tiles
        .filter((t) => t.type === 'BUILD' || t.type === 'HIGH')
        .filter((t) => {
          const p = v.toScreen(t.x, t.y, t.z);
          const hit = v.pickTile(p.x + box.left, p.y + box.top);
          return p.x < 0 || p.y < 0 || p.x > box.width || p.y > box.height || !hit || hit.x !== t.x || hit.z !== t.z;
        })
        .map((t) => `${t.x},${t.z}`);
    });
    expect(off).toEqual([]);
    expect(problems).toEqual([]);
  });
});
