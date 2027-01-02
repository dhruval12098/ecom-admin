import { pressEverything, typeEverywhere } from './crawl';
import { expect, logIn, practice, test } from './helpers';
import { PAGES } from './pages';

// These addresses open a window over the page; the page behind it is tested as "coupons".
const areaOf = (path: string) => (/^coupons\/(add|edit)/.test(path) ? '[role=dialog]' : 'main');
const TOASTS = '[role=region] li';

for (const path of PAGES) {
  test(`every button does something and tells the result: ${path}`, async ({ page, allow }) => {
    test.setTimeout(180_000);
    allow(/^4\d\d /);
    await practice.reset();
    await logIn(page);
    const open = async () => {
      await page.goto(`/admin/${path}`);
      await expect(page.locator('main h1, main h2').first()).toBeVisible();
      await expect(page.locator(areaOf(path)).first()).toBeVisible();
      await page.waitForLoadState('networkidle', { timeout: 3_000 }).catch(() => {});
    };
    expect(await pressEverything(page, open, areaOf(path), TOASTS)).toEqual([]);
  });

  test(`every field keeps what is typed: ${path}`, async ({ page }) => {
    await logIn(page);
    await page.goto(`/admin/${path}`);
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
    await expect(page.locator(areaOf(path)).first()).toBeVisible();
    await page.waitForLoadState('networkidle', { timeout: 3_000 }).catch(() => {});
    expect(await typeEverywhere(page, areaOf(path))).toEqual([]);
  });
}
