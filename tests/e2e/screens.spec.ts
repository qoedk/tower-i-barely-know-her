import { expect, test, type Page } from '@playwright/test';
import { boot, call, state } from './helpers';

const ARCHERS = [[8, 11], [9, 11], [12, 9], [14, 9], [10, 9], [11, 7], [14, 7], [12, 7]] as const;

/** Win Greece through the debug API: eight fully upgraded Archers see off everything on the gentler modes. */
async function winGreece(page: Page, difficulty: 'superEasy' | 'easy', start = true): Promise<void> {
  await page.evaluate(([diff, spots, begin]) => {
    interface G { start(w: string, d: string, seed: number): void; dev(a: string, n?: number): void; place(t: string, x: number, z: number): boolean; upgrade(id: number): boolean; play(): void; advance(n: number): void; state(): { phase: string; towers: { id: number }[] } }
    const g = (window as never as { __game: G }).__game;
    if (begin) g.start('greece', diff as string, 11);
    if (diff !== 'superEasy') g.dev('coins', 30000);
    for (const [x, z] of spots) {
      g.place('archer', x, z);
      const towers = g.state().towers;
      for (let i = 0; i < 4; i++) g.upgrade(towers[towers.length - 1]!.id);
    }
    g.play();
    for (let i = 0; i < 400 && g.state().phase !== 'victory'; i++) g.advance(300);
  }, [difficulty, ARCHERS, start] as const);
  await expect(page.getByTestId('results')).toHaveAttribute('data-won', '1', { timeout: 15_000 });
}

