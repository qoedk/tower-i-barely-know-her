import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

const WORLDS = ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa', 'saintmichel', 'venice', 'faroe', 'india', 'atlantis', 'copenhagen', 'barcelona', 'paris', 'vienna', 'budapest', 'milan', 'oslo', 'hamburg', 'strasbourg', 'helsingor', 'tromso', 'capetown'];

interface SkyReading {
  skies: number;
  /** Depths of the layers that are displayed, far to front. */
  depths: number[];
  /** Screen position of every shape, in document order. */
  at: { x: number; y: number }[];
  /** Shapes with a CSS animation running. */
  animated: number;
  /** The inline transform of each displayed layer. */
  shifts: string[];
  /** The page's clock at the reading, in seconds: a busy machine may take its time between two readings. */
  t: number;
}

const read = (page: Page): Promise<SkyReading> =>
  page.evaluate(() => {
    const layers = [...document.querySelectorAll<HTMLElement>('.sky .sky-layer')].filter(
      (l) => getComputedStyle(l).display !== 'none',
    );
    const shapes = [...document.querySelectorAll<HTMLElement>('.sky .sky-shape')];
    return {
      skies: document.querySelectorAll('.sky').length,
      depths: layers.map((l) => Number(l.dataset.depth)),
      at: shapes.map((s) => {
        const r = s.getBoundingClientRect();
        return { x: r.x, y: r.y };
      }),
      animated: shapes.filter((s) => getComputedStyle(s).animationName !== 'none').length,
      shifts: layers.map((l) => l.style.transform),
      t: performance.now() / 1000,
    };
  });

/** How many shapes stand somewhere else in the second reading. */
const moved = (a: SkyReading, b: SkyReading): number =>
  a.at.filter((p, i) => Math.hypot(p.x - b.at[i]!.x, p.y - b.at[i]!.y) > 0.25).length;

/** Splits the worlds into groups, one test each, so the long per-world sweeps run on several workers at once. */
const groups = <T,>(xs: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(xs.length / size) }, (_, i) => xs.slice(i * size, i * size + size));

for (const worlds of groups(WORLDS, 6))
test(`every world has a layered sky that drifts gently: ${worlds.join(', ')}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: false, quality: 'high' });
  for (const world of worlds) {
    await call(page, 'start', world, 'superEasy', 3);
    const a = await read(page);
    expect(a.skies, `${world}: one sky`).toBe(1);
    expect(a.depths, `${world}: four layers, far to front`).toEqual([0, 1, 2, 3]);
    expect(a.animated, `${world}: shapes that move by themselves`).toBeGreaterThanOrEqual(5);
    await page.waitForTimeout(1500);
    const b = await read(page);
    expect(moved(a, b), `${world}: shapes drift over a second and a half`).toBeGreaterThanOrEqual(3);
    // Calm: nothing in the sky travels faster than a slow walk across the screen.
    // (A strip or a cloud that has just started its pass again, out of sight, has jumped; that is not speed.)
    const steps = a.at.map((p, i) => Math.hypot(p.x - b.at[i]!.x, p.y - b.at[i]!.y)).filter((d) => d < 150);
    const fastest = Math.max(...steps) / Math.max(1.5, b.t - a.t);
    expect(fastest, `${world}: nothing hurries (pixels a second)`).toBeLessThan(27);
  }
  expect(problems).toEqual([]);
});

for (const worlds of groups(WORLDS, 6))
test(`reduced motion holds the sky still in every world: ${worlds.join(', ')}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: true });
  for (const world of worlds) {
    await call(page, 'start', world, 'superEasy', 3);
    await page.mouse.move(40, 40);
    const a = await read(page);
    expect(a.depths.length, `${world}: the layers are still there`).toBeGreaterThanOrEqual(3);
    expect(a.animated, `${world}: no shape animates`).toBe(0);
    await page.waitForTimeout(350);
    await page.mouse.move(1200, 650);
    const b = await read(page);
    expect(moved(a, b), `${world}: nothing moves`).toBe(0);
    expect(b.shifts.every((s) => s === ''), `${world}: no layer is shifted`).toBe(true);
  }
  expect(problems).toEqual([]);
});

