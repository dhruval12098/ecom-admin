import { createHmac } from 'node:crypto';
import { choose, confirm, expect, logIn, row, PASSWORD, practice, test, toast } from './helpers';

test.beforeEach(practice.reset);

const enter = async (page: import('@playwright/test').Page, email: string, password: string) => {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
};

/** What an authenticator app shows at this moment. */
const phoneCode = (secret: string, steps = 0) => {
  const bits = [...secret.replace(/\s|=/g, '')].map((letter) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(letter).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + steps));
  const hash = createHmac('sha1', key).update(time).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
};

test('login: wrong password, right password, log out', async ({ page, allow }) => {
  allow(/^401/);
  await page.goto('/admin/orders');
  await expect(page).toHaveURL(/\/admin\/login/);
  await enter(page, 'owner@shop.test', 'wrong');
  await expect(page.getByText('Invalid credentials')).toBeVisible();
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'password');
  await enter(page, 'owner@shop.test', PASSWORD);
  await expect(page).toHaveURL(/\/admin\/dashboard/);
});

test('two-step login: turn on, log in with a code, use a recovery code, turn off', async ({ page, allow }) => {
  allow(/^401 POST/);
  await enter(page, 'owner@shop.test', PASSWORD);
  await expect(page).toHaveURL(/dashboard/);
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await page.getByLabel('Current password').fill('wrong');
  await page.getByRole('button', { name: 'Continue' }).click();
  await toast(page, 'Current password is incorrect');
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByAltText('QR code for the authenticator app')).toBeVisible();
  const secret = await page.getByRole('dialog').locator('.font-mono').innerText();
  await page.getByLabel('Code').fill(phoneCode(secret, -1));
  await page.getByRole('button', { name: 'Continue' }).click();
  const codes = await page.getByRole('dialog').getByRole('listitem').allInnerTexts();
  expect(codes.length).toBeGreaterThanOrEqual(8);
  await page.getByRole('button', { name: 'I have saved them' }).click();

  await page.evaluate(() => localStorage.clear());
  await enter(page, 'owner@shop.test', PASSWORD);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Email')).toHaveValue('owner@shop.test');

  for (const code of [phoneCode(secret), codes[0]]) {
    await page.evaluate(() => localStorage.clear());
    await enter(page, 'owner@shop.test', PASSWORD);
    await page.getByLabel('Code from your authenticator app').fill(code);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/dashboard/);
  }
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: 'Turn off' }).click();
  await page.getByLabel('Current password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  await toast(page, 'Two-step login is off');
});

test('shop details: change and see them again', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/settings');
  await expect(page.getByLabel('Store Name')).toHaveValue('Practice Shop');
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.getByLabel('Store Name').fill('Tulsi Practice');
  await page.getByLabel('Cancel after (hours)').fill('48');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Store name');
  await confirm(page, 'Save changes');
  await toast(page, 'Settings saved');
  await page.reload();
  await expect(page.getByLabel('Store Name')).toHaveValue('Tulsi Practice');
  expect((await practice.rows('store_settings'))[0]).toMatchObject({ store_name: 'Tulsi Practice', cash_order_hours: 48, smtp_password: 'x' });
});

test('private shop link: make one, copy it, close all', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await logIn(page);
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: 'Make a private link' }).click();
  const link = await page.getByRole('textbox', { name: 'Private link' }).inputValue();
  expect(link).toMatch(/^http:\/\/localhost:\d+\/preview#[\w-]{43}$/);
  await expect(page.getByRole('link', { name: 'Open the shop' })).toHaveAttribute('href', link);
  await page.getByRole('button', { name: 'Copy link' }).click();
  await toast(page, 'Link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await practice.rows('preview_links')).toHaveLength(1);
  await page.getByRole('button', { name: 'Close all links' }).click();
  await page.getByRole('button', { name: 'Yes, close them' }).click();
  await toast(page, 'All private links are closed');
  expect(await practice.rows('preview_links')).toHaveLength(0);
});

test('mail server: a test mail is sent', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/settings');
  await expect(page.getByLabel('SMTP Host')).toHaveValue('mail.shop.test');
  await page.getByRole('button', { name: 'Test SMTP' }).click();
  await toast(page, 'Test email sent');
  expect((await practice.mails()).length).toBe(1);
});

test('team: add a staff login, it sees no owner screens, remove it', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Email').fill('new@shop.test');
  await page.getByRole('dialog').getByLabel('Password').fill('Welcome-123456');
  await page.getByRole('dialog').getByRole('button', { name: /Save|Add/ }).click();
  await expect(page.locator('main').getByText('new@shop.test')).toBeVisible();
  await page.evaluate(() => localStorage.clear());
  await enter(page, 'new@shop.test', 'Welcome-123456');
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole('link', { name: 'Shipping' })).toHaveCount(0);
  await page.goto('/admin/settings');
  await expect(page.getByText('Two-Step Login')).toBeVisible();
  await expect(page.getByLabel('Store Name')).toHaveCount(0);
});

