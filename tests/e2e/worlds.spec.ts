import { expect, test, type Page } from '@playwright/test';
import { boot, call, state, reopen } from './helpers';

const WORLDS = ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'] as const;

interface Debug {
  start(w: string, d: string, seed?: number): void;
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  waterTiles(tower: string, n: number): { x: number; z: number }[];
  state(): { phase: string | null; wave: number; towers: { id: number }[]; enemies: unknown[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] } };
  game: {
    session: {
      view: {
        phase: string;
        canvas: HTMLCanvasElement;
        assemble(): Promise<void>;
        toScreen(x: number, y: number, z: number): { x: number; y: number };
        pickTile(x: number, y: number): { x: number; z: number } | null;
      };
    } | null;
  };
}

/** Stand a strong mixed defence beside the road, wherever this map's road happens to run. */
function build(page: Page, world: string, seed: number): Promise<number> {
  return page.evaluate(
    ([w, s]) => {
      const g = (window as never as { __game: Debug }).__game;
      g.start(w, 'superEasy', s);
      g.dev('coins', 200_000);
      const road = g.sim.map.tiles.filter((t) => t.type === 'PATH');
      const spots = g
        .freeTiles(400)
        .map((t) => ({ t, n: road.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) <= 2.5).length }))
        .sort((a, b) => b.n - a.n);
      const kinds = ['archer', 'storm', 'frost', 'catapult', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'tide', 'archer'];
      kinds.forEach((id, i) => {
        const at = spots[i * 3]?.t;
        if (!at || !g.place(id, at.x, at.z)) return;
        const towers = g.state().towers;
        for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
      });
      // Where the map has open water, a player floats towers on it (decision 39), and on a map that is mostly
      // water (Venice) there is no winning without them: the same defence takes to the water too, nearest the road.
      for (const [i, id] of ['archer', 'frost', 'archer', 'tide', 'archer', 'archer', 'bell', 'archer'].entries()) {
        const at = g.waterTiles(id, 24)[i * 2];
        if (!at || !g.place(id, at.x, at.z)) continue;
        const towers = g.state().towers;
        for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
      }
      return g.state().towers.length;
    },
    [world, seed] as const,
  );
}

const run = (page: Page, until: 'victory' | 'wave4'): Promise<{ phase: string | null; wave: number }> =>
  page.evaluate((goal) => {
    const g = (window as never as { __game: Debug }).__game;
    g.play();
    for (let i = 0; i < 900; i++) {
      const s = g.state();
      if (s.phase === 'victory' || s.phase === 'defeat' || (goal === 'wave4' && s.wave >= 4)) break;
      g.advance(240);
    }
    return { phase: g.state().phase, wave: g.state().wave };
  }, until);

for (const world of WORLDS) {
  test(`${world}: opens, assembles, every build tile picks true, and Super Easy can be won without console errors`, async ({ page }) => {
    const problems = await boot(page);
    expect(await build(page, world, 21)).toBeGreaterThanOrEqual(8);
    // The island builds itself and ends up ready, with something drawn inside the budget of §4.3.
    await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
    await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
    expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);
    // A pointer on the centre of any buildable tile picks that tile, however tall the ground around it.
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
    expect((await run(page, 'victory')).phase).toBe('victory');
    await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
    expect(problems).toEqual([]);
  });
}

test('Japan (bridges and a spiral): reload in the middle of a wave, Continue, same run, and it can still be won', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await build(page, 'japan', 8);
  expect((await run(page, 'wave4')).wave).toBe(4);
  // Walk some of wave 4 onto the bridges, then leave without warning.
  await call(page, 'advance', 600);
  const saved = await page.evaluate(() => {
    const run = (JSON.parse(localStorage.getItem('tibkh:profile.0') ?? '{}') as { run?: { waveIndex: number; coins: number; lives: number; towers: unknown[] } }).run;
    return run ? { wave: run.waveIndex + 1, coins: run.coins, lives: run.lives, towers: run.towers.length } : null;
  });
  expect(saved, 'the run was autosaved when wave 3 ended').toMatchObject({ wave: 4 });
  await reopen(page);
  await expect(page.getByTestId('continue-detail')).toContainText('wave 4 of 10');
  await page.getByTestId('continue').click();
  await page.waitForFunction(() => (window as never as { __game: Debug }).__game.state().phase !== null, null, { timeout: 30_000 });
  const s = await state(page);
  expect({ wave: s.wave, coins: s.coins, lives: s.lives, towers: s.towers.length }).toEqual(saved);
  expect((await run(page, 'victory')).phase).toBe('victory');
  expect(problems).toEqual([]);
});

