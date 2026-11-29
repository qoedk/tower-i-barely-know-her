import { expect, test } from '@playwright/test';
import { boot, call } from './helpers';

// Owner's phone, v1.3.0: the top bar wrapped to three rows and the opening notice lay over the wave count and Play.
for (const size of [{ width: 340, height: 760 }, { width: 412, height: 915 }]) {
  test(`the opening notice hangs under the top bar and goes at a tap (${size.width} wide)`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await boot(page);
    await call(page, 'start', 'greece', 'medium');
    const banner = page.getByTestId('prepare-banner');
    await expect(banner).toBeVisible();
    const top = (await page.locator('.hud-top').boundingBox())!;
    const box = (await banner.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(top.y + top.height);
    const play = (await page.getByTestId('play').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(play.y + play.height);
    await banner.click({ timeout: 8000 });
    await expect(banner).toHaveCount(0);
    // Play stays whole inside its card whatever the next wave holds.
    await page.evaluate(() => { (window as never as { __game: { sim: { devEnabled: boolean } } }).__game.sim.devEnabled = true; });
    for (let wave = 1; wave <= 10; wave++) {
      if (wave === 2) await expect(page.getByTestId('resume-banner')).toHaveCount(0); // sent away once, it stays away
      await call(page, 'dev', 'jumpWave', wave);
      await expect(page.getByTestId('wave')).toContainText(`${wave} `);
      const card = (await page.locator('.wave-card').boundingBox())!;
      const b = (await page.getByTestId('play').boundingBox())!;
      expect(b.width, `wave ${wave}`).toBeGreaterThanOrEqual(44);
      expect(b.x + b.width, `wave ${wave}`).toBeLessThanOrEqual(card.x + card.width);
      expect(b.x + b.width, `wave ${wave}`).toBeLessThanOrEqual(size.width);
    }
    expect(problems).toEqual([]);
  });
}