test('the low tier drops the front layer and the pointer parallax; the sky follows the pointer and the camera otherwise', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: false, quality: 'low' });
  await call(page, 'start', 'greece', 'superEasy', 3);
  const shiftX = async (): Promise<number[]> =>
    (await read(page)).shifts.map((s) => Number(/translate3d\((-?[\d.]+)px/.exec(s)?.[1] ?? 0));
  /** The front-most layer's shift once the eased pointer has settled. */
  const settled = async (x: number, y: number): Promise<number[]> => {
    await page.mouse.move(x, y);
    // Software GL draws few frames a second, so wait for several readings in a row that agree. They never
    // agree exactly: the slow tide goes on moving every layer by a fraction of a pixel a second.
    let last = await shiftX(),
      calm = 0;
    await expect
      .poll(
        async () => {
          const now = await shiftX();
          calm = Math.abs(now[now.length - 1]! - last[last.length - 1]!) < 0.5 ? calm + 1 : 0;
          last = now;
          return calm;
        },
        { intervals: [300], timeout: 30_000 },
      )
      .toBeGreaterThanOrEqual(3);
    return last;
  };
  expect((await read(page)).depths, 'low: three layers').toEqual([0, 1, 2]);
  const lowLeft = await settled(5, 360),
    lowRight = await settled(1275, 360);
  expect(Math.abs(lowLeft[2]! - lowRight[2]!), 'low: the pointer does not move the sky').toBeLessThan(3);

  // The view reads its settings live: the front layer and the pointer parallax come back at once.
  await call(page, 'settings', { quality: 'high' });
  await expect.poll(async () => (await read(page)).depths).toEqual([0, 1, 2, 3]);
  const left = await settled(5, 360),
    right = await settled(1275, 360);
  expect(left[3]! - right[3]!, 'the front layer leans away from the pointer by a few pixels').toBeGreaterThan(6);
  expect(left[3]! - right[3]!).toBeLessThan(24);
  expect(left[0]! - right[0]!, 'the far layer barely stirs').toBeLessThan(4);

  // Zoomed in and panned, the near layers shift further than the far ones, and never by much.
  const centre = await settled(640, 360);
  await page.evaluate(() => {
    const v = (
      window as never as {
        __game: { game: { session: { view: { zoomBy(f: number): void; panBy(x: number, y: number): void } } } };
      }
    ).__game.game.session.view;
    v.zoomBy(2);
    v.panBy(-600, 0);
  });
  const panned = await settled(640, 360);
  const far = Math.abs(panned[0]! - centre[0]!),
    front = Math.abs(panned[3]! - centre[3]!);
  expect(front, 'the front layer follows the camera').toBeGreaterThan(8);
  expect(front).toBeLessThan(40);
  expect(far, 'the far layer follows it least').toBeLessThan(front / 2);
  expect(problems).toEqual([]);
});

test('the title diorama shows the same layered sky', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: false, quality: 'high' });
  await call(page, 'goto', 'title');
  await expect.poll(async () => (await read(page)).depths.length).toBeGreaterThanOrEqual(3);
  const a = await read(page);
  await page.waitForTimeout(1200);
  expect(moved(a, await read(page))).toBeGreaterThanOrEqual(2);
  expect(problems).toEqual([]);
});

const STAGES = [...WORLDS, 'training', 'paradox'];

interface Sway {
  /** Per shape: its layer's depth, and how far it stands from one end of the tide to the other. */
  shapes: { depth: number; name: string; moved: number }[];
  /** Shapes that are not inside a depth layer. */
  loose: number;
  tides: string[];
}

/**
 * Hold every shape's own animation where it is and put the tide at each end of its swing in turn: what is left
 * is the movement a shape gets from its layer alone, which is all that the still scenery has.
 */
const sway = (page: Page): Promise<Sway> =>
  page.evaluate(() => {
    const layers = [...document.querySelectorAll<HTMLElement>('.sky .sky-layer')];
    const shapes = [...document.querySelectorAll<HTMLElement>('.sky .sky-shape')];
    for (const sh of shapes) for (const an of sh.getAnimations()) an.pause();
    const at = (end: number): { x: number; y: number }[] => {
      for (const l of layers)
        for (const an of l.getAnimations()) {
          an.pause();
          // (The tide is started part of the way through, with a negative delay of up to two swings: count
          // from its true start, and use the third and fourth swings, which lie after the page's time zero.)
          const timing = an.effect!.getTiming();
          an.currentTime = (timing.delay ?? 0) + (2 + end) * Number(timing.duration);
        }
      return shapes.map((sh) => {
        const r = sh.getBoundingClientRect();
        return { x: r.x, y: r.y };
      });
    };
    const a = at(0),
      b = at(1);
    const out = {
      shapes: shapes.map((sh, i) => ({
        depth: Number((sh.parentElement as HTMLElement).dataset.depth ?? -1),
        name: sh.dataset.name ?? sh.style.cssText.slice(0, 60),
        moved: Math.hypot(a[i]!.x - b[i]!.x, a[i]!.y - b[i]!.y),
      })),
      loose: shapes.filter((sh) => !sh.parentElement?.classList.contains('sky-layer')).length,
      tides: layers.map((l) => getComputedStyle(l).animationName),
    };
    for (const l of layers) for (const an of l.getAnimations()) an.play();
    for (const sh of shapes) for (const an of sh.getAnimations()) an.play();
    return out;
  });

