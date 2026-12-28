import { expect, test, type Page } from '@playwright/test';

// Exercise the real player path without a debug bridge, an actual drive account or any personal data.
const password = 'Synthetic test game passphrase';
const replacement = 'A different synthetic passphrase';
const by = (page: Page, id: string) => page.getByTestId('drive-' + id);
const click = (page: Page, id: string) => by(page, id).click();
const input = (bytes: Buffer) => ({ name: 'Tower.towersave', mimeType: 'application/octet-stream', buffer: bytes });
const local = (page: Page) => page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));

async function start(page: Page): Promise<string[]> {
  const faults: string[] = [];
  page.on('pageerror', e => faults.push(e.name));
  page.on('console', e => { if (e.type() === 'error') faults.push('console error'); });
  await page.addInitScript(() => {
    for (const prop of ['AudioContext', 'webkitAudioContext']) Object.defineProperty(window, prop, { value: undefined });
  });
  await page.goto('./?page=profiles');
  await expect(by(page, 'entry')).toBeVisible();
  expect(await page.evaluate(() => '__game' in window)).toBe(false);
  return faults;
}

async function protect(page: Page, pass: string): Promise<string> {
  await by(page, 'new').fill(pass);
  await by(page, 'again').fill(pass);
  await click(page, 'submit');
  const field = by(page, 'key');
  await expect(field).toBeVisible();
  const key = await field.inputValue();
  expect(key).toMatch(/^[a-f0-9]{8}(-[a-f0-9]{8}){7}$/i);
  await by(page, 'confirm').fill(key);
  await click(page, 'confirm-key');
  await expect(field).toHaveCount(0);
  return key;
}

async function download(page: Page): Promise<Buffer> {
  const waiting = page.waitForEvent('download');
  await click(page, 'download');
  const result = await waiting;
  expect(result.suggestedFilename()).toBe('Tower.towersave');
  const stream = await result.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  await result.delete();
  expect(bytes.byteLength).toBeGreaterThan(240);
  expect(bytes.byteLength).toBeLessThan(256 * 1024);
  return bytes;
}

async function verify(page: Page, bytes: Buffer): Promise<void> {
  await by(page, 'check-file').setInputFiles(input(bytes));
  await expect(by(page, 'check')).toHaveCount(0);
}

async function submit(page: Page, secret: string): Promise<void> {
  await by(page, 'secret').fill(secret);
  await click(page, 'submit');
}

async function select(page: Page, bytes: Buffer): Promise<void> {
  await by(page, 'file').setInputFiles(input(bytes));
  await expect(by(page, 'dialog')).toContainText('Encrypted file selected');
}

async function leave(page: Page): Promise<void> {
  await click(page, 'manage');
  await click(page, 'lock');
  await expect(by(page, 'open')).toBeVisible();
}

test('encrypted drive round trip, recovery and password change preserve progress and isolate browser profiles', async ({ page }) => {
  const faults = await start(page);
  const sent: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol === 'blob:') return;
    const reload = request.isNavigationRequest() && url.search === '?page=profiles';
    if (url.origin !== origin || request.method() !== 'GET' || (url.search && !reload)) sent.push(request.resourceType());
  });
  const marker = 'LocalNicknameExample';
  await page.getByTestId('profile-name-0').fill(marker);
  await page.getByTestId('profile-create-0').click();
  await page.getByTestId('map-profile').click();
  const before = await local(page);
  await click(page, 'setup');
  await expect(by(page, 'source')).toHaveValue('copy');
  const key = await protect(page, password);
  const first = await download(page);
  for (const plain of [marker, password, key, 'training', 'achievements']) expect(first.includes(plain)).toBe(false);
  await verify(page, first);
  await click(page, 'play');
  await page.getByTestId('offer-later').click();
  await expect(by(page, 'status')).toContainText('Changes to save');
  await page.getByTestId('open-settings').click();
  await expect(page.getByTestId('save-block')).toHaveCount(0);
  await click(page, 'manage');
  const second = await download(page);
  await by(page, 'check-file').setInputFiles(input(first));
  await expect(page.getByRole('alert')).toContainText('does not match');
  await verify(page, second);
  await click(page, 'lock');
  await expect(page.getByTestId('profile-0')).toContainText(marker);
  expect(await local(page)).toBe(before);
  await page.reload();
  await click(page, 'open');
  await select(page, second);
  await submit(page, replacement);
  await expect(page.getByRole('alert')).toContainText('Could not unlock');
  await expect(by(page, 'secret')).toHaveValue('');
  await click(page, 'method');
  await submit(page, key);
  await click(page, 'play');
  await expect(page.getByTestId('map-training')).toBeVisible();
  await click(page, 'manage');
  await click(page, 'change');
  await click(page, 'method');
  await by(page, 'secret').fill(key);
  const freshKey = await protect(page, replacement);
  expect(freshKey).not.toEqual(key);
  const third = await download(page);
  await verify(page, third);
  await click(page, 'play');
  await leave(page);
  await click(page, 'open');
  await select(page, third);
  await submit(page, password);
  await expect(page.getByRole('alert')).toContainText('Could not unlock');
  await click(page, 'method');
  await submit(page, key);
  await expect(page.getByRole('alert')).toContainText('Could not unlock');
  await click(page, 'method');
  await submit(page, replacement);
  await click(page, 'play');
  await expect(page.getByTestId('map-training')).toBeVisible();
  await leave(page);
  expect(await local(page)).toEqual(before);
  expect(await page.context().cookies()).toEqual([]);
  expect(sent).toEqual([]);
  expect(faults).toEqual([]);
});

