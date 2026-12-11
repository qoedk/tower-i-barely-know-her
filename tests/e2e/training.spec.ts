import { expect, test, type Page } from '@playwright/test';
import { PRACTICE_BOSSES } from '../../src/data/practice/bosses';
import { boot, call, press, state, reopen } from './helpers';

interface Profile {
  xp: number; cleared: string[]; codex: string[]; achievements: string[]; stars: Record<string, unknown>; eggs: string[]; run: unknown; ledger: unknown;
  stats: Record<string, number>; tutorialDone: boolean; last: unknown; boosts: unknown; training: { lessons: string[]; offered: boolean; stars: string[] };
}
interface Enemy { id: number; kind: string; hp: number }

const profile = (page: Page): Promise<Profile | null> =>
  page.evaluate(() => (window as never as { __game: { game: { meta: { profile: { value: Profile | null } } } } }).__game.game.meta.profile.value);

/** Everything in a profile that the campaign owns: all of it but the Training Ground's own field. */
const campaign = (p: Profile | null): unknown => {
  if (!p) return null;
  const { training: _training, ...rest } = p;
  return rest;
};

const world = (page: Page): Promise<string | undefined> => page.evaluate(() => (window as never as { __game: { state(): { world?: string } } }).__game.state().world);

/** Run the yard forward (the debug clock, as the other journeys use) until something on the page says so. */
async function until(page: Page, done: () => Promise<boolean>, what: string, maxTicks = 60 * 150): Promise<void> {
  for (let t = 0; t < maxTicks; t += 120) {
    if (await done()) return;
    await call(page, 'advance', 120);
  }
  expect(await done(), what).toBe(true);
}

/** Place the tower a lesson asks for through the real interface: its slot, then the tile the lesson points at. */
async function placeAtHint(page: Page, tower: string, last = true): Promise<{ x: number; z: number }> {
  const hint = page.getByTestId('tile-hint');
  await expect(hint).toBeVisible();
  await expect(hint).toHaveAttribute('data-tower', tower);
  const tile = { x: Number(await hint.getAttribute('data-x')), z: Number(await hint.getAttribute('data-z')) };
  const before = (await state(page)).towers.length;
  await page.getByTestId(`slot-${tower}`).click();
  await expect(page.getByTestId(`slot-${tower}`)).toHaveAttribute('aria-pressed', 'true');
  const p = await call<{ x: number; y: number }>(page, 'tileScreen', tile.x, tile.z);
  await page.mouse.click(p.x, p.y);
  await expect.poll(async () => (await state(page)).towers.length).toBe(before + 1);
  const built = (await state(page)).towers.at(-1)!;
  expect([built.def, built.x, built.z]).toEqual([tower, tile.x, tile.z]);
  // The suggestion steps aside once it has been taken (or moves on to the next tile the lesson wants).
  if (last) await expect(hint).toHaveCount(0);
  else await expect(hint).not.toHaveAttribute('data-x', String(tile.x));
  return tile;
}

