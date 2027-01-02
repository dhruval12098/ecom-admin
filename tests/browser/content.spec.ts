import { choose, confirm, expect, logIn, picture, practice, row, test, toast } from './helpers';

test.beforeEach(async ({ page }) => {
  await practice.reset();
  await logIn(page);
});

const newest = async (table: string) => (await practice.rows(table)).sort((a, b) => Number(b.id) - Number(a.id))[0];

test('hero banner: add with a picture, switch, delete; the picture goes to the recycle bin and back', async ({ page }) => {
  await page.goto('/admin/content?tab=hero');
  await page.getByRole('button', { name: 'Add Banner' }).click();
  await page.getByLabel('Desktop Image *').setInputFiles(picture('banner.png'));
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: /^(Save|Add|Create)( Banner)?( Changes)?$/ }).last().click();
  await toast(page, /added|created|success|saved/i);
  const added = await newest('hero_slides');
  expect(added.image_url).toContain('/hero-folder/');
  const file = added.image_url.split('/ecommerce/')[1];
  expect(await practice.files()).toContain(file);

  // Remove the banner. Its picture is now unused.
  await page.goto('/admin/content?tab=hero');
  await page.locator('main button.text-destructive, main button:has(svg.lucide-trash-2)').last().click();
  await confirm(page, /Delete|Remove|Continue/);
  await toast(page, /deleted|removed|success/i);
  expect((await practice.rows('hero_slides')).some((slide) => slide.id === added.id)).toBe(false);

  // Unused picture -> recycle bin.
  await page.goto('/admin/trash');
  await expect(row(page, file)).toBeVisible();
  await row(page, file).getByRole('checkbox').click();
  await page.getByRole('button', { name: 'Delete Selected' }).click();
  await confirm(page, 'Delete');
  await toast(page, /recycle bin/i);
  await expect.poll(practice.files).not.toContain(file);
  expect((await practice.files()).some((name) => name.startsWith('trash/'))).toBe(true);

  // Recycle bin -> back in its place.
  const bin = page.locator('main').getByRole('row').filter({ hasText: /banner/ }).last();
  await bin.getByRole('checkbox').click();
  await page.getByRole('button', { name: /^Restore Selected/ }).click();
  await toast(page, /restored/i);
  expect(await practice.files()).toContain(file);
});

test('a picture that is in use cannot be selected for deletion', async ({ page }) => {
  await page.goto('/admin/products/edit/1');
  await page.getByRole('button', { name: 'Pictures' }).click();
  await page.locator('main input[type=file]').first().setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: 'Update Product' }).first().click();
  await toast(page, /updated/i);
  await page.goto('/admin/trash');
  await page.getByRole('button', { name: /^Products \(Main\)/ }).click();
  await page.getByRole('button', { name: 'Show All Images' }).click();
  await expect(row(page, 'products/main/').getByRole('checkbox')).toBeDisabled();
});

test('uploads: too large and wrong type are refused with a message', async ({ page, allow }) => {
  allow(/^4\d\d POST .*upload/);
  await page.goto('/admin/categories/add');
  const input = page.locator('main input[type=file]');
  await input.setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(3_000_000) });
  await toast(page, /too large/i);
  await input.setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('<script>alert(1)</script>') });
  await toast(page, /image|picture/i);
  expect((await practice.files()).filter((file) => file.startsWith('categories/'))).toEqual([]);
});

test('hero banner: change the link', async ({ page }) => {
  await page.goto('/admin/content/hero/1');
  await expect(page.getByLabel('Banner Link')).toHaveValue('/food');
  await page.getByLabel('Banner Link').fill('/special');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, 'Updated');
  expect((await practice.row('hero_slides', 1))?.button_link).toBe('/special');
});

test('trend: add, change, delete', async ({ page }) => {
  await page.goto('/admin/content?tab=trends');
  await page.getByRole('button', { name: 'Add Trend' }).first().click();
  await page.getByLabel('Title').fill('Holi');
  await page.getByLabel('Description').fill('Colours');
  await page.locator('main input[type=file]').first().setInputFiles(picture());
  await toast(page, /uploaded/i);
  await page.getByRole('button', { name: /^(Save|Add|Create)( Trend)?$/ }).last().click();
  await expect.poll(() => newest('trends')).toMatchObject({ title: 'Holi', description: 'Colours' });
  const added = await newest('trends');
  await page.goto(`/admin/content/trends/${added.id}`);
  await expect(page.getByLabel('Title')).toHaveValue('Holi');
  await page.getByLabel('Title').fill('Holi 2030');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, 'Saved');
  await page.goto('/admin/content?tab=trends');
  await page.getByText('Holi 2030').waitFor();
  await page.locator('main div').filter({ hasText: 'Holi 2030' }).filter({ has: page.getByRole('button', { name: 'Delete' }) }).last()
    .getByRole('button', { name: 'Delete' }).click();
  await confirm(page, 'Delete');
  await expect(page.getByText('Holi 2030')).toHaveCount(0);
  await expect.poll(() => practice.row('trends', added.id)).toBeUndefined();
  expect(await practice.rows('trends')).toHaveLength(1);
});

