import { expect, test } from '@playwright/test';

// The boot test doubles as the live smoke test (LIVE_URL=... bunx playwright test boot).
test('boots without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  // A library may catch a blocked operation. Some browsers only report the policy event.
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error('Content security policy blocked ' + event.effectiveDirective);
    });
  });
  await page.goto('./');
  await expect(page.locator('html[data-booted="1"]')).toBeAttached({ timeout: 30_000 });
  await expect(page.locator('canvas#stage')).toBeVisible();
  expect(errors).toEqual([]);
});