test('the Training Ground: open it from the title, read a card, learn two lessons, choose who marches, clear, leave', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Tester');
  const before = await profile(page);
  expect(before!.training).toEqual({ lessons: [], offered: false, stars: [] });
  await expect(page.getByTestId('title')).toBeVisible();

  // ── in from the title ──
  await page.getByTestId('title-training').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  expect(await world(page)).toBe('training');
  await expect(page.getByTestId('training-intro')).toBeVisible();
  await expect(page.getByTestId('coins')).toHaveText('∞');
  // No waves to start, no lives to lose, no Favour bar: the campaign's furniture is not here.
  for (const id of ['play', 'wave', 'favour', 'prepare-banner', 'next-wave']) await expect(page.getByTestId(id)).toHaveCount(0);
  // All ten towers, whatever the profile has unlocked.
  for (const id of ['archer', 'catapult', 'frost', 'storm', 'sun', 'arcane', 'bell', 'tide', 'hourglass', 'crane']) await expect(page.getByTestId(`slot-${id}`)).toBeEnabled();
  await page.waitForTimeout(2400); // the island assembles
  // Its own music scene: the procedural bed, audible and continuous, never a recording.
  const audioOf = (): Promise<{ scene: string | null }> => page.evaluate(() => (window as never as { __audio: { state(): { scene: string | null } } }).__audio.state());
  expect((await audioOf()).scene).toBe('training');
  const bed = await page.evaluate(() => (window as never as { __audio: { renderBed(s: string): Promise<{ peak: number; rms: number; coverage: number }> } }).__audio.renderBed('training'));
  expect(bed.peak).toBeGreaterThan(0.02);
  expect(bed.peak).toBeLessThan(0.7);
  expect(bed.rms).toBeGreaterThan(0.003);
  expect(bed.coverage).toBeGreaterThan(0.8);

  // ── what is what: hover a tower and read its card ──
  const card = page.getByTestId('tower-card');
  await expect(card).toHaveCount(0);
  await page.getByTestId('slot-archer').hover();
  await expect(card).toBeVisible();
  await expect(card).toHaveAttribute('data-tower', 'archer');
  await expect(card.locator('h2')).toContainText('Archer');
  await expect(page.getByTestId('card-purpose')).toHaveText('Quick, cheap and never fussy. Reaches the sky.');
  await expect(page.getByTestId('card-family')).toHaveText('Physical');
  await expect(page.getByTestId('card-air')).toHaveText('Hits air');
  await expect(page.getByTestId('card-range')).toHaveText('3.5 tiles');
  await expect(page.getByTestId('card-speed')).toHaveText('every 0.6 s');
  await expect(page.getByTestId('card-damage')).toHaveText('10 a hit');
  await expect(page.getByTestId('card-strong')).toContainText('Flyer');
  await expect(page.getByTestId('card-strong')).toContainText('Arrows break Wards');
  await expect(page.getByTestId('card-weak')).toContainText('Shieldbearer');
  await expect(page.getByTestId('card-powers')).toContainText('Arrowstorm');
  await expect(page.getByTestId('card-powers')).toContainText('Ricochet');
  // Icons, not colour alone: the family, the air tag and both verdicts each carry one.
  expect(await card.locator('svg').count()).toBeGreaterThanOrEqual(8);
  // The same card from the keyboard, for a tower with an element and a different verdict. Focus alone asks
  // nothing (the number keys and Tab pass over the bar all the time); the I key does, and Esc puts it away.
  await page.mouse.move(640, 300);
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('training-intro')).toContainText('hold it down');
  await page.getByTestId('slot-tide').focus();
  await page.waitForTimeout(700);
  await expect(card).toHaveCount(0);
  await page.keyboard.press('i');
  await expect(card).toHaveAttribute('data-tower', 'tide');
  await expect(page.getByTestId('slot-tide')).toHaveAttribute('aria-describedby', 'tower-card');
  await expect(page.getByTestId('announcer')).toContainText('Tide Engine: what it is');
  await expect(page.getByTestId('card-element')).toHaveText('Tide');
  await expect(page.getByTestId('card-air')).toHaveText('Ground only');
  await expect(page.getByTestId('card-weak')).toContainText('Flyer');
  await page.keyboard.press('Escape');
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId('pause-pill')).toHaveCount(0);
  await page.getByTestId('slot-tide').blur();

  // ── lesson one: the Archer ──
  await page.getByTestId('tour-start').click();
  const lesson = page.getByTestId('lesson');
  await expect(lesson).toHaveAttribute('data-lesson', 'archer');
  await expect(page.getByTestId('lesson-why')).toContainText('Flyer');
  await expect(lesson.locator('li[data-met="0"]')).toHaveCount(2);
  // The matching enemies are sent down the road: Runners and Flyers, nobody else.
  for (const [role, on] of [['runner', 'true'], ['flyer', 'true'], ['soldier', 'false'], ['shieldbearer', 'false'], ['brute', 'false']] as const)
    await expect(page.getByTestId(`role-${role}`)).toHaveAttribute('aria-pressed', on);
  // The prompt does not block the stage: the hinted tile takes the click.
  expect(await placeAtHint(page, 'archer')).toEqual({ x: 5, z: 6 });
  await expect(lesson.locator('li[data-met="1"]')).toHaveCount(1);
  await until(page, async () => (await lesson.getAttribute('data-done')) === '1', 'an Archer downs a Flyer');
  await expect(page.getByTestId('lesson-learned')).toBeVisible();
  await expect(page.getByTestId('lessons-count')).toHaveText('1/21');
  expect(new Set((await state(page)).enemies.map((e: Enemy) => e.kind)).has('soldier')).toBe(false);
  expect((await profile(page))!.training.lessons).toEqual(['archer']);

  // ── lesson two: the Catapult, from an empty yard ──
  await page.getByTestId('lesson-next').click();
  await expect(lesson).toHaveAttribute('data-lesson', 'catapult');
  await expect(lesson).toHaveAttribute('data-done', '0');
  expect((await state(page)).towers).toHaveLength(0);
  await placeAtHint(page, 'catapult');
  await until(page, async () => (await lesson.getAttribute('data-done')) === '1', 'a Catapult downs three Runners');
  await expect(page.getByTestId('lessons-count')).toHaveText('2/21');

  // ── the lesson list: jump anywhere, or put the tour away ──
  await page.getByTestId('lesson-list').click();
  const list = page.getByTestId('lesson-dialog');
  await expect(list).toBeVisible();
  await expect(list.locator('.lesson-row')).toHaveCount(21);
  await expect(page.getByTestId('lesson-row-archer')).toHaveAttribute('data-learned', '1');
  await expect(page.getByTestId('lesson-row-catapult')).toHaveAttribute('data-learned', '1');
  await expect(page.getByTestId('lesson-row-frost')).toHaveAttribute('data-learned', '0');
  await page.getByTestId('lesson-row-sell').click();
  await expect(list).toHaveCount(0);
  await expect(lesson).toHaveAttribute('data-lesson', 'sell');
  // That lesson keeps what is standing; selling the Catapult through its panel finishes it.
  expect((await state(page)).towers).toHaveLength(1);
  const cat = (await state(page)).towers[0]!;
  const at = await call<{ x: number; y: number }>(page, 'tileScreen', cat.x, cat.z);
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  await page.getByTestId('sell').click();
  await expect(lesson).toHaveAttribute('data-done', '1');
  expect((await state(page)).towers).toHaveLength(0);
  await page.getByTestId('lesson-stop').click();
  await expect(lesson).toHaveCount(0);

  // ── choose who marches ──
  for (const role of ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute']) await expect(page.getByTestId(`role-${role}`)).toHaveAttribute('aria-pressed', 'true');
  await call(page, 'advance', 60 * 30);
  expect(new Set((await state(page)).enemies.map((e: Enemy) => e.kind)).size).toBeGreaterThan(2);
  for (const role of ['runner', 'soldier', 'shieldbearer', 'brute']) {
    await page.getByTestId(`role-${role}`).click();
    await expect(page.getByTestId(`role-${role}`)).toHaveAttribute('aria-pressed', 'false');
  }
  await expect(page.getByTestId('announcer')).toContainText('Brute: sent home.');
  await call(page, 'advance', 60 * 12);
  const flyers = (await state(page)).enemies as Enemy[];
  expect(flyers.length).toBeGreaterThan(0);
  expect(flyers.every((e) => e.kind === 'flyer')).toBe(true);
  expect(Math.round(flyers[0]!.hp)).toBe(55);
  // Tougher, and the card for whoever is marching says so: by focus on the toggle…
  await page.getByTestId('toughness-tough').check();
  await call(page, 'advance', 60 * 6);
  expect(Math.round(((await state(page)).enemies as Enemy[])[0]!.hp)).toBe(165);
  await page.getByTestId('role-flyer').focus();
  const who = page.getByTestId('enemy-card');
  await expect(who).toHaveAttribute('data-role', 'flyer');
  await expect(page.getByTestId('enemy-health')).toHaveText('165');
  await expect(page.getByTestId('enemy-defence')).toContainText('Ward');
  await expect(page.getByTestId('enemy-resists')).toContainText('Arcane ×0.5');
  await expect(page.getByTestId('enemy-hurts')).toContainText('Physical ×1.5');
  await page.getByTestId('role-flyer').blur();
  await expect(who).toHaveCount(0);
  // …and by pointing at one on the stage.
  await expect(async () => {
    const p = await page.evaluate(() => {
      const g = (window as never as { __game: { game: { session: { sim: { enemies: { x: number; y: number; z: number; dead: boolean }[] }; view: { toScreen(x: number, y: number, z: number): { x: number; y: number } } } } } }).__game;
      const s = g.game.session, e = s.sim.enemies.find((o) => !o.dead);
      return e ? s.view.toScreen(e.x, e.y + 0.35, e.z) : null;
    });
    expect(p).not.toBeNull();
    await page.mouse.move(p!.x + 3, p!.y + 3);
    await page.mouse.move(p!.x, p!.y);
    await expect(who).toHaveAttribute('data-role', 'flyer', { timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await page.mouse.move(640, 80);
  // Nobody at all is allowed, and said in words.
  await page.getByTestId('role-flyer').click();
  await expect(page.getByTestId('march-nobody')).toBeVisible();
  await call(page, 'advance', 60 * 10);
  expect((await state(page)).enemies).toHaveLength(0);
  await page.getByTestId('role-soldier').click();
  await page.getByTestId('toughness-normal').check();

  // ── clear map ──
  const clear = page.getByTestId('clear-all');
  await expect(clear).toBeDisabled();
  await page.getByTestId('slot-archer').dblclick();
  for (const tile of [{ x: 5, z: 7 }, { x: 6, z: 7 }, { x: 11, z: 7 }, { x: 12, z: 7 }]) {
    const p = await call<{ x: number; y: number }>(page, 'tileScreen', tile.x, tile.z);
    await page.mouse.click(p.x, p.y);
  }
  await page.keyboard.press('Escape');
  const built = (await state(page)).towers.length;
  expect(built).toBe(4);
  // Free and instant: an upgrade costs nothing that can run out.
  const first = (await state(page)).towers[0]!;
  const fp = await call<{ x: number; y: number }>(page, 'tileScreen', first.x, first.z);
  await page.mouse.click(fp.x, fp.y);
  for (let i = 0; i < 4; i++) await page.getByTestId('upgrade').click();
  expect((await state(page)).towers[0]!.tier).toBe(4);
  await expect(page.getByTestId('coins')).toHaveText('∞');
  await clear.click();
  expect((await state(page)).towers).toHaveLength(0);
  await expect(clear).toBeDisabled();
  await expect(page.getByTestId('announcer')).toContainText('The yard is empty.');

  // ── nothing here can be lost ──
  await call(page, 'advance', 60 * 60);
  const s = await state(page);
  expect(s.phase).toBe('wave');
  expect(s.lives).toBe(s.maxLives);
  expect(s.result).toBeNull();

  // ── leave: back where we came from, the campaign exactly as it was ──
  await page.getByTestId('leave-training').click();
  await expect(page.getByTestId('title')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('hud')).toHaveCount(0);
  await expect(page.getByTestId('continue')).toHaveCount(0);
  expect((await audioOf()).scene).toBe('menu');
  const after = await profile(page);
  expect(after!.training).toEqual({ lessons: ['archer', 'catapult', 'sell'], offered: true, stars: [] });
  expect(campaign(after)).toEqual(campaign(before));
  expect(after!.run).toBeNull();
  expect(after!.codex).toEqual([]);
  expect(after!.xp).toBe(0);
  expect(problems).toEqual([]);
});

test('the offer on the map is made once; the way in stays; lessons survive a reload; Leave returns to the map', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Newcomer');
  await call(page, 'goto', 'map');
  await expect(page.getByTestId('map')).toBeVisible();
  // Seven islands, and the Training Ground is not one of them.
  await expect(page.getByTestId('islands').locator('li')).toHaveCount(24);
  await expect(page.getByTestId('islands').getByText('Training Ground')).toHaveCount(0);
  const offer = page.getByTestId('training-offer');
  await expect(offer).toBeVisible();
  await expect(offer).toContainText('New here?');
  await expect(page.getByTestId('offer-play')).toHaveText('Play');
  await page.getByTestId('offer-later').click();
  await expect(offer).toHaveCount(0);
  await expect(page.getByTestId('map-training')).toBeVisible();
  await expect(page.getByTestId('map-training-progress')).toHaveText('0 of 21 lessons learned');
  // Once dismissed it never comes back, even after a reload.
  await reopen(page);
  await page.waitForFunction(() => '__game' in window);
  await call(page, 'goto', 'map');
  await expect(page.getByTestId('map')).toBeVisible();
  await expect(offer).toHaveCount(0);

  // In from the map, by keyboard: the lesson's tower in hand puts the tile cursor on the suggested tile.
  await page.getByTestId('map-training').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(2400);
  await page.getByTestId('tour-start').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('lesson')).toHaveAttribute('data-lesson', 'archer');
  await expect(page.getByTestId('announcer')).toContainText('The Archer');
  await page.keyboard.press('1');
  const mark = page.getByTestId('tile-cursor');
  await expect(mark).toHaveAttribute('data-x', '5');
  await expect(mark).toHaveAttribute('data-z', '6');
  await expect(mark).toHaveAttribute('data-state', 'build');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).towers.map((t) => `${t.def}@${t.x},${t.z}`)).toEqual(['archer@5,6']);
  await until(page, async () => (await page.getByTestId('lesson').getAttribute('data-done')) === '1', 'an Archer downs a Flyer');

  // Pausing here is only a pill: nothing to save or restart, and the yard stays in view.
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause-pill')).toContainText('You can still build');
  for (const id of ['pause-menu', 'save-now', 'restart', 'quit']) await expect(page.getByTestId(id)).toHaveCount(0);
  const tick = (await state(page)).tick;
  // Building is allowed while paused.
  await page.getByTestId('slot-frost').click();
  const spot = (await call<{ x: number; z: number }[]>(page, 'freeTiles', 1))[0]!;
  const p = await call<{ x: number; y: number }>(page, 'tileScreen', spot.x, spot.z);
  await page.mouse.click(p.x, p.y);
  await expect.poll(async () => (await state(page)).towers.length).toBe(2);
  expect((await state(page)).tick).toBe(tick);
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('pause-pill')).toHaveCount(0);

  // Reduced motion: the suggested tile stops marching and bobbing.
  await page.getByTestId('lesson-next').click();
  await expect(page.getByTestId('tile-hint')).toBeVisible();
  const anim = (): Promise<string[]> => page.evaluate(() => [getComputedStyle(document.querySelector('.tilehint .line')!).animationName, getComputedStyle(document.querySelector('.tilehint .here')!).animationName]);
  expect(await anim()).toEqual(['hint-march', 'hint-bob']);
  await call(page, 'settings', { reducedMotion: true });
  await expect.poll(anim).toEqual(['none', 'none']);
  await call(page, 'settings', { reducedMotion: false });

  await page.getByTestId('leave-training').click();
  await expect(page.getByTestId('map')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('map-training-progress')).toHaveText('1 of 21 lessons learned');
  // Greece is still the only open island, with no stars and no saved stage.
  await expect(page.getByTestId('world-greece')).toHaveAttribute('data-state', 'open');
  await expect(page.getByTestId('world-egypt')).toHaveAttribute('data-state', 'locked');
  await expect(page.getByTestId('map-continue')).toHaveCount(0);

  await reopen(page);
  await page.waitForFunction(() => '__game' in window);
  expect((await profile(page))!.training).toEqual({ lessons: ['archer'], offered: true, stars: [] });
  expect(problems).toEqual([]);
});