test('corrupt files fail closed and lock retains only the encrypted checkpoint pending in this tab', async ({ page }) => {
  const faults = await start(page);
  const before = await local(page);
  await click(page, 'setup');
  const key = await protect(page, password);
  const bytes = await download(page);
  await verify(page, bytes);
  await click(page, 'play');
  await page.getByTestId('offer-later').click();
  await click(page, 'manage');
  await click(page, 'lock');
  await click(page, 'keep');
  await expect(by(page, 'return')).toBeVisible();
  expect(await local(page)).toBe(before);
  await click(page, 'return');
  await submit(page, password);
  await click(page, 'play');
  await expect(page.getByTestId('map-training')).toBeVisible();
  await expect(by(page, 'status')).toContainText('Changes to save');
  // Simulate a suspended tab. The deadline must be checked on focus, before the next input.
  await page.evaluate(() => {
    const current = Date.now;
    Date.now = () => current() + 11 * 60_000;
    window.dispatchEvent(new Event('focus'));
  });
  await expect(by(page, 'return')).toBeVisible();
  await click(page, 'return');
  await click(page, 'method');
  await submit(page, key);
  await click(page, 'play');
  await click(page, 'manage');
  const later = await download(page);
  await verify(page, later);
  await click(page, 'lock');
  await click(page, 'open');
  await by(page, 'file').setInputFiles(input(Buffer.alloc(256 * 1024 + 1)));
  await expect(page.getByRole('alert')).toContainText('256 KiB');
  const changed = Buffer.from(later);
  changed[changed.length - 1] = changed[changed.length - 1]! ^ 1;
  await select(page, changed);
  await submit(page, password);
  await expect(page.getByRole('alert')).toContainText('Could not unlock');
  await expect(by(page, 'summary')).toHaveCount(0);
  await select(page, later);
  await submit(page, password);
  await click(page, 'play');
  await leave(page);
  expect(await local(page)).toEqual(before);
  expect(faults).toEqual([]);
});

// Both tabs in a test see the same origin-private file in place of a native OS picker.
async function installPicker(page: Page): Promise<void> {
  await page.context().addInitScript(() => {
    const file = async () => (await navigator.storage.getDirectory()).getFileHandle('fixture.towersave', { create: true });
    Object.defineProperty(window, 'showSaveFilePicker', { value: file });
    Object.defineProperty(window, 'showOpenFilePicker', { value: async () => [await file()] });
  });
}

async function pickedBytes(page: Page): Promise<Buffer> {
  return Buffer.from(await page.evaluate(async () => {
    const dir = await navigator.storage.getDirectory();
    const file = await (await dir.getFileHandle('fixture.towersave')).getFile();
    return [...new Uint8Array(await file.arrayBuffer())];
  }));
}

