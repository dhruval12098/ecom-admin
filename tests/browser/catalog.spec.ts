import { BACKEND, choose, confirm, expect, logIn, nextStep, picture, practice, row, test, toast } from './helpers';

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
  await page.getByRole('dialog').locator('input[type=file]').setInputFiles(picture());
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
  await nextStep(page);
  await page.locator('main input[type=file]').first().setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.locator('main input[type=file]').last().setInputFiles(picture('second.png'));
  await expect.poll(async () => (await practice.files()).filter((file) => file.includes('gallery')).length).toBe(1);
  await nextStep(page);
  await page.getByLabel(/^Base Price/).fill('6.5');
  await page.getByLabel('Stock Quantity').fill('12');
  for (const [name, price, stock] of [['100 g', '6.5', '5'], ['200 g', '12', '7']]) {
    await page.getByRole('button', { name: 'Add Variant' }).click();
    const box = page.getByRole('dialog');
    await box.getByLabel('Variant Name').fill(name);
    await box.getByLabel(/^Price/).fill(price);
    await box.getByLabel('Stock').fill(stock);
    await box.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(box).toHaveCount(0);
  }
  await expect(page.getByText('Added Variants (2)')).toBeVisible();
  await nextStep(page);
  await page.getByRole('button', { name: 'Save Product' }).click();
  await confirm(page, 'Publish');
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
  await page.getByRole('button', { name: 'Next' }).click();
  await toast(page, 'Choose a subcategory');
  await choose(page, 'Category', 'Food');
  await choose(page, 'Subcategory', 'Rice');
  for (const step of ['Pictures', 'Price & stock', 'Review & publish']) {
    await nextStep(page);
    await expect(page.locator('[aria-current=step]')).toContainText(step);
  }
  await page.getByRole('button', { name: 'Save Product' }).click();
  await toast(page, 'still needs a price');
  await expect(page.getByLabel(/^Base Price/)).toBeVisible();
  expect((await practice.rows('products')).length).toBe(before);

  // Without a price it can be kept as a draft, from any step.
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await toast(page, /created/i);
  expect(await newest('products')).toMatchObject({ name: 'No price', status: 'inactive' });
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

test('product: scrolling over a number does not change it, and a variant window keeps what was typed', async ({ page }) => {
  await page.goto('/admin/products/add');
  await page.getByLabel('Product Name').fill('Steady');
  await choose(page, 'Category', 'Food');
  await choose(page, 'Subcategory', 'Rice');
  await nextStep(page);
  await nextStep(page);
  const price = page.getByLabel(/^Base Price/);
  await price.fill('6.5');
  await price.hover();
  await page.mouse.wheel(0, 300);
  await page.mouse.wheel(0, -300);
  await expect(price).toHaveValue('6.5');

  await page.getByRole('button', { name: 'Add Variant' }).click();
  const box = page.getByRole('dialog');
  await box.getByLabel('Variant Name').fill('1 kg');
  await page.mouse.click(5, 5);
  await expect(box.getByLabel('Variant Name')).toHaveValue('1 kg');
  // Without a price nothing is added.
  await box.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(box).toBeVisible();
  await box.getByLabel(/^Price/).fill('9');
  await box.getByLabel('Stock').fill('3');
  await box.getByLabel('Stock').press('Enter');
  await expect(page.locator('main tbody')).toContainText('1 kg');
  await expect(page.locator('[aria-current=step]')).toContainText('Price & stock');
  await page.locator('main tbody').getByRole('button', { name: 'Delete' }).click();
  await confirm(page, 'Delete');
  await expect(price).toHaveValue('6.5');
});

