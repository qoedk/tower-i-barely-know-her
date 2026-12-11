// The Mausoleum at Halicarnassus (DECISIONS 56): an ancient wonder, reached from its own chapter on the map.
import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

interface Named { name: string; visible: boolean; userData: { above?: number[] }; position: { x: number; y: number; z: number } }
interface Debug {
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  profile(name?: string): number;
  state(): { phase: string | null; wave: number; lives: number; world: string; towers: { id: number }[]; enemies: { kind: string }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] } };
  game: {
    meta: { applyResult(r: unknown): unknown };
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
    for (const [i, id] of ['archer', 'storm', 'frost', 'archer', 'arcane', 'storm', 'archer', 'storm', 'crane', 'archer', 'arcane', 'storm'].entries()) {
      const at = spots[i * 3]?.t;
      if (!at || !g.place(id, at.x, at.z)) continue;
      const towers = g.state().towers;
      for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
    }
    return g.state().towers.length;
  });

/** The live pieces of the art: the horses on the roof, how far each hoist's block hangs above the road, and a gull. */
const live = (page: Page): Promise<{ team: boolean; above: number[]; gull: number[] } | null> =>
  page.evaluate(() => {
    const scene = (window as never as { __game: Debug }).__game.game.session?.view.scene;
    const team = scene?.getObjectByName('halicarnassus-team'), hoists = scene?.getObjectByName('halicarnassus-hoists');
    const gull = scene?.getObjectByName('halicarnassus-gull');
    return team && gull && hoists?.userData.above ? { team: team.visible, above: hoists.userData.above, gull: [gull.position.x, gull.position.y, gull.position.z] } : null;
  });

test('the Mausoleum: among the ancient wonders, locked until Kanagawa, open on Super Easy; a hoist comes down, the team leaves the roof, and it can be won', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: false });
  await call(page, 'goto', 'map');
  // Its card is in the chapter of wonders, not among the doors off the map, and says what opens it.
  const card = page.getByTestId('wonders').getByTestId('bonus-halicarnassus');
  await expect(card).toHaveAttribute('data-state', 'locked');
  await expect(card).toContainText('Wonder');
  await expect(card).toContainText('Clear Kanagawa to find it');
  await expect(page.getByTestId('bonus-stages').getByTestId('bonus-halicarnassus')).toHaveCount(0);
  await card.click();
  await expect(page.getByTestId('briefing-title')).toHaveText('A Tomb with a View');
  await expect(page.getByTestId('bonus-note')).toContainText('An ancient wonder');
  await expect(page.getByTestId('boss-does-miniBoss')).toContainText('Bound');
  await expect(page.getByTestId('boss-does-boss')).toContainText('Bolt');
  await expect(page.getByTestId('difficulty-medium')).toBeDisabled();
  await expect(page.getByTestId('difficulty-superEasy')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.state().world)).toBe('halicarnassus');

  expect(await defend(page)).toBeGreaterThanOrEqual(8);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

  // The four horses stand on the roof, and all three blocks hang well clear of the road.
  await expect.poll(() => live(page)).not.toBeNull();
  const rest = (await live(page))!;
  expect(rest.team).toBe(true);
  expect(rest.above).toHaveLength(3);
  for (const y of rest.above) expect(y).toBeGreaterThan(1.5);

  // A pointer on the centre of any buildable tile picks that tile: nothing in the town is in the way.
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

  // Wave 2 is the first the masons work in: 18 s after its first spawn the first hoist creaks and its block comes down.
  await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    for (let i = 0; i < 2000 && !(g.state().wave === 2 && g.state().phase === 'wave'); i++) {
      if (g.state().phase === 'between' || g.state().phase === 'prepare') g.play();
      g.advance(20);
    }
    g.advance(60 * 19);
  });
  await expect(page.getByTestId('stage-warning')).toContainText('A hoist is creaking');
  await page.evaluate(() => (window as never as { __game: Debug }).__game.advance(60 * 5));
  await expect.poll(async () => Math.min(...(await live(page))!.above), { timeout: 30_000 }).toBeLessThan(0.1);

  // Every wave, with the fixed defence, up to the boss. While the Loose Team is in the street the chariot on the
  // roof stands without its horses, and a hoist called out of turn still sets its block down.
  const boss = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    for (let i = 0; i < 900 && !g.state().enemies.some((e) => e.kind === 'boss'); i++) {
      const s = g.state();
      if (s.phase === 'victory' || s.phase === 'defeat') break;
      if (s.phase === 'between' || s.phase === 'prepare') g.play();
      g.advance(120);
    }
    g.dev('stageEvent');
    g.advance(60 * 5);
    return g.state().wave;
  });
  expect(boss).toBe(10);
  await expect.poll(async () => (await live(page))!.team, { timeout: 30_000 }).toBe(false);
  await expect.poll(async () => Math.min(...(await live(page))!.above), { timeout: 30_000 }).toBeLessThan(0.1);

  const end = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    for (let i = 0; i < 400 && g.state().phase !== 'victory' && g.state().phase !== 'defeat'; i++) g.advance(240);
    return [g.state().phase, g.state().lives];
  });
  // The fixed defence won with 85 lives of 100 when the stage was tuned.
  expect(end[0]).toBe('victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
  await expect(page.getByTestId('results').getByTestId('bonus-note')).toContainText('An ancient wonder');
  await expect(page.getByTestId('result-xp')).toHaveCount(0);
  await expect(page.getByTestId('play-endless')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('after Kanagawa the wonder is open on every difficulty, and the chapter counts what has been cleared', async ({ page }) => {
  const problems = await boot(page);
  await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.profile('Ada');
    const stats = { kills: 0, miniBossKills: 0, bossKills: 0, leaks: 0, coinsEarned: 0, wavesCleared: 10, towersBuilt: 0, towerTypes: [], powersActive: 0, powersAlwaysOn: 0, eggs: 0 };
    for (const world of ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'halicarnassus'])
      g.game.meta.applyResult({ world, difficulty: 'medium', won: true, lives: 20, maxLives: 20, seconds: 600, wave: 10, stats, eggs: [false, false, false], endless: false });
  });
  await call(page, 'goto', 'map');
  const card = page.getByTestId('bonus-halicarnassus');
  await expect(card).toHaveAttribute('data-state', 'open');
  await expect(card.locator('.stars .on').first()).toBeVisible();
  await expect(page.getByTestId('wonders-cleared')).toContainText('1 of ');
  await card.click();
  await expect(page.getByTestId('difficulty-hard')).toBeEnabled();
  await expect(page.getByTestId('purist')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('under reduced motion the gulls hold still, and a block still comes down where the simulation puts it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: true });
  await call(page, 'start', 'halicarnassus', 'superEasy', 4);
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect.poll(() => live(page)).not.toBeNull();
  const a = (await live(page))!;
  await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.dev('jumpWave', 2);
    g.play();
    g.advance(60 * 6);
    g.dev('stageEvent');
    g.advance(60 * 5);
  });
  // The block is the game's state, not decoration.
  await expect.poll(async () => Math.min(...(await live(page))!.above), { timeout: 30_000 }).toBeLessThan(0.1);
  expect((await live(page))!.gull).toEqual(a.gull);
  expect(problems).toEqual([]);
});
