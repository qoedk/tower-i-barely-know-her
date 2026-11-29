import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

/**
 * Decision 37: the camera is turned a little, per shape of screen, so that the island is drawn larger without
 * touching a map. Everything here asks the view where things are; nothing assumes the classic diagonal.
 */

const WORLDS = ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa'];
const STAGES = [...WORLDS, 'training', 'paradox'];

/**
 * Pixels on screen per tile edge (one world unit) at the default zoom in v1.2.1, before the camera was turned:
 * measured with the old fit on a 412 by 915 phone held upright and on a 1280 by 720 desktop window.
 */
const BEFORE: Record<string, { phone: number; desktop: number }> = {
  greece: { phone: 14.76, desktop: 27.21 },
  egypt: { phone: 14.76, desktop: 25.03 },
  aztec: { phone: 15.66, desktop: 25.31 },
  norse: { phone: 13.28, desktop: 30.67 },
  china: { phone: 13.67, desktop: 21.96 },
  japan: { phone: 13.18, desktop: 25.27 },
  kanagawa: { phone: 13.6, desktop: 28.72 },
  training: { phone: 17.82, desktop: 33.95 },
  paradox: { phone: 13.93, desktop: 25.23 },
};

interface View {
  canvas: HTMLCanvasElement;
  camera: { left: number; right: number };
  viewAngle: { yaw: number; pitch: number; name: string };
  zoomed: boolean;
  assemble(): Promise<void>;
  zoomBy(f: number): void;
  panBy(x: number, y: number): void;
  groundY(x: number, z: number): number;
  toScreen(x: number, y: number, z: number): { x: number; y: number };
  pickTile(x: number, y: number): { x: number; z: number } | null;
}
interface Debug {
  start(world: string, difficulty: string, seed: number): void;
  sim: { map: { monument: { x: number; z: number }; tiles: { x: number; z: number; y: number; type: string }[] } };
  game: { session: { view: View } };
}

interface Measure {
  name: string;
  yaw: number;
  pitch: number;
  /** Pixels per tile edge. */
  unit: number;
  /** Bounds of the island's ground on screen. */
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** The top of Her, roughly: 3.5 units above Her tile. */
  crown: number;
  /** Build tiles whose centre picks another tile. */
  wrong: string[];
  /** Screen direction of one step along +x and along +z. */
  ax: { x: number; y: number };
  az: { x: number; y: number };
}

async function measure(page: Page, world: string): Promise<Measure> {
  await page.evaluate(async (w) => {
    const g = (window as never as { __game: Debug }).__game;
    g.start(w, 'superEasy', 5);
    await g.game.session.view.assemble();
  }, world);
  return page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    const v = g.game.session.view,
      box = v.canvas.getBoundingClientRect(),
      map = g.sim.map;
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (const t of map.tiles) {
      if (t.type === 'VOID') continue;
      for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) {
        const p = v.toScreen(t.x + dx, t.y, t.z + dz);
        left = Math.min(left, p.x);
        right = Math.max(right, p.x);
        top = Math.min(top, p.y);
        bottom = Math.max(bottom, p.y);
      }
    }
    const o = v.toScreen(0, 0, 0),
      a = v.toScreen(1, 0, 0),
      b = v.toScreen(0, 0, 1);
    const mon = map.monument;
    return {
      ...v.viewAngle,
      unit: v.canvas.clientWidth / (v.camera.right - v.camera.left),
      left,
      right,
      top,
      bottom,
      crown: v.toScreen(mon.x, v.groundY(mon.x, mon.z) + 3.5, mon.z).y,
      wrong: map.tiles
        .filter((t) => t.type === 'BUILD' || t.type === 'HIGH')
        .filter((t) => {
          const p = v.toScreen(t.x, t.y, t.z);
          const hit = v.pickTile(p.x + box.left, p.y + box.top);
          return !hit || hit.x !== t.x || hit.z !== t.z;
        })
        .map((t) => `${t.x},${t.z}`),
      ax: { x: a.x - o.x, y: a.y - o.y },
      az: { x: b.x - o.x, y: b.y - o.y },
    };
  });
}

