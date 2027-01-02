import type { Locator, Page } from '@playwright/test';
import { changeFields, readFields } from './fields';
import { choose, expect, logIn, nextStep, picture, practice, row, test, toast } from './helpers';

/**
 * Every form that changes something: give every field a new value, save, open the form again and compare every field.
 * `steps`: a form in steps shows only the fields of one step at a time.
 * `skip`: fields that are not part of what is saved, such as the boxes to add one more choice.
 */
type Form = { steps?: string[]; name: string; path: string; open?: (page: Page) => Promise<unknown>; save: string | RegExp; sure?: string | RegExp; inWindow?: boolean; area?: (page: Page) => Locator; skip?: RegExp; least: number };

const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first().click();
const FORMS: Form[] = [
  { name: 'category', path: 'categories', open: (page) => row(page, 'Food').getByRole('button', { name: 'Edit' }).click(), save: 'Save', inWindow: true, least: 2 },
  { name: 'subcategory', path: 'categories/1', open: (page) => press(page, 'Edit'), save: 'Save Changes', inWindow: true, least: 1 },
  { name: 'product', path: 'products/edit/1', save: 'Update Product', steps: ['Details', 'Price & stock'], least: 9 },
  { name: 'stock', path: 'inventory/1', open: (page) => press(page, 'Edit'), save: 'Save', least: 1 },
  { name: 'special category', path: 'special-categories/edit/1', save: 'Save Changes', skip: /label|color|^status-2$/i, least: 4 },
  { name: 'label of a special category', path: 'special-categories/edit/1', area: (page) => page.locator('main div.grid').filter({ has: page.locator('#label-name-1') }).last(), save: 'Save', least: 3 },
  { name: 'special subcategory', path: 'special-categories/1', open: (page) => press(page, 'Edit'), save: /^Save/, inWindow: true, least: 1 },
  { name: 'special product', path: 'special-products/edit/1', save: 'Save Changes', least: 8 },
  { name: 'coupon', path: 'coupons/edit/1', save: 'Save Changes', inWindow: true, skip: /^(normal products|categories)$/i, least: 11 },
  { name: 'price plan', path: 'pricing/edit/1', save: /^(Save|Update)/, least: 4 },
  { name: 'hero banner', path: 'content/hero/1', save: 'Save Changes', skip: /selector/i, least: 1 },
  { name: 'trend', path: 'content/trends/1', save: 'Save Changes', skip: /selector/i, least: 3 },
  { name: 'offer bar', path: 'content?tab=offer', save: /^Save/, least: 2 },
  { name: 'our story', path: 'about/our-story', save: 'Save Changes', least: 1 },
  { name: 'founder', path: 'about/founders', save: 'Save All Changes', least: 3 },
  { name: 'leader', path: 'about/leadership', open: (page) => press(page, 'Edit'), save: /^Save/, least: 3 },
  { name: 'contact details', path: 'contact/business-info', save: 'Save Business Info', least: 4 },
  { name: 'policy page', path: 'docs/returns', save: 'Save', least: 1 },
  { name: 'home page banner', path: 'home-sections', open: (page) => page.getByRole('tab', { name: /^Party/ }).click(), save: 'Save Banner', least: 3 },
  { name: 'FAQ', path: 'support', open: async (page) => { await page.getByRole('tab', { name: 'FAQ' }).click(); await page.locator('main').getByText('Hidden question?').first().waitFor(); await page.locator('main *').filter({ hasText: 'Hidden question?' }).filter({ has: page.getByRole('button', { name: 'Edit' }) }).last().getByRole('button', { name: 'Edit' }).click(); }, save: /^(Save|Update)/, inWindow: true, least: 4 },
  { name: 'delivery zone', path: 'shipping', open: (page) => press(page, 'Edit'), save: 'Save', inWindow: true, least: 7 },
  { name: 'delivery schedule', path: 'shipping', save: 'Save Schedule', least: 3 },
  { name: 'shop settings', path: 'settings', open: (page) => press(page, 'Edit'), save: 'Save Changes', skip: /enable maintenance/i, least: 15 }
];

/** Does something on every step of a form, or once when it has no steps. */
const onSteps = async <T,>(page: Page, steps: string[] | undefined, act: () => Promise<T>) => {
  const all: T[] = [];
  for (const step of steps || ['']) {
    if (step) {
      await page.getByRole('list', { name: 'Steps' }).getByRole('button', { name: step }).click();
      await expect(page.locator('[aria-current=step]')).toContainText(step);
    }
    all.push(await act());
  }
  return all;
};

/** Some saves are noticed by customers, and ask first. */
const sayYes = async (page: Page) => {
  const question = page.getByRole('alertdialog');
  await question.waitFor({ timeout: 700 }).then(() => question.getByRole('button').last().click(), () => {});
};