test('new profile, title, map, briefing, win Greece on Super Easy, results, map', async ({ page }) => {
  const problems = await boot(page);
  await expect(page.getByTestId('title')).toBeVisible();
  await expect(page.getByTestId('continue')).toHaveCount(0);
  await page.getByTestId('title-play').click();
  await expect(page.getByTestId('profiles')).toBeVisible();
  await page.getByTestId('profile-name-0').fill('Ada');
  await page.getByTestId('profile-create-0').click();

  await expect(page.getByTestId('map')).toBeVisible();
  await expect(page.getByTestId('map-profile')).toContainText('Ada');
  await expect(page.locator('[data-testid^="world-"]')).toHaveCount(18);
  await expect(page.getByTestId('world-greece')).toHaveAttribute('data-state', 'open');
  // Every other island is a silhouette: locked behind Greece, or not built yet. None of them breaks the map.
  for (const id of ['egypt', 'aztec', 'norse', 'china', 'japan', 'kanagawa']) await expect(page.getByTestId(`world-${id}`)).toHaveAttribute('data-state', /locked|soon/);
  // The built cities are islands like any other, each locked until the world before it is cleared.
  for (const [id, name] of [['copenhagen', 'Copenhagen'], ['barcelona', 'Barcelona'], ['paris', 'Paris'], ['vienna', 'Vienna']] as const) {
    await expect(page.getByTestId(`world-${id}`)).toHaveAttribute('data-state', 'locked');
    await expect(page.getByTestId(`world-${id}`).locator('.island-name')).toHaveText(name);
  }
  // The cities are named but not built: each is a card that says so, with its name, and does nothing when pressed.
  // The built cities are islands like any other, each locked until the world before it is cleared.
  for (const [id, name] of [['copenhagen', 'Copenhagen'], ['barcelona', 'Barcelona'], ['paris', 'Paris'], ['vienna', 'Vienna'], ['budapest', 'Budapest']] as const) {
    await expect(page.getByTestId(`world-${id}`)).toHaveAttribute('data-state', 'locked');
    await expect(page.getByTestId(`world-${id}`).locator('.island-name')).toHaveText(name);
  }
  // The cities are named but not built: each is a card that says so, with its name, and does nothing when pressed.
  for (const [id, name] of [['milan', 'Milan']] as const) {
    const card = page.getByTestId(`world-${id}`);
    await expect(card).toHaveAttribute('data-state', 'soon');
    await expect(card).toHaveAttribute('aria-disabled', 'true');
    await expect(card.locator('.island-name')).toHaveText(name);
    await expect(card.locator('.island-state')).toBeVisible();
  }
  // Barcelona is built: a real island behind its lock, like every other world a new player has not reached.
  await expect(page.getByTestId('world-barcelona')).toHaveAttribute('data-state', 'locked');
  await expect(page.getByTestId('world-barcelona').locator('.island-name')).toHaveText('Barcelona');
  // Paris is built: a real island under its own name, closed only because the worlds before it are not cleared.
  await expect(page.getByTestId('world-paris')).toHaveAttribute('data-state', 'locked');
  await expect(page.getByTestId('world-paris').locator('.island-name')).toHaveText('Paris');

  await page.getByTestId('world-greece').click();
  await expect(page.getByTestId('briefing')).toBeVisible();
  await expect(page.getByTestId('briefing-title')).toHaveText('The Marble Isles');
  await expect(page.getByTestId('briefing')).toContainText('Talos, the Bronze Tide');
  await page.getByTestId('difficulty-superEasy').click();
  await expect(page.getByTestId('difficulty-superEasy')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('start').click();

  await expect(page.getByTestId('hud')).toBeVisible();
  await expect(page.getByTestId('tutorial'), 'no tutorial on Super Easy').toHaveCount(0);
  expect((await state(page)).phase).toBe('prepare');
  await winGreece(page, 'superEasy', false);
  await expect(page.getByTestId('sandbox-stamp')).toBeVisible();
  await expect(page.getByTestId('result-xp')).toContainText('XP');
  await expect(page.getByTestId('result-eggs')).toHaveText('0 of 3');
  await page.getByTestId('to-map').click();
  await expect(page.getByTestId('map')).toBeVisible();
  await expect(page.getByTestId('map-stars'), 'the sandbox earns no stars').toContainText('0');
  expect(problems).toEqual([]);
});

test('a real win shows stars, XP and unlock reveals, then every screen opens', async ({ page }) => {
  const problems = await boot(page, '&dev=1');
  await call(page, 'profile', 'Ada');
  await winGreece(page, 'easy');
  await expect(page.getByTestId('result-stars')).toHaveAttribute('data-stars', '3');
  await expect(page.getByTestId('reveals')).toContainText('Storm Spire');
  await expect(page.getByTestId('reveals')).toContainText('Tide Engine');
  await expect(page.getByTestId('result-rank')).toContainText('Rank');
  await page.getByTestId('to-map').click();
  await expect(page.getByTestId('map-stars')).toContainText('3');

  // Boost Shop: buy a rank, see the star leave the free pile, refund it.
  await page.getByTestId('open-shop').click();
  await expect(page.getByTestId('shop-stars')).toHaveAttribute('data-free', '3');
  await page.getByTestId('buy-deepPockets').click();
  await expect(page.getByTestId('boost-deepPockets')).toHaveAttribute('data-rank', '1');
  await expect(page.getByTestId('shop-stars')).toHaveAttribute('data-free', '2');
  await page.getByTestId('buy-secondWind').click({ force: true });
  await expect(page.getByTestId('shop-message'), 'five stars is more than two').not.toBeEmpty();
  await page.getByTestId('refund-deepPockets').click();
  await expect(page.getByTestId('shop-stars')).toHaveAttribute('data-free', '3');
  await page.getByTestId('back').click();

  await page.getByTestId('open-codex').click();
  await expect(page.getByTestId('nickname')).toHaveText('Archer? I barely know her.');
  await page.getByTestId('codex-pick-storm').click();
  await expect(page.getByTestId('codex-tower-storm')).toContainText("Heaven's Verdict");
  for (const tab of ['enemies', 'bosses', 'worlds', 'curiosities', 'her']) {
    await page.getByTestId(`tab-${tab}`).click();
    await expect(page.getByTestId(`panel-${tab}`)).toBeVisible();
  }
  await expect(page.getByTestId('her-story')).toHaveAttribute('data-chapters', '1');
  await page.getByTestId('tab-bosses').click();
  await expect(page.getByTestId('panel-bosses')).toContainText('Talos, the Bronze Tide');
  await page.getByTestId('back').click();

  await page.getByTestId('open-achievements').click();
  await expect(page.locator('[data-earned="1"]').first()).toBeVisible();
  await page.getByTestId('back').click();

  await page.getByTestId('open-settings').click();
  await expect(page.getByTestId('settings-body')).toBeVisible();
  await page.getByTestId('open-sound-test').click();
  await expect(page.getByTestId('sound-test')).toBeVisible();
  await page.getByTestId('back').click();
  await page.getByTestId('settings-credits').click();
  await expect(page.getByTestId('credits')).toBeVisible();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('map'), 'credits and settings return to where they were opened').toBeVisible();
  expect(problems).toEqual([]);
});