/** A pan (zoomed in, as a player pans). */
const pan = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const v = (
      window as never as {
        __game: { game: { session: { view: { zoomBy(f: number): void; panBy(x: number, y: number): void } } } };
      }
    ).__game.game.session.view;
    v.zoomBy(2);
    v.panBy(-500, 0);
  });

for (const size of [
  { width: 1280, height: 720 },
  { width: 412, height: 915 },
]) {
  for (const stages of groups(STAGES, 5))
  test(`${size.width}x${size.height}: the whole backdrop takes part in the parallax, scenery included, the far layer least: ${stages.join(', ')}`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const problems = await boot(page);
    await call(page, 'settings', { reducedMotion: false, quality: 'high' });
    for (const world of stages) {
      await call(page, 'start', world, 'superEasy', 3);
      const r = await sway(page);
      expect(r.shapes.length, `${world}: a backdrop`).toBeGreaterThanOrEqual(8);
      expect(r.loose, `${world}: every shape is in a depth layer`).toBe(0);
      expect(r.tides.every((n) => n === 'sky-tide'), `${world}: every layer sways`).toBe(true);
      const still = r.shapes.filter((sh) => sh.moved < 2.5);
      expect(still.map((sh) => sh.name), `${world}: shapes pinned to the screen`).toEqual([]);
      expect(Math.max(...r.shapes.map((sh) => sh.moved)), `${world}: and it stays calm`).toBeLessThan(52);
      // Layer against layer: each depth travels further than the one behind it.
      const by = [0, 1, 2, 3].map((d) => r.shapes.filter((sh) => sh.depth === d).map((sh) => sh.moved));
      expect(by.every((l) => l.length > 0), `${world}: all four depths are used`).toBe(true);
      for (let d = 1; d < 4; d++)
        expect(Math.min(...by[d]!), `${world}: depth ${d} moves more than depth ${d - 1}`).toBeGreaterThan(Math.max(...by[d - 1]!) + 1);

      // A pan shifts every layer, the far one least.
      await pan(page);
      await expect
        .poll(async () => {
          const x = (await read(page)).shifts.map((sh) => Math.abs(Number(/translate3d\((-?[\d.]+)px/.exec(sh)?.[1] ?? 0)));
          return x.length === 4 && x[0]! > 1.5 && x[0]! < x[1]! && x[1]! < x[2]! && x[2]! < x[3]! && x[3]! < 45;
        }, { message: `${world}: the layers follow a pan in order of depth` })
        .toBe(true);
    }
    expect(problems).toEqual([]);
  });

  test(`${size.width}x${size.height}: reduced motion holds the backdrop still, in the stage that is open and in the next one`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const problems = await boot(page);
    await call(page, 'settings', { reducedMotion: false, quality: 'high' });
    // The last stage of the sweep, open, zoomed and panned, as the sweep leaves it.
    await call(page, 'start', STAGES[STAGES.length - 1]!, 'superEasy', 3);
    await pan(page);
    await call(page, 'settings', { reducedMotion: true });
    for (const world of ['egypt', 'kanagawa']) {
      await call(page, 'start', world, 'superEasy', 3);
      await expect.poll(async () => (await sway(page)).tides.every((n) => n === 'none')).toBe(true);
      const r = await sway(page);
      expect(Math.max(...r.shapes.map((sh) => sh.moved)), `${world}: held still`).toBe(0);
      expect((await read(page)).shifts.every((sh) => sh === ''), `${world}: no layer is shifted`).toBe(true);
    }
    expect(problems).toEqual([]);
  });
}

