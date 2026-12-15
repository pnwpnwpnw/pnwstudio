// Cute Studio API on Cloudflare Workers + D1 (free plan). First slice of docs/SYSTEM_PLAN.md:
// guest accounts and the shared Christmas wish tree. Everything else in the plan comes later.
//
//   POST   /api/session                    make a guest account          -> { token }
//   GET    /api/tree/:tree                 the tree: everyone's visible decorations, and yours
//   GET    /api/tree/:tree/art?ids=1,2     the drawings for up to 100 decorations
//   PUT    /api/tree/:tree/mine            hang or change your one decoration + wish
//   DELETE /api/tree/:tree/mine            take yours down
//   POST   /api/tree/:tree/report/:id      report a wish (3 reports hide it)
//   POST   /api/tree/:tree/hope/:id        "I hope it comes true" on someone's wish (once each)
//   GET    /api/admin/reported             review list (X-Admin-Key header)
//   POST   /api/admin/decorations/:id      { blocked: true|false } hide or show a wish
//
// The site is on another address (GitHub Pages) for now, so sign-in is a bearer token the page keeps in
// localStorage, not a cookie: Safari blocks cross-site cookies. When the site moves onto the Worker
// (plan step 1), this can become an HttpOnly cookie.
import { checkWish } from './filter.js';

const TREES = ['christmas-2026'];
const KINDS = ['drawn', 'red', 'pink', 'gold', 'bow', 'bell', 'cane', 'berry', 'snow', 'bunny', 'wish'];
const TAGS = ['kraft', 'snow', 'berry', 'pine', 'pink'];
const MAX_ART = 16000;      // characters of a data: URL; a 96 x 96 drawing is usually 2 to 8 KB
const ART_RE = /^data:image\/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ART_BATCH = 100;
const MAX_WISH = 80;
const MAX_NAME = 24;
const SHOW = 600;            // decorations sent per request: the newest ones, plus yours
const HIDE_AT = 3;           // reports that hide a wish until pnw looks at it
const EDIT_COOLDOWN = 5000;  // ms between changes from one account
const NEW_ACCOUNTS_PER_MIN = 20; // per IP; Thai mobile users share IPs, so not lower

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
});
const fail = (status, error) => json({ error }, status);

function cors(req, env) {
  const origin = req.headers.get('origin') || '';
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type, x-admin-key',
    'access-control-max-age': '86400',
    vary: 'origin',
  };
}

const enc = new TextEncoder();
async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function randomId(bytes = 24) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function account(req, env) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer ([\w-]{20,80})$/);
  if (!m) return null;
  const row = await env.DB.prepare('SELECT id FROM accounts WHERE token_hash = ?').bind(await sha256(m[1])).first();
  return row ? row.id : null;
}

async function body(req) {
  if (Number(req.headers.get('content-length') || 0) > MAX_ART + 4000) return null;
  try { return await req.json(); } catch { return null; }
}

const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