test('Continue names the stage in progress; the tutorial prompts, advances and can be skipped', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  await call(page, 'start', 'greece', 'medium', 5);
  await expect(page.getByTestId('tutorial')).toHaveAttribute('data-step', 'place');
  await call(page, 'place', 'archer', 8, 11);
  await expect(page.getByTestId('tutorial')).toHaveAttribute('data-step', 'play');
  await call(page, 'place', 'archer', 9, 11);
  await page.getByTestId('play').click();
  await expect(page.getByTestId('tutorial')).toHaveAttribute('data-step', 'countdown');
  await call(page, 'advance', 320);
  await expect(page.getByTestId('tutorial')).toHaveAttribute('data-step', 'upgrade');
  await page.getByTestId('skip-tutorial').click();
  await expect(page.getByTestId('tutorial')).toHaveCount(0);
  for (let i = 0; i < 40 && (await state(page)).wave < 2; i++) await call(page, 'advance', 300);

  // Pause menu: Save now confirms, Quit to map leaves the run waiting behind Continue.
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.getByTestId('save-now').click();
  await expect(page.getByTestId('save-now')).toContainText('Saved');
  await page.getByTestId('open-settings').click();
  await expect(page.getByTestId('stage-settings')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByTestId('quit').click();
  await expect(page.getByTestId('map-continue')).toContainText('Greece · Medium · wave 2 of 10');
  await page.getByTestId('back').click();
  await expect(page.getByTestId('continue-detail')).toHaveText('Greece · Medium · wave 2 of 10');
  await expect(page.getByTestId('continue')).toBeFocused();
  await page.getByTestId('continue').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect((await state(page)).wave).toBe(2);
  await expect(page.getByTestId('tutorial'), 'skipped for good').toHaveCount(0);
  expect(problems).toEqual([]);
});

test('stage keyboard controls: pick, cancel, play, speed, pause', async ({ page }) => {
  const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.keyboard.press('2');
  await expect(page.getByTestId('slot-catapult')).toHaveAttribute('aria-pressed', 'true');
  // A tower in hand clears the stage: the "place your towers" banner steps aside and comes back afterwards.
  await expect(page.getByTestId('prepare-banner')).toHaveCount(0);
  await expect(page.getByTestId('tower-card')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('slot-catapult')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('prepare-banner')).toBeVisible();
  await page.keyboard.press('f');
  await expect(page.getByTestId('speed')).toHaveText('2×');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('countdown')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await expect(page.getByTestId('resume')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect(page.getByTestId('favour')).toBeVisible();
  await expect(page.getByTestId('next-wave')).toBeVisible();
  expect(problems).toEqual([]);
});

test("Kanagawa's Wave is announced with a banner and a caption before it breaks", async ({ page }) => {
  const problems = await boot(page, '&world=kanagawa&difficulty=superEasy&seed=4');
  await call(page, 'settings', { captions: true });
  await call(page, 'play');
  await call(page, 'advance', 330);
  await call(page, 'dev', 'stageEvent');
  await call(page, 'advance', 2);
  await expect(page.getByTestId('stage-warning')).toHaveText('The Wave is about to break.');
  await expect(page.getByTestId('captions')).toContainText('[the world stirs]');
  expect(problems).toEqual([]);
});

test.describe('touch, 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('tap then confirm to place; hold to sell', async ({ page }) => {
    const problems = await boot(page, '&world=greece&difficulty=superEasy&seed=4');
    await page.getByTestId('slot-archer').tap();
    await expect(page.getByTestId('tower-card')).toHaveCount(0);
    const tile = (await call<{ x: number; y: number }>(page, 'tileScreen', 8, 11))!;
    await page.touchscreen.tap(tile.x, tile.y);
    expect((await state(page)).towers.length, 'a tap alone places nothing').toBe(0);
    await page.getByTestId('confirm-place').tap();
    expect((await state(page)).towers.length).toBe(1);

    await page.touchscreen.tap(tile.x, tile.y);
    await expect(page.getByTestId('tower-panel')).toBeVisible();
    await page.getByTestId('sell').tap();
    expect((await state(page)).towers.length, 'a quick tap does not sell').toBe(1);
    const box = (await page.getByTestId('sell').boundingBox())!;
    await page.getByTestId('sell').dispatchEvent('pointerdown', { pointerType: 'touch', clientX: box.x + 5, clientY: box.y + 5 });
    await expect.poll(async () => (await state(page)).towers.length, { timeout: 3000 }).toBe(0);

    // Nothing on the phone layout runs off the side of the screen.
    for (const id of ['favour', 'play', 'pause', 'hud-settings', 'lives', 'coins']) {
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(b.x, id).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, id).toBeLessThanOrEqual(390);
    }
    expect(problems).toEqual([]);
  });
});
