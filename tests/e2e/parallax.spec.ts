import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

const WORLDS = ['greece', 'egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa'];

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
    };
  });

/** How many shapes stand somewhere else in the second reading. */
const moved = (a: SkyReading, b: SkyReading): number =>
  a.at.filter((p, i) => Math.hypot(p.x - b.at[i]!.x, p.y - b.at[i]!.y) > 0.25).length;

test('every world has a layered sky that drifts gently', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: false, quality: 'high' });
  for (const world of WORLDS) {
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
    const fastest = Math.max(...steps);
    expect(fastest, `${world}: nothing hurries`).toBeLessThan(40);
  }
  expect(problems).toEqual([]);
});

test('reduced motion holds the sky still in every world', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: true });
  for (const world of WORLDS) {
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
