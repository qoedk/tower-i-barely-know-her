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
  expect(await call(page, 'place', 'archer', 5, 11)).toBe(true);
  const waited = await view(page, 'assemble');
  expect(await phase(page)).toBe('ready');
  expect(waited, 'the assembly takes about a second and a half and no longer').toBeLessThan(2500);
  // Give the software renderer a few frames, then check the budget of §4.3.
  await page.waitForTimeout(400);
  const draws = await call<number>(page, 'drawCalls');
  expect(draws).toBeGreaterThan(0);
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
