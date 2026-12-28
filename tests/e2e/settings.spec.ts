import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { boot, call, reopen } from './helpers';

test('settings persist across a reload and restyle the interface at once', async ({ page }) => {
  const problems = await boot(page);
  await page.getByTestId('title-settings').click();
  await page.getByTestId('set-captions').click();
  await page.getByTestId('set-colour-blind').click();
  await page.getByTestId('set-auto-start').click();
  await page.getByTestId('theatre-petals').check();
  await page.getByTestId('quality-low').check();
  await page.getByTestId('set-text-size').fill('1.3');
  await page.getByTestId('set-music').fill('0.25');
  await page.getByTestId('set-muted').click();
  await expect(page.locator('html')).toHaveAttribute('data-cb', '1');
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--scale'))).toBe('1.3');

  await reopen(page);
  await expect(page.locator('html[data-booted="1"]')).toBeAttached();
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--scale'))).toBe('1.3');
  await page.getByTestId('title-settings').click();
  await expect(page.getByTestId('set-captions')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('set-colour-blind')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('set-auto-start')).toHaveAttribute('aria-checked', 'false');
  await expect(page.getByTestId('set-muted')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('theatre-petals')).toBeChecked();
  await expect(page.getByTestId('quality-low')).toBeChecked();
  await expect(page.getByTestId('set-text-size')).toHaveValue('1.3');
  await expect(page.getByTestId('set-music')).toHaveValue('0.25');
  // The smallest text size still leaves body text at 13 px or more (§5.8).
  await page.getByTestId('set-text-size').fill('0.9');
  const smallest = await page.evaluate(() => Math.min(...[...document.querySelectorAll('.note, .row-label, .btn')].map((n) => parseFloat(getComputedStyle(n).fontSize))));
  expect(smallest).toBeGreaterThanOrEqual(13);
  expect(problems).toEqual([]);
});

test('Escape works as soon as Settings takes focus', async ({ page }) => {
  const problems = await boot(page);
  // A round trip to the test runner can hide a missing listener on the first frame.
  const handled = await page.getByTestId('title-settings').evaluate(async (button: HTMLButtonElement) => {
    const focused = new Promise<EventTarget | null>(resolve => {
      document.addEventListener('focusin', event => resolve(event.target), { once: true });
    });
    button.click();
    const target = await focused;
    if (!(target instanceof Element) || !target.closest('[data-testid="settings"]')) throw new Error('Settings did not receive focus');
    return !target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  });
  expect(handled).toBe(true);
  await expect(page.getByTestId('title-play')).toBeFocused();
  expect(problems).toEqual([]);
});

test('menus work from the keyboard alone, with focus always somewhere visible', async ({ page, browserName }) => {
  // With the default macOS WebKit preference, Option-Tab traverses all controls.
  const next = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  const problems = await boot(page);
  const focused = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.testid ?? document.activeElement?.tagName ?? '');
  const ringed = () => page.evaluate(() => { const el = document.activeElement; return !!el && el !== document.body && el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'; });

  await expect.poll(focused, 'the title starts with Play in hand').toBe('title-play');
  await page.keyboard.press(next);
  await expect.poll(focused).toBe('title-training');
  await page.keyboard.press(next);
  await expect.poll(focused).toBe('title-settings');
  await expect.poll(ringed).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('settings')).toBeVisible();
  // Tab to the first slider and move it; Tab on to a switch and flip it with Space.
  await page.getByTestId('set-master').focus();
  const before = await page.getByTestId('set-master').inputValue();
  await page.keyboard.press('ArrowLeft');
  expect(await page.getByTestId('set-master').inputValue()).not.toBe(before);
  await page.getByTestId('set-muted').focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('set-muted')).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('title')).toBeVisible();

  await page.keyboard.press('Enter'); // Play
  await expect(page.getByTestId('profiles')).toBeVisible();
  await expect.poll(focused, 'a new player lands in the name field').toBe('profile-name-0');
  await page.keyboard.type('Keys');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('map')).toBeVisible();
  await expect.poll(focused).toBe('world-greece');
  await page.keyboard.press('ArrowRight');
  await expect.poll(focused).toBe('world-egypt');
  await expect.poll(ringed).toBe(true);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('briefing')).toBeVisible();
  await expect.poll(focused).toBe('difficulty-medium');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('difficulty-easy')).toHaveAttribute('aria-checked', 'true');
  await expect.poll(focused).toBe('difficulty-easy');
  for (let i = 0; i < 6 && (await focused()) !== 'start'; i++) await page.keyboard.press(next);
  await expect.poll(focused).toBe('start');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('hud')).toBeVisible();
  expect((await call<{ difficulty: string }>(page, 'state')).difficulty).toBe('easy');

  // In the stage: Esc opens the pause menu with focus on Resume; its buttons answer to the keyboard.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('resume')).toBeFocused();
  for (let i = 0; i < 6 && (await focused()) !== 'quit'; i++) await page.keyboard.press(next);
  await expect.poll(focused).toBe('quit');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('map')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('title')).toBeVisible();
  expect(problems).toEqual([]);
});

