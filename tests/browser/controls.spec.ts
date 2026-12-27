import { pressEverything, typeEverywhere } from './crawl';
import { expect, logIn, practice, test } from './helpers';
import { PAGES } from './pages';

const MAIN = 'main';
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
      await page.waitForLoadState('networkidle', { timeout: 3_000 }).catch(() => {});
    };
    expect(await pressEverything(page, open, MAIN, TOASTS)).toEqual([]);
  });

  test(`every field keeps what is typed: ${path}`, async ({ page }) => {
    await logIn(page);
    await page.goto(`/admin/${path}`);
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
    await page.waitForLoadState('networkidle', { timeout: 3_000 }).catch(() => {});
    expect(await typeEverywhere(page, MAIN)).toEqual([]);
  });
}