test('a campaign stage is as it was: lives, coins, waves and Play, plus the tower card on the bar', async ({ page }) => {
  const problems = await boot(page, '&world=greece&difficulty=medium&seed=4');
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect(page.getByTestId('play')).toBeVisible();
  await expect(page.getByTestId('lives')).toHaveText('20');
  await expect(page.getByTestId('coins')).toHaveText('300');
  await expect(page.getByTestId('favour')).toBeVisible();
  for (const id of ['march-bar', 'yard', 'lesson', 'training-intro', 'tile-hint', 'leave-training']) await expect(page.getByTestId(id)).toHaveCount(0);
  // The card is useful everywhere: it shows the real price here.
  await page.getByTestId('slot-catapult').hover();
  await expect(page.getByTestId('tower-card')).toHaveAttribute('data-tower', 'catapult');
  await expect(page.getByTestId('card-cost')).toHaveText('180 coins');
  await page.mouse.move(640, 300);
  await expect(page.getByTestId('tower-card')).toHaveCount(0);
  // The "i" button asks the same of a tower without picking it up.
  await page.getByTestId('tower-info').click();
  await page.getByTestId('slot-archer').click();
  await expect(page.getByTestId('tower-card')).toHaveAttribute('data-tower', 'archer');
  await expect(page.getByTestId('card-cost')).toHaveText('100 coins');
  await expect(page.getByTestId('slot-archer')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('card-close').click();
  await expect(page.getByTestId('tower-card')).toHaveCount(0);
  await expect(page.getByTestId('tower-info')).toHaveAttribute('aria-pressed', 'false');
  // Towers still locked in the campaign stay locked.
  await expect(page.getByTestId('slot-sun')).toBeDisabled();
  expect(problems).toEqual([]);
});

test.describe('touch, 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a tap on a tower only picks it; a held finger shows its card, and the next touch on the yard puts it away and places with a confirm; an enemy can be tapped', async ({ page }) => {
    const problems = await boot(page);
    await page.getByTestId('title-training').tap();
    await expect(page.getByTestId('hud')).toBeVisible();
    await page.waitForTimeout(2400);
    await page.getByTestId('tour-start').tap();
    await expect(page.getByTestId('lesson')).toHaveAttribute('data-lesson', 'archer');

    // Nothing on the phone layout runs off the side of the screen, and the whole yard stands clear of the bars.
    for (const id of ['march-bar', 'yard', 'lesson', 'leave-training', 'pause', 'coins', 'slot-archer', 'slot-crane']) {
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(b.x, id).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, id).toBeLessThanOrEqual(390);
    }
    const lessonTop = (await page.getByTestId('lesson').boundingBox())!.y;
    const marchBottom = await page.getByTestId('march-bar').boundingBox().then((b) => b!.y + b!.height);
    for (const [x, z] of [[1, 9], [15, 2], [9, 12], [17, 10], [3, 1]] as const) {
      const p = await call<{ x: number; y: number }>(page, 'tileScreen', x, z);
      expect(p.y, `tile ${x},${z} is below the march bar`).toBeGreaterThan(marchBottom);
      expect(p.y, `tile ${x},${z} is above the lesson card`).toBeLessThan(lessonTop);
      expect(p.x, `tile ${x},${z} is on the screen`).toBeGreaterThan(0);
      expect(p.x, `tile ${x},${z} is on the screen`).toBeLessThan(390);
    }

    // A tap takes the Archer in hand and shows nothing. A finger held on it shows its card and changes nothing.
    await page.getByTestId('slot-archer').tap();
    const card = page.getByTestId('tower-card');
    await expect(page.getByTestId('slot-archer')).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(700);
    await expect(card).toHaveCount(0);
    await press(page, 'slot-archer', 650, { click: true });
    await expect(card).toHaveAttribute('data-tower', 'archer');
    await expect(page.getByTestId('slot-archer')).toHaveAttribute('aria-pressed', 'true');
    // The card is a sheet inside the screen that leaves the whole tower bar in reach.
    const box = (await card.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.y + box.height).toBeLessThanOrEqual((await page.getByTestId('yard').boundingBox())!.y + 1);
    await expect(page.getByTestId('card-close')).toBeVisible();
    const hint = page.getByTestId('tile-hint');
    const tile = await call<{ x: number; y: number }>(page, 'tileScreen', Number(await hint.getAttribute('data-x')), Number(await hint.getAttribute('data-z')));
    // The next touch puts the card away, wherever it lands; the one after chooses the tile.
    await page.touchscreen.tap(tile.x, tile.y);
    await expect(card).toHaveCount(0);
    expect((await state(page)).towers.length, 'a tap alone places nothing').toBe(0);
    await page.touchscreen.tap(tile.x, tile.y);
    await page.getByTestId('confirm-place').tap();
    expect((await state(page)).towers.map((t) => `${t.def}@${t.x},${t.z}`)).toEqual(['archer@5,6']);

    // Tap somebody marching: their card, by the finger, inside the screen.
    await call(page, 'advance', 60 * 4);
    await expect(async () => {
      const p = await page.evaluate(() => {
        const g = (window as never as { __game: { game: { session: { sim: { enemies: { x: number; y: number; z: number; dead: boolean; kind: string }[] }; view: { toScreen(x: number, y: number, z: number): { x: number; y: number } } } } } }).__game;
        const s = g.game.session, e = s.sim.enemies.find((o) => !o.dead && o.kind === 'runner');
        return e ? s.view.toScreen(e.x, e.y + 0.35, e.z) : null;
      });
      expect(p).not.toBeNull();
      await page.touchscreen.tap(p!.x, p!.y);
      await expect(page.getByTestId('enemy-card')).toHaveAttribute('data-role', 'runner', { timeout: 400 });
    }).toPass({ timeout: 20_000 });
    const who = (await page.getByTestId('enemy-card').boundingBox())!;
    expect(who.x).toBeGreaterThanOrEqual(0);
    expect(who.x + who.width).toBeLessThanOrEqual(390);
    expect(problems).toEqual([]);
  });
});