test('every control has an accessible name', async ({ page }) => {
  await boot(page);
  await call(page, 'profile', 'Ada');
  for (const screen of ['title', 'profiles', 'map', 'shop', 'codex', 'achievements', 'settings', 'credits']) {
    await call(page, 'goto', screen);
    await expect(page.locator(`[data-screen="${screen}"]`)).toBeVisible();
    const unnamed = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('button, input:not([type="file"]), [role="tab"], [role="switch"], [role="radio"]')]
      .filter((el) => !(el.getAttribute('aria-label') ?? el.textContent ?? '').trim() && !el.closest('label') && !(el.id && document.querySelector(`label[for="${el.id}"]`)))
      .map((el) => el.outerHTML.slice(0, 120)));
    expect(unnamed, screen).toEqual([]);
  }
  await call(page, 'start', 'greece', 'superEasy', 2);
  await expect(page.getByTestId('hud')).toBeVisible();
  const unnamed = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.hud button')].filter((el) => !(el.getAttribute('aria-label') ?? el.textContent ?? '').trim()).map((el) => el.outerHTML.slice(0, 120)));
  expect(unnamed).toEqual([]);
});

test('Sound Test lists every effect and every music bed by name and plays them', async ({ page }) => {
  const problems = await boot(page);
  await page.getByTestId('title-settings').click();
  await page.getByTestId('open-sound-test').click();
  const counts = await page.evaluate(() => {
    const a = (window as never as { __audio: { sounds(): string[]; api: { listTracks(): unknown[] } } }).__audio;
    return { sounds: a.sounds().length, tracks: a.api.listTracks().length };
  });
  expect(counts.sounds).toBeGreaterThanOrEqual(80);
  await expect(page.locator('[data-testid^="sound-"]:not([data-testid="sound-test"])')).toHaveCount(counts.sounds);
  await expect(page.locator('[data-testid^="track-"]:not([data-testid="track-list"])')).toHaveCount(counts.tracks);
  const names = await page.locator('.btn.sound > span:not(.note)').allTextContents();
  expect(names.filter((n) => !n.trim() || /^(sound|track)\./.test(n)), 'every entry has a real name').toEqual([]);
  await page.getByTestId('sound-tower.archer.fire').click();
  await page.getByTestId('sound-ui.victory').click();
  await page.getByTestId('track-menu-theme').click();
  await expect(page.getByTestId('track-menu-theme')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('track-menu-theme').click();
  await expect(page.getByTestId('track-menu-theme')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('back').click();
  await expect(page.getByTestId('settings-body')).toBeVisible();
  expect(problems).toEqual([]);
});

test('export a save, reset behind a typed confirmation, import it back', async ({ page }) => {
  const problems = await boot(page);
  await call(page, 'profile', 'Ada');
  // Something worth keeping: a codex entry and some XP from a short Super Easy outing.
  await page.evaluate(() => {
    const g = (window as never as { __game: { start(w: string, d: string, s: number): void; place(t: string, x: number, z: number): boolean; play(): void; advance(n: number): void; goto(s: string): void } }).__game;
    g.start('greece', 'superEasy', 2);
    g.place('archer', 8, 11);
    g.place('archer', 9, 11);
    g.play();
    g.advance(60 * 60);
    g.goto('settings');
  });
  const xp = () => page.evaluate(() => (window as never as { __game: { game: { meta: { profile: { value: { xp: number } | null } } } } }).__game.game.meta.profile.value?.xp ?? -1);
  const before = await xp();
  expect(before).toBeGreaterThan(0);

  const download = page.waitForEvent('download');
  await page.getByTestId('export-save').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^tower-save-\d{4}-\d{2}-\d{2}\.json$/);
  const json = readFileSync(await file.path(), 'utf8');
  expect(JSON.parse(json).profile.xp).toBe(before);

  await page.getByTestId('reset-profile').click();
  await expect(page.getByTestId('reset-confirm')).toBeDisabled();
  await page.getByTestId('reset-word').fill('reset');
  await page.getByTestId('reset-confirm').click();
  expect(await xp()).toBe(0);
  await expect(page.getByTestId('notice')).toBeVisible();

  await page.getByTestId('import-file').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from('{"not":"a save"}') });
  await expect(page.getByTestId('import-dialog'), 'a bad file is refused without a dialog').toHaveCount(0);
  expect(await xp()).toBe(0);
  await page.getByTestId('import-file').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(page.getByTestId('import-summary')).toContainText('Ada');
  await page.getByTestId('import-confirm').click();
  expect(await xp()).toBe(before);
  expect(problems).toEqual([]);
});