test('products: publish one from the menu and more at once, a product without a price stays a draft', async ({ page }) => {
  const list = await practice.rows('products');
  const [one, two, free] = list.slice(-3);
  await practice.sql(`update products set status = 'inactive' where id in (${one.id}, ${two.id}, ${free.id}); update products set price = 0 where id = ${free.id}`);
  const stateOf = async (id: number) => (await practice.row('products', id))?.status;
  await page.goto('/admin/products');
  await page.getByRole('button', { name: /^Draft/ }).click();
  await expect(row(page, one.name)).toBeVisible();
  await page.getByRole('button', { name: `More for ${one.name}` }).click();
  await page.getByRole('menuitem', { name: 'Publish' }).click();
  await confirm(page, 'Publish');
  await expect.poll(() => stateOf(one.id)).toBe('active');
  await expect(row(page, one.name)).toHaveCount(0);

  for (const { name } of [two, free]) await row(page, name).getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await confirm(page, /Publish/);
  await expect.poll(() => stateOf(two.id)).toBe('active');
  expect(await stateOf(free.id)).toBe('inactive');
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

test('stock: many products get the same number at once, from Inventory and from Products', async ({ page }) => {
  const before = await practice.rows('products');
  await page.goto('/admin/inventory');
  await page.getByLabel('Select this page').click();
  await page.getByRole('button', { name: 'Change stock' }).click();
  await page.getByLabel('New stock').fill('23');
  await page.getByRole('button', { name: 'Save stock' }).click();
  await toast(page, /Stock saved/);
  await expect(page.getByRole('region', { name: 'Chosen products' })).toHaveCount(0);
  const changed = (await practice.rows('products')).filter((product) => product.stock_quantity === 23);
  expect(changed.length).toBe(Math.min(35, before.length));
  const all = new Set(changed.map(({ id }) => id));
  for (const variant of await practice.rows('product_variants')) expect(variant.stock_quantity === 23).toBe(all.has(variant.product_id));

  // Cancel changes nothing.
  await page.goto('/admin/products');
  await page.locator('main tbody').getByRole('checkbox').first().click();
  await page.getByRole('button', { name: 'Change stock' }).click();
  await page.getByLabel('New stock').fill('77');
  await page.getByRole('button', { name: 'Cancel' }).last().click();
  expect((await practice.rows('products')).filter((product) => product.stock_quantity === 77)).toHaveLength(0);
  await page.getByRole('button', { name: 'Change stock' }).click();
  await page.getByLabel('New stock').fill('8881');
  await page.keyboard.press('Enter');
  await toast(page, /Stock saved/);
  expect((await practice.rows('products')).filter((product) => product.stock_quantity === 8881)).toHaveLength(1);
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
  await choose(page, 'VAT rate', '12% · Middle');
  await page.getByRole('button', { name: 'Save Product' }).click();
  await confirm(page, 'Publish');
  await toast(page, /created|added/i);
  const added = await newest('special_products');
  expect(added).toMatchObject({ name: 'Biryani Box', price: 16, category_id: 1, vat_rate_id: 2 });

  await page.goto(`/admin/special-products/edit/${added.id}`);
  await expect(page.getByLabel('Product Name')).toHaveValue('Biryani Box');
  await page.locator('main').getByLabel(/^Price/).fill('17.5');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('€16.00 → €17.50');
  await confirm(page, 'Save changes');
  await toast(page, /updated|saved/i);
  expect((await practice.row('special_products', added.id))?.price).toBe(17.5);

  await page.goto('/admin/special-products');
  await page.locator('main').getByText('Biryani Box').first().waitFor();
  await page.getByRole('row').filter({ hasText: 'Biryani Box' }).getByRole('button', { name: 'Delete' }).click();
  await confirm(page, /Delete/);
  await toast(page, /deleted/i);
  expect(await practice.row('special_products', added.id)).toBeUndefined();
});

test('subcategories in one list: add, change, delete', async ({ page, allow }) => {
  allow(/^4\d\d DELETE/);
  await page.goto('/admin/subcategories');
  await expect(row(page, 'Rice')).toContainText('Food');
  await page.getByRole('button', { name: 'Add Subcategory' }).click();
  await page.getByLabel('Name').fill('Chips');
  await page.getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Choose a category.');
  await choose(page, 'Category', 'Food');
  await page.getByLabel('Picture').setInputFiles(picture());
  await toast(page, 'Picture uploaded');
  await page.getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Subcategory added');
  const added = await newest('subcategories');
  expect(added).toMatchObject({ name: 'Chips', slug: 'chips', category_id: 1 });
  await page.getByRole('button', { name: 'Edit Chips' }).click();
  await page.getByLabel('Name').fill('Banana chips');
  await page.getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Subcategory saved');
  expect(await practice.row('subcategories', added.id)).toMatchObject({ name: 'Banana chips', slug: 'chips', category_id: 1, image_url: added.image_url });
  await page.getByRole('button', { name: 'Delete Rice' }).click();
  await confirm(page, 'Delete');
  await toast(page, 'The subcategory was not deleted');
  await page.getByRole('button', { name: 'Delete Banana chips' }).click();
  await confirm(page, 'Delete');
  await toast(page, 'Subcategory deleted');
  expect(await practice.row('subcategories', added.id)).toBeUndefined();
});

test('coupon: add, change, delete', async ({ page }) => {
  await page.goto('/admin/coupons/add');
  await page.getByLabel('Coupon Code').fill('SPRING');
  await page.getByLabel('Discount Value').fill('15');
  await page.getByRole('button', { name: 'Create Coupon' }).click();
  await toast(page, 'Fill in the end date.');
  await page.getByLabel('End Date').fill('2098-05-15');
  await page.getByLabel('Meals (Tulsi Rasoi)').click();
  await page.getByLabel('Products with a discount (Tulsi Deals)').click();
  await choose(page, 'Categories', 'Only chosen categories');
  await page.getByRole('button', { name: 'Create Coupon' }).click();
  await toast(page, 'Choose at least one category');
  await page.getByRole('group', { name: 'Chosen categories' }).getByText('Food', { exact: true }).click();
  await page.getByLabel('Minimum Order').fill('40');
  await choose(page, 'Customers', 'First order only');
  await page.getByRole('button', { name: 'Create Coupon' }).click();
  for (const rule of ['15% off', 'Until 15 May 2098', 'From €40.00', 'First order only', 'No meals', 'No Tulsi Deals', 'Only Food']) await expect(page.getByRole('alertdialog')).toContainText(rule);
  await confirm(page, 'Add coupon');
  await toast(page, 'Coupon added');
  await expect(page).toHaveURL(/\/admin\/coupons$/);
  const added = await newest('coupons');
  expect(added).toMatchObject({
    code: 'SPRING', discount_type: 'percentage', discount_value: 15, status: 'active', for_products: true, for_meals: false, for_deals: false,
    category_ids: [1], min_subtotal: 40, first_order_only: true, is_personal: false
  });

  await page.goto(`/admin/coupons/edit/${added.id}`);
  await expect(page.getByLabel('Coupon Code')).toHaveValue('SPRING');
  await choose(page, 'Discount Type', 'Fixed Amount (EUR)');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await confirm(page, 'Save changes');
  await toast(page, 'Coupon saved');
  expect(await practice.row('coupons', added.id)).toMatchObject({ discount_type: 'fixed', expiry_date: added.expiry_date, min_subtotal: 40, category_ids: [1] });

  await row(page, 'SPRING').getByRole('button', { name: 'Switch SPRING off' }).click();
  await confirm(page, 'Switch off');
  await toast(page, 'Coupon switched off');
  expect((await practice.row('coupons', added.id))?.status).toBe('inactive');
  await row(page, 'SPRING').getByRole('button', { name: 'Delete SPRING' }).click();
  await confirm(page, /Delete/);
  await toast(page, 'Coupon deleted');
  expect(await practice.row('coupons', added.id)).toBeUndefined();
});

test('coupons: several at once', async ({ page }) => {
  await page.goto('/admin/coupons');
  for (const code of ['FIXED', 'OLD']) await page.getByLabel(`Select ${code}`).click();
  await page.getByRole('region', { name: 'Chosen coupons' }).getByRole('button', { name: 'Switch off' }).click();
  await confirm(page, 'Switch off');
  await toast(page, '2 coupons switched off');
  const all = await practice.rows('coupons');
  expect(all.filter(({ code }) => ['FIXED', 'OLD'].includes(code)).map(({ status }) => status)).toEqual(['inactive', 'inactive']);
  expect(all.find(({ code }) => code === 'TEN')?.status).toBe('active');
});

test('welcome offer: attach an existing coupon, or one that was just made', async ({ page }) => {
  await practice.sql("insert into coupons (code, discount_type, discount_value, expiry_date, status) values ('OLDIE', 'fixed', 2, '2020-01-01', 'active'), ('SPRING', 'percentage', 12, '2099-01-31T12:00:00Z', 'active')");
  await page.goto('/admin/welcome-offer');
  await page.getByRole('button', { name: 'Choose a coupon' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose a coupon' });
  await expect(picker.getByRole('radio', { name: 'OLDIE' })).toBeDisabled();
  await picker.getByLabel('Search coupons').fill('spr');
  await expect(picker.getByRole('radio')).toHaveCount(1);
  await picker.getByRole('radio', { name: 'SPRING' }).check();
  await expect(picker).toContainText('SPRING itself keeps working for everyone');
  await picker.getByRole('button', { name: 'Use this coupon' }).click();
  await confirm(page, 'Use this coupon');
  await toast(page, 'The pop-up uses SPRING');
  await expect(page.getByRole('region', { name: 'Coupon' })).toContainText('12% off');
  await expect(page.getByRole('figure', { name: 'How visitors see it' })).toContainText('12% off');
  await expect(page.getByRole('figure', { name: 'How visitors see it' })).toContainText('Valid until 31 January 2099');
  const [{ coupon_id: id }] = await practice.rows('welcome_offer');
  expect(await practice.row('coupons', id)).toMatchObject({ code: 'SPRING', is_personal: false });

  await page.getByRole('button', { name: 'Change coupon' }).click();
  await picker.getByRole('button', { name: 'Make a new coupon' }).click();
  await page.getByRole('button', { name: 'Create Coupon' }).click();
  await confirm(page, 'Add coupon');
  await toast(page, 'The pop-up uses this code');
  await expect(page.getByRole('region', { name: 'Coupon' })).toContainText('WELCOME');
});

test('welcome offer: make the code, switch it on and off, see and remove subscribers', async ({ page }) => {
  await page.goto('/admin/welcome-offer');
  const shopSwitch = page.getByRole('switch', { name: 'Pop-up in the shop' });
  await shopSwitch.click();
  await toast(page, 'First choose the coupon');
  await page.getByRole('button', { name: 'Make a new coupon' }).click();
  await expect(page.getByLabel('Discount Value')).toHaveValue('5');
  await expect(page.getByLabel('Minimum Order')).toHaveValue('40');
  await expect(page.getByLabel('Valid for (days)')).toHaveValue('30');
  await page.getByRole('button', { name: 'Create Coupon' }).click();
  await confirm(page, 'Add coupon');
  await toast(page, 'The pop-up uses this code');
  await expect(page.getByRole('region', { name: 'Coupon' })).toContainText('WELCOME');
  await page.getByRole('button', { name: 'Edit text' }).click();
  await page.getByLabel('Title').fill('Hello there');
  await page.getByRole('button', { name: 'Save' }).click();
  await toast(page, 'Welcome offer saved');
  await expect(page.getByRole('figure', { name: 'How visitors see it' })).toContainText('Hello there');
  await shopSwitch.click();
  await confirm(page, 'Switch on');
  await toast(page, 'Pop-up switched on');
  expect((await practice.rows('welcome_offer'))[0]).toMatchObject({ is_active: true, title: 'Hello there' });

  for (const email of ['one@mail.test', 'two@mail.test']) {
    await fetch(`${BACKEND}/api/newsletter`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
  }
  await page.reload();
  await expect(row(page, 'one@mail.test')).toContainText('WELCOME-');
  await expect(row(page, 'one@mail.test')).toContainText('Sent');
  await page.getByLabel('Select one@mail.test').click();
  await page.getByRole('button', { name: 'Remove from newsletter' }).click();
  await confirm(page, 'Remove');
  await toast(page, '1 removed from the newsletter');
  await expect(row(page, 'one@mail.test')).toContainText('No');
  await page.getByLabel('Search by email').fill('two');
  await expect(row(page, 'one@mail.test')).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download newsletter list' }).click()]);
  expect(file.suggestedFilename()).toBe('newsletter.csv');
  await shopSwitch.click();
  await confirm(page, 'Switch off');
  await toast(page, 'Pop-up switched off');
});

test('price plan: add, change, delete', async ({ page }) => {
  await page.goto('/admin/pricing/add');
  await page.locator('main').getByRole('combobox').nth(1).click();
  await page.getByRole('option', { name: /^Saffron/ }).click();
  await page.getByLabel('Normal Price').fill('80');
  await page.getByLabel('Scheduled Price').fill('60');
  await page.getByLabel('Start Time').fill('2030-01-01T10:00');
  await page.getByLabel('End Time').fill('2030-01-05T10:00');
  await page.getByRole('button', { name: 'Save Schedule' }).click();
  await confirm(page, 'Add plan');
  await toast(page, 'Price plan added');
  const added = await newest('scheduled_pricing');
  expect(added).toMatchObject({ product_id: 2, normal_price: 80, scheduled_price: 60, discount_percent: 25 });

  await page.goto(`/admin/pricing/edit/${added.id}`);
  await expect(page.getByLabel('Scheduled Price')).toHaveValue('60');
  await expect(page.getByLabel('Start Time')).toHaveValue('2030-01-01T10:00');
  await page.getByLabel('Scheduled Price').fill('40');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await confirm(page, 'Save changes');
  await toast(page, 'Price plan saved');
  expect(await practice.row('scheduled_pricing', added.id)).toMatchObject({ scheduled_price: 40, start_at: added.start_at });

  await page.locator('main').getByText('Saffron').first().waitFor();
  await row(page, 'Saffron').getByRole('button', { name: 'Delete' }).click();
  await confirm(page, /Delete/);
  await toast(page, /deleted/i);
  expect(await practice.row('scheduled_pricing', added.id)).toBeUndefined();
});

test('a large picture is made lighter before it is sent', async ({ page }) => {
  await logIn(page);
  await page.goto('/admin/categories/add');
  const large = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 3000;
    canvas.height = 1000;
    const pen = canvas.getContext('2d')!;
    for (let n = 0; n < 6000; n += 1) {
      pen.fillStyle = `hsl(${n * 37 % 360} 70% 50%)`;
      pen.fillRect((n * 97) % 3000, (n * 53) % 1000, 40, 40);
    }
    return canvas.toDataURL('image/jpeg', 0.95).split(',')[1];
  });
  const buffer = Buffer.from(large, 'base64');
  expect(buffer.length).toBeGreaterThan(300 * 1024);
  const sent = page.waitForRequest((request) => request.method() === 'POST' && request.url().includes('/upload'));
  await page.locator('input[type=file]').setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer });
  const request = await sent;
  expect((await request.response())!.ok()).toBe(true);
  const { data } = await (await request.response())!.json();
  expect(data.publicUrl).toMatch(/\.webp$/);
  const width = await page.evaluate(async (url) => { const picture = new Image(); picture.src = url; await picture.decode(); return picture.naturalWidth; }, data.publicUrl);
  expect(width).toBe(2000);
});