test('offer bar: change the message', async ({ page }) => {
  await page.goto('/admin/content?tab=offer');
  await expect(page.getByLabel('Message *')).toHaveValue('Free delivery from 25 euro');
  await page.getByLabel('Message *').fill('New year sale');
  await page.getByRole('button', { name: /^Save/ }).click();
  await toast(page, 'Saved');
  expect((await practice.rows('announcement_bar'))[0].message).toBe('New year sale');
});

test('policy page: change the text', async ({ page }) => {
  await page.goto('/admin/docs/returns');
  await expect(page.getByPlaceholder(/Write the policy/)).toHaveValue('Text about returns.');
  await page.getByPlaceholder(/Write the policy/).fill('Return within 14 days.');
  await page.getByRole('button', { name: 'Save' }).click();
  await confirm(page, 'Save changes');
  await toast(page, 'Saved');
  expect((await practice.rows('docs_pages')).find((doc) => doc.slug === 'returns')?.content).toBe('Return within 14 days.');
});

test('about us: story, founder and leader', async ({ page }) => {
  await page.goto('/admin/about/our-story');
  await expect(page.getByLabel('Description *')).toHaveValue('Our story in short.');
  await page.getByLabel('Description *').fill('A longer story.');
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await confirm(page, 'Save Changes');
  await toast(page, 'Success');
  expect((await practice.rows('about_us_story'))[0].description).toBe('A longer story.');

  await page.goto('/admin/about/founders');
  await expect(page.getByLabel('Name')).toHaveValue('Asha');
  await page.getByRole('button', { name: 'Add New Founder' }).click();
  await page.getByLabel('Name').first().fill('Ravi');
  await page.getByLabel('Title').fill('Partner');
  await page.getByLabel('Description').fill('Cooks well.');
  await page.getByRole('button', { name: 'Save All Changes' }).click();
  await toast(page, 'upload an image');
  await expect(page.getByText('saved successfully')).toHaveCount(0);
  expect(await practice.rows('founders')).toHaveLength(1);
  await page.locator('main input[type=file]').first().setInputFiles(picture());
  await toast(page, 'Image uploaded');
  await page.getByRole('button', { name: 'Save All Changes' }).click();
  await expect.poll(async () => (await practice.rows('founders')).map((founder) => founder.name).sort()).toEqual(['Asha', 'Ravi']);
  // The new founder is on the screen a moment after it is in the database.
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(2);
  await page.getByRole('button', { name: 'Delete' }).last().click();
  await confirm(page, 'Delete');
  await expect.poll(async () => (await practice.rows('founders')).map((founder) => founder.name)).toEqual(['Asha']);
});

test('contact details and messages', async ({ page }) => {
  await page.goto('/admin/contact/business-info');
  await expect(page.getByLabel(/^Call Us/)).toHaveValue('+32 9 000 00 00');
  await page.getByLabel(/^Call Us/).fill('+32 9 111 11 11\n+32 9 222 22 22');
  await page.getByRole('button', { name: 'Save Business Info' }).click();
  await toast(page, 'Success');
  expect((await practice.rows('contact_info'))[0].phone_lines).toEqual(['+32 9 111 11 11', '+32 9 222 22 22']);
  await page.goto('/admin/contact/inquiries');
  await expect(page.getByText('Are you open on Sunday?')).toBeVisible();
});