test('the profile privacy notice is dismissible without setting identifiers and nicknames are optional', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const errors = await boot(page);
  await call(page, 'settings', { textSize: 1.3, reducedMotion: true });
  await page.getByTestId('title-play').click();
  await expect(page.getByTestId('profile-privacy')).toContainText('no cookies or trackers');
  const button = page.getByTestId('privacy-details');
  const before = await page.evaluate(() => Object.keys(localStorage).sort());
  for (const [width, height] of [[320, 568], [568, 320]] as const) {
    await page.setViewportSize({ width, height });
    await button.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByTestId('privacy-dialog');
    await expect(dialog).toContainText('GitHub Pages');
    await expect(dialog).toContainText('logs IP addresses');
    await expect(dialog.getByRole('button')).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
  await page.getByTestId('privacy-dismiss').click();
  await expect(page.getByTestId('profile-privacy')).toHaveCount(0);
  await button.click();
  await page.getByTestId('privacy-dialog').getByRole('button').click();
  expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(before);
  expect(await page.context().cookies()).toEqual([]);
  await page.getByTestId('profile-create-0').click();
  await expect(page.getByTestId('map')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tibkh:profile.0')!).name)).toBe('');
  expect(errors).toEqual([]);
});

test('only the last file selected for import can reach confirmation', async ({ page }) => {
  const errors = await boot(page);
  await call(page, 'profile', 'Keep');
  await page.getByTestId('title-settings').click();
  const file = page.getByTestId('import-file');
  const input = (name: string, text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
  const old = await page.evaluate(() => localStorage.getItem('tibkh:profile.0')!);
  const save = (name: string) => JSON.stringify({
    app: 'tower-i-barely-know-her', exported: '2026-12-27', profile: { ...JSON.parse(old), name },
  });
  await page.evaluate(() => {
    const read = File.prototype.text;
    File.prototype.text = async function () {
      if (this.name === 'first.json') await new Promise<void>((done) => window.addEventListener('finish-first', () => done(), { once: true }));
      if (this.name === 'unavailable.json') throw new Error('file unavailable');
      return read.call(this);
    };
  });
  await file.setInputFiles(input('large.json', ' '.repeat(1024 * 1024 + 1)));
  await expect(page.getByTestId('save-status')).toContainText('1 MiB');
  await file.setInputFiles(input('unavailable.json', ''));
  await expect(page.getByTestId('save-status')).toContainText('Could not open this file');
  await file.setInputFiles(input('first.json', save('Earlier')));
  await file.setInputFiles(input('second.json', save('Later')));
  await expect(page.getByTestId('import-summary')).toContainText('Later');
  await page.evaluate(() => { window.dispatchEvent(new Event('finish-first')); });
  await page.getByTestId('import-confirm').click();
  const current = () => page.evaluate(() => JSON.parse(localStorage.getItem('tibkh:profile.0')!).name);
  await expect.poll(current).toBe('Later');
  expect(errors).toEqual([]);
});
