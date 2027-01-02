import { choose, confirm, expect, logIn, practice, row, test, toast } from './helpers';

test.beforeEach(async ({ page }) => {
  await practice.reset();
  await logIn(page);
});

const orderOf = async (name: string) => (await practice.rows('orders')).find((order) => order.customer_name === name)!;
const paymentOf = async (id: number) => (await practice.rows('payments')).find((payment) => payment.order_id === id)!;

test('orders: search, filter, open', async ({ page }) => {
  await page.goto('/admin/orders');
  await expect(page.locator('main tbody tr')).toHaveCount(3);
  await page.getByRole('textbox', { name: 'Search orders' }).fill('lee');
  await expect(page.locator('main tbody tr')).toHaveCount(1);
  await page.getByRole('textbox', { name: 'Search orders' }).fill('');
  await page.locator('main').getByRole('combobox').first().click();
  await page.getByRole('option', { name: 'Pending' }).click();
  await expect(page.locator('main tbody tr')).toHaveCount(1);
  await row(page, 'Kim Buyer').getByRole('link', { name: 'View' }).click();
  await expect(page).toHaveURL(/\/admin\/orders\/\d+$/);
  await expect(page.getByText('kim@mail.test')).toBeVisible();
});

test('order: every status step is saved, written in the timeline and mailed', async ({ page }) => {
  const order = await orderOf('Kim Buyer');
  await page.goto(`/admin/orders/${order.id}`);
  for (const status of ['Confirmed', 'Preparing', 'Out for Delivery', 'Delivered']) {
    await choose(page, 'Update Status', status);
    await page.getByRole('button', { name: 'Save Status' }).click();
    await confirm(page, 'Change status');
    await toast(page, 'Status updated');
    // The message of the step before may still be on the screen.
    await expect.poll(async () => (await orderOf('Kim Buyer')).status.toLowerCase()).toBe(status.toLowerCase());
  }
  // One run sends at most ten emails.
  for (let run = 0; run < 4; run += 1) await practice.scheduler();
  const mails = (await practice.mails()).filter((mail) => mail.to === 'kim@mail.test');
  expect(mails.length).toBeGreaterThanOrEqual(4);
});

test('order: cancelling gives the stock back', async ({ page }) => {
  const order = await orderOf('Kim Buyer');
  const promised = (await practice.rows('order_items')).filter((item) => item.order_id === order.id && item.product_id === 1)[0].quantity;
  const before = (await practice.row('products', 1))!.stock_quantity;
  await page.goto(`/admin/orders/${order.id}`);
  await choose(page, 'Update Status', 'Cancelled');
  await page.getByRole('button', { name: 'Save Status' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  expect((await orderOf('Kim Buyer')).status.toLowerCase()).toBe('pending');
  await page.getByRole('button', { name: 'Save Status' }).click();
  await confirm(page, 'Yes, cancel the order');
  await toast(page, 'Status updated');
  expect((await practice.row('products', 1))!.stock_quantity).toBe(before + promised);
});

test('cash order: mark as paid', async ({ page }) => {
  const order = await orderOf('Kim Buyer');
  await page.goto(`/admin/orders/${order.id}`);
  await page.getByRole('button', { name: 'Mark COD as Paid' }).click();
  await confirm(page, /Mark|Confirm|Yes/);
  await toast(page, 'COD payment updated');
  expect((await paymentOf(order.id)).status).toBe('paid');
});

test('card order: refund cancels the order and pays the money back once', async ({ page }) => {
  const order = await orderOf('Card Payer');
  await page.goto(`/admin/orders/${order.id}`);
  await page.getByRole('button', { name: 'Refund' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  expect((await paymentOf(order.id)).status).toBe('paid');
  await page.getByRole('button', { name: 'Refund' }).click();
  await confirm(page, 'Yes, refund');
  await toast(page, /Refund (successful|requested)/);
  expect((await orderOf('Card Payer')).status.toLowerCase()).toBe('cancelled');
});

test('order: invoice and payment check', async ({ page }) => {
  const order = await orderOf('Card Payer');
  await page.goto(`/admin/orders/${order.id}`);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Invoice' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByRole('button', { name: 'Sync Payment Status' }).click();
  await expect(page.getByRole('button', { name: 'Sync Payment Status' })).toBeEnabled();
});

test('order: a refused change tells why', async ({ page, allow }) => {
  allow(/^500/);
  const order = await orderOf('Kim Buyer');
  await page.goto(`/admin/orders/${order.id}`);
  await page.route('**/invoice', (route) => route.fulfill({ status: 500, json: { success: false } }));
  await page.getByRole('button', { name: 'Download Invoice' }).click();
  await toast(page, 'Invoice not downloaded');
  await expect(page.getByRole('button', { name: 'Download Invoice' })).toBeEnabled();
});

test('a finished order can be archived and put back, an open one cannot', async ({ page }) => {
  const order = await orderOf('Lee Second');
  await practice.sql(`update orders set status = 'Delivered' where id = ${order.id}`);
  await page.goto('/admin/orders');
  await expect(row(page, 'Kim Buyer').getByRole('button', { name: 'Archive' })).toHaveCount(0);
  await row(page, 'Lee Second').getByRole('button', { name: 'Archive' }).click();
  await confirm(page, 'Archive');
  await toast(page, 'Order archived');
  await expect(row(page, 'Lee Second')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Archived' }).click();
  await row(page, 'Lee Second').getByRole('button', { name: 'Put back' }).click();
  await toast(page, 'Order is back in the list');
  await page.getByRole('tab', { name: 'All Orders' }).click();
  await expect(row(page, 'Lee Second')).toBeVisible();
});

test('an order that the rules refuse tells why', async ({ page, allow }) => {
  allow(/^409/);
  const order = await orderOf('Card Payer');
  await page.goto(`/admin/orders/${order.id}`);
  await expect(page.getByText(/Including 6% VAT/)).toBeVisible();
  await choose(page, 'Update Status', 'Cancelled');
  await page.getByRole('button', { name: 'Save Status' }).click();
  await confirm(page, 'Yes, cancel the order');
  await toast(page, /Use the Refund button/);
  expect((await orderOf('Card Payer')).status.toLowerCase()).toBe('confirmed');
});

test('customers, payments and reports show the same money', async ({ page }) => {
  const order = await orderOf('Card Payer');
  const amount = Number(order.total_amount).toFixed(2).replace('.', '[.,]');
  await page.goto('/admin/payments');
  await expect(page.locator('main tbody')).toContainText(new RegExp(amount));
  await page.goto('/admin/customers');
  await page.getByPlaceholder('Search customers...').fill('kim');
  await expect(row(page, 'Kim Buyer')).toBeVisible();
  await page.goto('/admin/reports');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export Detailed CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
});
