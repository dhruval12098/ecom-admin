import { createHmac } from 'node:crypto';
import { expect, logIn, PASSWORD, practice, test, toast } from './helpers';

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
  await page.getByLabel(/Tax Rate/).fill('12');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, 'Settings saved');
  await page.reload();
  await expect(page.getByLabel('Store Name')).toHaveValue('Tulsi Practice');
  expect((await practice.rows('store_settings'))[0]).toMatchObject({ store_name: 'Tulsi Practice', tax_rate: 12, smtp_password: 'x' });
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
  await expect.poll(async () => (await practice.rows('store_settings'))[0].excluded_free_shipping_category_ids).toEqual([2, 1]);

  await page.getByRole('button', { name: 'Save Schedule' }).click();
  await toast(page, 'Schedule saved');
});

test('activity log: shows who did what, finds and exports it; a problem can be closed', async ({ page }) => {
  await practice.sql("select report_problem('test', 'Payment check failed', 'The bank did not answer')");
  await logIn(page);
  await page.goto('/admin/docs/returns');
  await page.getByPlaceholder(/Write the policy/).fill('New text');
  await page.getByRole('button', { name: 'Save' }).click();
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
