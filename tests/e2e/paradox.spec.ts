// The Impossible Stair (v1.2): a bonus stage reached from the map, outside the campaign.
import { expect, test, type Page } from '@playwright/test';
import { boot, call, state, reopen } from './helpers';

interface Debug {
  start(w: string, d: string, seed?: number): void;
  dev(a: string, n?: number, s?: string): boolean;
  place(t: string, x: number, z: number): boolean;
  upgrade(id: number): boolean;
  play(): boolean;
  advance(n: number): void;
  freeTiles(n: number): { x: number; z: number }[];
  profile(name?: string): number;
  goto(screen: string): void;
  state(): { phase: string | null; wave: number; world: string; towers: { id: number }[]; enemies: { dist: number }[] };
  sim: { map: { tiles: { x: number; z: number; y: number; type: string }[]; portals: { ax: number; az: number; kind: string }[] }; devEnabled: boolean; coins: number };
  game: {
    meta: { applyResult(r: unknown): unknown; profile: { value: Record<string, unknown> | null } };
    session: {
      view: {
        canvas: HTMLCanvasElement; hover: { x: number; z: number } | null;
        assemble(): Promise<void>;
        toScreen(x: number, y: number, z: number): { x: number; y: number };
        pickTile(x: number, y: number): { x: number; z: number } | null;
      };
    } | null;
  };
}

/** Stand a strong mixed defence beside the road of the stage that is open, wherever its road runs. */
const defend = (page: Page, coins: boolean, twice = false): Promise<number> =>
  page.evaluate(([rich, double]) => {
    const g = (window as never as { __game: Debug }).__game;
    if (rich) g.dev('coins', 200_000);
    const road = g.sim.map.tiles.filter((t) => t.type === 'PATH');
    const spots = g.freeTiles(400).map((t) => ({ t, n: road.filter((p) => Math.hypot(p.x - t.x, p.z - t.z) <= 2.5).length })).sort((a, b) => b.n - a.n);
    const one = ['archer', 'storm', 'frost', 'catapult', 'arcane', 'sun', 'archer', 'storm', 'crane', 'archer', 'tide', 'archer'];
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

/** Clear the seven worlds on Medium behind the scenes, as a player who has finished the campaign. */
const finishCampaign = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    g.profile('Ada');
    const stats = { kills: 0, miniBossKills: 0, bossKills: 0, leaks: 0, coinsEarned: 0, wavesCleared: 10, towersBuilt: 0, towerTypes: [], powersActive: 0, powersAlwaysOn: 0, eggs: 0 };
    for (const world of ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa'])
      g.game.meta.applyResult({ world, difficulty: 'medium', won: true, lives: 20, maxLives: 20, seconds: 600, wave: 10, stats, eggs: [false, false, false], endless: false });
    const p = g.game.meta.profile.value!;
    return JSON.stringify([p.xp, p.stars, p.cleared, p.eggs, p.achievements, p.stats]);
  });
const campaignBooks = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const p = (window as never as { __game: Debug }).__game.game.meta.profile.value!;
    return JSON.stringify([p.xp, p.stars, p.cleared, p.eggs, p.achievements, p.stats]);
  });

test('the Impossible Stair: locked on the map, open on Super Easy, assembles, picks true and can be won without console errors', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'goto', 'map');
  // Seven shores as before, and one card off the map that says what it is and how to open it.
  await expect(page.locator('[data-testid^="world-"]')).toHaveCount(24);
  const card = page.getByTestId('bonus-paradox');
  await expect(card).toHaveAttribute('data-state', 'locked');
  await expect(card).toContainText('Bonus stage');
  await expect(card).toContainText('Clear Kanagawa to find it');
  await card.click();
  await expect(page.getByTestId('briefing-title')).toHaveText('A Study in Going Up');
  await expect(page.getByTestId('bonus-note')).toBeVisible();
  // Locked means the three real difficulties; the sandbox is open, as it is everywhere.
  await expect(page.getByTestId('difficulty-medium')).toBeDisabled();
  await expect(page.getByTestId('difficulty-superEasy')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('purist')).toHaveCount(0);
  await expect(page.getByTestId('endless')).toHaveCount(0);
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect((await page.evaluate(() => (window as never as { __game: Debug }).__game.state().world))).toBe('paradox');

  expect(await defend(page, true)).toBeGreaterThanOrEqual(8);
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect(await call<number>(page, 'drawCalls')).toBeLessThanOrEqual(150);
  // A pointer on the centre of any buildable tile picks that tile, the court of the stair and the plateau included.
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
  // A bonus result: the sandbox stamp, a note in place of XP and rank, and no way on to endless.
  await expect(page.getByTestId('sandbox-stamp')).toBeVisible();
  await expect(page.getByTestId('results').getByTestId('bonus-note')).toBeVisible();
  await expect(page.getByTestId('result-xp')).toHaveCount(0);
  await expect(page.getByTestId('result-rank')).toHaveCount(0);
  await expect(page.getByTestId('play-endless')).toHaveCount(0);
  await expect(page.getByTestId('next-world')).toHaveCount(0);
  await page.getByTestId('to-map').click();
  await expect(page.getByTestId('bonus-paradox')).toHaveAttribute('data-state', 'locked', { timeout: 10_000 });
  expect(problems).toEqual([]);
});

