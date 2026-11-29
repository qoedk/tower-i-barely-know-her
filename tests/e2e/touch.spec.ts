// The responsiveness pass (decision 40): fingers on the stage, a lost picture, the arrow keys and the mooring frame
// at both camera angles.
import { expect, test, type Page } from '@playwright/test';
import { boot, call, state } from './helpers';

type Point = { x: number; y: number };
type View = {
  zoomed: boolean;
  viewAngle: { yaw: number; pitch: number; name: string };
  toScreen(x: number, y: number, z: number): Point;
  groundY(x: number, z: number): number;
};
type Win = { __game: { game: { session: { view: View } }; tileScreen(x: number, z: number): Point; cursor(): { x: number; z: number; sx: number; sy: number } | null } };

/** Send hand-made touch pointer events to the stage canvas, so the same gesture runs in every browser. */
async function touch(page: Page, type: 'pointerdown' | 'pointermove' | 'pointerup', id: number, at: Point): Promise<void> {
  await page.locator('#stage').dispatchEvent(type, {
    bubbles: true, cancelable: true, composed: true, pointerType: 'touch', pointerId: id, isPrimary: id === 1, button: 0, clientX: at.x, clientY: at.y,
  });
}

const tileAt = (page: Page, x: number, z: number): Promise<Point> =>
  page.evaluate(([tx, tz]) => (window as never as Win).__game.tileScreen(tx!, tz!), [x, z]);
const zoomed = (page: Page): Promise<boolean> => page.evaluate(() => (window as never as Win).__game.game.session.view.zoomed);

async function open(page: Page, world = 'greece'): Promise<string[]> {
  const problems = await boot(page, `&world=${world}&difficulty=superEasy&seed=4`);
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(2400); // the island assembles
  return problems;
}

