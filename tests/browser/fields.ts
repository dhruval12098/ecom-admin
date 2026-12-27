import type { Locator, Page } from '@playwright/test';

const FIELDS = 'input:not([type=file]):not([type=hidden]):not([type=radio]):not([type=password]):not([type=search]):not([aria-hidden=true]), textarea, select:not([aria-hidden=true]), [role=combobox], [role=switch], [role=checkbox]';

type Field = { id: string; name: string; kind: string; value: string; min: number; max: number };

const describe = (field: Locator): Promise<Field> =>
  field.evaluate((node) => {
    const input = node as HTMLInputElement;
    const label = input.labels?.[0]?.innerText || node.getAttribute('aria-label') || input.placeholder || node.id || input.name || node.parentElement?.innerText || '';
    const role = node.getAttribute('role');
    const isSwitch = role === 'switch' || role === 'checkbox' || input.type === 'checkbox';
    const isList = role === 'combobox';
    return {
      id: node.id,
      name: label.replace(/\s+/g, ' ').replace(/ ?\*$/, '').trim().slice(0, 60),
      kind: isSwitch ? 'switch' : isList ? 'list' : node.tagName === 'SELECT' ? 'select' : input.type,
      value: isSwitch ? String(role ? node.getAttribute('aria-checked') === 'true' : input.checked) : isList ? (node as HTMLElement).innerText.trim() : input.type === 'time' ? input.value.slice(0, 5) : node.tagName === 'SELECT' ? (node as HTMLSelectElement).selectedOptions[0]?.text ?? '' : input.value,
      min: input.min ? Number(input.min) : -Infinity,
      max: input.max ? Number(input.max) : Infinity
    };
  });

const usable = async (field: Locator, skip?: RegExp) => {
  if (!await field.isVisible() || !await field.isEnabled()) return null;
  const about = await describe(field);
  if (/^search/i.test(about.name) || skip?.test(about.name) || skip?.test(about.id)) return null;
  if (!['switch', 'list', 'select'].includes(about.kind) && !await field.isEditable()) return null;
  return about;
};

/** Every field that a person can change, with its value. Fields with the same name are numbered. */
export const readFields = async (area: Locator, skip?: RegExp) => {
  const values: Record<string, string> = {};
  for (const field of await area.locator(FIELDS).all()) {
    const about = await usable(field, skip);
    if (!about) continue;
    let name = about.name;
    for (let number = 2; name in values; number++) name = `${about.name} (${number})`;
    values[name] = about.value;
  }
  return values;
};

const later = (date: string, days: number) => new Date(new Date(date || '2030-05-06').getTime() + days * 86_400_000).toISOString().slice(0, 10);
const newText = ({ kind, value, name, min, max }: Field) => {
  if (kind === 'number') {
    const next = Number(value || Math.max(min, 1)) + 1;
    return String(next > max ? Math.max(min, Number(value) - 1) : next);
  }
  if (kind === 'date') return later(value, 1);
  if (kind === 'datetime-local') return `${later(value.slice(0, 10), 1)}T10:30`;
  if (kind === 'time') return value === '10:30' ? '11:45' : '10:30';
  if (kind === 'color') return '#123456';
  if (kind === 'email' || /e-?mail/i.test(name)) return 'changed@shop.test';
  if (kind === 'tel' || /phone|contact number|call us/i.test(name)) return '+32 470 12 34 56';
  if (kind === 'url' || /link|url/i.test(name)) return '/special';
  if (/slug|key/i.test(name)) return `${value || 'new'}-2`;
  if (/^-?\d+([.,]\d+)?$/.test(value)) return String(Number(value) + 1);
  return `${value} changed`.trim();
};

/** Gives every field another value than it has. Returns the names of the fields that were changed. */
export const changeFields = async (page: Page, area: Locator, skip?: RegExp) => {
  const changed: string[] = [];
  const fields = area.locator(FIELDS);
  // Switches first: they can show or hide other fields.
  for (const switches of [true, false]) {
    for (let index = 0; index < await fields.count(); index++) {
      const field = fields.nth(index);
      const about = await usable(field, skip);
      if (!about || (about.kind === 'switch') !== switches) continue;
      if (about.kind === 'switch') await field.click();
      else if (about.kind === 'select') {
        const other = await field.evaluate((node) => [...(node as HTMLSelectElement).options].find((option) => !option.disabled && option.value && option.value !== (node as HTMLSelectElement).value)?.value);
        if (other === undefined) continue;
        await field.selectOption(other);
      } else if (about.kind === 'list') {
        await field.click();
        const options = page.getByRole('option').and(page.locator(':not([aria-disabled=true])'));
        await options.first().waitFor({ timeout: 2_000 }).catch(() => {});
        const names = (await options.allInnerTexts()).map((text) => text.trim());
        const other = names.findIndex((name) => name && name !== about.value);
        if (other < 0) {
          await page.keyboard.press('Escape');
          continue;
        }
        await options.nth(other).click();
      } else await field.fill(newText(about));
      changed.push(about.name);
    }
  }
  return changed;
};
