// The Lighthouse of Alexandria (decision 56): an ancient wonder, reached from its own chapter on the map, with a lamp that turns.
import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

interface Named { name: string; visible: boolean; count?: number; rotation: { y: number } }
interface Debug {
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  profile(name?: string): number;
  state(): { phase: string | null; wave: number; world: string; towers: { id: number }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] } };
  game: {
    meta: { applyResult(r: unknown): unknown; profile: { value: Record<string, unknown> | null } };
    session: {
      view: {
        canvas: HTMLCanvasElement;
        time: number;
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
    ['archer', 'storm', 'frost', 'archer', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'storm', 'arcane', 'sun', 'archer'].forEach((id, i) => {
      const at = spots[i * 3]?.t;
      if (!at || !g.place(id, at.x, at.z)) return;
      const towers = g.state().towers;
      for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
    });
    return g.state().towers.length;
  });

/** What the lamp's own meshes are doing: how many tiles are in the pool of light, how its mirror and the gulls are turned. */
const lamp = (page: Page): Promise<{ pool: number; edges: number; mirror: number; gulls: number; time: number } | null> =>
  page.evaluate(() => {
    const view = (window as never as { __game: Debug }).__game.game.session?.view, scene = view?.scene;
    const pool = scene?.getObjectByName('alexandria-pool'), edges = scene?.getObjectByName('alexandria-edges'), mirror = scene?.getObjectByName('alexandria-mirror'), gulls = scene?.getObjectByName('alexandria-gulls');
    if (!view || !pool || !edges || !mirror || !gulls) return null;
    return { pool: pool.count ?? 0, edges: edges.count ?? 0, mirror: mirror.rotation.y, gulls: gulls.rotation.y, time: view.time };
  });

/** Clear the seven shores on Medium behind the scenes: a player who has just beaten Kanagawa. */
const reachKanagawa = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.profile('Ada');
    const stats = { kills: 0, miniBossKills: 0, bossKills: 0, leaks: 0, coinsEarned: 0, wavesCleared: 10, towersBuilt: 0, towerTypes: [], powersActive: 0, powersAlwaysOn: 0, eggs: 0 };
    let opened: string[] = [];
    for (const world of ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa']) {
      const r = g.game.meta.applyResult({ world, difficulty: 'medium', won: true, lives: 20, maxLives: 20, seconds: 600, wave: 10, stats, eggs: [false, false, false], endless: false }) as { rewards?: { unlockedBonus?: string[] } };
      opened = r.rewards?.unlockedBonus ?? opened;
    }
    return opened;
  });

test('the Lighthouse of Alexandria: in its own chapter on the map, open on Super Easy, the lamp turns, every tile picks true and it can be won', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: false });
  await call(page, 'goto', 'map');
  // The wonders have a heading of their own, apart from the doors off the map.
  const card = page.getByTestId('wonders').getByTestId('bonus-alexandria');
  await expect(card).toHaveAttribute('data-state', 'locked');
  await expect(card).toContainText('Wonder');
  await expect(page.getByTestId('bonus-stages').getByTestId('bonus-alexandria')).toHaveCount(0);
  await card.click();
  await expect(page.getByTestId('briefing-title')).toHaveText('A Tower, and Proud of It');
  await expect(page.getByTestId('bonus-note')).toContainText('ancient wonder');
  // A bonus stage has no codex page, so the briefing says what its bosses do.
  await expect(page.getByTestId('boss-does-miniBoss')).toContainText('Letting off steam');
  await expect(page.getByTestId('boss-does-boss')).toContainText('Changing shape');
  await expect(page.getByTestId('difficulty-medium')).toBeDisabled();
  await expect(page.getByTestId('difficulty-superEasy')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.state().world)).toBe('alexandria');

  expect(await defend(page)).toBeGreaterThanOrEqual(10);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

  // A pointer on the centre of any buildable tile picks that tile: nothing on the board is in the way.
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

  // By daylight the lamp is dark: no pool of light, no edges.
  await expect.poll(() => lamp(page)).not.toBeNull();
  expect((await lamp(page))!.pool).toBe(0);
  // The second wave: four seconds for the wick, then the beam is out, lying on the board, and it turns.
  await call(page, 'dev', 'jumpWave', 2);
  await call(page, 'play');
  await call(page, 'advance', 60 * (5 + 4 + 3));
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect.poll(async () => (await lamp(page))!.pool, { timeout: 30_000 }).toBeGreaterThan(20);
  const a = (await lamp(page))!;
  expect(a.edges).toBeGreaterThan(10);
  await call(page, 'advance', 60 * 6);
  await expect.poll(async () => Math.abs((await lamp(page))!.mirror - a.mirror), { timeout: 30_000 }).toBeGreaterThan(0.2);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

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
  await expect(page.getByTestId('results').getByTestId('bonus-note')).toContainText('ancient wonder');
  await expect(page.getByTestId('result-xp')).toHaveCount(0);
  await page.getByTestId('to-map').click();
  await expect(page.getByTestId('bonus-alexandria')).toHaveAttribute('data-state', 'locked', { timeout: 10_000 });
  expect(problems).toEqual([]);
});

test('after Kanagawa the chapter is open; under reduced motion the gulls hold still and the lamp still shows where it falls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  expect(await reachKanagawa(page)).toContain('alexandria');
  await call(page, 'settings', { reducedMotion: true });
  await call(page, 'goto', 'map');
  await expect(page.getByTestId('bonus-alexandria')).toHaveAttribute('data-state', 'open');
  await call(page, 'start', 'alexandria', 'superEasy', 4);
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect.poll(() => lamp(page)).not.toBeNull();
  await call(page, 'dev', 'jumpWave', 2);
  await call(page, 'play');
  await call(page, 'advance', 60 * (5 + 4 + 8));
  // The beam is the game's state, not decoration: it is drawn wherever the simulation has it.
  await expect.poll(async () => (await lamp(page))!.pool, { timeout: 30_000 }).toBeGreaterThan(20);
  const a = (await lamp(page))!;
  await expect.poll(async () => (await lamp(page))!.time - a.time, { timeout: 60_000 }).toBeGreaterThan(1);
  expect((await lamp(page))!.gulls).toBe(a.gulls);
  expect(problems).toEqual([]);
});