test('an upright phone: the camera turns towards the long axis and every island is clearly larger', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: true });
  const gains: string[] = [];
  for (const world of STAGES) {
    const m = await measure(page, world);
    const gain = m.unit / BEFORE[world]!.phone;
    gains.push(`${world} ${m.unit.toFixed(1)} px (+${Math.round((gain - 1) * 100)}%)`);
    if (world === 'paradox') {
      // Its optical tricks only close from the exact diagonal: it keeps the classic view and the closer fit.
      expect(m.name, 'paradox keeps the diagonal').toBe('iso');
      expect(gain, 'paradox: the closer fit alone').toBeGreaterThan(1.03);
    } else {
      expect(m.name, `${world}: the upright view`).toBe('tall');
      expect(gain, `${world}: tiles at least 12% larger than in v1.2.1`).toBeGreaterThan(1.12);
    }
    // Still the same toy diorama: both visible faces of a box stay visible and the view is not top-down.
    expect(m.yaw).toBeGreaterThan(20);
    expect(m.yaw).toBeLessThan(70);
    expect(m.pitch).toBeGreaterThan(30);
    expect(m.pitch).toBeLessThan(46);
    // No wall hides more ground than it did from the diagonal, along either axis (so nor does a bridge deck).
    const cot = 1 / Math.tan((m.pitch * Math.PI) / 180);
    expect(cot * Math.sin((m.yaw * Math.PI) / 180), `${world}: hidden behind a wall, along x`).toBeLessThanOrEqual(1.0001);
    expect(cot * Math.cos((m.yaw * Math.PI) / 180), `${world}: hidden behind a wall, along z`).toBeLessThanOrEqual(1.0001);
    expect(m.ax.x, '+x still runs to the right and down the screen').toBeGreaterThan(0);
    expect(m.ax.y).toBeGreaterThan(0);
    expect(m.az.x, '+z still runs to the left and down the screen').toBeLessThan(0);
    expect(m.az.y).toBeGreaterThan(0);
    // Framed in the free area: inside the window, under the top bar and its banner, above the bottom bars.
    expect(m.left, `${world}: left edge`).toBeGreaterThanOrEqual(4);
    expect(m.right, `${world}: right edge`).toBeLessThanOrEqual(408);
    expect(m.crown, `${world}: Her crown is below the banner`).toBeGreaterThan(152);
    expect(m.top, `${world}: the ground is below the banner`).toBeGreaterThan(152);
    expect(m.bottom, `${world}: the ground ends above the bars`).toBeLessThan(world === 'training' ? 915 - 207 : 915 - 200);
    // (The Training Ground has one tile, 6,3, that stands behind its neighbour from the diagonal as well.)
    expect(m.wrong.filter((t) => world !== 'training' || t !== '6,3'), `${world}: build tiles whose centre picks another tile`).toEqual([]);
  }
  expect(problems).toEqual([]);
});

for (const size of [
  { width: 1280, height: 720, pad: 126, foot: 84 },
  { width: 844, height: 390, pad: 90, foot: 70 },
])
  test(`${size.width}x${size.height}: a wide screen keeps the diagonal and a closer fit; every build tile picks true`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    const problems = await boot(page);
    await call(page, 'settings', { reducedMotion: true });
    const gains: string[] = [];
    for (const world of STAGES) {
      const m = await measure(page, world);
      expect(m.name, world).toBe('iso');
      if (size.width === 1280) {
        const gain = m.unit / BEFORE[world]!.desktop;
        gains.push(`${world} ${m.unit.toFixed(1)} px (+${Math.round((gain - 1) * 100)}%)`);
        expect(gain, `${world}: tiles larger than in v1.2.1`).toBeGreaterThan(1.03);
      }
      expect(m.ax.x).toBeGreaterThan(0);
      expect(m.ax.y).toBeGreaterThan(0);
      expect(m.az.x).toBeLessThan(0);
      expect(m.az.y).toBeGreaterThan(0);
      // A phone on its side (decision 41): the bars of a campaign stage stand down the sides, 164 px on the left and
      // 132 on the right, and the island has the height between the wave card and the foot of the screen. (The
      // yard is measured here as an ordinary stage; entered as the Training Ground it keeps its bars top and bottom.)
      const sides = size.height <= 500;
      expect(m.left, `${world}: left edge`).toBeGreaterThanOrEqual(sides ? 160 : 4);
      expect(m.right, `${world}: right edge`).toBeLessThanOrEqual(size.width - (sides ? 128 : 4));
      expect(m.crown, `${world}: Her crown is below the wave card`).toBeGreaterThan((sides ? 60 : size.pad) - 6);
      expect(m.bottom, `${world}: the ground ends above the tower bar`).toBeLessThan(size.height - (sides ? 8 : size.foot));
      expect(m.wrong.filter((t) => world !== 'training' || t !== '6,3'), `${world}: build tiles whose centre picks another tile`).toEqual([]);
    }
    expect(problems).toEqual([]);
  });

