// The Ink Mountains (DECISIONS 38): a second bonus stage, reached from the map, with a dragon in its sky.
import { expect, test, type Page } from '@playwright/test';
import { boot, call, state, reopen } from './helpers';

interface Named { name: string; visible: boolean; children: Named[]; userData: { head?: [number, number, number]; fade?: number }; count?: number }
interface Debug {
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  pause(on: boolean): void;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  profile(name?: string): number;
  state(): { phase: string | null; wave: number; world: string; towers: { id: number }[]; enemies: { dist: number }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] }; coins: number };
  game: {
    meta: { applyResult(r: unknown): unknown; profile: { value: Record<string, unknown> | null } };
    session: {
      view: {
        canvas: HTMLCanvasElement;
        /** The stage's own clock in seconds: it is what the dragon flies by, and a loaded machine runs it slow. */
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
const defend = (page: Page, coins: boolean, twice = false): Promise<number> =>
  page.evaluate(([rich, double]) => {
    const g = (window as never as { __game: Debug }).__game;
    if (rich) g.dev('coins', 200_000);
    const road = g.sim.map.tiles.filter((t) => t.type === 'PATH');
    const spots = g.freeTiles(400).map((t) => ({ t, n: road.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) <= 2.5).length })).sort((a, b) => b.n - a.n);
    const one = ['archer', 'storm', 'frost', 'archer', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'storm', 'archer'];
    const kinds = double ? [...one, ...one] : one;
    kinds.forEach((id, i) => {
      const at = spots[i * (double ? 2 : 3)]?.t;
      if (!at || !g.place(id, at.x, at.z)) return;
      const towers = g.state().towers;
      for (let k = 0; k < 4; k++) g.upgrade(towers[towers.length - 1]!.id);
    });
    return g.state().towers.length;
  }, [coins, twice] as const);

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

/** Clear the first five worlds on Medium behind the scenes: a player who has just beaten China. */
const reachChina = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.profile('Ada');
    const stats = { kills: 0, miniBossKills: 0, bossKills: 0, leaks: 0, coinsEarned: 0, wavesCleared: 10, towersBuilt: 0, towerTypes: [], powersActive: 0, powersAlwaysOn: 0, eggs: 0 };
    for (const world of ['greece', 'egypt', 'aztec', 'norse', 'china'])
      g.game.meta.applyResult({ world, difficulty: 'medium', won: true, lives: 20, maxLives: 20, seconds: 600, wave: 10, stats, eggs: [false, false, false], endless: false });
    const p = g.game.meta.profile.value!;
    return JSON.stringify([p.xp, p.stars, p.cleared, p.eggs, p.achievements, p.stats]);
  });
const campaignBooks = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const p = (window as never as { __game: Debug }).__game.game.meta.profile.value!;
    return JSON.stringify([p.xp, p.stars, p.cleared, p.eggs, p.achievements, p.stats]);
  });

/** Where the dragon's head is, and what it is made of. */
const dragon = (page: Page): Promise<{ head: [number, number, number]; time: number; parts: number; shown: boolean; scenery: boolean[] } | null> =>
  page.evaluate(() => {
    const view = (window as never as { __game: Debug }).__game.game.session?.view, scene = view?.scene;
    const d = scene?.getObjectByName('ink-dragon');
    if (!view || !scene || !d?.userData.head) return null;
    return { head: d.userData.head, time: view.time, parts: d.children.length, shown: d.visible, scenery: ['ink-peaks', 'ink-mist'].map((n) => !!scene.getObjectByName(n)) };
  });
const moved = (a: [number, number, number], b: [number, number, number]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('the Ink Mountains: locked on the map, open on Super Easy, the dragon flies, every tile picks true and it can be won', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: false });
  await call(page, 'goto', 'map');
  // Seven shores as before, and two cards off the map, each saying what opens it.
  await expect(page.locator('[data-testid^="world-"]')).toHaveCount(24);
  await expect(page.getByTestId('bonus-stages').locator('.bonus-card')).toHaveCount(2);
  const card = page.getByTestId('bonus-ink');
  await expect(card).toHaveAttribute('data-state', 'locked');
  await expect(card).toContainText('Bonus stage');
  await expect(card).toContainText('Clear Ancient China to find it');
  await expect(page.getByTestId('bonus-paradox')).toContainText('Clear Kanagawa to find it');
  await card.click();
  await expect(page.getByTestId('briefing-title')).toHaveText('Mostly Left Blank, on Purpose');
  await expect(page.getByTestId('bonus-note')).toBeVisible();
  // A bonus stage has no codex page, so the briefing says what its bosses do.
  await expect(page.getByTestId('boss-does-miniBoss')).toContainText('Spilled ink');
  await expect(page.getByTestId('boss-does-boss')).toContainText('Into the mist');
  await expect(page.getByTestId('difficulty-medium')).toBeDisabled();
  await expect(page.getByTestId('difficulty-superEasy')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('purist')).toHaveCount(0);
  await expect(page.getByTestId('endless')).toHaveCount(0);
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.state().world)).toBe('ink');

  expect(await defend(page, true)).toBeGreaterThanOrEqual(8);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);

  // The dragon: a body, a head, legs and a pearl, among real peaks and mist, and it is going somewhere, slowly.
  await expect.poll(() => dragon(page)).not.toBeNull();
  const a = (await dragon(page))!;
  expect(a.parts).toBe(4);
  expect(a.scenery).toEqual([true, true]);
  expect(a.shown).toBe(true);
  await expect.poll(async () => moved(a.head, (await dragon(page))!.head), { timeout: 60_000 }).toBeGreaterThan(0.5);
  const b = (await dragon(page))!;
  // Majestic, not frantic: between a stroll and a walk, measured by the stage's own clock.
  const speed = moved(a.head, b.head) / (b.time - a.time);
  expect(speed).toBeGreaterThan(0.3);
  expect(speed).toBeLessThan(4);

  // A pointer on the centre of any buildable tile picks that tile: nothing in the painting is in the way.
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

  expect((await run(page, 'victory')).phase).toBe('victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
  await expect(page.getByTestId('sandbox-stamp')).toBeVisible();
  await expect(page.getByTestId('results').getByTestId('bonus-note')).toBeVisible();
  await expect(page.getByTestId('result-xp')).toHaveCount(0);
  await expect(page.getByTestId('play-endless')).toHaveCount(0);
  await page.getByTestId('to-map').click();
  await expect(page.getByTestId('bonus-ink')).toHaveAttribute('data-state', 'locked', { timeout: 10_000 });
  expect(problems).toEqual([]);
});