interface BossEnemy { kind: string; dead: boolean; hp: number; maxHp: number; boss: { id: string } | null; x: number; y: number; z: number; abilities: { windupUntil: number }[] }
/** The boss on the road, as the simulation has it (null when there is none). */
const bossNow = (page: Page): Promise<{ id: string; kind: string; hp: number; maxHp: number } | null> =>
  page.evaluate(() => {
    const sim = (window as never as { __game: { sim: { enemies: BossEnemy[] } } }).__game.sim;
    const e = sim.enemies.find((o) => !o.dead && o.boss);
    return e ? { id: e.boss!.id, kind: e.kind, hp: e.hp, maxHp: e.maxHp } : null;
  });

test('bosses on request: two buttons and a picker, one at a time, a card with every ability, and Clear map takes the lot', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Tester');
  await page.getByTestId('title-training').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(2400);
  await page.getByTestId('tour-free').click();

  // ── the two buttons sit with the role toggles, each named for who it would send ──
  const mini = page.getByTestId('send-miniBoss'), big = page.getByTestId('send-boss');
  await expect(mini).toHaveAttribute('aria-label', 'Send a mini-boss: The Minotaur of the Ninth Stair');
  await expect(big).toHaveAttribute('aria-label', 'Send a boss: Talos, the Bronze Tide');
  for (const b of [mini, big]) expect(await b.locator('svg').count()).toBeGreaterThanOrEqual(1);
  await expect(page.getByTestId('bossbar')).toHaveCount(0);
  expect(await bossNow(page)).toBeNull();

  // ── by keyboard: one press, one mini-boss, with the boss bar and the name card of a real stage ──
  await mini.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => bossNow(page)).toMatchObject({ id: 'minotaur', kind: 'miniBoss', maxHp: 2200 });
  await expect(page.getByTestId('bossbar')).toHaveAttribute('data-boss', 'minotaur');
  await expect(page.getByTestId('boss-card')).toContainText('The Minotaur of the Ninth Stair');
  await expect(page.getByTestId('announcer')).toContainText('is coming down the road');
  // Both buttons now say the road is taken (a word and a mark, and they keep the focus), and a press sends nobody.
  for (const b of [mini, big]) {
    await expect(b).toHaveAttribute('aria-disabled', 'true');
    await expect(b).toHaveAttribute('aria-label', 'The Minotaur of the Ninth Stair is on the road. One at a time.');
    await expect(b.locator('.busy-mark')).toBeVisible();
  }
  await big.click({ force: true });
  await expect(page.getByTestId('announcer')).toContainText('is on the road. One at a time.');
  await page.keyboard.press('Enter');
  expect((await state(page)).enemies.filter((e: Enemy) => e.kind === 'boss' || e.kind === 'miniBoss')).toHaveLength(1);
  // The next of each class is already lined up: the buttons take them in turn.
  await expect(mini).toHaveAttribute('data-next', 'vizier');
  await expect(big).toHaveAttribute('data-next', 'talos');

  // ── its card, from the button on the boss bar: what it resists, what hurts it, each ability with its answer ──
  const who = page.getByTestId('enemy-card');
  await page.getByTestId('boss-info').focus();
  await page.keyboard.press('Enter');
  await expect(who).toHaveAttribute('data-boss', 'minotaur');
  await expect(page.getByTestId('enemy-health')).toHaveText('2,200');
  await expect(page.getByTestId('enemy-resists')).toContainText('Pushes, stuns and rewinds: 75% wasted');
  await expect(page.getByTestId('boss-abilities').locator('li')).toHaveCount(1);
  await expect(page.getByTestId('boss-abilities')).toContainText('Freeze, stun or shove him while he paws.');
  await expect(page.getByTestId('boss-missing')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(who).toHaveCount(0);
  // Esc closed the card and did nothing else: the yard is not paused.
  await expect(page.getByTestId('pause-pill')).toHaveCount(0);
  // …and by pointing at the boss on the island.
  await call(page, 'advance', 60 * 4);
  await expect(async () => {
    const p = await page.evaluate(() => {
      const s = (window as never as { __game: { game: { session: { sim: { enemies: BossEnemy[] }; view: { toScreen(x: number, y: number, z: number): { x: number; y: number } } } } } }).__game.game.session;
      const e = s.sim.enemies.find((o) => !o.dead && o.boss);
      return e ? s.view.toScreen(e.x, e.y + 0.5, e.z) : null;
    });
    expect(p).not.toBeNull();
    await page.mouse.move(p!.x + 3, p!.y + 3);
    await page.mouse.move(p!.x, p!.y);
    await expect(who).toHaveAttribute('data-boss', 'minotaur', { timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await page.mouse.move(640, 300);

  // ── Clear map: every tower and the boss, one press, nothing asked ──
  await page.evaluate(() => { const g = (window as never as { __game: { place(t: string, x: number, z: number): boolean } }).__game; g.place('archer', 5, 6); g.place('catapult', 10, 7); g.place('frost', 4, 8); });
  expect((await state(page)).towers).toHaveLength(3);
  const clear = page.getByTestId('clear-all');
  await expect(clear).toHaveText(/Clear map/);
  await expect(clear).toBeEnabled();
  await clear.focus();
  await page.keyboard.press('Enter');
  expect((await state(page)).towers).toHaveLength(0);
  expect(await bossNow(page)).toBeNull();
  await expect(page.getByTestId('bossbar')).toHaveCount(0);
  await expect(page.getByTestId('announcer')).toContainText('The yard is empty.');
  await expect(clear).toBeDisabled();
  await expect(page.locator('[role="dialog"]')).toHaveCount(0);
  await expect(mini).toHaveAttribute('aria-disabled', 'false');
  // A boss alone is enough to clear.
  await big.click();
  await expect.poll(() => bossNow(page)).toMatchObject({ id: 'talos', kind: 'boss', maxHp: 7500 });
  await expect(clear).toBeEnabled();
  await clear.click();
  expect(await bossNow(page)).toBeNull();

  // ── the picker: all sixteen by name and home; one press sends that one ──
  await page.getByTestId('boss-pick').focus();
  await page.keyboard.press('Enter');
  const picker = page.getByTestId('boss-picker');
  await expect(picker).toBeVisible();
  // Every campaign world, bonus stage and wonder brings its pair; the unit test pins the count itself.
  await expect(picker.locator('.boss-row')).toHaveCount(PRACTICE_BOSSES.length);
  await expect(page.getByTestId('pick-vizier')).toHaveAttribute('data-next', '1');
  await expect(page.getByTestId('pick-sphinx')).toHaveAttribute('data-next', '1');
  await expect(page.getByTestId('pick-vanishingPoint')).toContainText('The Impossible Stair');
  await page.getByTestId('pick-umibozu').click();
  await expect(picker).toHaveCount(0);
  await expect.poll(() => bossNow(page)).toMatchObject({ id: 'umibozu', kind: 'boss' });
  await page.getByTestId('boss-info').click();
  await expect(who).toHaveAttribute('data-boss', 'umibozu');
  // What cannot happen on this island is said on the card.
  await expect(page.getByTestId('boss-missing')).toContainText('The Wave stays in Kanagawa');
  await expect(page.getByTestId('enemy-resists')).toContainText('Being pushed back');
  await page.getByTestId('boss-card-close').click();
  await expect(who).toHaveCount(0);
  // While somebody is on the road the picker only lines the next one up.
  await page.getByTestId('boss-pick').click();
  await page.getByTestId('pick-nian').click();
  await expect(page.getByTestId('announcer')).toContainText('The Nian goes next.');
  expect((await bossNow(page))!.id).toBe('umibozu');
  // Tough scales a boss like everybody else, and sends the one on the road home, as a change of toughness always has.
  await page.getByTestId('toughness-tough').check();
  expect(await bossNow(page)).toBeNull();
  await expect(big).toHaveAttribute('data-next', 'nian');
  await big.click();
  await expect.poll(() => bossNow(page)).toMatchObject({ id: 'nian', maxHp: 22500 });

  // ── it walks the whole road, harms nobody, and simply leaves ──
  for (let i = 0; i < 40 && (await bossNow(page)); i++) await call(page, 'advance', 600);
  expect(await bossNow(page)).toBeNull();
  const s = await state(page);
  expect(s.lives).toBe(s.maxLives);
  expect(s.result).toBeNull();
  await expect(page.getByTestId('bossbar')).toHaveCount(0);
  await expect(big).toHaveAttribute('aria-disabled', 'false');
  expect(problems).toEqual([]);
});

/**
 * Select the tower standing on a tile, as a click on it does. Asked of the session directly: with somebody walking
 * past, a click on the tile may land on them instead (which shows their card, as it should).
 */
const selectAt = (page: Page, x: number, z: number): Promise<void> =>
  page.evaluate(([tx, tz]) => {
    const s = (window as never as { __game: { game: { session: { sim: { towerAt(x: number, z: number): number }; select(id: number): void } } } }).__game.game.session;
    s.select(s.sim.towerAt(tx!, tz!));
  }, [x, z]);

test('the lessons by section: a tower in three parts, marked tiles, the upgrades one at a time, the fork both ways, and the two boss lessons', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Tester');
  await page.getByTestId('title-training').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await page.waitForTimeout(2400);
  await page.getByTestId('tour-free').click();
  const lesson = page.getByTestId('lesson');
  const done = async (): Promise<boolean> => (await lesson.getAttribute('data-done')) === '1';

  // ── the list: four sections, three marks beside each tower ──
  await page.getByTestId('open-lessons').click();
  const list = page.getByTestId('lesson-dialog');
  for (const [section, n] of [['tower', 10], ['combo', 4], ['boss', 2], ['command', 5]] as const) await expect(page.getByTestId(`lesson-section-${section}`).locator('.lesson-row')).toHaveCount(n);
  await expect(list.locator('h3')).toHaveText(['Towers', 'Combinations', 'Bosses', 'Command']);
  await expect(list.locator('.part-mark')).toHaveCount(30);
  await expect(page.getByTestId('parts-key')).toHaveText('1 What it does · 2 Where to put it · 3 Growing it');
  await expect(page.getByTestId('lesson-totals')).toHaveText('0 of 21 learned. Extra parts: 0 of 20.');
  await expect(page.getByTestId('lesson-part-archer-2')).toHaveAttribute('aria-label', 'Part 2, Where to put it: not yet');

  // ── part 2, straight from its mark: the Archer on the perch, then inside the bend ──
  await page.getByTestId('lesson-part-archer-2').focus();
  await page.keyboard.press('Enter');
  await expect(list).toHaveCount(0);
  await expect(lesson).toHaveAttribute('data-lesson', 'archer');
  await expect(lesson).toHaveAttribute('data-part', '2');
  await expect(page.getByTestId('lesson-why')).toContainText('Height first');
  await expect(page.getByTestId('part-2')).toHaveAttribute('aria-current', 'step');
  await expect(page.getByTestId('announcer')).toContainText('Where to put it');
  // The stretch of road it is about is marked with a word, the tile with another.
  await expect(page.getByTestId('tile-zone')).toHaveAttribute('data-label', 'bend');
  await expect(page.getByTestId('tile-zone')).toContainText('The bend');
  await expect(lesson.locator('li[data-kind="reach"]')).toContainText('now 0; on the flat, 10');
  expect(await placeAtHint(page, 'archer', false)).toEqual({ x: 8, z: 4 });
  // The measured result, not the placing, is what counts: the perch sees fourteen tiles of road.
  await expect(lesson.locator('li[data-kind="reach"]')).toContainText('now 14');
  await expect(lesson.locator('li[data-kind="reach"]')).toHaveAttribute('data-met', '1');
  expect(await placeAtHint(page, 'archer')).toEqual({ x: 15, z: 6 });
  await expect(lesson).toHaveAttribute('data-done', '0');
  await until(page, done, 'the Archer in the bend deals its damage');
  await expect(page.getByTestId('lesson-learned')).toHaveText('Done');
  await expect(page.getByTestId('tile-zone')).toHaveCount(0);
  // A star, not a lesson: the Archer itself is still to learn, and nothing else about the profile moved.
  expect((await profile(page))!.training).toEqual({ lessons: [], offered: true, stars: ['archer:2'] });
  await expect(page.getByTestId('lessons-count')).toHaveText('0/21');
  await expect(page.getByTestId('part-2')).toHaveAttribute('data-done', '1');
  await expect(page.getByTestId('part-1')).toHaveAttribute('data-done', '0');

  // ── part 3, from the card: the Frost Obelisk, one upgrade at a time ──
  await page.getByTestId('lesson-list').click();
  await page.getByTestId('lesson-part-frost-3').click();
  await expect(lesson).toHaveAttribute('data-lesson', 'frost');
  await expect(lesson).toHaveAttribute('data-part', '3');
  expect((await state(page)).towers).toHaveLength(0);
  const measure = page.getByTestId('lesson-measure');
  await expect(measure.locator('[data-stat="slow"] dd')).toHaveText('30%');
  await expect(measure.locator('[data-stat="range"] dd')).toHaveText('2.8 tiles');
  const tile = await placeAtHint(page, 'frost');
  await selectAt(page, tile.x, tile.z);
  await expect(page.getByTestId('tower-panel')).toBeVisible();
  await expect(lesson.locator('li.next')).toContainText('Upgrade 1: Rime. Slow rises to 40%');
  await page.getByTestId('upgrade').click();
  await expect(measure.locator('[data-stat="slow"] dd')).toHaveText('40%');
  await expect(page.getByTestId('announcer')).toContainText('Rime. Slow rises to 40%');
  await expect(lesson.locator('li.next')).toContainText('Upgrade 2: Deep Chill');
  await page.getByTestId('upgrade').click();
  await expect(measure.locator('[data-stat="damage"] dd')).toHaveText('14');
  await page.getByTestId('upgrade').click();
  await expect(measure.locator('[data-stat="range"] dd')).not.toHaveText('2.8 tiles');
  await page.getByTestId('upgrade').click();
  // The fork: both superpowers in a line each, on the lesson's card.
  const fork = page.getByTestId('lesson-fork');
  await expect(fork.locator('[data-choice="active"]')).toContainText('Absolute Zero (ACTIVE)');
  await expect(fork.locator('[data-choice="alwaysOn"]')).toContainText('Permafrost (ALWAYS ON)');
  await page.getByTestId('open-fork').click();
  await page.getByTestId('choose-alwaysOn').click();
  await expect(fork).toHaveCount(0);
  await expect(lesson).toHaveAttribute('data-done', '0');
  // ALWAYS ON: seen at work for a few seconds.
  await until(page, done, 'Permafrost is seen at work', 60 * 20);
  expect((await profile(page))!.training.stars).toEqual(['archer:2', 'frost:3']);
  // Try the other: the same tower, back at the fork, nothing lost.
  await page.getByTestId('lesson-other').click();
  await expect(lesson).toHaveAttribute('data-done', '0');
  const back = (await state(page)).towers;
  expect(back.map((t) => [t.def, t.x, t.z, t.tier, t.power])).toEqual([['frost', tile.x, tile.z, 4, null]]);
  await expect(page.getByTestId('announcer')).toContainText('Back at the fork');
  await expect(fork.locator('[data-choice="alwaysOn"]')).toContainText('(tried)');
  await page.getByTestId('open-fork').click();
  await page.getByTestId('choose-active').click();
  await page.getByTestId('unleash').click();
  await expect(lesson).toHaveAttribute('data-done', '1');
  expect((await state(page)).towers[0]!.power).toBe('active');

  // ── Targets: the modes are read from the game, whatever this build has ──
  await page.getByTestId('lesson-list').click();
  await page.getByTestId('lesson-row-targeting').click();
  const why = (await page.getByTestId('lesson-why').textContent())!;
  const said = /There are (\d+) ways to aim: (.+)\.$/.exec(why)!;
  expect(said, why).not.toBeNull();
  expect(said[2]!.split(', ')).toHaveLength(Number(said[1]));
  for (const mode of ['First', 'Last', 'Strongest', 'Weakest', 'Nearest']) expect(said[2]).toContain(mode);
  await placeAtHint(page, 'archer');
  const archer = (await state(page)).towers[0]!;
  await selectAt(page, archer.x, archer.z);
  await page.getByTestId('targeting').click();
  await expect(lesson.locator('li[data-kind="modes"]')).toContainText('2 of 3');
  await page.keyboard.press('t');
  await expect(lesson).toHaveAttribute('data-done', '1');
  expect((await profile(page))!.training.lessons).toEqual(['targeting']);

  // ── Meet a mini-boss: the Minotaur is sent, and comes round again until his charge is cancelled ──
  await page.getByTestId('lesson-list').click();
  await page.getByTestId('lesson-row-miniBoss').click();
  await expect(lesson).toHaveAttribute('data-lesson', 'miniBoss');
  await expect.poll(() => bossNow(page)).toMatchObject({ id: 'minotaur' });
  await expect(page.getByTestId('bossbar')).toHaveAttribute('data-boss', 'minotaur');
  await expect(page.getByTestId('march-nobody')).toHaveCount(0);
  await expect(page.getByTestId('lesson-why')).toContainText('paws the ground');
  const frost = await placeAtHint(page, 'frost');
  await selectAt(page, frost.x, frost.z);
  for (let i = 0; i < 4; i++) await page.getByTestId('upgrade').click();
  await page.getByTestId('open-fork').click();
  await page.getByTestId('choose-active').click();
  await expect(lesson.locator('li[data-met="1"]')).toHaveCount(3);
  // Read the wind-up: step the yard on until he paws the ground, then Unleash (Q), as the card says.
  const pawing = (): Promise<boolean> => page.evaluate(() => {
    const sim = (window as never as { __game: { sim: { tick: number; enemies: BossEnemy[] } } }).__game.sim;
    const e = sim.enemies.find((o) => !o.dead && o.boss);
    return !!e && e.abilities.some((a) => a.windupUntil > sim.tick + 20);
  });
  // (The yard is held still between steps, so that the moment is the test's and not the clock's.)
  await call(page, 'pause', true);
  for (let i = 0; i < 600 && !(await pawing()); i++) await call(page, 'advance', 12);
  expect(await pawing()).toBe(true);
  await page.keyboard.press('q');
  await call(page, 'advance', 2);
  await expect(lesson).toHaveAttribute('data-done', '1');
  await call(page, 'pause', false);
  await expect(page.getByTestId('announcer')).toContainText('Lesson learned: Meet a mini-boss.');

  // ── Meet a boss: Talos, with the marks on his bar; hurt in the kneel ──
  await page.getByTestId('lesson-next').click();
  await expect(lesson).toHaveAttribute('data-lesson', 'boss');
  await expect.poll(() => bossNow(page)).toMatchObject({ id: 'talos' });
  expect((await state(page)).towers).toHaveLength(0);
  await expect(page.getByTestId('bossbar').locator('.mark')).toHaveCount(2);
  await expect(page.getByTestId('lesson-more')).toContainText('The marks on his bar');
  await placeAtHint(page, 'arcane');
  await until(page, done, 'Talos is hurt while he kneels');
  expect((await profile(page))!.training.lessons).toEqual(['targeting', 'miniBoss', 'boss']);
  // Stopping the tour sends him home with everybody else and brings the whole march back.
  await page.getByTestId('lesson-stop').click();
  await expect(lesson).toHaveCount(0);
  expect(await bossNow(page)).toBeNull();
  for (const role of ['runner', 'soldier', 'shieldbearer', 'flyer', 'brute']) await expect(page.getByTestId(`role-${role}`)).toHaveAttribute('aria-pressed', 'true');
  expect(problems).toEqual([]);
});

for (const [w, h] of [[360, 740], [390, 844], [412, 915]] as const) {
  test.describe(`touch, ${w}×${h}: the march bar with the bosses`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true });

    test('everything is on the screen and in reach, the yard stands clear, and a boss can be sent, read about and cleared', async ({ page }) => {
      const problems = await boot(page);
      await page.getByTestId('title-training').tap();
      await expect(page.getByTestId('hud')).toBeVisible();
      await page.waitForTimeout(2400);
      await page.getByTestId('tour-free').tap();
      // Five roles, two bosses, the picker and the three toughness levels: all inside the screen, none under another.
      const ids = ['role-runner', 'role-soldier', 'role-shieldbearer', 'role-flyer', 'role-brute', 'send-miniBoss', 'send-boss', 'boss-pick'];
      const boxes: { id: string; x: number; y: number; width: number; height: number }[] = [];
      for (const id of ids) boxes.push({ id, ...(await page.getByTestId(id).boundingBox())! });
      for (const level of ['light', 'normal', 'tough']) boxes.push({ id: level, ...(await page.locator('.march .seg label').filter({ has: page.getByTestId(`toughness-${level}`) }).boundingBox())! });
      for (const b of boxes) {
        expect(b.x, b.id).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width, b.id).toBeLessThanOrEqual(w);
        expect(b.height, b.id).toBeGreaterThanOrEqual(40);
        expect(b.width, b.id).toBeGreaterThanOrEqual(28);
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!, b = boxes[j]!;
        const apart = a.x + a.width <= b.x + 0.5 || b.x + b.width <= a.x + 0.5 || a.y + a.height <= b.y + 0.5 || b.y + b.height <= a.y + 0.5;
        expect(apart, `${a.id} and ${b.id} overlap`).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      // The bar is no lower than the room the stage has always left for it on a phone, so no tile is under it.
      const marchBottom = await page.getByTestId('march-bar').boundingBox().then((b) => b!.y + b!.height);
      expect(marchBottom).toBeLessThanOrEqual(158);
      const yardTop = (await page.getByTestId('yard').boundingBox())!.y;
      for (const [x, z] of [[1, 9], [15, 2], [3, 1], [15, 1], [9, 12], [17, 10], [8, 3]] as const) {
        const p = await call<{ x: number; y: number }>(page, 'tileScreen', x, z);
        expect(p.y, `tile ${x},${z} is below the march bar`).toBeGreaterThan(marchBottom);
        expect(p.y, `tile ${x},${z} is above the yard's buttons`).toBeLessThan(yardTop);
        expect(p.x, `tile ${x},${z} is on the screen`).toBeGreaterThan(0);
        expect(p.x, `tile ${x},${z} is on the screen`).toBeLessThan(w);
      }

      // Send a boss with a tap; its bar is inside the screen; its card is a sheet above the bars with a way out.
      await page.getByTestId('send-boss').tap();
      await expect.poll(() => bossNow(page)).toMatchObject({ id: 'talos' });
      const bar = (await page.getByTestId('bossbar').boundingBox())!;
      expect(bar.x).toBeGreaterThanOrEqual(0);
      expect(bar.x + bar.width).toBeLessThanOrEqual(w);
      await page.getByTestId('boss-info').tap();
      const card = page.getByTestId('enemy-card');
      await expect(card).toHaveAttribute('data-boss', 'talos');
      const box = (await card.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(w);
      expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(yardTop + 1);
      await expect(page.getByTestId('boss-abilities').locator('li')).toHaveCount(4);
      await page.getByTestId('boss-card-close').tap();
      await expect(card).toHaveCount(0);
      // The picker is a sheet inside the screen.
      await page.getByTestId('boss-pick').tap();
      const sheet = (await page.getByTestId('boss-picker').boundingBox())!;
      expect(sheet.x).toBeGreaterThanOrEqual(0);
      expect(sheet.x + sheet.width).toBeLessThanOrEqual(w);
      expect(sheet.y).toBeGreaterThanOrEqual(0);
      expect(sheet.y + sheet.height).toBeLessThanOrEqual(h);
      await page.getByTestId('boss-picker-close').tap();
      // One tap clears the map, boss and all.
      await page.getByTestId('clear-all').tap();
      expect(await bossNow(page)).toBeNull();

      // A part 2 lesson: the card stays inside the screen and names the part; its marked tiles are on the screen.
      await page.getByTestId('open-lessons').tap();
      const rows = (await page.getByTestId('lesson-dialog').boundingBox())!;
      expect(rows.x + rows.width).toBeLessThanOrEqual(w);
      for (const n of [1, 2, 3]) {
        const m = (await page.getByTestId(`lesson-part-archer-${n}`).boundingBox())!;
        expect(m.x + m.width, `mark ${n}`).toBeLessThanOrEqual(w);
        expect(m.height).toBeGreaterThanOrEqual(40);
      }
      await page.getByTestId('lesson-part-frost-2').tap();
      const lesson = page.getByTestId('lesson');
      await expect(lesson).toHaveAttribute('data-part', '2');
      const lb = (await lesson.boundingBox())!;
      expect(lb.x).toBeGreaterThanOrEqual(0);
      expect(lb.x + lb.width).toBeLessThanOrEqual(w);
      expect(lb.y + lb.height).toBeLessThanOrEqual(yardTop + 2);
      await expect(page.getByTestId('part-2')).toContainText('Where to put it');
      await expect(page.getByTestId('tile-zone')).toContainText('Kill zone');
      const hint = page.getByTestId('tile-hint');
      const hp = await call<{ x: number; y: number }>(page, 'tileScreen', Number(await hint.getAttribute('data-x')), Number(await hint.getAttribute('data-z')));
      expect(hp.y, 'the marked tile is above the lesson card').toBeLessThan(lb.y);
      expect(problems).toEqual([]);
    });
  });
}
