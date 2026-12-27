import { choose, confirm, expect, logIn, picture, practice, row, test, toast } from './helpers';

test.beforeEach(async ({ page }) => {
  await practice.reset();
  await logIn(page);
});

const newest = async (table: string) => (await practice.rows(table)).sort((a, b) => Number(b.id) - Number(a.id))[0];

test('category: add with a picture, change, delete', async ({ page }) => {
  await page.goto('/admin/categories/add');
  await page.getByLabel('Category Name').fill('Spices');
  await page.locator('main input[type=file]').setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: 'Create Category' }).click();
  await toast(page, /created/i);
  const added = await newest('categories');
  expect(added).toMatchObject({ name: 'Spices', slug: 'spices', status: 'active' });
  expect(added.image_url).toContain('/categories/');

  await page.goto('/admin/categories');
  await row(page, 'Spices').getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('dialog').getByLabel('Category Name').fill('Whole Spices');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await toast(page, /updated/i);
  await expect(row(page, 'Whole Spices')).toBeVisible();

  await row(page, 'Whole Spices').getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'Whole Spices')).toBeVisible();
  await row(page, 'Whole Spices').getByRole('button', { name: 'Delete' }).click();
  await confirm(page, 'Delete Category');
  await toast(page, /deleted/i);
  await expect(row(page, 'Whole Spices')).toHaveCount(0);
  expect(await practice.row('categories', added.id)).toBeUndefined();
});

test('a category or subcategory with products is not deleted, and the admin reads why', async ({ page, allow }) => {
  allow(/^409 DELETE .*categories/);
  const products = await practice.rows('products');
  await page.goto('/admin/categories');
  await row(page, 'Food').getByRole('button', { name: 'Delete' }).click();
  await confirm(page, 'Delete Category');
  await toast(page, /still products/i);
  await page.goto('/admin/categories/1');
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click();
  await toast(page, /still products/i);
  expect(await practice.rows('products')).toEqual(products);
});

test('category search finds by name', async ({ page }) => {
  await page.goto('/admin/categories');
  await page.getByPlaceholder('Search categories...').fill('heav');
  await expect(row(page, 'Heavy')).toBeVisible();
  await expect(row(page, 'Food')).toHaveCount(0);
});

test('subcategory: add, change, delete', async ({ page }) => {
  await page.goto('/admin/categories/1');
  await page.getByRole('button', { name: 'Add Subcategory' }).first().click();
  await page.getByLabel('Subcategory Name').fill('Flour');
  await page.locator('main input[type=file]').setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: /^(Add|Save|Create)( Subcategory)?$/ }).last().click();
  await expect(page.getByText('Flour', { exact: true })).toBeVisible();
  const added = await newest('subcategories');
  expect(added).toMatchObject({ name: 'Flour', slug: 'flour', category_id: 1 });

  await page.getByRole('button', { name: 'Edit' }).last().click();
  await page.getByRole('dialog').getByLabel('Subcategory Name').fill('Flours');
  await page.getByRole('dialog').getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Flours', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Delete' }).last().click();
  await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click();
  await toast(page, /deleted/i);
  expect(await practice.row('subcategories', added.id)).toBeUndefined();
});

test('product: add with pictures and choices, change, delete', async ({ page }) => {
  await page.goto('/admin/products/add');
  await page.getByLabel('Product Name').fill('Green Tea');
  await page.getByLabel('Description').fill('Fresh leaves');
  await choose(page, 'Category', 'Food');
  await choose(page, 'Subcategory', 'Rice');
  await page.getByLabel(/^Base Price/).fill('6.5');
  await page.getByLabel('Stock Quantity').fill('12');
  await page.locator('main input[type=file]').first().setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: 'Add Image' }).click();
  await page.locator('main input[type=file]').last().setInputFiles(picture('second.png'));
  await expect.poll(async () => (await practice.files()).filter((file) => file.includes('gallery')).length).toBe(1);
  await page.getByLabel(/This product has variants/).check();
  for (const [name, price, stock] of [['100 g', '6.5', '5'], ['200 g', '12', '7']]) {
    await page.getByLabel('Variant Name').fill(name);
    await page.locator('#price').fill(price);
    await page.locator('#stock').fill(stock);
    await page.getByRole('button', { name: 'Add Variant' }).click();
  }
  await expect(page.getByText('Added Variants (2)')).toBeVisible();
  await page.getByRole('button', { name: 'Save Product' }).click();
  await toast(page, /created/i);
  await expect(page).toHaveURL(/\/admin\/products$/);

  const added = await newest('products');
  expect(added).toMatchObject({ name: 'Green Tea', slug: 'green-tea', price: 6.5, subcategory_id: 1, status: 'active' });
  const choices = (await practice.rows('product_variants')).filter((choice) => choice.product_id === added.id);
  expect(choices.map(({ name, price, stock_quantity }) => [name, price, stock_quantity])).toEqual([['100 g', 6.5, 5], ['200 g', 12, 7]]);
  expect((await practice.rows('product_images')).filter((image) => image.product_id === added.id)).toHaveLength(1);

  await page.goto(`/admin/products/edit/${added.id}`);
  await expect(page.getByLabel('Product Name')).toHaveValue('Green Tea');
  await page.getByLabel('Product Name').fill('Green Tea Deluxe');
  await page.getByRole('button', { name: 'Update Product' }).first().click();
  await toast(page, /updated/i);
  expect(await practice.row('products', added.id)).toMatchObject({ name: 'Green Tea Deluxe', image_url: added.image_url });
  expect((await practice.rows('product_variants')).filter((choice) => choice.product_id === added.id)).toHaveLength(2);

  await page.goto('/admin/products');
  await page.getByPlaceholder(/Search by name/).fill('Deluxe');
  await row(page, 'Green Tea Deluxe').getByRole('button', { name: 'Delete' }).click();
  await confirm(page, /Delete/);
  await toast(page, /deleted/i);
  expect(await practice.row('products', added.id)).toBeUndefined();

  // Put back from the recycle bin, complete.
  await page.goto('/admin/trash');
  await page.getByRole('button', { name: 'Restore Green Tea Deluxe' }).click();
  await toast(page, /restored/i);
  expect(await practice.row('products', added.id)).toMatchObject({ name: 'Green Tea Deluxe', image_url: added.image_url });
  expect((await practice.rows('product_variants')).filter((choice) => choice.product_id === added.id)).toHaveLength(2);
  await expect(page.getByText('No deleted products.')).toBeVisible();
});

