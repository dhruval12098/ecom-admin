// What is around every page: the menu, the top bar, the order list in pages, the view of staff, and use on a phone.
import AxeBuilder from '@axe-core/playwright';
import { expect, logIn, practice, test } from './helpers';
import { PAGES } from './pages';

test.beforeEach(practice.reset);

test('search in the top bar finds an order from any page', async ({ page }) => {
  await practice.sql("update orders set customer_name = 'Findable Fiona' where id = 2");
  await logIn(page);
  await page.goto('/admin/products');
  await page.getByRole('searchbox', { name: 'Search all orders' }).fill('findable');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/orders\?search=findable/);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('Findable Fiona');
  // Again from the same page.
  await page.getByRole('searchbox', { name: 'Search all orders' }).fill('nobody-here');
  await page.keyboard.press('Enter');
  await expect(page.getByText('No orders found.')).toBeVisible();
});

test('the account menu opens the settings and logs out', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/orders');
  await page.getByRole('button', { name: 'My account' }).click();
  await page.getByRole('menuitem', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/admin\/settings/);
  await page.getByRole('button', { name: 'My account' }).click();
  await page.getByRole('menuitem', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/admin\/login/);
  await page.goto('/admin/orders');
  await expect(page).toHaveURL(/admin\/login/);
});

test('light and dark colours stay after a reload', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/orders');
  await page.getByRole('button', { name: 'Use dark colours' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Use light colours' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});

test('orders: pages, filters and the number of new orders', async ({ page }) => {
  await practice.sql(`insert into orders (id, order_number, status, customer_name, customer_email, customer_phone, address_street, address_country, subtotal, total_amount, created_at)
    select 500 + n, 'P-' || n, case when n > 20 then 'Delivered' else 'Pending' end, 'Buyer ' || n, 'b@mail.test', '+32', 'Street 1', 'Belgium', n, n, now() - interval '1 year' - make_interval(mins => n)
    from generate_series(1, 25) n;
    insert into payments (order_id, method, status, amount) select 500 + n, 'cod', 'Pending', n from generate_series(1, 25) n`);
  const total = (await practice.rows('orders')).length;
  await logIn(page);
  await page.goto('/admin/orders');
  await expect(page.getByText(`Page 1 of ${Math.ceil(total / 10)}`)).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(10);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  await expect(page.locator('tbody')).toContainText('P-10');
  await page.getByRole('textbox', { name: 'Search orders' }).fill('P-25');
  await expect(page.getByText('Page 1 of 1')).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('textbox', { name: 'Search orders' }).fill('buyer');
  await page.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Delivered' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(5);
  await page.getByRole('tab', { name: 'COD Orders' }).click();
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(5);
  // Deleting asks first. "Cancel" keeps the order.
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(5);
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(4);
  expect(await practice.rows('orders')).toHaveLength(total - 1);

  await page.goto('/admin/products');
  await practice.sql("update orders set created_at = now() + interval '1 minute' where id in (501, 502)");
  await page.reload();
  await expect(page.getByRole('link', { name: /^Orders/ })).toHaveText(/2$/);
});

test('staff: no page or button that the backend would refuse', async ({ page }) => {
  test.setTimeout(240_000);
  await logIn(page, 'staff');
  for (const path of PAGES) {
    await page.goto(`/admin/${path}`);
    await expect(page.locator('main').locator('h1, h2, p').first()).toBeVisible();
    if (path === 'shipping') await expect(page.getByText('Only the shop owner can open this page.')).toBeVisible();
    await expect(page.locator('main').getByRole('button', { name: /refund/i })).toHaveCount(0);
  }
  await expect(page.getByRole('link', { name: 'Shipping' })).toHaveCount(0);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 750 } });

  test('the menu opens, closes and brings you to a page', async ({ page }) => {
    await logIn(page);
    await page.goto('/admin/orders');
    const products = page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Products', exact: true });
    await expect(products).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(products).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(products).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.mouse.click(350, 400);
    await expect(products).toBeHidden();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await products.click();
    await expect(page).toHaveURL(/admin\/products$/);
    await expect(products).toBeHidden();
  });

  for (const path of PAGES) {
    test(`fits: ${path}`, async ({ page }) => {
      await logIn(page);
      await page.goto(`/admin/${path}`);
      await expect(page.locator('main h1, main h2').first()).toBeVisible();
      await page.waitForTimeout(500);
      // Wide tables may scroll inside their own frame. The page itself may not.
      const wide = await page.evaluate(() => {
        const limit = document.documentElement.clientWidth;
        const scrolls = (element: Element | null): boolean => Boolean(element) && (/(auto|scroll|hidden|clip)/.test(getComputedStyle(element!).overflowX) || scrolls(element!.parentElement));
        return [...document.querySelectorAll('main *')]
          .filter((element) => element.getBoundingClientRect().right > limit + 1 && !scrolls(element.parentElement))
          .slice(0, 3).map((element) => `${element.tagName} ${element.className} ${element.textContent?.slice(0, 40)}`);
      });
      expect(wide).toEqual([]);
    });
  }
});

for (const path of [...PAGES, '../admin/login']) {
  test(`usable for everyone: ${path}`, async ({ page }) => {
    if (!path.includes('login')) await logIn(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/admin/${path}`);
    await expect(page.getByRole('heading').first()).toBeVisible();
    await page.waitForTimeout(800);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 5).map(({ target, html }) => `${target} ${html.slice(0, 130)}`).join(' | ')}`)).toEqual([]);
  });
}
