import { expect, logIn, practice, test } from './helpers';
import type { Page } from '@playwright/test';

const menu = (page: Page) => page.getByRole('navigation', { name: 'Admin' });
const width = (page: Page) => page.locator('#admin-menu').evaluate((element) => Math.round(element.getBoundingClientRect().width));

test.beforeAll(() => practice.reset());

test('menu: grouped by use, and the group of the page is marked', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/coupons');
  await expect(menu(page).getByRole('region')).toHaveCount(5);
  await expect(menu(page).getByRole('region', { name: 'Masters' }).getByRole('link')).toHaveText(['Categories', 'Subcategories', 'Special Categories', 'Inventory', 'VAT Rates', 'Shipping']);
  await expect(menu(page).locator('[aria-current="page"]')).toHaveText('Coupons');
  // Pages without a link of their own belong to "Content".
  await page.goto('/admin/about/founders');
  await expect(menu(page).locator('[aria-current="page"]')).toHaveText('Content');
});

test('menu: a group folds, stays folded after a reload, and opens when you go there', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/dashboard');
  const group = menu(page).getByRole('button', { name: 'Masters' });
  const link = menu(page).getByRole('link', { name: 'Inventory' });
  await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await expect(link).toBeHidden();
  await page.reload();
  await expect(menu(page).getByRole('link', { name: 'Orders' })).toBeVisible();
  await expect(link).toBeHidden();
  await page.goto('/admin/inventory');
  await expect(link).toBeVisible();
  // It can be folded on its own page as well.
  await group.click();
  await expect(link).toBeHidden();
  await group.click();
  await expect(link).toBeVisible();
});

test('menu: gets small and large with the button and Ctrl+B, and remembers it', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/products');
  await expect(menu(page)).toBeVisible();
  const left = () => page.locator('main').evaluate((element) => Math.round(element.getBoundingClientRect().left));
  expect(await width(page)).toBe(240);
  await page.getByRole('button', { name: 'Make menu smaller' }).click();
  await expect.poll(() => width(page)).toBe(60);
  expect(await left()).toBe(60);
  // No cut-off words beside the icons.
  await expect(menu(page).getByText('Customers', { exact: true })).toHaveCSS('opacity', '0');
  await page.reload();
  await expect(menu(page)).toBeVisible();
  expect(await width(page)).toBe(60);
  // The icons still work and still have their name.
  await menu(page).getByRole('link', { name: 'Customers' }).click();
  await expect(page).toHaveURL(/customers$/);
  await page.keyboard.press('Control+b');
  await expect.poll(() => width(page)).toBe(240);
  expect(await left()).toBe(240);
});

test('menu: stays in place from page to page, without a new login check', async ({ page }) => {
  await logIn(page);
  const checks: string[] = [];
  page.on('request', (request) => request.url().includes('/admin-auth/me') && request.method() === 'GET' && checks.push(request.url()));
  await page.goto('/admin/dashboard');
  await menu(page).evaluate((element) => { (element as HTMLElement).dataset.mark = 'same'; });
  for (const name of ['Orders', 'Products', 'Settings', 'Dashboard']) {
    await menu(page).getByRole('link', { name, exact: true }).click();
    await expect(menu(page).locator('[aria-current="page"]')).toHaveText(name);
    await expect(page.locator('.admin-sidebar-skeleton')).toHaveCount(0);
    // The menu line is marked at once; the page itself may come a moment later.
    if (name === 'Settings') await expect(page.getByRole('heading', { name: 'Maintenance mode' })).toBeVisible();
  }
  await expect(menu(page)).toHaveAttribute('data-mark', 'same');
  // Once for the menu, and once by Settings, which shows whether the two-step login is on.
  expect(checks.length).toBe(2);
});

test('menu: opening and closing does not stutter on a long page', async ({ page }, info) => {
  await practice.sql(`insert into products (name, slug, price, status, stock_quantity, subcategory_id) select 'Long list ' || n, 'long-list-' || n, 1, 'active', 5, (select min(id) from subcategories) from generate_series(1, 400) n`);
  await logIn(page);
  await page.goto('/admin/products');
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.waitForTimeout(1000);
  const result = await page.evaluate(async () => {
    const button = document.querySelector<HTMLElement>('[aria-controls="admin-menu"]')!;
    const frames: number[] = [];
    const answers: number[] = [];
    const next = () => new Promise<number>(requestAnimationFrame);
    for (let round = 0; round < 10; round++) {
      const start = performance.now();
      button.click();
      let last = await next();
      answers.push(performance.now() - start);
      for (const end = performance.now() + 220; performance.now() < end; ) {
        const now = await next();
        frames.push(now - last);
        last = now;
      }
    }
    const middle = (all: number[], part: number) => Math.round([...all].sort((a, b) => a - b)[Math.floor(all.length * part)]);
    return { answer: middle(answers, 0.5), frame: middle(frames, 0.5), slowFrame: middle(frames, 0.9), rows: document.querySelectorAll('tbody tr').length };
  });
  info.annotations.push({ type: 'speed', description: JSON.stringify(result) });
  console.log('menu speed (ms):', JSON.stringify(result));
  expect(result.answer).toBeLessThan(100);
  expect(result.frame).toBeLessThan(35);
});