for (const size of [
  { width: 1280, height: 720 },
  { width: 412, height: 915 },
  { width: 844, height: 390 },
])
  test(`${size.width}x${size.height}: Kanagawa's cone stands on the horizon, low in the sheet and clear of the bars`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await boot(page);
    await call(page, 'settings', { reducedMotion: true });
    await call(page, 'start', 'kanagawa', 'superEasy', 3);
    const r = await page.evaluate(() => {
      const box = (name: string): DOMRect => document.querySelector<HTMLElement>(`.sky [data-name="${name}"]`)!.getBoundingClientRect();
      const depth = (name: string): string | undefined =>
        (document.querySelector<HTMLElement>(`.sky [data-name="${name}"]`)!.parentElement as HTMLElement).dataset.depth;
      const cone = box('cone'),
        horizon = box('horizon'),
        sun = box('sun'),
        veil = box('veil');
      // The top of the lowest bar of the interface, wherever this layout puts it.
      const bars = [...document.querySelectorAll<HTMLElement>('[data-testid="hud"] *')]
        .map((e) => e.getBoundingClientRect())
        .filter((b) => b.width > 120 && b.height > 30 && b.bottom > innerHeight - 12 && b.top > innerHeight / 2);
      return {
        h: innerHeight,
        w: innerWidth,
        coneBase: cone.bottom,
        coneTop: cone.top,
        coneRight: cone.right,
        coneWidth: cone.width,
        horizon: horizon.top,
        sunBottom: sun.bottom,
        sunLeft: sun.left,
        veilTop: veil.top,
        veilBottom: veil.bottom,
        veilRight: veil.right,
        coneLeft: cone.left,
        depths: [depth('cone'), depth('horizon'), depth('sun')],
        bar: Math.min(innerHeight, ...bars.map((b) => b.top)),
      };
    });
    expect(Math.abs(r.coneBase - r.horizon), 'the cone stands on the horizon line').toBeLessThanOrEqual(2);
    expect(r.depths, 'cone, sea and sun are the farthest layer').toEqual(['0', '0', '0']);
    expect(r.horizon / r.h, 'the horizon is low in the sheet').toBeGreaterThan(0.6);
    expect(r.horizon, 'and above the bars').toBeLessThan(r.bar);
    expect(r.coneTop, 'the peak is well clear of the bars').toBeLessThan(r.bar - 20);
    expect(r.coneWidth / r.w, 'small and far').toBeLessThan(0.3);
    expect(r.coneRight, 'on the sheet').toBeLessThanOrEqual(r.w);
    expect(r.sunBottom, 'the sun rides above the peak').toBeLessThan(r.coneTop + 4);
    expect(r.sunLeft, 'over the cone').toBeGreaterThan(r.coneLeft);
    // The band of mist lies across the foot of the cone.
    expect(r.veilBottom).toBeLessThanOrEqual(r.horizon + 1);
    expect(r.veilTop).toBeGreaterThan(r.coneTop);
    expect(r.veilRight).toBeGreaterThan(r.coneLeft);
    expect(problems).toEqual([]);
  });

/**
 * Decision 37, the cloud that was cut off. An island's underside used to be painted in the colour of the foot
 * of the sky: it could not be seen against the sky, and it hid whatever passed behind it, so a cloud ended on
 * an edge that was not there. It is now drawn with real transparency: straight down from the island's nearest
 * corner the canvas goes from solid to clear by degrees, and never on one hard line.
 */
test('an island dissolves into the sky below its rim: nothing opaque and unseen hides a cloud behind it', async ({ page }) => {
  for (const size of [
    { width: 1280, height: 720 },
    { width: 412, height: 915 },
  ]) {
    await page.setViewportSize(size);
    const problems = await boot(page);
    await call(page, 'settings', { reducedMotion: true });
    for (const world of ['greece', 'egypt', 'kanagawa', 'china']) {
      await call(page, 'start', world, 'superEasy', 3);
      const alphas = await page.evaluate(() => {
        const g = (
          window as never as {
            __game: {
              sim: { map: { tiles: { x: number; z: number; y: number; type: string }[] } };
              game: {
                session: {
                  view: {
                    canvas: HTMLCanvasElement;
                    renderer: { render(s: unknown, c: unknown): void };
                    scene: unknown;
                    camera: unknown;
                    toScreen(x: number, y: number, z: number): { x: number; y: number };
                  };
                };
              };
            };
          }
        ).__game;
        const v = g.game.session.view;
        // The corner of the island nearest the viewer: the tile drawn lowest on the screen.
        let low = { x: 0, y: -1 };
        for (const t of g.sim.map.tiles) {
          if (t.type === 'VOID') continue;
          const p = v.toScreen(t.x, t.y, t.z);
          if (p.y > low.y) low = p;
        }
        const unit = Math.hypot(v.toScreen(0, 1, 0).y - v.toScreen(0, 0, 0).y);
        const gl = v.canvas.getContext('webgl2')!;
        const k = v.canvas.width / v.canvas.clientWidth;
        v.renderer.render(v.scene, v.camera);
        const n = Math.ceil(unit * 4.2),
          px = new Uint8Array(4 * n),
          out: number[] = [];
        // Read a column of pixels downwards from the tile, in the same task as the draw.
        for (let i = 0; i < n; i++) {
          gl.readPixels(Math.round(low.x * k), Math.round(v.canvas.height - (low.y + i) * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px, i * 4);
          out.push(px[i * 4 + 3]!);
        }
        return out;
      });
      const name = `${world} at ${size.width}`;
      expect(alphas[0], `${name}: the ground is solid`).toBe(255);
      expect(alphas[alphas.length - 1], `${name}: far enough below there is only sky`).toBe(0);
      const steps = alphas.slice(1).map((a, i) => alphas[i]! - a);
      expect(Math.max(...steps), `${name}: no hard edge on the way down (${alphas.join(' ')})`).toBeLessThan(150);
      expect(new Set(alphas.filter((a) => a > 8 && a < 247)).size, `${name}: it thins out by degrees`).toBeGreaterThanOrEqual(5);
    }
    expect(problems).toEqual([]);
  }
});