test('under reduced motion the dragon holds one pose, in sight, and nothing else in the painting stirs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'settings', { reducedMotion: true });
  await call(page, 'start', 'ink', 'superEasy', 4);
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect.poll(() => dragon(page)).not.toBeNull();
  const a = (await dragon(page))!;
  await expect.poll(async () => (await dragon(page))!.time - a.time, { timeout: 60_000 }).toBeGreaterThan(1);
  const b = (await dragon(page))!;
  expect(moved(a.head, b.head)).toBe(0);
  expect(b.shown).toBe(true);
  // The pose it holds is a near one: not thinned away into the mist.
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.scene.getObjectByName('ink-dragon')!.userData.fade)).toBeLessThan(0.2);
  expect(problems).toEqual([]);
});

test('after China it is open: leave in the middle of a wave, Continue, the same run, win it, and the campaign has not moved', async ({ page }) => {
  const problems = await boot(page);
  const before = await reachChina(page);
  await call(page, 'goto', 'map');
  const card = page.getByTestId('bonus-ink');
  await expect(card).toHaveAttribute('data-state', 'open');
  // The other bonus stage waits for its own world.
  await expect(page.getByTestId('bonus-paradox')).toHaveAttribute('data-state', 'locked');
  await card.click();
  await page.getByTestId('difficulty-easy').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  // A real purse does not pay for the test's defence, and the dev panel is not open outside the sandbox.
  await page.evaluate(() => { (window as never as { __game: Debug }).__game.sim.coins = 400_000; });
  expect(await defend(page, false, true)).toBeGreaterThanOrEqual(16);
  // Only the test moves the clock from here: on a busy machine the real-time loop could otherwise clear wave 4 before anyone looks.
  await call(page, 'pause', true);
  expect((await run(page, 'wave4')).wave).toBe(4);
  const onBoard = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    for (let i = 0; i < 60 && g.state().enemies.length === 0; i++) g.advance(15);
    return g.state().enemies.length;
  });
  expect(onBoard, 'wave 4 is under way when the player leaves').toBeGreaterThan(0);
  const saved = await page.evaluate(() => {
    const r = (JSON.parse(localStorage.getItem('tibkh:profile.0') ?? '{}') as { run?: { waveIndex: number; coins: number; lives: number; towers: unknown[]; config: { world: string } } }).run;
    return r ? { world: r.config.world, wave: r.waveIndex + 1, coins: r.coins, lives: r.lives, towers: r.towers.length } : null;
  });
  expect(saved, 'the run was autosaved when wave 3 ended').toMatchObject({ world: 'ink', wave: 4 });
  await reopen(page);
  await expect(page.getByTestId('continue-detail')).toContainText('The Ink Mountains');
  await expect(page.getByTestId('continue-detail')).toContainText('wave 4 of 10');
  await page.getByTestId('continue').click();
  await page.waitForFunction(() => (window as never as { __game: Debug }).__game.state().phase !== null, null, { timeout: 30_000 });
  const s = await state(page);
  expect({ wave: s.wave, coins: s.coins, lives: s.lives, towers: s.towers.length }).toEqual({ wave: saved!.wave, coins: saved!.coins, lives: saved!.lives, towers: saved!.towers });
  expect((await run(page, 'victory')).phase).toBe('victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
  await expect(page.getByTestId('result-stars')).toBeVisible();
  await expect(page.getByTestId('result-best')).toContainText('a new best');
  await page.getByTestId('to-map').click();
  await expect(page.getByTestId('bonus-ink').locator('.stars .on').first()).toBeVisible({ timeout: 10_000 });
  expect(await campaignBooks(page)).toBe(before);
  expect(problems).toEqual([]);
});