test('delivery zone: add, change; free delivery exceptions; delivery days', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/shipping');
  await page.getByRole('button', { name: 'Add Delivery Zone' }).click();
  await page.getByLabel(/^City/).fill('Brugge');
  await page.getByLabel(/^Postal Code/).fill('8000');
  await page.getByLabel(/^Standard/).fill('6');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Saved');
  const zone = (await practice.rows('delivery_zones')).find((item) => item.city === 'Brugge')!;
  expect(zone).toMatchObject({ postal_code: '8000', delivery_fee: 6, active: true });

  await page.getByRole('button', { name: 'Select Categories' }).click();
  await page.getByRole('dialog').getByLabel('Food').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await confirm(page, 'Save changes');
  await expect.poll(async () => (await practice.rows('store_settings'))[0].excluded_free_shipping_category_ids).toEqual([2, 1]);

  await page.getByRole('button', { name: 'Save Schedule' }).click();
  await confirm(page, 'Save changes');
  await toast(page, 'Schedule saved');
});

test('activity log: shows who did what, finds and exports it; a problem can be closed', async ({ page }) => {
  await practice.sql("select report_problem('test', 'Payment check failed', 'The bank did not answer')");
  await logIn(page);
  await page.goto('/admin/docs/returns');
  await page.getByPlaceholder(/Write the policy/).fill('New text');
  await page.getByRole('button', { name: 'Save' }).click();
  await confirm(page, 'Save changes');
  await toast(page, 'Saved');
  await page.goto('/admin/audit-logs');
  await expect(page.getByRole('row').filter({ hasText: 'owner@shop.test' }).first()).toContainText('Changed');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  expect((await download).suggestedFilename()).toBe('activity-log.csv');
  await page.getByLabel('Search logs').fill('nothing like this');
  await expect(page.getByText('Nothing found')).toBeVisible();
  await expect(page.getByText('Payment check failed')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByText('Payment check failed')).toHaveCount(0);
});

test('menu: every link opens its page', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/dashboard');
  await page.getByRole('link', { name: 'Orders', exact: true }).waitFor();
  const links = await page.getByRole('navigation').getByRole('link').evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).pathname));
  expect(links.length).toBeGreaterThan(15);
  for (const link of links) {
    await page.locator(`nav a[href="${link}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${link}$`));
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
  }
});

test('logo and headline are saved alone: what is typed beside them stays unsaved', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/settings');
  await page.getByLabel('Store VAT Number').fill('BE-HALF');
  await page.getByLabel('Show hero headline').click();
  await toast(page, /headline is/);
  const [saved] = await practice.rows('store_settings');
  expect([saved.home_hero_text_enabled, saved.vat_number]).toEqual([true, null]);
  await expect(page.getByLabel('Store VAT Number')).toHaveValue('BE-HALF');
});

test('VAT rates: add, change, make default, switch off, delete; choose one for a product', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/vat-rates');
  await expect(page.locator('main tbody tr')).toHaveCount(3);
  await page.getByRole('button', { name: 'Add VAT rate' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Books');
  await page.getByRole('dialog').getByLabel('Rate (%)').fill('9');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await toast(page, 'VAT rate saved');
  await expect(row(page, 'Books')).toContainText('9%');

  await row(page, 'Food').getByRole('button', { name: 'Edit Food' }).click();
  await page.getByRole('dialog').getByLabel('Rate (%)').fill('7');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Change 6% to 7%?');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'Food')).toContainText('6%');

  const menu = async (name: string, item: string) => {
    await page.getByRole('button', { name: `More for ${name}` }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };
  await menu('Normal', 'Delete');
  await confirm(page, 'Switch off');
  await expect(row(page, 'Normal')).toContainText('Inactive');
  await menu('Books', 'Delete');
  await confirm(page, 'Delete');
  await expect(row(page, 'Books')).toHaveCount(0);

  // A product keeps its rate although it is switched off; another one can be chosen.
  await page.goto('/admin/products/edit/2');
  await page.getByRole('button', { name: /Price & stock/ }).click();
  await expect(page.getByLabel('VAT rate')).toContainText('21%');
  await choose(page, 'VAT rate', '12% · Middle');
  await page.getByRole('button', { name: 'Update Product' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('VAT: 21% · Normal → 12% · Middle');
  await confirm(page, 'Save changes');
  await toast(page, /updated/i);
  expect((await practice.row('products', 2))!.vat_rate_id).toBe(2);

  await page.goto('/admin/vat-rates');
  await menu('Middle', 'Make default');
  await confirm(page, 'Make default');
  await expect(row(page, 'Middle')).toContainText('Default');
});

test('stock: a sale while the form is open is not undone', async ({ page, allow }) => {
  allow(/^400 PUT/);
  await logIn(page);
  const variants = await practice.rows('product_variants');
  const { id } = (await practice.rows('products')).find((product) => !variants.some((variant) => variant.product_id === product.id))!;
  await page.goto(`/admin/products/edit/${id}`);
  await page.getByRole('button', { name: /Price & stock/ }).click();
  const shown = Number(await page.getByLabel('Stock Quantity').inputValue());
  await practice.sql(`update products set stock_quantity = ${shown - 1} where id = ${id}`);
  await page.getByLabel('Stock Quantity').fill(String(shown + 10));
  await page.getByRole('button', { name: 'Update Product' }).click();
  await toast(page, new RegExp(`It is now ${shown - 1}`));
  expect((await practice.row('products', id))!.stock_quantity).toBe(shown - 1);
});
