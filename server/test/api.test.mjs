// Runs against `npm run dev` (wrangler dev --local on port 8787) after `npm run db:local`.
//   API=http://localhost:8787 ADMIN_KEY=... node test/api.test.mjs
import assert from 'node:assert/strict';

const API = process.env.API || 'http://localhost:8787';
const ADMIN = process.env.ADMIN_KEY || 'local-review-key-123456';
const T = 'christmas-2026';
const call = async (method, path, { token, body, headers = {} } = {}) => {
  const r = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', origin: 'http://localhost:8765', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, cors: r.headers.get('access-control-allow-origin'), data: await r.json().catch(() => null) };
};
const session = async () => (await call('POST', '/api/session', { body: {} })).data.token;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const ok = (name) => { n++; console.log(`ok ${n} ${name}`); };

const a = await session(); const b = await session(); const c = await session(); const d = await session();
assert.ok(a && a !== b); ok('guest accounts');

let r = await call('GET', `/api/tree/${T}`);
assert.equal(r.status, 200); assert.equal(r.cors, 'http://localhost:8765'); ok('public read with CORS');
const before = r.data.count;

r = await call('PUT', `/api/tree/${T}/mine`, { body: { kind: 'red', a: 0, h: 0.5, wish: 'hi' } });
assert.equal(r.status, 401); ok('writing needs an account');

r = await call('PUT', `/api/tree/${T}/mine`, { token: a, body: { kind: 'gold', a: 1.2, h: 0.4, wish: '  A calm year   for my family ', name: 'Nok' } });
assert.equal(r.status, 200); assert.equal(r.data.mine.wish, 'A calm year for my family'); assert.equal(r.data.count, before + 1); ok('hang a decoration');

r = await call('PUT', `/api/tree/${T}/mine`, { token: a, body: { kind: 'bow', a: 1, h: 0.4, wish: 'second' } });
assert.equal(r.status, 429); ok('cool-down between edits');
await wait(5200);
r = await call('PUT', `/api/tree/${T}/mine`, { token: a, body: { kind: 'bow', a: 1, h: 0.4, wish: 'A new job I love' } });
assert.equal(r.status, 200); assert.equal(r.data.count, before + 1); assert.equal(r.data.mine.kind, 'bow'); ok('one per account: changing replaces it');

for (const [w, why] of [['go f u c k yourself', 'English swear'], ['ไอ้เหี้ย', 'Thai swear'], ['see www.spam.com', 'link'], ['call 081 234 5678', 'phone'], ['@someone hi', 'handle']]) {
  r = await call('PUT', `/api/tree/${T}/mine`, { token: b, body: { kind: 'red', a: 0, h: 0.5, wish: w } });
  assert.equal(r.status, 422, why);
}
r = await call('PUT', `/api/tree/${T}/mine`, { token: b, body: { kind: 'red', a: 0, h: 0.5, wish: 'อยู่ห่างไกลแต่คิดถึงเสมอ Sussex trip' } });
assert.equal(r.status, 200); ok('word filter blocks bad words, links and numbers, keeps normal Thai and English');

for (const bad of [{ kind: 'rocket', a: 0, h: 0.5, wish: 'x' }, { kind: 'red', a: 9, h: 0.5, wish: 'x' }, { kind: 'red', a: 0, h: 2, wish: 'x' }, { kind: 'red', a: 0, h: 0.5, wish: '   ' }]) {
  r = await call('PUT', `/api/tree/${T}/mine`, { token: c, body: bad });
  assert.equal(r.status, 400);
}
ok('checks kind, position and empty wish');