test('direct updates need consent, compare the selected file and retain both versions on conflict', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Direct file picker workflow in Chromium');
  await installPicker(page);
  const read = () => pickedBytes(page);
  const faults = await start(page);
  await click(page, 'setup');
  await protect(page, password);
  await click(page, 'save-new');
  await expect(by(page, 'play')).toBeVisible();
  const first = await read();
  await click(page, 'play');
  await page.getByTestId('offer-later').click();
  await expect(by(page, 'status')).toContainText('Changes to save');
  expect(await read()).toEqual(first);
  await click(page, 'manage');
  await click(page, 'save-new');
  await expect(page.getByRole('alert')).toContainText('already has contents');
  expect(await read()).toEqual(first);
  await click(page, 'auto');
  await expect(by(page, 'manager').getByTestId('drive-status')).toContainText('Latest checkpoint');
  const second = await read();
  expect(second).not.toEqual(first);
  await click(page, 'lock');
  await click(page, 'open');
  await click(page, 'select');
  await expect(by(page, 'dialog')).toContainText('Encrypted file selected');
  await submit(page, password);
  await click(page, 'auto');
  await click(page, 'play');
  await expect(page.getByTestId('map-training')).toBeVisible();
  // Another device (or another tab) restored an older backup behind this tab's back.
  await page.evaluate(async bytes => {
    const dir = await navigator.storage.getDirectory();
    const writer = await (await dir.getFileHandle('fixture.towersave')).createWritable();
    await writer.write(new Uint8Array(bytes));
    await writer.close();
  }, [...first]);
  await page.getByTestId('world-greece').click();
  await page.getByTestId('difficulty-superEasy').click();
  await page.getByTestId('start').click();
  await page.getByTestId('pause').click();
  await page.getByTestId('save-now').click();
  await expect(by(page, 'manager').getByTestId('drive-status')).toContainText('Updates stopped');
  expect(await read()).toEqual(first);
  const separate = await download(page);
  await verify(page, separate);
  await click(page, 'lock');
  await click(page, 'open');
  await select(page, separate);
  await submit(page, password);
  await expect(by(page, 'summary')).toContainText('wave 1');
  await click(page, 'resume');
  await page.getByTestId('pause').click();
  await page.getByTestId('save-now').click();
  await click(page, 'lock');
  await expect(by(page, 'open')).toBeVisible();
  expect(await read()).toEqual(first);
  expect(faults).toEqual([]);
});

test('two tabs updating the same drive file preserve both checkpoints', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Direct file picker workflow in Chromium');
  await installPicker(page);
  const faults = await start(page);
  await click(page, 'setup');
  const key = await protect(page, password);
  await click(page, 'save-new');
  await expect(by(page, 'play')).toBeVisible();
  const original = await pickedBytes(page);
  const other = await page.context().newPage();
  try {
    const otherFaults = await start(other);
    await click(other, 'open');
    await click(other, 'select');
    await expect(by(other, 'dialog')).toContainText('Encrypted file selected');
    await click(other, 'method');
    await submit(other, key);
    for (const tab of [page, other]) {
      await click(tab, 'play');
      await tab.getByTestId('offer-later').click();
    }
    // Only the first player enters a stage. Whichever write wins, each copy must reopen at its own checkpoint.
    await page.getByTestId('world-greece').click();
    await page.getByTestId('difficulty-superEasy').click();
    await page.getByTestId('start').click();
    await page.getByTestId('pause').click();
    await page.getByTestId('save-now').click();
    await click(other, 'manage');
    const status = (tab: Page) => by(tab, 'manager').getByTestId('drive-status');
    for (const tab of [page, other]) await expect(status(tab)).toContainText('Changes to save');
    expect(await pickedBytes(page)).toEqual(original);

    await Promise.all([click(page, 'auto'), click(other, 'auto')]);
    for (const tab of [page, other]) await expect(status(tab)).toContainText(/Latest checkpoint|Updates stopped/);
    const [saved, stopped] = (await status(page).innerText()).includes('Latest checkpoint') ? [page, other] : [other, page];
    await expect(status(saved)).toContainText('Latest checkpoint');
    await expect(status(stopped)).toContainText('Updates stopped');
    const written = await pickedBytes(page);
    expect(written).not.toEqual(original);
    const separate = await download(stopped);
    await verify(stopped, separate);
    for (const tab of [saved, stopped]) {
      await click(tab, 'lock');
      await click(tab, 'open');
      await select(tab, tab === saved ? written : separate);
      await submit(tab, password);
      await expect(by(tab, 'summary')).toBeVisible();
      if (tab === page) await expect(by(tab, 'summary')).toContainText('wave 1');
      else await expect(by(tab, 'summary')).not.toContainText('wave 1');
    }
    expect(await pickedBytes(page)).toEqual(written);
    expect([...faults, ...otherFaults]).toEqual([]);
  } finally { await other.close(); }
});