test('product: a missing field is told, nothing is saved', async ({ page }) => {
  await page.goto('/admin/products/add');
  await page.getByLabel('Product Name').fill('No price');
  const before = (await practice.rows('products')).length;
  await page.getByRole('button', { name: 'Save Product' }).click();
  expect(await page.locator('main :invalid').count()).toBeGreaterThan(0);
  expect((await practice.rows('products')).length).toBe(before);
});

test('product: a failed save tells why and keeps what was typed', async ({ page, allow }) => {
  allow(/^500 PUT/);
  await page.goto('/admin/products/edit/1');
  await expect(page.getByLabel('Product Name')).toHaveValue('Rice');
  await page.getByLabel('Product Name').fill('Typed text');
  await page.route('**/api/products/1', (route) => (route.request().method() === 'PUT'
    ? route.fulfill({ status: 500, json: { success: false, error: 'The database is resting' } }) : route.fallback()));
  await page.getByRole('button', { name: 'Update Product' }).first().click();
  await toast(page, 'The database is resting');
  await expect(page.getByLabel('Product Name')).toHaveValue('Typed text');
});

test('products: paging and search', async ({ page }) => {
  await page.goto('/admin/products');
  await expect(row(page, 'Lentils').first()).toBeVisible();
  const first = await page.locator('main tbody').innerText();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('main tbody')).not.toHaveText(first);
  await page.getByPlaceholder(/Search by name/).fill('Lentils 07');
  await expect(page.locator('main tbody tr')).toHaveCount(1);
});

test('stock: change the number, see what is promised to open orders', async ({ page }) => {
  await page.goto('/admin/inventory/1');
  await page.getByRole('button', { name: 'Edit' }).first().click();
  await page.locator('main input[type=number]').first().fill('33');
  await page.getByRole('button', { name: 'Save' }).first().click();
  await toast(page, /saved/i);
  expect((await practice.row('products', 1))?.stock_quantity).toBe(33);

  await page.goto('/admin/inventory');
  await page.getByRole('button', { name: 'Reserved Stock' }).click();
  const promised = Number((await row(page, 'Rice').first().getByRole('cell').nth(2).innerText()).split(' ')[0]);
  const items = await practice.rows('order_items');
  expect(promised).toBe(items.filter((item) => item.product_id === 1 && item.product_type === 'normal').reduce((sum, item) => sum + item.quantity, 0));
});

test('special category: add with a label, change, delete', async ({ page }) => {
  await page.goto('/admin/special-categories/add');
  await page.getByLabel('Name', { exact: true }).fill('Sweets');
  await page.getByLabel('Description').fill('Diwali sweets');
  await page.getByLabel('Label Name').fill('Vegan');
  await page.getByRole('button', { name: 'Add Label' }).click();
  await page.locator('main input[type=file]').setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await toast(page, /created/i);
  const added = await newest('special_categories');
  expect(added).toMatchObject({ name: 'Sweets', slug: 'sweets', status: 'active' });
  expect((await practice.rows('special_category_labels')).some((label) => label.category_id === added.id && label.name === 'Vegan')).toBe(true);

  await page.goto(`/admin/special-categories/edit/${added.id}`);
  await expect(page.getByLabel('Name', { exact: true }).first()).toHaveValue('Sweets');
  await page.getByLabel('Name', { exact: true }).first().fill('Sweet Box');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, /updated|saved/i);
  await page.goto('/admin/special-categories');
  await page.locator('main').getByText('Sweet Box').first().waitFor();
  await page.getByRole('button', { name: 'Delete' }).last().click();
  await confirm(page, /Delete/);
  await toast(page, /deleted/i);
});

