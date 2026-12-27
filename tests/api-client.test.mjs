import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { apiFetch } from '../lib/api-client.ts';
import { isOwnerPage } from '../lib/admin-role.ts';
import { toStoragePath } from '../lib/storage-path.ts';

let calls;
let status;
let redirectedTo;
beforeEach(() => {
  calls = [];
  status = 200;
  redirectedTo = null;
  const items = new Map([['admin_token', 'abc'], ['admin_email', 'a@shop.test']]);
  globalThis.window = {
    localStorage: { getItem: (key) => items.get(key) ?? null, removeItem: (key) => items.delete(key), items },
    location: { pathname: '/admin/orders', replace: (path) => { redirectedTo = path; } }
  };
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response('{}', { status });
  };
});

test('sends the login and keeps other settings', async () => {
  await apiFetch('/api/orders', { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json' } });
  const { init } = calls[0];
  assert.equal(init.headers.get('Authorization'), 'Bearer abc');
  assert.equal(init.headers.get('Content-Type'), 'application/json');
  assert.equal(init.method, 'POST');
});

test('sends no login when there is none', async () => {
  window.localStorage.removeItem('admin_token');
  await apiFetch('/api/orders');
  assert.equal(calls[0].init.headers.has('Authorization'), false);
});

test('an ended session goes back to the login page', async () => {
  status = 401;
  await apiFetch('/api/orders');
  assert.equal(redirectedTo, '/admin/login');
  assert.equal(window.localStorage.items.size, 0);
});

test('a wrong current password does not log the admin out', async () => {
  status = 401;
  await apiFetch('/api/admin-auth/change-password', { method: 'POST' });
  assert.equal(redirectedTo, null);
  assert.equal(window.localStorage.items.size, 2);
});

test('other errors do not log the admin out', async () => {
  status = 500;
  await apiFetch('/api/orders');
  assert.equal(redirectedTo, null);
});

test('works on the server, where there is no browser', async () => {
  delete globalThis.window;
  status = 401;
  assert.equal((await apiFetch('/api/special-categories')).status, 401);
});

test('images are compared by path, whatever the address', () => {
  const path = 'products/main/a b.jpg';
  for (const value of [
    path,
    'https://one.test/storage/v1/object/public/ecommerce/products/main/a%20b.jpg',
    'https://two.test/storage/v1/object/public/ecommerce/products/main/a b.jpg?width=20'
  ]) assert.equal(toStoragePath(value), path);
  for (const value of [null, undefined, 5]) assert.equal(toStoragePath(value), '');
  assert.equal(toStoragePath('bad%'), 'bad%');
});

test('logging out also forgets the role', async () => {
  window.localStorage.items.set('admin_role', 'owner');
  status = 401;
  await apiFetch('/api/orders');
  assert.equal(window.localStorage.items.has('admin_role'), false);
});

test('only the shipping page is closed to staff, not pages with a similar name', () => {
  assert.ok(isOwnerPage('/admin/shipping') && isOwnerPage('/admin/shipping/zones'));
  assert.ok(!isOwnerPage('/admin/shipping-notes') && !isOwnerPage('/admin/orders') && !isOwnerPage('/admin/settings'));
});