// ---------- Routes ----------
async function newSession(req, env) {
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const ipHash = (await sha256(`${ip}|cute`)).slice(0, 16);
  const now = Date.now();
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM accounts WHERE ip_hash = ? AND created > ?').bind(ipHash, now - 60000).first();
  if (recent.n >= NEW_ACCOUNTS_PER_MIN) return fail(429, 'Too many new accounts from here. Try again in a minute.');
  if (env.TURNSTILE_SECRET) {
    const b = await body(req);
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', String(b?.turnstile || ''));
    form.append('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const out = await r.json().catch(() => ({}));
    if (!out.success) return fail(403, 'The bot check did not pass. Please try again.');
  }
  const token = randomId(24);
  const id = randomId(12);
  await env.DB.prepare('INSERT INTO accounts (id, token_hash, ip_hash, created) VALUES (?, ?, ?, ?)').bind(id, await sha256(token), ipHash, now).run();
  return json({ token });
}

const publicRow = (r, me) => ({
  id: r.id, kind: r.kind, a: r.a, h: r.h, wish: r.wish, name: r.name, tag: r.tag, v: r.updated, drawn: Boolean(r.drawn),
  ...(me && r.account_id === me ? { mine: true } : {}),
});

async function getTree(env, tree, me) {
  const visible = 'tree = ? AND blocked = 0 AND reports < ?';
  const [count, rows, mine, hoped] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) AS n FROM tree_decorations WHERE ${visible}`).bind(tree, HIDE_AT),
    env.DB.prepare(`SELECT id, account_id, kind, a, h, wish, name, tag, updated, art IS NOT NULL AS drawn FROM tree_decorations WHERE ${visible} ORDER BY id DESC LIMIT ?`).bind(tree, HIDE_AT, SHOW),
    env.DB.prepare('SELECT id, account_id, kind, a, h, wish, name, tag, updated, art, art IS NOT NULL AS drawn, reports, blocked, hopes FROM tree_decorations WHERE tree = ? AND account_id = ?').bind(tree, me || ''),
    env.DB.prepare('SELECT decoration_id AS id FROM tree_hopes WHERE account_id = ? ORDER BY created DESC LIMIT 500').bind(me || ''),
  ]);
  const m = mine.results[0];
  return json({
    tree,
    count: count.results[0].n,
    items: rows.results.map((r) => publicRow(r, me)),
    mine: m ? { ...publicRow(m, me), art: m.art, hidden: m.blocked === 1 || m.reports >= HIDE_AT, hopes: m.hopes } : null,
    hoped: hoped.results.map((r) => r.id),
  }, 200, { 'cache-control': me ? 'private, no-store' : 'public, max-age=15' });
}

// Drawings are sent separately, in batches, so the tree itself loads quickly. A drawing only changes
// with its decoration's version (v), which the page adds to the address, so it can be cached.
async function getArt(env, tree, idsParam) {
  const ids = [...new Set(String(idsParam || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, ART_BATCH);
  if (!ids.length) return json({ art: {} });
  const rows = await env.DB.prepare(`SELECT id, art FROM tree_decorations
      WHERE tree = ? AND blocked = 0 AND reports < ? AND art IS NOT NULL AND id IN (${ids.map(() => '?').join(',')})`)
    .bind(tree, HIDE_AT, ...ids).all();
  const art = {};
  rows.results.forEach((r) => { art[r.id] = r.art; });
  return json({ art }, 200, { 'cache-control': 'public, max-age=600' });
}

async function putMine(req, env, tree, me) {
  const b = await body(req);
  if (!b) return fail(400, 'Something was wrong with that request.');
  const kind = String(b.kind);
  const a = Number(b.a);
  const h = Number(b.h);
  const wish = clean(b.wish, MAX_WISH);
  const name = clean(b.name, MAX_NAME);
  const tag = TAGS.includes(b.tag) ? b.tag : 'kraft';
  const art = kind === 'drawn' ? String(b.art || '') : null;
  if (!KINDS.includes(kind)) return fail(400, 'Pick a decoration.');
  if (kind === 'drawn' && (art.length > MAX_ART || !ART_RE.test(art))) return fail(400, 'Draw your decoration again, it did not save.');
  if (!(a >= -Math.PI - 0.01 && a <= Math.PI + 0.01) || !(h >= 0 && h <= 1)) return fail(400, 'Hang it on the tree.');
  if (!wish) return fail(400, 'Write a wish first.');
  const bad = checkWish(wish) || (name && checkWish(name));
  if (bad) return fail(422, bad);
  const now = Date.now();
  const old = await env.DB.prepare('SELECT id, updated FROM tree_decorations WHERE tree = ? AND account_id = ?').bind(tree, me).first();
  if (old && now - old.updated < EDIT_COOLDOWN) return fail(429, 'Wait a few seconds before changing it again.');
  // An edit clears reports (the text changed) but not a block from the review page.
  await env.DB.prepare(`INSERT INTO tree_decorations (tree, account_id, kind, art, tag, a, h, wish, name, created, updated)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (tree, account_id) DO UPDATE SET kind = excluded.kind, art = excluded.art, tag = excluded.tag, a = excluded.a, h = excluded.h,
        wish = excluded.wish, name = excluded.name, updated = excluded.updated, reports = 0`)
    .bind(tree, me, kind, art, tag, Math.round(a * 1000) / 1000, Math.round(h * 1000) / 1000, wish, name, now, now).run();
  if (old) await env.DB.prepare('DELETE FROM tree_reports WHERE decoration_id = ?').bind(old.id).run();
  return getTree(env, tree, me);
}

async function deleteMine(env, tree, me) {
  const old = await env.DB.prepare('SELECT id FROM tree_decorations WHERE tree = ? AND account_id = ?').bind(tree, me).first();
  if (old) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM tree_reports WHERE decoration_id = ?').bind(old.id),
      env.DB.prepare('DELETE FROM tree_hopes WHERE decoration_id = ?').bind(old.id),
      env.DB.prepare('DELETE FROM tree_decorations WHERE id = ?').bind(old.id),
    ]);
  }
  return getTree(env, tree, me);
}

async function report(env, tree, id, me) {
  const row = await env.DB.prepare('SELECT id, account_id FROM tree_decorations WHERE id = ? AND tree = ?').bind(id, tree).first();
  if (!row) return fail(404, 'That wish is gone.');
  if (row.account_id === me) return fail(400, 'That one is yours.');
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO tree_reports (decoration_id, account_id, created) VALUES (?, ?, ?)').bind(id, me, Date.now()).run();
  if (ins.meta.changes) await env.DB.prepare('UPDATE tree_decorations SET reports = reports + 1 WHERE id = ?').bind(id).run();
  return json({ ok: true });
}

// A tiny sticker on someone else's wish. Hopes stay when the owner changes the wish (it is still their wish).
async function hope(env, tree, id, me) {
  const row = await env.DB.prepare('SELECT id, account_id FROM tree_decorations WHERE id = ? AND tree = ? AND blocked = 0 AND reports < ?').bind(id, tree, HIDE_AT).first();
  if (!row) return fail(404, 'That wish is gone.');
  if (row.account_id === me) return fail(400, 'That one is yours.');
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO tree_hopes (decoration_id, account_id, created) VALUES (?, ?, ?)').bind(id, me, Date.now()).run();
  if (ins.meta.changes) await env.DB.prepare('UPDATE tree_decorations SET hopes = hopes + 1 WHERE id = ?').bind(id).run();
  return json({ ok: true });
}

async function admin(req, env, path) {
  const key = req.headers.get('x-admin-key') || '';
  if (!env.ADMIN_KEY || key.length < 16 || key !== env.ADMIN_KEY) return fail(401, 'Wrong review key.');
  if (req.method === 'GET' && path === '/api/admin/reported') {
    const rows = await env.DB.prepare(`SELECT id, tree, kind, art, tag, wish, name, reports, blocked, updated FROM tree_decorations
        WHERE reports > 0 OR blocked = 1 ORDER BY blocked ASC, reports DESC, updated DESC LIMIT 200`).all();
    return json({ items: rows.results, hideAt: HIDE_AT });
  }
  const m = path.match(/^\/api\/admin\/decorations\/(\d+)$/);
  if (req.method === 'POST' && m) {
    const b = await body(req);
    const blocked = b?.blocked ? 1 : 0;
    // Showing a wish again also clears its reports, so it doesn't hide itself straight away.
    await env.DB.prepare(`UPDATE tree_decorations SET blocked = ?${blocked ? '' : ', reports = 0'} WHERE id = ?`).bind(blocked, Number(m[1])).run();
    if (!blocked) await env.DB.prepare('DELETE FROM tree_reports WHERE decoration_id = ?').bind(Number(m[1])).run();
    return json({ ok: true });
  }
  return fail(404, 'Not found.');
}

async function route(req, env) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (path === '/api/session' && req.method === 'POST') return newSession(req, env);
  if (path.startsWith('/api/admin/')) return admin(req, env, path);
  const t = path.match(/^\/api\/tree\/([\w-]+)(\/mine|\/art|\/report\/(\d+)|\/hope\/(\d+))?$/);
  if (t) {
    const tree = t[1];
    if (!TREES.includes(tree)) return fail(404, 'No such tree.');
    const me = await account(req, env);
    if (!t[2] && req.method === 'GET') return getTree(env, tree, me);
    if (t[2] === '/art' && req.method === 'GET') return getArt(env, tree, url.searchParams.get('ids'));
    if (!me) return fail(401, 'Start a guest account first.');
    if (t[2] === '/mine' && req.method === 'PUT') return putMine(req, env, tree, me);
    if (t[2] === '/mine' && req.method === 'DELETE') return deleteMine(env, tree, me);
    if (t[3] && req.method === 'POST') return report(env, tree, Number(t[3]), me);
    if (t[4] && req.method === 'POST') return hope(env, tree, Number(t[4]), me);
  }
  if (path === '' || path === '/api') return json({ ok: true, service: 'cute-studio-api' });
  return fail(404, 'Not found.');
}

export default {
  async fetch(req, env) {
    const headers = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    let res;
    try { res = await route(req, env); } catch (e) {
      console.error(e);
      res = fail(500, 'Something went wrong on our side.');
    }
    Object.entries(headers).forEach(([k, v]) => res.headers.set(k, v));
    return res;
  },
};