test('credentials are cleared on cancel and never available through the debugging bridge', async ({ page }) => {
  const faults = await start(page);
  await click(page, 'setup');
  await by(page, 'new').fill(password);
  await by(page, 'again').fill(replacement);
  await click(page, 'submit');
  await expect(page.getByRole('alert')).toContainText('differ');
  await expect(by(page, 'new')).toHaveValue('');
  await expect(by(page, 'again')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(by(page, 'dialog')).toHaveCount(0);
  await click(page, 'setup');
  await by(page, 'new').fill(password);
  await by(page, 'again').fill(password);
  await click(page, 'submit');
  await expect(by(page, 'key')).toBeVisible();
  await by(page, 'confirm').fill('bad-key');
  await click(page, 'confirm-key');
  await expect(page.getByRole('alert')).toContainText('keys differ');
  await expect(by(page, 'download')).toHaveCount(0);
  await click(page, 'cancel');
  await expect(by(page, 'key')).toHaveCount(0);
  await page.goto('./?page=profiles&debug=1');
  await expect(page.getByTestId('profiles')).toBeVisible();
  await expect(by(page, 'entry')).toHaveCount(0);
  expect(faults).toEqual([]);
});

test('a stopped worker can be replaced only after authenticating the last checkpoint', async ({ page }) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    let interrupted = false;
    Worker.prototype.postMessage = function (message: unknown, options?: StructuredSerializeOptions | Transferable[]) {
      if (!interrupted && message && typeof message === 'object' && 'op' in message && message.op === 'write') {
        interrupted = true;
        this.terminate();
        throw new DOMException('interrupted', 'AbortError');
      }
      post.call(this, message, Array.isArray(options) ? { transfer: options } : options);
    };
  });
  const faults = await start(page);
  await click(page, 'setup');
  await protect(page, password);
  const bytes = await download(page);
  await verify(page, bytes);
  await click(page, 'play');
  await page.getByTestId('offer-later').click();
  await expect(by(page, 'status')).toContainText('could not be protected');
  await click(page, 'manage');
  await expect(by(page, 'download')).toHaveCount(0);
  await click(page, 'retry');
  await submit(page, replacement);
  await expect(page.getByRole('alert')).toContainText('Could not unlock');
  await submit(page, password);
  await expect(by(page, 'manager').getByTestId('drive-status')).toContainText('Changes to save');
  const saved = await download(page);
  await verify(page, saved);
  await click(page, 'lock');
  await click(page, 'open');
  await select(page, saved);
  await submit(page, password);
  await click(page, 'play');
  await expect(page.getByTestId('map-training')).toBeVisible();
  expect(faults).toEqual([]);
});

test('drive login works with a keyboard and stays within small screens at large text sizes', async ({ page, browserName }) => {
  // Default macOS WebKit requires Option to include buttons in the tab order.
  const previous = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Shift+Tab' : 'Shift+Tab';
  const faults = await start(page);
  await page.evaluate(() => document.documentElement.style.setProperty('--scale', '1.3'));
  for (const [width, height] of [[320, 568], [568, 320]] as const) {
    await page.setViewportSize({ width, height });
    const opener = by(page, 'open');
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = by(page, 'dialog');
    await expect(by(page, 'select')).toBeFocused();
    await expect(by(page, 'privacy')).toContainText('no sign-in cookies or trackers');
    await expect(dialog).toHaveAccessibleName('Open a drive save');
    await expect(dialog).toBeInViewport({ ratio: 0.99 });
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.keyboard.press(previous);
    await expect(by(page, 'got-it')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(by(page, 'details')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialog).toContainText('GitHub Pages logs IP addresses');
    await page.keyboard.press('Enter');
    await expect(by(page, 'privacy')).toHaveCount(0);
    await click(page, 'method');
    await expect(by(page, 'secret')).toHaveAccessibleName('Recovery key');
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
  }
  expect(faults).toEqual([]);
});