test('the turned view is the zoom-out limit: pinch and pan work from it and return to it, and a resize chooses again', async ({
  page,
}) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: true });
  const base = await measure(page, 'greece');
  const probe = (): Promise<{ unit: number; zoomed: boolean; x: number; name: string }> =>
    page.evaluate(() => {
      const g = (window as never as { __game: Debug }).__game;
      const v = g.game.session.view,
        mon = g.sim.map.monument;
      return {
        unit: v.canvas.clientWidth / (v.camera.right - v.camera.left),
        zoomed: v.zoomed,
        x: v.toScreen(mon.x, 0, mon.z).x,
        name: v.viewAngle.name,
      };
    });
  const view = (fn: string, ...args: number[]): Promise<void> =>
    page.evaluate(
      ([f, a]) => {
        const v = (window as never as { __game: Debug }).__game.game.session.view as never as Record<string, (...n: number[]) => void>;
        v[f as string]!(...(a as number[]));
      },
      [fn, args] as const,
    );
  // Zooming out past the fit does nothing.
  await view('zoomBy', 0.4);
  expect((await probe()).zoomed).toBe(false);
  expect((await probe()).unit).toBeCloseTo(base.unit, 3);
  // Zoom in, pan, and the picture follows the finger; every build tile still picks true while zoomed.
  await view('zoomBy', 2);
  const zoomed = await probe();
  expect(zoomed.zoomed).toBe(true);
  expect(zoomed.unit).toBeCloseTo(base.unit * 2, 2);
  await view('panBy', 60, 0);
  expect((await probe()).x - zoomed.x).toBeCloseTo(60, 0);
  const wrong = await page.evaluate(() => {
    const g = (window as never as { __game: Debug }).__game;
    const v = g.game.session.view,
      box = v.canvas.getBoundingClientRect();
    return g.sim.map.tiles
      .filter((t) => t.type === 'BUILD' || t.type === 'HIGH')
      .filter((t) => {
        const p = v.toScreen(t.x, t.y, t.z);
        const hit = v.pickTile(p.x + box.left, p.y + box.top);
        return !hit || hit.x !== t.x || hit.z !== t.z;
      }).length;
  });
  expect(wrong, 'tiles that pick wrong while zoomed and panned').toBe(0);
  await view('zoomBy', 0.1);
  const back = await probe();
  expect(back.zoomed).toBe(false);
  expect(back.unit).toBeCloseTo(base.unit, 3);
  expect(back.name).toBe('tall');

  // Turn the phone on its side: the view is chosen again for the new shape, and back.
  await page.setViewportSize({ width: 915, height: 412 });
  await expect.poll(async () => (await probe()).name).toBe('iso');
  await page.setViewportSize({ width: 412, height: 915 });
  await expect.poll(async () => (await probe()).name).toBe('tall');
  await expect.poll(async () => Math.abs((await probe()).unit - base.unit)).toBeLessThan(0.01);
  expect(problems).toEqual([]);
});

test('an upright window with a keyboard: each arrow still moves the tile cursor its own way on the screen', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  interface Cursor { x: number; z: number; sx: number; sy: number }
  const cursor = (): Promise<Cursor | null> => call<Cursor | null>(page, 'cursor');
  await page.keyboard.press('1');
  await expect.poll(async () => !!(await cursor())).toBe(true);
  const want: Record<string, (a: Cursor, b: Cursor) => boolean> = {
    ArrowUp: (a, b) => b.sy < a.sy,
    ArrowRight: (a, b) => b.sx > a.sx,
    ArrowDown: (a, b) => b.sy > a.sy,
    ArrowLeft: (a, b) => b.sx < a.sx,
  };
  const steps = new Set<string>();
  for (const key of Object.keys(want)) {
    const a = (await cursor())!;
    await page.keyboard.press(key);
    await expect.poll(async () => { const c = await cursor(); return !!c && (c.x !== a.x || c.z !== a.z); }).toBe(true);
    const b = (await cursor())!;
    expect(Math.abs(b.x - a.x) + Math.abs(b.z - a.z), key).toBe(1);
    expect(want[key]!(a, b), `${key} moves that way on screen`).toBe(true);
    steps.add(`${b.x - a.x},${b.z - a.z}`);
  }
  expect(steps.size, 'four keys, four directions: every tile can be reached').toBe(4);
  expect(problems).toEqual([]);
});