const target = (await call('GET', `/api/tree/${T}`, { token: a })).data.mine.id;
r = await call('POST', `/api/tree/${T}/hope/${target}`, { token: a });
assert.equal(r.status, 400); ok('cannot hope on your own');
for (const t of [b, b, c]) assert.equal((await call('POST', `/api/tree/${T}/hope/${target}`, { token: t })).status, 200);
r = await call('GET', `/api/tree/${T}`, { token: a });
assert.equal(r.data.mine.hopes, 2); ok('hopes count once per person');
r = await call('GET', `/api/tree/${T}`, { token: b });
assert.ok(r.data.hoped.includes(target)); ok('you can see which wishes you hoped for');
assert.equal((await call('POST', `/api/tree/${T}/hope/999999`, { token: b })).status, 404); ok('hope on a missing wish');
r = await call('POST', `/api/tree/${T}/report/${target}`, { token: a });
assert.equal(r.status, 400); ok('cannot report your own');
for (const t of [b, b, c, d]) assert.equal((await call('POST', `/api/tree/${T}/report/${target}`, { token: t })).status, 200);
r = await call('GET', `/api/tree/${T}`);
assert.ok(!r.data.items.some((i) => i.id === target)); ok('3 different reports hide it (a repeat report does not count)');
r = await call('GET', `/api/tree/${T}`, { token: a });
assert.equal(r.data.mine.hidden, true); ok('the writer can see theirs is hidden');

r = await call('GET', '/api/admin/reported', { headers: { 'x-admin-key': 'wrong-key-wrong-key' } });
assert.equal(r.status, 401);
r = await call('GET', '/api/admin/reported', { headers: { 'x-admin-key': ADMIN } });
assert.ok(r.data.items.some((i) => i.id === target)); ok('review list needs the key');
await call('POST', `/api/admin/decorations/${target}`, { headers: { 'x-admin-key': ADMIN }, body: { blocked: false } });
r = await call('GET', `/api/tree/${T}`);
assert.ok(r.data.items.some((i) => i.id === target)); ok('show it again from the review page');
await call('POST', `/api/admin/decorations/${target}`, { headers: { 'x-admin-key': ADMIN }, body: { blocked: true } });
await wait(5200);
await call('PUT', `/api/tree/${T}/mine`, { token: a, body: { kind: 'bow', a: 1, h: 0.4, wish: 'edited after block' } });
r = await call('GET', `/api/tree/${T}`);
assert.ok(!r.data.items.some((i) => i.id === target)); ok('a block from the review page survives edits');

r = await call('DELETE', `/api/tree/${T}/mine`, { token: b });
assert.equal(r.data.mine, null); ok('take yours down');

r = await call('GET', '/api/tree/other-tree');
assert.equal(r.status, 404); ok('unknown trees are refused');
r = await fetch(API + `/api/tree/${T}`, { headers: { origin: 'https://evil.example' } });
assert.equal(r.headers.get('access-control-allow-origin'), null); ok('other sites get no CORS');

// A drawn decoration: the drawing is stored, left out of the tree list, and served by /art
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
r = await call('PUT', `/api/tree/${T}/mine`, { token: d, body: { kind: 'drawn', art: PNG, tag: 'pine', a: -1, h: 0.3, wish: 'A tree I drew myself' } });
assert.equal(r.status, 200); assert.equal(r.data.mine.art, PNG); assert.equal(r.data.mine.tag, 'pine'); assert.equal(r.data.mine.drawn, true);
const drawnItem = r.data.items.find((it) => it.id === r.data.mine.id);
assert.equal(drawnItem.art, undefined); assert.equal(drawnItem.drawn, true); ok('hang a drawn decoration with a tag');
r = await call('GET', `/api/tree/${T}/art?ids=${drawnItem.id},999999,abc`);
assert.equal(r.status, 200); assert.deepEqual(Object.keys(r.data.art), [String(drawnItem.id)]); assert.equal(r.data.art[drawnItem.id], PNG); ok('drawings come in batches');
await wait(5200);
for (const art of ['', 'data:text/html;base64,PGI+', 'javascript:alert(1)', `data:image/png;base64,${'A'.repeat(17000)}`]) {
  r = await call('PUT', `/api/tree/${T}/mine`, { token: d, body: { kind: 'drawn', art, a: -1, h: 0.3, wish: 'x' } });
  assert.equal(r.status, 400, `art ${art.slice(0, 30)}`);
}
ok('refuses drawings that are not small pictures');
console.log(`all ${n} passed`);