test('after Kanagawa it is open: leave in the middle of a wave, Continue, the same run, win it, and the campaign has not moved', async ({ page }) => {
  const problems = await boot(page);
  const before = await finishCampaign(page);
  await call(page, 'goto', 'map');
  const card = page.getByTestId('bonus-paradox');
  await expect(card).toHaveAttribute('data-state', 'open');
  await card.click();
  await expect(page.getByTestId('difficulty-medium')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('difficulty-easy').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  // A real purse does not pay for the test's defence, and the dev panel is not open outside the sandbox.
  await page.evaluate(() => { (window as never as { __game: Debug }).__game.sim.coins = 400_000; });
  expect(await defend(page, false, true)).toBeGreaterThanOrEqual(16);
  expect((await run(page, 'wave4')).wave).toBe(4);
  // Walk some of wave 4 through the doors and onto the stair, then leave without warning.
  await call(page, 'advance', 900);
  expect((await page.evaluate(() => (window as never as { __game: Debug }).__game.state().enemies.length))).toBeGreaterThan(0);
  const saved = await page.evaluate(() => {
    const r = (JSON.parse(localStorage.getItem('tibkh:profile.0') ?? '{}') as { run?: { waveIndex: number; coins: number; lives: number; towers: unknown[]; config: { world: string } } }).run;
    return r ? { world: r.config.world, wave: r.waveIndex + 1, coins: r.coins, lives: r.lives, towers: r.towers.length } : null;
  });
  expect(saved, 'the run was autosaved when wave 3 ended').toMatchObject({ world: 'paradox', wave: 4 });
  await reopen(page);
  await expect(page.getByTestId('continue-detail')).toContainText('The Impossible Stair');
  await expect(page.getByTestId('continue-detail')).toContainText('wave 4 of 10');
  await page.getByTestId('continue').click();
  await page.waitForFunction(() => (window as never as { __game: Debug }).__game.state().phase !== null, null, { timeout: 30_000 });
  const s = await state(page);
  expect({ wave: s.wave, coins: s.coins, lives: s.lives, towers: s.towers.length }).toEqual({ wave: saved!.wave, coins: saved!.coins, lives: saved!.lives, towers: saved!.towers });
  expect((await run(page, 'victory')).phase).toBe('victory');
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 20_000 });
  await expect(page.getByTestId('result-stars')).toBeVisible();
  await expect(page.getByTestId('result-best')).toContainText('a new best');
  // Stars and a time on the card; nothing the campaign counts has changed.
  await page.getByTestId('to-map').click();
  await expect(page.getByTestId('bonus-paradox').locator('.stars .on').first()).toBeVisible({ timeout: 10_000 });
  expect(await campaignBooks(page)).toBe(before);
  expect(problems).toEqual([]);
});

