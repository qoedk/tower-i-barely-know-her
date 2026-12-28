// The run log (decision 51): a stage lost and a stage given up are both noted on the device, shown stage by stage
// on the Achievements page, and can be copied out.
import { expect, test, type Page } from '@playwright/test';
import { advanceUntil, boot, call, state } from './helpers';

type Run = { world: string; difficulty: string; outcome: string; wave: number; lives: number; lost: number[]; app: string; towers: Record<string, number> };
const stored = (page: Page): Promise<Run[]> => page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => /^tibkh:runs\.\d$/.test(k));
  return key ? (JSON.parse(localStorage.getItem(key)!) as { runs: Run[] }).runs : [];
});

for (const size of [{ name: 'desktop', width: 1280, height: 720 }, { name: 'phone', width: 412, height: 915 }]) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    test('a lost stage and a restarted one are counted, shown and can be copied out', async ({ page }) => {
      const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
      await expect(page.getByTestId('hud')).toBeVisible();
      expect(await stored(page)).toEqual([]);
      const tile = (await call<{ x: number; z: number }[]>(page, 'freeTiles', 20))[19]!;
      await call(page, 'place', 'archer', tile.x, tile.z);
      await call(page, 'dev', 'lives', 1);
      await call(page, 'play');
      // Simulation ticks stop at defeat. The results card appears on a separate wall-clock timer.
      await advanceUntil(page, (s) => s.phase === 'defeat');
      await expect(page.getByTestId('results')).toHaveAttribute('data-won', '0');
      expect((await state(page)).result!.won).toBe(false);

      let runs = await stored(page);
      expect(runs.length).toBe(1);
      expect(runs[0]).toMatchObject({ world: 'greece', difficulty: 'superEasy', outcome: 'lost', lives: 0, towers: { archer: 1 } });
      // One Archer holds a wave or two; the wave that got through is the one the life was lost in.
      const fell = runs[0]!.wave;
      expect(runs[0]!.lost.length).toBe(fell);
      expect(runs[0]!.lost[fell - 1]).toBeGreaterThan(0);
      expect(runs[0]!.app).toMatch(/^\d+\.\d+\.\d+$/);

      // Restart from the results is not a second record; a restart part-way through a stage is.
      await page.evaluate(() => (window as never as { __game: { game: { restart(): void } } }).__game.game.restart());
      await expect.poll(async () => (await state(page)).result).toBeNull();
      expect((await stored(page)).length).toBe(1);
      await page.evaluate(() => (window as never as { __game: { game: { restart(): void } } }).__game.game.restart());
      expect((await stored(page)).length, 'nothing had happened yet').toBe(1);
      await call(page, 'play');
      await advanceUntil(page, (s) => s.wave > 1 || s.lives < s.maxLives);
      await page.evaluate(() => (window as never as { __game: { game: { restart(): void } } }).__game.game.restart());
      runs = await stored(page);
      expect(runs.map((r) => r.outcome)).toEqual(['lost', 'restarted']);

      await call(page, 'goto', 'achievements');
      const row = page.getByTestId('runlog-greece-superEasy');
      await expect(row).toBeVisible();
      await expect(row).toContainText('0 of 2 (0%)');
      await expect(row).toContainText('1 restarted');
      // The worst wave is the one that cost the most lives over both runs.
      const perWave: number[] = [];
      for (const r of runs) r.lost.forEach((n, i) => { perWave[i] = (perWave[i] ?? 0) + n; });
      const worst = perWave.indexOf(Math.max(...perWave)) + 1;
      await expect(row).toContainText(`Wave ${worst}`);
      // The table scrolls inside its panel on a narrow screen; the page itself never scrolls sideways.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

      const copy = page.getByTestId('runlog-copy');
      await copy.scrollIntoViewIfNeeded();
      await copy.click();
      await expect(page.getByTestId('runlog-told')).toHaveText(/^Stats (copied|saved)/);
      expect(problems).toEqual([]);
    });
  });
}

test('with nothing played the page says so and there is nothing to copy', async ({ page }) => {
  await boot(page);
  await call(page, 'profile');
  await call(page, 'goto', 'achievements');
  await expect(page.getByTestId('runlog-empty')).toBeVisible();
  await expect(page.getByTestId('runlog-copy')).toBeDisabled();
});