test('stage after stage on one page: no console warnings, and nothing is left on the graphics card', async ({ page }) => {
  const problems = await boot(page);
  for (const world of ['egypt', 'kanagawa', 'norse']) {
    await call(page, 'start', world, 'superEasy', 2);
    // Arming a tower draws the hatched placement tint, a texture upload that once upset the next stage.
    await page.getByTestId('slot-archer').click();
    await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
    const left = await page.evaluate(async () => {
      const g = (window as never as { __game: Debug & { goto(s: string): void } }).__game;
      const view = g.game.session!.view as unknown as { renderer: { info: { memory: { geometries: number; textures: number } } } };
      g.goto('map');
      for (let i = 0; i < 80 && g.state().phase !== null; i++) await new Promise((r) => setTimeout(r, 50));
      for (let i = 0; i < 80 && g.game.session === null && document.querySelector('.sky'); i++) await new Promise((r) => setTimeout(r, 50));
      return { ...view.renderer.info.memory };
    });
    await expect(page.getByTestId('map')).toBeVisible({ timeout: 10_000 });
    expect(left, `${world} left geometry or textures behind`).toEqual({ geometries: 0, textures: 0 });
  }
  expect(problems).toEqual([]);
});

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true });

  test('tap a tower, tap a tile, confirm; a double tap turns the switch to Many and never zooms the page', async ({ page }) => {
    const problems = await boot(page);
    await call(page, 'start', 'greece', 'superEasy', 2);
    await expect(page.getByTestId('hud')).toBeVisible();
    const slot = page.getByTestId('slot-archer');
    await expect(page.locator('[data-testid^="slot-"]:visible')).toHaveCount(10);
    await slot.tap();
    // Nothing floats over the island while a tower is in hand: no Cancel pill, no card, no banner.
    await expect(page.getByTestId('cancel-action')).toHaveCount(0);
    await expect(page.getByTestId('tower-card')).toHaveCount(0);
    await expect(page.getByTestId('prepare-banner')).toHaveCount(0);
    await expect(page.getByTestId('slot-cancel')).toBeVisible();
    await page.waitForTimeout(500); // longer than the double-press window: this is a single tap
    const tiles = await page.evaluate(() => {
      const g = (window as never as { __game: Debug & { tileScreen(x: number, z: number): { x: number; y: number } } }).__game;
      return g.freeTiles(40).map((t) => g.tileScreen(t.x, t.z));
    });
    // The back row of the island sits highest on the screen, where a Cancel button once covered the tick.
    await page.touchscreen.tap(tiles[12]!.x, tiles[12]!.y);
    await page.getByTestId('confirm-place').tap();
    await expect.poll(async () => (await state(page)).towers.length).toBe(1);
    await expect(slot).toHaveAttribute('aria-pressed', 'false');
    // Two quick taps lock it in; each confirmed tile then places another.
    // (On a machine too busy to deliver two taps inside the double-press window the pair is simply tried again:
    // two slow taps pick the tower up and put it away, which leaves things as they were.)
    const box = (await slot.boundingBox())!;
    await expect(async () => {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await expect(page.getByTestId('place-mode')).toHaveAttribute('aria-checked', 'true', { timeout: 500 });
    }).toPass({ timeout: 30_000, intervals: [600] });
    for (const [i, n] of [[20, 2], [28, 3]] as const) {
      await page.touchscreen.tap(tiles[i]!.x, tiles[i]!.y);
      await page.getByTestId('confirm-place').tap();
      await expect.poll(async () => (await state(page)).towers.length).toBe(n);
    }
    await page.touchscreen.tap(tiles[30]!.x, tiles[30]!.y);
    await page.touchscreen.tap(tiles[30]!.x, tiles[30]!.y);
    expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBe(1);
    expect(problems).toEqual([]);
  });
});
