// The owner's mobile brief (decision 43): the wave strip, the tower tray that collapses its locks, and Favour's
// three states.
import { expect, test, type Page } from '@playwright/test';
import { boot, call, state } from './helpers';

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };
const rect = (page: Page, sel: string): Promise<Rect> =>
  page.locator(sel).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  });

/** A new profile's first stage on Medium: three towers won, seven locked, no spell yet. */
async function firstStage(page: Page): Promise<string[]> {
  const problems = await boot(page);
  await call(page, 'settings', { reducedMotion: true });
  await call(page, 'profile');
  await call(page, 'start', 'greece', 'medium', 1);
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(600);
  return problems;
}

for (const size of [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
  { width: 740, height: 360 },
]) {
  test.describe(`${size.width}×${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true });

    test('three towers won: they and their prices are on the bar, the seven locks share one tile, and the tile says what wins each', async ({ page }) => {
      const problems = await firstStage(page);
      const { w, h } = { w: size.width, h: size.height };
      for (const id of ['archer', 'catapult', 'frost']) {
        const slot = page.getByTestId(`slot-${id}`);
        await expect(slot).toBeVisible();
        await expect(slot.locator('.cost')).toHaveText(/^\d+$/);
        const r = await rect(page, `[data-testid="slot-${id}"]`);
        expect(r.width >= 43.5 && r.height >= 43.5 && r.left >= 0 && r.right <= w + 0.5 && r.bottom <= h + 0.5, `${id} is whole and finger-sized`).toBe(true);
      }
      // No locked slot takes a place of its own.
      for (const id of ['storm', 'sun', 'arcane', 'bell', 'tide', 'hourglass', 'crane']) await expect(page.getByTestId(`slot-${id}`)).toBeHidden();
      const tile = page.getByTestId('locked-towers');
      await expect(tile).toBeVisible();
      await expect(tile.locator('.cost')).toHaveText('7');
      for (const id of ['locked-towers', 'place-mode', 'tower-info']) {
        const r = await rect(page, `[data-testid="${id}"]`);
        expect(r.width >= 43.5 && r.height >= 43.5 && r.left >= 0 && r.right <= w + 0.5, `${id} is whole and finger-sized`).toBe(true);
      }
      if (size.height > size.width) {
        // One row, not two: every tile of the tray has the same top.
        const tops = await page.locator('.towerbar > .slot:visible, .towerbar .bar-tool').evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))]);
        expect(tops, 'the tray is a single row').toHaveLength(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), 'no sideways overflow').toBeLessThanOrEqual(w);
      // The island is clear of every bar at the default framing.
      const over = await page.evaluate(() => {
        const g = (window as never as { __game: { sim: { map: { tiles: { x: number; z: number; type: string }[] } }; tileScreen(x: number, z: number): { x: number; y: number } } }).__game;
        const pieces = [...document.querySelectorAll('.hud-top .panel, .hud-top .btn, .bars .panel')].map((e) => e.getBoundingClientRect());
        return g.sim.map.tiles.filter((t) => t.type === 'BUILD' || t.type === 'PATH').map((t) => g.tileScreen(t.x, t.z)).filter((p) => pieces.some((r) => p.x > r.left && p.x < r.right && p.y > r.top && p.y < r.bottom)).length;
      });
      expect(over, 'tiles under a bar').toBe(0);

      await tile.tap();
      const roster = page.getByTestId('locked-roster');
      await expect(roster).toBeVisible();
      await expect(roster.locator('li')).toHaveCount(7);
      await expect(roster.locator('li[data-tower="storm"]')).toContainText('Clear');
      // Reading about a locked tower takes nothing in hand and builds nothing.
      expect((await state(page)).towers.length).toBe(0);
      await roster.getByRole('button').tap();
      await expect(roster).toHaveCount(0);
      // The towers on the bar still pick themselves.
      await page.getByTestId('slot-frost').tap();
      await expect(page.getByTestId('slot-frost')).toHaveAttribute('aria-pressed', 'true');
      expect(problems).toEqual([]);
    });

    test('Favour: locked says the rank it opens at, too dear says what it needs, waiting says what for, and no such press spends anything', async ({ page }) => {
      const problems = await firstStage(page);
      const gust = page.getByTestId('spell-gust');
      await expect(gust).toHaveAttribute('data-state', 'locked');
      // (Forced: the button says it is unavailable, which a test tool will not press; a finger can, and is answered.)
      await gust.tap({ force: true });
      await expect(page.locator('.toast')).toContainText('rank 2');
      // Super Easy has every spell: at no Favour they are too dear, with enough they are ready.
      await call(page, 'start', 'greece', 'superEasy', 1);
      await page.waitForTimeout(600);
      await expect(gust).toHaveAttribute('data-state', 'poor');
      await gust.tap({ force: true });
      await expect(page.locator('.toast')).toContainText('needs 25 Favour');
      expect((await page.evaluate(() => (window as never as { __game: { state(): { favour: number } } }).__game.state())).favour).toBe(0);
      // Enough Favour but nothing on the road: it waits, and says so. With a wave out it is ready.
      await call(page, 'dev', 'favour', 100);
      await expect(gust).toHaveAttribute('data-state', 'wait');
      await gust.tap({ force: true });
      await expect(page.locator('.toast')).toContainText('waits for a wave');
      await call(page, 'play');
      await expect(gust).toHaveAttribute('data-state', 'ready');
      await expect(gust).not.toHaveAttribute('aria-disabled', 'true');
      expect(problems).toEqual([]);
    });

    test('the wave strip: every kind shown is whole, the rest are behind "+N", and the button keeps its place and size', async ({ page }) => {
      const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
      await call(page, 'settings', { reducedMotion: true });
      await expect(page.getByTestId('hud')).toBeVisible();
      const check = async (): Promise<void> => {
        const preview = page.getByTestId('next-wave');
        if (!(await preview.count())) return;
        const total = await page.evaluate(() => (window as never as { __game: { game: { session: { sim: unknown } } } }).__game && document.querySelectorAll('[data-testid="next-wave"] .kind').length);
        const box = await rect(page, '[data-testid="next-wave"]');
        const shown = await preview.locator('.kind:not(.over)').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, text: e.textContent }; }));
        for (const k of shown) {
          expect(k.left >= box.left - 0.5 && k.right <= box.right + 0.5, `"${k.text}" is whole inside the strip`).toBe(true);
          expect(k.text, 'each kind carries its count').toMatch(/\d/);
        }
        const more = page.getByTestId('next-wave-more');
        if (await more.count()) {
          await expect(more).toHaveText(`+${total - shown.length}`);
          await more.tap();
          await expect(page.getByTestId('next-wave-all').locator('li')).toHaveCount(total);
          await page.getByTestId('next-wave-all').getByRole('button').tap();
        } else expect(shown.length).toBe(total);
        const button = page.locator('[data-testid="play"], [data-testid="send-next"]').first();
        if (await button.count()) {
          const b = await button.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, height: r.height }; });
          expect(b.width >= 43.5 && b.height >= 43.5 && b.left >= 0 && b.right <= size.width + 0.5, 'the button is whole and finger-sized').toBe(true);
          expect(b.left, 'and nothing of the preview lies on it').toBeGreaterThanOrEqual(box.right - 0.5);
        }
      };
      await check();
      // Later waves bring more kinds at once.
      for (const wave of [4, 6, 8, 9]) {
        await call(page, 'dev', 'jumpWave', wave);
        await page.waitForTimeout(350);
        await check();
      }
      expect(problems).toEqual([]);
    });
  });
}
