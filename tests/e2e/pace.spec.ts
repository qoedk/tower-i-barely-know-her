// The performance release of the responsiveness pass (decision 42): how sharply the stage is drawn on each kind
// of screen, what it gives up when frames are slow, and how little it draws while paused.
import { expect, test, type Page } from '@playwright/test';
import { boot, call } from './helpers';

type View = { resolution: { dpr: number; scale: number }; setResolutionScale(k: number): void; renderer: { info: { render: { frame: number } } } };
type Win = { __game: { game: { session: { view: View } } } };

async function open(page: Page, quality: string): Promise<void> {
  await boot(page);
  await call(page, 'settings', { quality, reducedMotion: true });
  await call(page, 'start', 'greece', 'superEasy', 4);
  await expect(page.getByTestId('hud')).toBeVisible();
}
const resolution = (page: Page): Promise<{ dpr: number; scale: number }> => page.evaluate(() => (window as never as Win).__game.game.session.view.resolution);
const scaleTo = (page: Page, k: number): Promise<void> => page.evaluate((s) => (window as never as Win).__game.game.session.view.setResolutionScale(s), k);

test.describe('a dense phone screen, 412×915 at 2.625', () => {
  test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, hasTouch: true });

  for (const [quality, dpr] of [['low', 1.5], ['medium', 2], ['high', 2.625]] as const)
    test(`${quality} quality draws ${dpr} device pixels per CSS pixel, and gives up no more than the surplus over one`, async ({ page }) => {
      await open(page, quality);
      expect((await resolution(page)).dpr).toBeCloseTo(dpr, 2);
      await scaleTo(page, 0.6);
      expect((await resolution(page)).dpr).toBeCloseTo(Math.max(1, dpr * 0.6), 2);
      // Asked for less than there is to give, it stops at one device pixel per CSS pixel: never blurry.
      await scaleTo(page, 0.1);
      expect((await resolution(page)).dpr).toBeGreaterThanOrEqual(1);
      await scaleTo(page, 1);
      expect((await resolution(page)).dpr).toBeCloseTo(dpr, 2);
    });
});

test.describe('a tablet, 1024×768 at 2', () => {
  test.use({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, hasTouch: true });

  test('the budget of pixels decides: low is held to a million pixels, medium and high are drawn at the full 2', async ({ page }) => {
    await open(page, 'low');
    const low = (await resolution(page)).dpr;
    expect(low * low * 1024 * 768).toBeLessThanOrEqual(1_000_000 * 1.01);
    expect(low).toBeGreaterThanOrEqual(1);
    await call(page, 'settings', { quality: 'medium' });
    await expect.poll(async () => (await resolution(page)).dpr).toBeCloseTo(2, 2);
  });
});

test.describe('a plain desktop screen, 1280×720 at 1', () => {
  // Said outright: the Safari profile these tests also run under is a Retina screen.
  test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

  test('it is drawn one for one on every tier, and has nothing to give up', async ({ page }) => {
    for (const quality of ['low', 'medium', 'high']) {
      await open(page, quality);
      expect((await resolution(page)).dpr, quality).toBe(1);
      await scaleTo(page, 0.6);
      expect((await resolution(page)).dpr, quality).toBe(1);
    }
  });
});

test('a paused stage is drawn about a third as often as a running one', async ({ page }) => {
  await open(page, 'medium');
  await page.waitForTimeout(2500);
  /** Stage pictures drawn while the browser offers `n` frames. */
  const drawn = (n: number): Promise<number> =>
    page.evaluate(
      (frames) =>
        new Promise<number>((done) => {
          const info = (window as never as Win).__game.game.session.view.renderer.info.render;
          const from = info.frame;
          let left = frames;
          const tick = (): void => {
            if (--left > 0) requestAnimationFrame(tick);
            else done(info.frame - from);
          };
          requestAnimationFrame(tick);
        }),
      n,
    );
  const running = await drawn(45);
  await call(page, 'pause', true);
  await page.waitForTimeout(300);
  const paused = await drawn(45);
  expect(running).toBeGreaterThan(35);
  expect(paused / running).toBeLessThan(0.5);
  expect(paused, 'but it is still drawn').toBeGreaterThan(5);
});
