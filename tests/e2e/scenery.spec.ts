import { expect, test, type Page } from '@playwright/test';

// Exercise the real entry point. The debug API deliberately loads all scenery before it is exposed.
const scenery = '**/assets/worlds-*.js';

async function profile(page: Page) {
  await page.goto('./?page=profiles');
  await page.getByTestId('profile-create-0').click();
  await expect(page.getByTestId('map')).toBeVisible();
  return page.evaluate(() => localStorage.getItem('tibkh:profile.0'));
}

test('the first title skips the other islands and a cancelled download cannot start Training', async ({ page }) => {
  let resume!: () => void;
  const held = new Promise<void>((resolve) => { resume = resolve; });
  let requests = 0;
  await page.route(scenery, async (route) => {
    requests++;
    await held;
    await route.continue();
  });
  await page.goto('./');
  const training = page.getByTestId('title-training');
  await expect(training).toBeVisible();
  expect(requests).toBe(0);
  const loaded = page.waitForResponse(scenery);
  try {
    await training.click();
    await expect(page.getByTestId('stage-loading')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('stage-loading')).toHaveCount(0);
  } finally {
    resume();
  }
  await (await loaded).finished();
  await page.getByTestId('title-settings').click();
  await expect(page.getByTestId('settings')).toBeVisible();
  await page.getByTestId('back').click();
  await training.click();
  await expect(page.getByTestId('training-intro')).toBeVisible();
  await expect(page).toHaveURL(/page=stage&map=training/);
  expect(requests).toBe(1);
});

test('missing scenery on a direct link leaves the profile intact and offers a route back', async ({ page }) => {
  const before = await profile(page);
  expect(before).toBeTruthy();
  await page.route(scenery, (route) => route.abort());
  await page.goto('./?page=stage&map=training');
  const dialog = page.getByTestId('stage-loading');
  await expect(dialog).toContainText('Your save is unchanged');
  await dialog.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByTestId('title')).toBeVisible();
  await expect(page).not.toHaveURL(/page=stage/);
  expect(await page.evaluate(() => localStorage.getItem('tibkh:profile.0'))).toBe(before);
  await page.unroute(scenery);
  await page.goto('./?page=stage&map=training');
  await expect(page.getByTestId('training-intro')).toBeVisible();
});

test('a later island opens from its briefing and resumes after a cold reload', async ({ page }) => {
  await profile(page);
  await page.evaluate(() => {
    const key = 'tibkh:profile.0';
    const p = JSON.parse(localStorage.getItem(key)!) as { cleared: string[] };
    p.cleared = ['greece'];
    localStorage.setItem(key, JSON.stringify(p));
  });
  await page.goto('./?page=briefing&map=egypt');
  await page.getByTestId('start').click();
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect(page).toHaveURL(/page=stage&map=egypt/);
  await page.reload();
  await expect(page.getByTestId('hud')).toBeVisible();
  await expect(page).toHaveURL(/page=stage&map=egypt/);
  await page.goBack();
  await expect(page.getByTestId('briefing')).toBeVisible();
});