test('home page: add a section, add and remove a product, change the order, delete', async ({ page }) => {
  await page.goto('/admin/home-sections');
  await page.getByRole('button', { name: '+ Add Section' }).click();
  await page.getByLabel('Section Key').fill('weekly');
  await page.getByLabel('Title').fill('Weekly deals');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await toast(page, /saved|created|added|section/i);
  await page.getByRole('tab', { name: 'Weekly deals' }).click();
  await page.getByRole('button', { name: 'Add Products' }).click();
  await page.getByPlaceholder('Search products...').fill('Saffron');
  await page.getByRole('dialog').getByRole('row').filter({ hasText: 'Saffron' }).getByRole('button', { name: 'Add' }).click();
  await toast(page, 'Added');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
  await expect(row(page, 'Saffron')).toBeVisible();
  await row(page, 'Saffron').getByRole('button', { name: 'Remove' }).click();
  await confirm(page, 'Remove');
  await expect(row(page, 'Saffron')).toHaveCount(0);

  await page.getByRole('tab', { name: 'Section Order' }).click();
  await page.getByRole('button', { name: 'Down' }).first().click();
  await page.getByRole('button', { name: 'Save Order' }).click();
  await toast(page, 'Saved');
  const orders = Object.fromEntries((await practice.rows('homepage_section_defs')).map((def) => [def.section_key, def.sort_order]));
  expect(orders.weekly).toBeLessThan(orders.top_seller);
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await confirm(page, 'Delete');
  await toast(page, 'Deleted');
  expect((await practice.rows('homepage_section_defs')).some((def) => def.section_key === 'weekly')).toBe(false);
});

test('home page: everything comes in one answer, and the products only when they are needed', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => request.method() === 'GET' && /\/api\/(products|homepage)/.test(request.url()) && asked.push(new URL(request.url()).pathname));
  await page.goto('/admin/home-sections');
  await expect(row(page, 'Remove').first()).toBeVisible();
  expect(asked).toEqual(['/api/homepage-sections/overview']);
  await page.getByRole('button', { name: 'Add Products' }).click();
  await expect(page.getByRole('dialog').getByRole('row').filter({ hasText: 'Saffron' })).toBeVisible();
  expect(asked).toEqual(['/api/homepage-sections/overview', '/api/homepage-sections/choices']);
});

test('home page banner: change', async ({ page }) => {
  await page.goto('/admin/home-sections');
  await page.getByRole('tab', { name: 'Party time' }).click();
  await expect(page.getByLabel('Subtitle')).toHaveValue('For big days');
  await page.getByLabel('Subtitle').fill('For small days');
  await page.getByLabel('Banner Image').setInputFiles(picture());
  await toast(page, 'Uploaded');
  await page.getByRole('button', { name: 'Save Banner' }).click();
  await toast(page, 'Saved');
  const [banner] = (await practice.rows('homepage_section_defs')).filter((def) => def.section_key === 'party');
  expect(banner).toMatchObject({ subtitle: 'For small days', title: 'Party time', link_url: '/food', is_active: true });
  expect(banner.image_url).toContain('/homepage-sections/');
});

test('question for the FAQ: add, change', async ({ page }) => {
  await page.goto('/admin/support');
  await page.getByRole('tab', { name: 'FAQ' }).click();
  await page.getByRole('button', { name: 'Add FAQ' }).click();
  await page.getByLabel('Question').fill('Do you gift wrap?');
  await page.getByLabel('Answer').fill('Yes.');
  await page.getByRole('dialog').getByRole('button', { name: /Save|Add|Create/ }).last().click();
  await toast(page, 'Success');
  await page.getByText('Do you gift wrap?').waitFor();
  expect(await newest('faqs').then(() => practice.rows('faqs'))).toContainEqual(expect.objectContaining({ question: 'Do you gift wrap?', is_published: true }));
});

test('support request: open, see the message', async ({ page }) => {
  await page.goto('/admin/support');
  await row(page, 'Late order').getByRole('button', { name: 'View', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Where is it?').first()).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await choose(page, 'All Status', 'Closed').catch(async () => {
    await page.locator('main').getByRole('combobox').first().click();
    await page.getByRole('option', { name: 'Closed' }).click();
  });
  await expect(page.getByText('No tickets yet.')).toBeVisible();
});

test('review: open, hide, publish, delete', async ({ page }) => {
  await page.goto('/admin/reviews');
  await row(page, 'Card Payer').getByRole('button', { name: 'View', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Lovely rice')).toBeVisible();
  await page.keyboard.press('Escape');
  await row(page, 'Card Payer').getByRole('button', { name: 'Hide' }).click();
  await toast(page, 'Review hidden');
  expect((await practice.rows('product_reviews'))[0].is_published).toBe(false);
  await row(page, 'Card Payer').getByRole('button', { name: 'Publish' }).click();
  await toast(page, 'Review published');
  await row(page, 'Card Payer').getByRole('button', { name: 'Delete review' }).click();
  await confirm(page, 'Delete');
  await toast(page, 'Review deleted');
  expect(await practice.rows('product_reviews')).toEqual([]);
});
