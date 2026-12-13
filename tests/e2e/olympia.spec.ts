// The Statue of Zeus at Olympia (decision 56): an ancient wonder, reached from its own chapter on the map, with races on the track.
import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

interface Named { name: string; visible: boolean; position: { x: number; y: number; z: number } }
interface Debug {
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  pause(on: boolean): void;
  freeTiles(n: number): { x: number; z: number }[];
  state(): { phase: string | null; wave: number; world: string; towers: { id: number }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] } };
  game: {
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
    ['archer', 'storm', 'frost', 'archer', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'storm', 'archer'].forEach((id, i) => {
      const at = spots[i * 3]?.t;
      if (!at || !g.place(id, at.x, at.z)) return;
      const towers = g.state().towers;
      for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
    });
    return g.state().towers.length;
  });

/** What the stadium shows: whether the chevrons are on the track, how high the judges' pennant is, and where the first swallow is. */
const stadium = (page: Page): Promise<{ chevrons: boolean; pennant: number; swallow: number[] } | null> =>
  page.evaluate(() => {
    const scene = (window as never as { __game: Debug }).__game.game.session?.view.scene;
    const chevrons = scene?.getObjectByName('olympia-chevrons'), pennant = scene?.getObjectByName('olympia-pennant'), swallow = scene?.getObjectByName('olympia-swallow-0');
    if (!chevrons || !pennant || !swallow) return null;
    return { chevrons: chevrons.visible, pennant: pennant.position.y, swallow: [swallow.position.x, swallow.position.y, swallow.position.z] };
  });

test('Olympia: in the wonders\' chapter, open on Super Easy, a race is called and run, every tile picks true and it can be won', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: false });
  await call(page, 'goto', 'map');
  const card = page.getByTestId('wonders').getByTestId('bonus-olympia');
  await expect(card).toHaveAttribute('data-state', 'locked');
  await expect(card).toContainText('Wonder');
  await card.click();
  await expect(page.getByTestId('briefing-title')).toHaveText('Seated, and Still the Tallest');
  await expect(page.getByTestId('boss-does-miniBoss')).toContainText('Off the mark');
  await expect(page.getByTestId('boss-does-boss')).toContainText('The haunted turn');
  await expect(page.getByTestId('difficulty-medium')).toBeDisabled();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.state().world)).toBe('olympia');

  expect(await defend(page)).toBeGreaterThanOrEqual(10);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

  // A pointer on the centre of any buildable tile picks that tile: no temple, treasury or tree is in the way.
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

  // With the track quiet there are no chevrons on it and the pennant is down.
  await expect.poll(() => stadium(page)).not.toBeNull();
  const quiet = (await stadium(page))!;
  expect(quiet.chevrons).toBe(false);
  // A race called by hand: the trumpet is said, then the field runs and the chevrons show the way, with the pennant up.
  await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    // Only the test moves the clock here, so a busy machine cannot run the race out before it is looked at.
    g.pause(true);
    g.play();
    g.advance(60 * 6);
    g.dev('stageEvent');
    g.advance(30);
  });
  await expect(page.getByTestId('stage-warning')).toContainText('trumpet');
  await page.evaluate(() => (window as never as { __game: Debug }).__game.advance(60 * 4));
  await expect.poll(async () => (await stadium(page))!.chevrons, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await stadium(page))!.pennant, { timeout: 30_000 }).toBeGreaterThan(quiet.pennant + 0.3);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);
  await call(page, 'pause', false);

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
  expect(problems).toEqual([]);
});

test('under reduced motion the swallows hold still, and a race still shows on the track', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: true });
  await call(page, 'start', 'olympia', 'superEasy', 4);
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect.poll(() => stadium(page)).not.toBeNull();
  const a = (await stadium(page))!;
  await page.waitForTimeout(1500);
  expect((await stadium(page))!.swallow).toEqual(a.swallow);
  // The race is the game's state, not decoration: it is drawn whenever the simulation has one.
  await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    // Only the test moves the clock here, so a busy machine cannot run the race out before it is looked at.
    g.pause(true);
    g.play();
    g.advance(60 * 6);
    g.dev('stageEvent');
    g.advance(60 * 5);
  });
  await expect.poll(async () => (await stadium(page))!.chevrons, { timeout: 30_000 }).toBe(true);
  expect(problems).toEqual([]);
});
