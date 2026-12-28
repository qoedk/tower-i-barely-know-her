import { expect, test, type Page } from '@playwright/test';
import type { Game } from '../../src/app/game';
import { boot, call, state } from './helpers';

type TestWindow = Window & {
  __game: {
    game: Game;
    play(): boolean;
    advance(n: number): void;
    dev(action: 'skipWave'): boolean;
  };
};

test.beforeEach(async ({ page }) => {
  await boot(page, '&dev=1');
  await call(page, 'profile', 'Test', 0);
  await call(page, 'settings', { reducedMotion: true, muted: true, autoStart: false });
});

// End each wave in one task so the last assertion can exercise the result delay without a timing race.
async function clear(page: Page, count: number, leaveImmediately = false) {
  return page.evaluate(
    ([waves, leave]) => {
      const g = (window as unknown as TestWindow).__game;
      for (let i = 0; i < waves; i++) {
        if (!g.play() || !g.play() || !g.dev('skipWave')) throw new Error('wave setup failed');
        g.advance(1);
      }
      if (leave) g.game.quit('map');
      const p = g.game.meta.profile.value!;
      return {
        wins: p.stats.stagesWon,
        waves: p.stats.wavesCleared,
        xp: p.xp,
        log: g.game.meta.runs.value.map((r) => r.outcome),
        saved: g.game.savedRun(),
      };
    },
    [count, leaveImmediately] as const,
  );
}

for (const waves of [0, 1]) {
  test('Save now keeps planning edits after ' + waves + ' completed waves', async ({ page }) => {
    await call(page, 'start', 'greece', 'medium', 3);
    expect(await call(page, 'place', 'archer', 8, 11)).toBe(true);
    if (waves) {
      await clear(page, waves);
      expect(await call(page, 'place', 'archer', 9, 11)).toBe(true);
    }
    const before = await state(page);
    const resumed = await page.evaluate(() => {
      const { game } = (window as unknown as TestWindow).__game;
      game.saveNow();
      return game.continueRun();
    });
    expect(resumed).toBe(true);
    const after = await state(page);
    expect(after.towers).toEqual(before.towers);
    expect(after.coins).toBe(before.coins);
  });
}

test('quitting while Results opens cannot resurrect a stage or pay twice', async ({ page }) => {
  await call(page, 'start', 'greece', 'easy', 8);
  expect(await clear(page, 10, true)).toMatchObject({ wins: 1, waves: 10, saved: null });
});

test('ending an endless continuation counts one victory and only the extra wave', async ({ page }) => {
  await call(page, 'start', 'greece', 'easy', 7);
  const win = await clear(page, 10);
  expect(win).toMatchObject({ wins: 1, waves: 10, saved: null });
  await page.getByTestId('play-endless').click();
  await call(page, 'setEndless', false);
  const later = await clear(page, 1);
  expect(later).toMatchObject({ wins: 1, waves: 11, xp: win.xp + 20, log: ['won'] });
});

for (const reducedMotion of [true, false]) {
  test('Next world keeps the Egypt briefing, reduced motion ' + reducedMotion, async ({ page }) => {
    await call(page, 'settings', { reducedMotion });
    await call(page, 'start', 'greece', 'easy', 6);
    await clear(page, 10);
    await page.getByTestId('next-world').click();
    // This must hold beyond the 2500 ms fallback when leaving a stage.
    await page.waitForTimeout(3000);
    expect((await state(page)).screen).toBe('briefing');
    expect(new URL(page.url()).searchParams.get('map')).toBe('egypt');
  });
}

test('restart after Continue preserves Purist', async ({ page }) => {
  const flags = await page.evaluate(() => {
    const g = (window as unknown as TestWindow).__game;
    g.game.startStage('greece', 'hard', { purist: true, seed: 4 });
    g.play();
    const purist = () => g.game.meta.profile.value?.ledger?.purist;
    const start = purist();
    if (!g.game.continueRun()) throw new Error('could not resume Purist');
    const resumed = purist();
    g.game.restart();
    g.play();
    return [start, resumed, purist()];
  });
  expect(flags).toEqual([true, true, true]);
});

test('Save now never reports a durable write when storage is full', async ({ page }) => {
  await call(page, 'start', 'greece', 'medium', 22);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
  });
  await call(page, 'play');
  await call(page, 'pause', true);
  const save = page.getByTestId('save-now');
  await save.click();
  await expect(save).toContainText('Save failed');
  await expect(page.getByTestId('notice')).toContainText('could not be saved');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tibkh:profile.0')!).run)).toBeNull();
});

test('a later tab cannot erase a newer saved run with a stale profile', async ({ page }) => {
  const other = await page.context().newPage();
  try {
    await boot(other);
    await call(page, 'start', 'greece', 'medium', 17);
    await call(page, 'place', 'archer', 8, 11);
    await call(page, 'play');
    const before = await page.evaluate(() => localStorage.getItem('tibkh:profile.0'));
    expect(JSON.parse(before!).run.towers).toHaveLength(1);
    expect(await other.evaluate(() => (window as unknown as TestWindow).__game.game.meta.renameProfile(0, 'Outdated'))).toBe(false);
    await expect(other.getByTestId('notice')).toContainText('changed elsewhere');
    expect(await other.evaluate(() => localStorage.getItem('tibkh:profile.0'))).toBe(before);
  } finally {
    await other.close();
  }
});

test('a saved endless leg still shows wave 11 after switching off and resuming', async ({ page }) => {
  const titleUrl = page.url();
  await call(page, 'start', 'greece', 'easy', 11, true);
  const win = await clear(page, 10);
  expect(win).toMatchObject({ wins: 1, waves: 10, saved: { wave: 11, endless: true } });
  await call(page, 'setEndless', false);
  await call(page, 'goto', 'title');
  await expect(page.getByTestId('continue-detail')).toContainText('endless, wave 11');
  // The title can render before history.go finishes. Reloading the stage URL resumes the run directly.
  await expect(page).toHaveURL(titleUrl);
  await page.reload();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('endless-switch')).toHaveAttribute('aria-checked', 'false');
  const end = await clear(page, 1);
  expect(end).toMatchObject({ wins: 1, waves: 11, xp: win.xp + 20, saved: null, log: ['won'] });
});
