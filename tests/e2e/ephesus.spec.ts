// The Temple of Artemis at Ephesus (decision 56): an ancient wonder, reached from the map's chapter of wonders.
import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

interface Named { name: string; visible: boolean; count?: number; instanceMatrix?: { array: ArrayLike<number> } }
interface Debug {
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  state(): { phase: string | null; wave: number; world: string; towers: { id: number }[]; enemies: { id: number; kind: string }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] }; enemies: { kind: string; dist: number; dead: boolean; flying: boolean }[] };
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
    g.dev('coins', 300_000);
    const road = g.sim.map.tiles.filter((t) => t.type === 'PATH');
    const spots = g.freeTiles(400).map((t) => ({ t, n: road.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) <= 2.5).length })).sort((a, b) => b.n - a.n);
    const one = ['archer', 'storm', 'frost', 'archer', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'storm', 'archer'];
    [...one, ...one].forEach((id, i) => {
      const at = spots[i * 2]?.t;
      if (!at || !g.place(id, at.x, at.z)) return;
      const towers = g.state().towers;
      for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
    });
    return g.state().towers.length;
  });

/** How many sheets of flood water are showing, and whether anybody on foot is on the first planks. */
const river = (page: Page): Promise<{ sheets: number; bees: number[] }> =>
  page.evaluate(() => {
    const scene = (window as never as { __game: Debug }).__game.game.session!.view.scene;
    return { sheets: scene.getObjectByName('highWater')?.count ?? -1, bees: Array.from(scene.getObjectByName('bees')?.instanceMatrix?.array ?? []).slice(12, 15) };
  });

test('the Temple of Artemis: a wonder on the map, open on Super Easy, the river rises over the planks, every tile picks true and it can be won', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: false });
  await call(page, 'goto', 'map');
  // It stands in the chapter of wonders, not among the doors off the map, and says what opens it.
  const card = page.getByTestId('wonders').getByTestId('bonus-ephesus');
  await expect(card).toHaveAttribute('data-state', 'locked');
  await expect(card).toContainText('Wonder');
  await expect(card).toContainText('The Temple of Artemis');
  await expect(card).toContainText('Clear Kanagawa to find it');
  await expect(page.getByTestId('bonus-stages').getByTestId('bonus-ephesus')).toHaveCount(0);
  await card.click();
  await expect(page.getByTestId('briefing-title')).toHaveText('A Forest of Columns on Soft Ground');
  await expect(page.getByTestId('bonus-note')).toContainText('An ancient wonder');
  // A wonder has no codex page, so the briefing says what its bosses do.
  await expect(page.getByTestId('boss-does-miniBoss')).toContainText('One bound');
  await expect(page.getByTestId('boss-does-boss')).toContainText('Root up');
  await expect(page.getByTestId('difficulty-medium')).toBeDisabled();
  await expect(page.getByTestId('purist')).toHaveCount(0);
  await expect(page.getByTestId('endless')).toHaveCount(0);
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.state().world)).toBe('ephesus');

  expect(await defend(page)).toBeGreaterThanOrEqual(16);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

  // A pointer on the centre of any buildable tile picks that tile: neither the temple nor the reeds are in the way.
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

  // High water: the river is in its bed, the banner warns, and then every inland water tile wears a sheet of flood.
  expect((await river(page)).sheets).toBe(0);
  await call(page, 'play');
  await call(page, 'advance', 330);
  await call(page, 'dev', 'stageEvent');
  await expect(page.getByText('the river is rising')).toBeVisible();
  await call(page, 'advance', 300);
  await expect.poll(async () => (await river(page)).sheets, { timeout: 30_000 }).toBeGreaterThan(50);
  // The bees are about: one of them is somewhere else a moment later.
  const a = (await river(page)).bees;
  await expect.poll(async () => (await river(page)).bees.some((v, i) => Math.abs(v - a[i]!) > 0.01), { timeout: 30_000 }).toBe(true);

  const end = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    for (let i = 0; i < 900; i++) {
      const s = g.state();
      if (s.phase === 'victory' || s.phase === 'defeat') break;
      g.play();
      g.advance(240);
    }
    return g.state().phase;
  });
  expect(end).toBe('victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
  await expect(page.getByTestId('results').getByTestId('bonus-note')).toContainText('An ancient wonder');
  await expect(page.getByTestId('result-xp')).toHaveCount(0);
  await expect(page.getByTestId('play-endless')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('under reduced motion the bees and the fires hold still, and the flood is simply there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: true });
  await call(page, 'start', 'ephesus', 'superEasy', 4);
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect.poll(async () => (await river(page)).bees.length).toBe(3);
  const a = (await river(page)).bees;
  await call(page, 'play');
  await call(page, 'advance', 330);
  await call(page, 'dev', 'stageEvent');
  await call(page, 'advance', 300);
  await expect.poll(async () => (await river(page)).sheets, { timeout: 30_000 }).toBeGreaterThan(50);
  expect((await river(page)).bees).toEqual(a);
  expect(problems).toEqual([]);
});