for (const form of FORMS) {
  test(`every field is saved and comes back: ${form.name}`, async ({ page }) => {
    await practice.reset();
    await logIn(page);
    const area = form.area?.(page) ?? (form.inWindow ? page.getByRole('dialog') : page.locator('main'));
    const open = async () => {
      await page.goto(`/admin/${form.path}`);
      await expect(page.locator('main h1, main h2').first()).toBeVisible();
      await page.waitForLoadState('networkidle', { timeout: 4_000 }).catch(() => {});
      await form.open?.(page);
      if (form.inWindow) await expect(area).toBeVisible();
    };

    await open();
    const readAll = async () => Object.assign({}, ...await onSteps(page, form.steps, () => readFields(area, form.skip))) as Record<string, string>;
    const before = await readAll();
    const changed = (await onSteps(page, form.steps, () => changeFields(page, area, form.skip))).flat();
    expect(changed.length, `fields found: ${Object.keys(before).join(', ')}`).toBeGreaterThanOrEqual(form.least);
    const typed = await readAll();
    const saved = page.waitForResponse((response) => ['PUT', 'POST', 'PATCH'].includes(response.request().method()), { timeout: 8_000 });
    await area.getByRole('button', { name: form.save }).last().click();
    await sayYes(page);
    const answer = await saved.catch(async () => { throw new Error(`Nothing was sent. Fields: ${await area.locator(':invalid').evaluateAll((all) => all.map((node) => node.id || node.tagName).join(', '))}. Messages: ${(await page.locator('[role=region] li').allInnerTexts()).join(' | ')}`); });
    expect(answer.ok(), `${answer.status()} ${answer.ok() ? '' : await answer.text()}`).toBe(true);
    await expect(page.locator('[role=region] li').first()).toBeVisible();

    await open();
    await expect.poll(readAll, { timeout: 6_000 }).toEqual(typed);
  });
}

const newest = async (table: string) => (await practice.rows(table)).sort((a, b) => Number(b.id) - Number(a.id))[0];
/** The fields that both pages have. The same field may be written in capitals on one of them. */
const inBoth = (first: Record<string, string>, second: Record<string, string>) => {
  const names = new Set(Object.keys(second).map((name) => name.toLowerCase()));
  return Object.fromEntries(Object.entries(first).map(([name, value]) => [name.toLowerCase(), value]).filter(([name]) => names.has(name)));
};

for (const { name, path, table, category, steps, save, least } of [
  { name: 'product', path: 'products', table: 'products', category: ['Category', 'Food'], steps: ['Details', 'Pictures', 'Price & stock'], save: 'Save Product', least: 9 },
  { name: 'special product', path: 'special-products', table: 'special_products', category: ['Special Category', 'Meals'], steps: undefined, save: 'Save Product', least: 8 }
]) {
  test(`every field of a new ${name} is saved`, async ({ page }) => {
    await practice.reset();
    await logIn(page);
    await page.goto(`/admin/${path}/add`);
    await choose(page, category[0], category[1]);
    const area = page.locator('main');
    const keep = new RegExp(`^${category[0]}$`, 'i');
    const changed = await onSteps(page, steps, async () => {
      if (await page.locator('main input[type=file]').count()) {
        await page.locator('main input[type=file]').first().setInputFiles(picture());
        await toast(page, /uploaded/i);
      }
      return changeFields(page, area, keep);
    });
    expect(changed.flat().length).toBeGreaterThanOrEqual(least);
    const read = async () => Object.assign({}, ...await onSteps(page, steps, () => readFields(area))) as Record<string, string>;
    const typed = await read();
    if (steps) await nextStep(page);
    await page.getByRole('button', { name: save }).first().click();
    await sayYes(page);
    await toast(page, /created|added/i);
    const added = await newest(table);
    await page.goto(`/admin/${path}/edit/${added.id}`);
    await expect(page.getByLabel(/^Product Name/)).not.toHaveValue('');
    await expect(async () => {
      const shown = await read();
      const wanted = inBoth(typed, shown);
      expect(Object.keys(wanted).length, `${Object.keys(typed).join(', ')} / ${Object.keys(shown).join(', ')}`).toBeGreaterThanOrEqual(least);
      expect(inBoth(shown, typed)).toEqual(wanted);
    }).toPass({ timeout: 6_000 });
  });
}

test('every field of a product variant is saved', async ({ page }) => {
  await practice.reset();
  await logIn(page);
  const product = (await practice.rows('product_variants'))[0].product_id;
  const area = page.getByRole('dialog');
  const open = async () => {
    await page.goto(`/admin/products/edit/${product}`);
    await page.getByRole('button', { name: 'Price & stock' }).click();
    await page.locator('main tbody').getByRole('button', { name: 'Edit' }).first().click();
    await expect(area).toBeVisible();
  };
  await open();
  expect((await changeFields(page, area)).length).toBe(6);
  const typed = await readFields(area);
  await area.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Update Product' }).first().click();
  await sayYes(page);
  await toast(page, /updated/i);
  await open();
  await expect.poll(() => readFields(area)).toEqual(typed);
});

test('a banner keeps its link when nothing is chosen in the selector', async ({ page }) => {
  await practice.reset();
  await logIn(page);
  await page.goto('/admin/content/hero/1');
  await expect(page.getByLabel('Banner Link')).toHaveValue('/food');
  await page.getByLabel('Use Category Selector').click();
  await expect(page.getByRole('button', { name: /^Select Category/ })).toBeVisible();
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await toast(page, 'Updated');
  expect((await practice.row('hero_slides', 1))?.button_link).toBe('/food');
});
