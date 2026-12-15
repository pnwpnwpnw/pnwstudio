// Talking to the Berry Burrow API (server/, a Cloudflare Worker). window.TREEAPI is the shared wish tree.
// With no API address in config.js it runs as a preview: sample wishes, yours saved on this device.
//
// The guest account is made the first time you hang something (not on a page view), as in
// docs/SYSTEM_PLAN.md. Its token is kept in localStorage under pnw.api.token, so the save code in the
// profile menu carries it to another device along with everything else.

(() => {
  const TOKEN = 'pnw.api.token';
  const PREVIEW = 'pnw.wishtree.preview';
  const base = () => String(window.CUTE_API || '').replace(/\/+$/, '');
  const live = () => Boolean(base());

  // ---------- Live ----------
  async function turnstileToken() {
    const key = window.CUTE_TURNSTILE;
    if (!key) return '';
    if (!window.turnstile) {
      await new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.onload = ok; s.onerror = () => no(new Error('The bot check could not load. Check your connection.'));
        document.head.appendChild(s);
      });
    }
    return new Promise((ok, no) => {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:100';
      document.body.appendChild(box);
      window.turnstile.render(box, {
        sitekey: key,
        appearance: 'interaction-only',
        callback: (t) => { box.remove(); ok(t); },
        'error-callback': () => { box.remove(); no(new Error('The bot check did not pass. Please try again.')); },
      });
    });
  }

  async function request(method, path, body, { auth = false } = {}) {
    let token = localStorage.getItem(TOKEN);
    if (auth && !token) {
      const s = await request('POST', '/api/session', { turnstile: await turnstileToken() });
      token = s.token;
      try { localStorage.setItem(TOKEN, token); } catch { /* private mode: works for this visit */ }
    }
    let res;
    try {
      res = await fetch(base() + path, {
        method,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new Error('Could not reach the tree. Check your connection and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && auth && token) {
      // The account is gone (a reset database, or an old save code): start a new one once.
      localStorage.removeItem(TOKEN);
      if (!request.retried) { request.retried = true; try { return await request(method, path, body, { auth }); } finally { request.retried = false; } }
    }
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }

  // ---------- Preview (no server yet) ----------
  const SAMPLES = [
    ['A calm year for my mum and dad', ''], ['Pass my driving test on the first try', 'Mint'], ['ขอให้ครอบครัวสุขภาพแข็งแรง', ''],
    ['More picnics, fewer late nights at work', 'Joy'], ['A little flat with a window that gets morning sun', ''], ['That my cat stays healthy', 'Ploy'],
    ['ขอให้สอบติดคณะที่อยากเข้า', 'Fah'], ['Visit Japan in the spring', ''], ['Find people who like the same music as me', ''],
    ['Be kinder to myself when things go wrong', ''], ['ขอให้ได้งานใหม่ที่ชอบ', 'Beam'], ['Learn to swim properly', 'Tee'],
    ['My brother finds a job he likes', ''], ['Bake one new thing every month', 'Nook'], ['Call my grandma every Sunday', ''],
    ['ขอให้ปีหน้าใจดีกับเรา', ''], ['Run my first 10K', 'Pond'], ['A puppy, someday soon', ''], ['Save enough for a trip to the sea', 'Earn'],
    ['ขอให้คนที่รักมีความสุข', 'Mook'], ['Finish the book I started', ''], ['Sleep before midnight', ''], ['Grow tomatoes on the balcony', 'June'],
    ['ขอให้ได้เจอเพื่อนเก่าบ่อยๆ', ''], ['Get braver at saying no', ''], ['Draw something every day', 'Pim'], ['Fewer worries, more naps', ''],
    ['Learn to cook my grandma\'s curry', 'Bank'], ['ขอให้หายป่วยไวๆ', ''], ['A year with less screen time', ''],
  ];
  const TAGS = ['kraft', 'snow', 'berry', 'pine', 'pink'];
  const KINDS = ['red', 'pink', 'gold', 'bow', 'bell', 'cane', 'berry', 'snow', 'bunny', 'wish'];
  function sampleItems() {
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const out = [];
    for (let i = 0; i < 96; i++) {
      const [wish, name] = SAMPLES[i % SAMPLES.length];
      out.push({ id: 1000 + i, kind: KINDS[Math.floor(r() * KINDS.length)], tag: TAGS[Math.floor(r() * TAGS.length)], a: r() * Math.PI * 2 - Math.PI, h: 0.06 + r() * 0.86, wish, name, sample: true });
    }
    return out;
  }
  let samples = null;
  const loadPreview = () => { try { return JSON.parse(localStorage.getItem(PREVIEW)) || {}; } catch { return {}; } };
  const savePreview = (v) => { try { localStorage.setItem(PREVIEW, JSON.stringify(v)); } catch { /* ignore */ } };
  function previewTree() {
    samples = samples || sampleItems();
    const p = loadPreview();
    // Hopes on your own wish are samples too: one more every few minutes after hanging it, up to 9
    const mine = p.mine ? { ...p.mine, id: 1, mine: true, hopes: Math.max(0, Math.min(9, Math.floor((Date.now() - (p.mine.v || Date.now())) / 180000))) } : null;
    const items = samples.filter((it) => !(p.reported || []).includes(it.id));
    return { tree: 'christmas-2026', count: items.length + (mine ? 1 : 0), items: mine ? [mine, ...items] : items, mine, hoped: p.hoped || [], preview: true };
  }

  const TREE = 'christmas-2026';
  window.TREEAPI = {
    TREE,
    live,
    async get() { return live() ? request('GET', `/api/tree/${TREE}`) : previewTree(); },
    async hang(d) {
      if (live()) return request('PUT', `/api/tree/${TREE}/mine`, d, { auth: true });
      savePreview({ ...loadPreview(), mine: { kind: d.kind, art: d.art || null, drawn: Boolean(d.art), tag: d.tag || 'kraft', v: Date.now(), a: d.a, h: d.h, wish: String(d.wish).trim().slice(0, 80), name: d.name || '' } });
      return previewTree();
    },
    // Drawings come separately, 100 at a time; each address names the versions so it can be cached.
    async art(items) {
      const out = {};
      if (!live()) return out;
      const need = items.filter((it) => it.drawn && !it.mine);
      for (let i = 0; i < need.length; i += 100) {
        const part = need.slice(i, i + 100);
        const v = part.reduce((m, it) => Math.max(m, it.v || 0), 0);
        try {
          const d = await request('GET', `/api/tree/${TREE}/art?ids=${part.map((it) => it.id).join(',')}&v=${v}`);
          Object.assign(out, d.art || {});
        } catch { /* the doodle stands in */ }
      }
      return out;
    },
    async remove() {
      if (live()) return request('DELETE', `/api/tree/${TREE}/mine`, null, { auth: true });
      const p = loadPreview(); delete p.mine; savePreview(p);
      return previewTree();
    },
    async report(id) {
      if (live()) return request('POST', `/api/tree/${TREE}/report/${id}`, null, { auth: true });
      const p = loadPreview(); p.reported = [...(p.reported || []), id]; savePreview(p);
      return { ok: true };
    },
    // "I hope it comes true": one per wish per account, never on your own
    async hope(id) {
      if (live()) return request('POST', `/api/tree/${TREE}/hope/${id}`, null, { auth: true });
      const p = loadPreview(); p.hoped = [...new Set([...(p.hoped || []), id])]; savePreview(p);
      return { ok: true };
    },
    admin: {
      list: (key) => (live() ? fetch(`${base()}/api/admin/reported`, { headers: { 'x-admin-key': key } }).then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Could not load the list.'); return d; }) : Promise.resolve({ items: [], preview: true })),
      set: (key, id, blocked) => fetch(`${base()}/api/admin/decorations/${id}`, { method: 'POST', headers: { 'x-admin-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ blocked }) }).then((r) => { if (!r.ok) throw new Error('Could not save that.'); }),
    },
  };
})();
