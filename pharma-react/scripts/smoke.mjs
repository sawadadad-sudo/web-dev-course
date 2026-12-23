import assert from 'node:assert/strict';
import { access, constants } from 'node:fs/promises';
const origin = 'http://127.0.0.1:3001';
async function read(path, type) {
  const r = await fetch(origin + path);
  assert.equal(r.status, 200, path);
  assert.match(r.headers.get('content-type') || '', type);
  console.log('OK', path);
  return r;
}
const items = await (await read('/api/products', /json/)).json();
assert.ok(Array.isArray(items) && items.length > 0);
console.log('Товаров в базе', items.length);
for (const path of ['/', '/catalog', '/product/' + items[0].id, '/api-docs/']) {
  const html = await (await read(path, /html/)).text();
  if (path !== '/api-docs/') assert.ok(html.includes('id="root"'));
}
await read('/robots.txt', /plain/);
await read('/webp/atarax.webp', /image\/webp/);
assert.equal((await fetch(origin + '/missing-test-page')).status, 404);
await access('data/recipes', constants.W_OK);
console.log('OK — проверка приложения завершена');