test('a door says where it leads: in words under the keyboard cursor, and as a dotted line on the stage', async ({ page }) => {
  const problems = await boot(page, '&world=paradox&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.assemble());
  type Cursor = { x: number; z: number; sx: number; sy: number };
  const cursor = (): Promise<Cursor | null> => call<Cursor | null>(page, 'cursor');
  const press = async (key: string): Promise<Cursor> => {
    const a = (await cursor())!;
    await page.keyboard.press(key);
    await expect.poll(async () => { const c = await cursor(); return !!c && (c.x !== a.x || c.z !== a.z); }).toBe(true);
    return (await cursor())!;
  };
  await page.keyboard.press('1');
  await expect(page.getByTestId('tile-cursor')).toBeVisible();
  const keys: Record<string, { x: number; z: number }> = {};
  for (const key of ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
    const a = (await cursor())!, b = await press(key);
    keys[key] = { x: b.x - a.x, z: b.z - a.z };
  }
  const door = await page.evaluate(() => {
    const p = (window as never as { __game: Debug }).__game.sim.map.portals.find((q) => q.kind === 'door')!;
    return { x: p.ax, z: p.az };
  });
  for (let n = 0; n < 80; n++) {
    const c = (await cursor())!;
    if (c.x === door.x && c.z === door.z) break;
    const key = Object.keys(keys).find((k) => { const d = keys[k]!; return (d.x !== 0 && Math.sign(door.x - c.x) === d.x) || (d.z !== 0 && Math.sign(door.z - c.z) === d.z); })!;
    await press(key);
  }
  expect(await cursor()).toMatchObject(door);
  await expect(page.getByTestId('announcer')).toContainText('Sun door: walkers go in here and come out at the other Sun door.');
  // The stage is told the same tile, which is what draws the dotted line to the twin; a tower is refused there.
  expect(await page.evaluate(() => (window as never as { __game: Debug }).__game.game.session!.view.hover)).toMatchObject(door);
  await expect(page.getByTestId('tile-cursor')).toHaveAttribute('data-state', 'blocked');
  await page.keyboard.press('Enter');
  expect((await state(page)).towers.length).toBe(0);
  await page.waitForTimeout(300);
  expect(problems).toEqual([]);
});

test('the Vanishing Point is meant to become two: a line says so, and the boss bar shows both bodies', async ({ page }) => {
  interface Body { kind: string; hp: number; maxHp: number; dead: boolean }
  const bodies = (): Promise<{ hp: number; maxHp: number }[]> =>
    page.evaluate(() => (window as never as { __game: { sim: { enemies: Body[] } } }).__game.sim.enemies.filter((e) => e.kind === 'boss' && !e.dead).map((e) => ({ hp: e.hp, maxHp: e.maxHp })));
  const hurt = (index: number, share: number): Promise<void> =>
    page.evaluate(([i, f]) => {
      const b = (window as never as { __game: { sim: { enemies: Body[] } } }).__game.sim.enemies.filter((e) => e.kind === 'boss' && !e.dead)[i!]!;
      b.hp = f! > 1 ? f! : b.maxHp * f!;
    }, [index, share] as const);
  const problems = await boot(page);
  await call(page, 'start', 'paradox', 'superEasy', 3);
  await expect(page.getByTestId('hud')).toBeVisible();
  await call(page, 'dev', 'spawn', 0, 'boss');
  await call(page, 'advance', 60 * 4);
  const bar = page.getByTestId('bossbar');
  await expect(bar).toContainText('The Vanishing Point');
  await expect(page.getByTestId('boss-part')).toHaveCount(0);
  expect(await bodies()).toHaveLength(1);

  // At half health it parts. One dry line says it was meant; the bar becomes two thin bars under the one name.
  await hurt(0, 0.5);
  await call(page, 'advance', 60 * 3);
  expect(await bodies()).toHaveLength(2);
  await expect(bar).toHaveAttribute('data-parts', '2');
  await expect(bar).toContainText('The Vanishing Point');
  await expect(bar).toContainText('in two places');
  await expect(bar).toHaveAttribute('aria-label', /The Vanishing Point, in 2 bodies: [\d,]+ health between them/);
  await expect(page.getByTestId('bossbar')).toHaveCount(1);
  const parts = page.getByTestId('boss-part');
  await expect(parts).toHaveCount(2);
  await expect(page.locator('.toast')).toHaveText('It has gone in two directions at once.');
  await expect(page.getByTestId('announcer')).toContainText('The Vanishing Point has split into two bodies. Both must fall.');
  const width = (i: number): Promise<number> => parts.nth(i).locator('.fill').evaluate((el) => parseFloat((el as HTMLElement).style.width));
  expect(await width(0)).toBeGreaterThan(90);
  expect(await width(1)).toBeGreaterThan(90);
  // Each bar is one body: wound the second and only its bar falls.
  await hurt(1, 2);
  await call(page, 'advance', 1);
  await expect.poll(() => width(1)).toBeLessThan(2);
  expect(await width(0)).toBeGreaterThan(90);
  // The briefing says so beforehand.
  await call(page, 'profile', 'Ada');
  await call(page, 'goto', 'map');
  await page.getByTestId('bonus-paradox').click();
  await expect(page.getByTestId('briefing')).toContainText('at half health it becomes two bodies, on purpose');
  expect(problems).toEqual([]);
});
