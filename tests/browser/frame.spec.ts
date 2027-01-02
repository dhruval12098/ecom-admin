// What is around every page: the menu, the top bar, the order list in pages, the view of staff, and use on a phone.
import AxeBuilder from '@axe-core/playwright';
import { expect, logIn, practice, test } from './helpers';
import { PAGES } from './pages';

test.beforeEach(practice.reset);

test('search in the top bar finds an order from any page', async ({ page }) => {
  await practice.sql("update orders set customer_name = 'Findable Fiona' where id = 2");
  await logIn(page);
  await page.goto('/admin/products');
  const search = page.getByRole('combobox', { name: 'Search the admin' });
  const option = (name: string | RegExp) => page.getByRole('listbox', { name: 'Search results' }).getByRole('option', { name });
  await search.fill('findable');
  await expect(option(/Findable Fiona/)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/orders\/2$/);
  // Or all orders with that text, as a list.
  await search.fill('findable');
  await option('Search all orders for "findable"').click();
  await expect(page).toHaveURL(/orders\?search=findable/);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody')).toContainText('Findable Fiona');
  // Again from the same page. Nothing fits, so Enter searches the orders.
  await search.fill('nobody-here');
  await page.keyboard.press('Enter');
  await expect(page.getByText('No orders found.')).toBeVisible();
});

test('search in the top bar finds pages, settings, products, customers and orders', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/dashboard');
  const search = page.getByRole('combobox', { name: 'Search the admin' });
  const results = page.getByRole('listbox', { name: 'Search results' });
  const find = async (text: string, name: RegExp, address: RegExp) => {
    await page.keyboard.press('Control+k');
    await expect(search).toBeFocused();
    await search.fill(text);
    await results.getByRole('option', { name }).first().click();
    await expect(page).toHaveURL(address);
    await expect(results).toHaveCount(0);
  };
  await find('maintenance', /Maintenance mode/, /settings#maintenance$/);
  await expect(page.locator('#maintenance')).toBeInViewport();
  await find('tax', /VAT Rates/, /vat-rates$/);
  await find('newsletter', /Welcome Offer/, /welcome-offer$/);
  await find('lentils 07', /Lentils 07/, /products\/edit\/106$/);
  await find('kim@mail', /Kim Buyer/, /customers\/\d+$/);
  await find('thali', /Thali/, /special-products\/edit\/1$/);
  await find('rice', /In Food/, /subcategories\?search=Rice$/);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await find('TEN', /TEN.*active/, /coupons\/edit\/\d+$/);
  await page.goto('/admin/dashboard');
  // The beginning of a word: not "Pricing".
  await search.fill('rice');
  await expect(results.getByRole('option', { name: /^Rice/ }).first()).toBeVisible();
  await expect(results.getByRole('option', { name: /Pricing|Plan a price/ })).toHaveCount(0);
  await search.fill('vat');
  await expect(results.getByRole('option', { selected: true })).toHaveText(/VAT/);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Escape');
  await expect(results).toHaveCount(0);
});

test('search in the top bar: typing mistakes, other words, opened before', async ({ page }) => {
  await practice.sql("update orders set customer_name = 'Findable Fiona' where id = 2");
  await logIn(page);
  await page.goto('/admin/dashboard');
  const search = page.getByRole('combobox', { name: 'Search the admin' });
  const option = (name: string | RegExp) => page.getByRole('listbox', { name: 'Search results' }).getByRole('option', { name });
  await search.click();
  await expect(option(/^Inventory/)).toBeVisible();
  for (const [text, name] of [['safron', /^Saffron/], ['inventry', /^Inventory/], ['stok', /^Inventory/], ['chawal', /^Rice/], ['btw', /^VAT Rates/], ['order findable', /^Order .*Findable Fiona/]] as const) {
    await search.fill(text);
    await expect(option(name).first()).toBeVisible();
  }
  await search.fill('safron');
  await expect(option(/^Saffron/).first()).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/products\/edit\/\d+$/);
  await search.click();
  await expect(page.getByRole('group', { name: 'Opened before' }).getByRole('option')).toHaveText([/Saffron/]);
});

test('search shows staff only what staff may open', async ({ page }) => {
  await logIn(page, 'staff');
  await page.goto('/admin/dashboard');
  await page.getByRole('combobox', { name: 'Search the admin' }).fill('delivery');
  const results = page.getByRole('listbox', { name: 'Search results' });
  await expect(results.getByRole('option', { name: /^Orders/ })).toBeVisible();
  await expect(results.getByRole('option', { name: /Shipping|Delivery note/ })).toHaveCount(0);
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
  await page.locator('main').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Delivered' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(5);
  await page.getByRole('tab', { name: 'COD Orders' }).click();
  await expect(page.getByRole('button', { name: 'Archive' })).toHaveCount(5);
  // Archiving asks first. "Cancel" keeps the order in the list.
  await page.getByRole('button', { name: 'Archive' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(5);
  await page.getByRole('button', { name: 'Archive' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(4);
  expect(await practice.rows('orders')).toHaveLength(total);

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