for (const size of [
  { name: 'phone upright', width: 412, height: 915 },
  { name: 'phone on its side', width: 915, height: 412 },
  { name: 'tablet', width: 1024, height: 768 },
]) {
  test.describe(`fingers on the stage, ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: true });

    test('a pinch zooms about the point between the fingers; one finger then drags the view and is not a tap', async ({ page }) => {
      const problems = await open(page);
      const tile = (await call<{ x: number; z: number }[]>(page, 'freeTiles', 20))[10]!;
      const mid = await tileAt(page, tile.x, tile.z);
      // Two fingers either side of a tile, spreading to three times as far apart.
      await touch(page, 'pointerdown', 1, { x: mid.x - 20, y: mid.y });
      await touch(page, 'pointerdown', 2, { x: mid.x + 20, y: mid.y });
      for (let d = 24; d <= 60; d += 4) {
        await touch(page, 'pointermove', 1, { x: mid.x - d, y: mid.y });
        await touch(page, 'pointermove', 2, { x: mid.x + d, y: mid.y });
      }
      await touch(page, 'pointerup', 2, { x: mid.x + 60, y: mid.y });
      await touch(page, 'pointerup', 1, { x: mid.x - 60, y: mid.y });
      expect(await zoomed(page)).toBe(true);
      const after = await tileAt(page, tile.x, tile.z);
      expect(Math.hypot(after.x - mid.x, after.y - mid.y), 'the tile between the fingers stayed between them').toBeLessThan(6);
      // Lifting the fingers of a pinch selected and placed nothing.
      expect((await state(page)).towers.length).toBe(0);
      await expect(page.getByTestId('tower-panel')).toHaveCount(0);

      // One finger drags the zoomed view by as far as it moves.
      const from = { x: size.width / 2, y: size.height / 2 };
      await touch(page, 'pointerdown', 1, from);
      for (let d = 10; d <= 60; d += 10) await touch(page, 'pointermove', 1, { x: from.x + d, y: from.y + d / 2 });
      await touch(page, 'pointerup', 1, { x: from.x + 60, y: from.y + 30 });
      const dragged = await tileAt(page, tile.x, tile.z);
      expect(dragged.x - after.x).toBeGreaterThan(40);
      expect(dragged.y - after.y).toBeGreaterThan(18);
      expect((await state(page)).towers.length).toBe(0);

      // A tower in hand: the finger now places instead of dragging, wherever the tile has got to.
      await page.getByTestId('slot-archer').tap();
      const spot = await tileAt(page, tile.x, tile.z);
      await touch(page, 'pointerdown', 1, spot);
      await touch(page, 'pointerup', 1, spot);
      const ok = page.getByTestId('confirm-place');
      if (await ok.count()) await ok.tap();
      await expect.poll(async () => (await state(page)).towers.length).toBe(1);
      expect(problems).toEqual([]);
    });
  });
}

test('the picture is lost and comes back: the stage pauses, says so, and carries on with everything it had', async ({ page }) => {
  const problems = await open(page);
  const tiles = await call<{ x: number; z: number }[]>(page, 'freeTiles', 3);
  await call(page, 'place', 'archer', tiles[0]!.x, tiles[0]!.z);
  await call(page, 'play');
  await call(page, 'advance', 120);
  const before = await state(page);
  const lost = await page.evaluate(() => {
    const gl = (document.getElementById('stage') as HTMLCanvasElement).getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_lose_context');
    (window as never as { __lose: typeof ext }).__lose = ext ?? null;
    ext?.loseContext();
    return !!ext;
  });
  test.skip(!lost, 'this browser cannot lose its context on request');
  await expect(page.getByTestId('stage-warning')).toBeVisible();
  await expect.poll(async () => (await page.evaluate(() => (window as never as { __game: { state(): { paused: boolean } } }).__game.state())).paused).toBe(true);
  const held = (await state(page)).tick;
  await page.waitForTimeout(400);
  expect((await state(page)).tick, 'nothing marched on unseen').toBe(held);
  await page.evaluate(() => (window as never as { __lose: { restoreContext(): void } }).__lose.restoreContext());
  await expect(page.getByTestId('stage-warning')).toHaveCount(0);
  await page.getByTestId('resume').click();
  await expect.poll(async () => (await state(page)).tick).toBeGreaterThan(before.tick);
  await expect.poll(() => call<number>(page, 'drawCalls')).toBeGreaterThan(0);
  expect((await state(page)).towers.length).toBe(1);
  // The browser itself reports the loss on the console; nothing else may be there.
  expect(problems.filter((p) => !/context|CONTEXT_LOST/i.test(p))).toEqual([]);
});

for (const size of [
  { name: 'wide', width: 1280, height: 720, view: 'iso' },
  { name: 'upright', width: 412, height: 915, view: 'tall' },
]) {
  test.describe(`${size.name} window`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('each arrow key moves the tile cursor the way it points on the screen, and the opposite arrow undoes it', async ({ page }) => {
      await open(page);
      expect(await page.evaluate(() => (window as never as Win).__game.game.session.view.viewAngle.name)).toBe(size.view);
      await page.keyboard.press('1');
      const cursor = () => page.evaluate(() => (window as never as Win).__game.cursor()!);
      await expect.poll(async () => !!(await page.evaluate(() => (window as never as Win).__game.cursor()))).toBe(true);
      // Walk to the middle of the island first, so no step is stopped by its edge.
      const seen = new Set<string>();
      for (const [key, dx, dy, back] of [['ArrowUp', 0, -1, 'ArrowDown'], ['ArrowRight', 1, 0, 'ArrowLeft'], ['ArrowDown', 0, 1, 'ArrowUp'], ['ArrowLeft', -1, 0, 'ArrowRight']] as const) {
        const a = await cursor();
        const pa = await tileAt(page, a.x, a.z);
        await page.keyboard.press(key);
        const b = await cursor();
        const pb = await tileAt(page, b.x, b.z);
        const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
        expect(len, `${key} moved the cursor`).toBeGreaterThan(2);
        // Within about 60 degrees of where the arrow points: on the diagonal the tile directions lie exactly 60 degrees
        // either side of straight up, and no camera angle can do better for all four at once.
        expect(((pb.x - pa.x) * dx + (pb.y - pa.y) * dy) / len, `${key} goes its own way on the screen`).toBeGreaterThan(0.45);
        seen.add(`${b.x - a.x},${b.z - a.z}`);
        await page.keyboard.press(back);
        const c = await cursor();
        expect([c.x, c.z], `${back} undoes ${key}`).toEqual([a.x, a.z]);
      }
      expect(seen.size, 'four arrows, four tile directions').toBe(4);
    });

    test("Kanagawa's mooring frame closes into a triangle from where the camera stands", async ({ page }) => {
      await open(page, 'kanagawa');
      const gap = await page.evaluate(() => {
        const v = (window as never as Win).__game.game.session.view;
        const scene = (v as never as { scene: { getObjectByName(n: string): { children: { children: { geometry: { computeBoundingBox(): void; boundingBox: { min: Point & { z: number }; max: Point & { z: number } } } }[] }[] } | undefined } }).scene;
        const frame = scene.getObjectByName('tribar');
        if (!frame) return null;
        const geo = frame.children[0]!.children[0]!.geometry;
        geo.computeBoundingBox();
        const { min, max } = geo.boundingBox, w = 0.17, y0 = 0.22;
        // The foot of the first beam and the free end of the third, from the built mesh itself.
        const foot = v.toScreen(min.x + w / 2, y0 + w / 2, min.z + w / 2), end = v.toScreen(max.x - w / 2, max.y - w / 2, max.z - w / 2);
        const one = v.toScreen(1, 0, 0), zero = v.toScreen(0, 0, 0);
        return { px: Math.hypot(foot.x - end.x, foot.y - end.y), tile: Math.hypot(one.x - zero.x, one.y - zero.y), name: v.viewAngle.name };
      });
      expect(gap, 'the frame is in the scene').not.toBeNull();
      expect(gap!.name).toBe(size.view);
      // The two ends are drawn on the same spot: within a twentieth of a tile.
      expect(gap!.px).toBeLessThan(Math.max(1, gap!.tile * 0.05));
    });
  });
}
