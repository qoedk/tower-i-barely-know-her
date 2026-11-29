import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

/** The stage view's transition state, read through the debug API. */
const phase = (page: Page): Promise<string | null> =>
  page.evaluate(
    () =>
      (window as never as { __game: { game: { session: { view: { phase: string } } | null } } }).__game.game
        .session?.view.phase ?? null,
  );

const view = (page: Page, method: 'assemble' | 'collapse'): Promise<number> =>
  page.evaluate(async (m) => {
    const v = (
      window as never as { __game: { game: { session: { view: Record<string, () => Promise<void>> } } } }
    ).__game.game.session.view;
    const t = performance.now();
    await v[m]!();
    return performance.now() - t;
  }, method);

test('a stage assembles block by block, stays playable meanwhile, and collapses', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'start', 'greece', 'superEasy', 3);
  expect(
    await phase(page),
    'the stage opens mid-assembly (or has just finished on a very slow machine)',
  ).toMatch(/assembling|ready/);
  // Input is never held back by the animation.
  expect(await call(page, 'place', 'archer', 8, 11)).toBe(true);
  const waited = await view(page, 'assemble');
  expect(await phase(page)).toBe('ready');
  expect(waited, 'the assembly takes about a second and a half and no longer').toBeLessThan(2500);
  // Give the software renderer a few frames, then check the budget of §4.3.
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  const draws = await call<number>(page, 'drawCalls');
  expect(draws).toBeLessThanOrEqual(150);
  const fall = await view(page, 'collapse');
  expect(await phase(page)).toBe('gone');
  expect(fall).toBeGreaterThan(500);
  expect(fall).toBeLessThan(2500);
  expect(problems).toEqual([]);
});

test('reduced motion skips the assembly and the collapse', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'start', 'greece', 'superEasy', 3);
  expect(await phase(page)).toBe('ready');
  expect(await view(page, 'assemble')).toBeLessThan(100);
  expect(await view(page, 'collapse')).toBeLessThan(100);
  expect(await phase(page)).toBe('gone');
  expect(problems).toEqual([]);
});

test('the Greek bridge: one soldier is drawn on the deck and one beneath it, and tall ground picks true', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'start', 'greece', 'superEasy', 3);
  // The view sizes its canvas and fits its camera on its first frames; picking before then meets no ground.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))),
      ),
  );
  const r = await page.evaluate(() => {
    interface P {
      x: number;
      y: number;
      z: number;
    }
    interface V {
      toScreen(x: number, y: number, z: number): { x: number; y: number };
      groundY(x: number, z: number): number;
      pickTile(x: number, y: number): { x: number; z: number } | null;
      render(dt: number): void;
      canvas: HTMLCanvasElement;
    }
    interface S {
      phase: string;
      spawnEnemy(kind: string, route: number, dist: number): P & { baseSpeed: number };
    }
    const g = (
      window as never as { __game: { advance(n: number): void; game: { session: { view: V; sim: S } } } }
    ).__game;
    const { view, sim } = g.game.session;
    sim.phase = 'wave';
    // (13, 6) is passed at distance 18 on the ground and at 36 on the deck.
    const under = sim.spawnEnemy('soldier', 0, 18),
      over = sim.spawnEnemy('soldier', 0, 36);
    under.baseSpeed = over.baseSpeed = 0;
    g.advance(2);
    view.render(0);
    const box = view.canvas.getBoundingClientRect();
    const at = (x: number, y: number, z: number) => {
      const p = view.toScreen(x, y, z);
      return view.pickTile(p.x + box.left, p.y + box.top);
    };
    return {
      same: under.x === over.x && under.z === over.z,
      lift: over.y - under.y,
      apart: view.toScreen(under.x, under.y, under.z).y - view.toScreen(over.x, over.y, over.z).y,
      // With a soldier on each level, an effect at their shared spot lands on one of the two surfaces.
      effect: view.groundY(over.x, over.z),
      court: at(14.2, 1.5, 2.8),
      ridge: at(8, 3.5, 3),
      quay: at(8, 0.5, 11),
      // Half-way up the great wall: the ray meets the upper terrace's face, not the ground behind it.
      wall: at(5, 2.3, 6.5),
    };
  });
  expect(r.same).toBe(true);
  expect(r.lift).toBe(1.5);
  expect(r.apart, 'the deck is drawn clearly above the road').toBeGreaterThan(20);
  expect([1.5, 3]).toContain(r.effect);
  expect(r.court).toEqual({ x: 14, z: 3 });
  expect(r.ridge).toEqual({ x: 8, z: 3 });
  expect(r.quay).toEqual({ x: 8, z: 11 });
  expect(r.wall).toEqual({ x: 5, z: 6 });
  expect(await call(page, 'place', 'archer', 14, 6), 'nothing is built under the deck').toBe(false);
  expect(await call(page, 'place', 'archer', 14, 3), 'the sunken court is a tower spot').toBe(true);
  expect(problems).toEqual([]);
});
