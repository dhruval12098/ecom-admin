import { expect, test as base, type Page } from '@playwright/test';

const API = Number(process.env.API_PORT);
export const BACKEND = `http://localhost:${API}`;
const PRACTICE = `http://localhost:${API + 1}`;
export const PASSWORD = 'Practice-12345';

const ask = async (path: string, body?: object) => {
  const response = await fetch(`${PRACTICE}${path}`, body && { method: 'POST', body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${path}: ${await response.text()}`);
  return response.json();
};
export const practice = {
  reset: () => ask('/test/reset', {}),
  rows: (table: string): Promise<Record<string, any>[]> => ask(`/test/rows?table=${table}`),
  row: async (table: string, id: number | string) => (await practice.rows(table)).find((row) => String(row.id) === String(id)),
  files: (): Promise<string[]> => ask('/test/files'),
  mails: (): Promise<{ to: string; subject: string; html: string }[]> => ask('/test/mails'),
  sql: (sql: string) => ask('/test/sql', { sql }),
  gateway: (state: object) => ask('/test/gateway', state),
  scheduler: () => ask('/test/scheduler', {})
};

const tokens = new Map<string, string>();
/** Logs in without the login page, so a test starts right where it matters. */
export const logIn = async (page: Page, who: 'owner' | 'staff' = 'owner') => {
  if (!tokens.has(who)) {
    const response = await fetch(`${BACKEND}/api/admin-auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `${who}@shop.test`, password: PASSWORD })
    });
    tokens.set(who, (await response.json()).data.token);
  }
  await page.addInitScript(([token, role]) => {
    if (sessionStorage.getItem('test-login')) return;
    sessionStorage.setItem('test-login', '1');
    localStorage.setItem('admin_token', token);
    localStorage.setItem('admin_email', `${role}@shop.test`);
    localStorage.setItem('admin_role', role);
  }, [tokens.get(who)!, who]);
};

/** Everything that went wrong behind the screen: script errors, failed requests, error messages in the console. */
export const watch = (page: Page) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`script error: ${error.message}`));
  page.on('console', (message) => {
    // Refused requests are reported below, with their address.
    if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) problems.push(`console: ${message.text().slice(0, 300)}`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.request().method()} ${response.url()}`);
  });
  return problems;
};

/** The small message in the corner after an action. */
export const toast = (page: Page, text: string | RegExp) =>
  expect(page.locator('[role="region"] li, [data-sonner-toast]').filter({ hasText: text }).first()).toBeVisible();

const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
export const picture = (name = 'test picture.png') => ({ name, mimeType: 'image/png', buffer: Buffer.from(pixel, 'base64') });

/** A logged-in owner. The test fails when anything goes wrong behind the screen. */
export const test = base.extend<{ problems: string[]; allow: (pattern: RegExp) => void }>({
  problems: [async ({ page }, provide) => {
    const problems = watch(page);
    await provide(problems);
    expect(problems, 'errors behind the screen').toEqual([]);
  }, { auto: true }],
  // For a test that causes an error on purpose.
  allow: async ({ problems }, provide) => {
    const allowed: RegExp[] = [];
    await provide((pattern) => allowed.push(pattern));
    problems.splice(0, problems.length, ...problems.filter((problem) => !allowed.some((pattern) => pattern.test(problem))));
  }
});
export { expect };

/** Picks an option from a drop-down list, whether it is the browser's own or ours. */
export const choose = async (page: Page, label: string | RegExp, option: string) => {
  const list = page.getByLabel(label, { exact: true }).or(page.getByLabel(`${label} *`, { exact: true })).last();
  if (await list.evaluate((node) => node.tagName === 'SELECT')) await list.selectOption({ label: option });
  else {
    await list.click();
    await page.getByRole('option', { name: option, exact: true }).click();
  }
};

/** Presses the button of the "Are you sure?" window. */
export const confirm = (page: Page, name: string | RegExp) => page.getByRole('alertdialog').getByRole('button', { name }).click();

/** The table row or card that contains this text. */
export const row = (page: Page, text: string) => page.locator('main').getByRole('row').filter({ hasText: text });

/** Goes to the next step of a form. A second press right after it is ignored there, as part of a double click, so this waits a moment. */
export const nextStep = async (page: Page) => {
  const now = page.locator('[aria-current=step]');
  const before = (await now.textContent())!;
  // The form ignores a click within 0.4 s after the last step, so that a double click never saves.
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(now).not.toHaveText(before);
  await page.waitForTimeout(450);
};