test('special subcategory: add, change, delete', async ({ page }) => {
  await page.goto('/admin/special-categories/1');
  await page.getByRole('button', { name: 'Add Subcategory' }).first().click();
  await page.getByLabel('Subcategory Name').fill('Dinner');
  await page.getByRole('button', { name: /^(Add|Save|Create)( Subcategory)?$/ }).last().click();
  await expect(page.getByText('Dinner', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).last().click();
  await page.getByRole('dialog').getByLabel('Subcategory Name').fill('Evening');
  await page.getByRole('dialog').getByRole('button', { name: /Save/ }).click();
  await expect(page.getByText('Evening', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).last().click();
  await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click();
  await toast(page, /deleted/i);
});

test('special product: add, change, delete', async ({ page }) => {
  await page.goto('/admin/special-products/add');
  await page.getByLabel('Product Name').fill('Biryani Box');
  await choose(page, 'Special Category', 'Meals');
  await page.locator('main').getByLabel(/^Price/).fill('16');
  await page.locator('main input[type=file]').setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: 'Save Product' }).click();
  await toast(page, /created|added/i);
  const added = await newest('special_products');
  expect(added).toMatchObject({ name: 'Biryani Box', price: 16, category_id: 1 });

  await page.goto(`/admin/special-products/edit/${added.id}`);
  await expect(page.getByLabel('Product Name')).toHaveValue('Biryani Box');
  await page.locator('main').getByLabel(/^Price/).fill('17.5');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, /updated|saved/i);
  expect((await practice.row('special_products', added.id))?.price).toBe(17.5);

  await page.goto('/admin/special-products');
  await page.locator('main').getByText('Biryani Box').first().waitFor();
  await page.getByRole('row').filter({ hasText: 'Biryani Box' }).getByRole('button', { name: 'Delete' }).click();
  await confirm(page, /Delete/);
  await toast(page, /deleted/i);
  expect(await practice.row('special_products', added.id)).toBeUndefined();
});

test('coupon: add, change, delete', async ({ page }) => {
  await page.goto('/admin/coupons/add');
  await page.getByLabel('Coupon Code').fill('SPRING');
  await page.getByLabel('Discount Value').fill('15');
  await page.getByRole('button', { name: 'Create Coupon' }).click();
  await toast(page, 'Fill in the code, the discount and the expiry date.');
  await page.getByRole('button', { name: 'Pick a date' }).click();
  await page.getByRole('button', { name: 'Go to the Next Month' }).click();
  await page.getByRole('gridcell').getByRole('button').filter({ hasText: /^15$/ }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Create Coupon' }).click();
  await toast(page, 'Coupon added');
  const added = await newest('coupons');
  expect(added).toMatchObject({ code: 'SPRING', discount_type: 'percentage', discount_value: 15, status: 'active' });

  await page.goto(`/admin/coupons/edit/${added.id}`);
  await expect(page.getByLabel('Coupon Code')).toHaveValue('SPRING');
  await choose(page, 'Discount Type', 'Fixed Amount (EUR)');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, 'Coupon saved');
  expect(await practice.row('coupons', added.id)).toMatchObject({ discount_type: 'fixed', expiry_date: added.expiry_date });

  await expect(row(page, 'SPRING')).toBeVisible();
  await row(page, 'SPRING').getByRole('button', { name: 'Delete' }).click();
  await confirm(page, /Delete/);
  await toast(page, 'Coupon deleted');
  expect(await practice.row('coupons', added.id)).toBeUndefined();
});

test('price plan: add, change, delete', async ({ page }) => {
  await page.goto('/admin/pricing/add');
  await page.getByRole('combobox').nth(1).click();
  await page.getByRole('option', { name: /^Saffron/ }).click();
  await page.getByLabel('Normal Price').fill('80');
  await page.getByLabel('Scheduled Price').fill('60');
  await page.getByLabel('Start Time').fill('2030-01-01T10:00');
  await page.getByLabel('End Time').fill('2030-01-05T10:00');
  await page.getByRole('button', { name: 'Save Schedule' }).click();
  await toast(page, 'Price plan added');
  const added = await newest('scheduled_pricing');
  expect(added).toMatchObject({ product_id: 2, normal_price: 80, scheduled_price: 60, discount_percent: 25 });

  await page.goto(`/admin/pricing/edit/${added.id}`);
  await expect(page.getByLabel('Scheduled Price')).toHaveValue('60');
  await expect(page.getByLabel('Start Time')).toHaveValue('2030-01-01T10:00');
  await page.getByLabel('Scheduled Price').fill('40');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, 'Price plan saved');
  expect(await practice.row('scheduled_pricing', added.id)).toMatchObject({ scheduled_price: 40, start_at: added.start_at });

  await page.locator('main').getByText('Saffron').first().waitFor();
  await row(page, 'Saffron').getByRole('button', { name: 'Delete' }).click();
  await confirm(page, /Delete/);
  await toast(page, /deleted/i);
  expect(await practice.row('scheduled_pricing', added.id)).toBeUndefined();
});
