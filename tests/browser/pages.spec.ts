import { expect, logIn, practice, test } from './helpers';
import { PAGES } from './pages';

test.beforeAll(practice.reset);

for (const path of PAGES) {
  test(`opens without errors: ${path}`, async ({ page }) => {
    await logIn(page);
    await page.goto(`/admin/${path}`);
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
    await expect(page.locator('main').getByText(/^Loading/)).toHaveCount(0);
    await expect(page.locator('main')).not.toContainText(/undefined|NaN|\[object Object\]|Invalid Date/);
  });
}
