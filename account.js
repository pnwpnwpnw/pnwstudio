// Profile menu in the top right: your name, a bunny avatar colour, berries, links, and a save code.
// There is no login (pnw's call, Dec 2026). Everything stays in this browser's localStorage under
// keys that start with "pnw.". The save code is those keys packed into one string, so you can carry
// your progress to another device or browser by pasting it there.
//
//   ACCOUNT.profile()            { name, color }
//   ACCOUNT.setName(s)  ACCOUNT.setColor(id)
//   ACCOUNT.saveCode()           Promise<string>, every pnw.* key packed
//   ACCOUNT.readCode(code)       Promise<{ data, berries } | null>
//   ACCOUNT.useCode(data)        replace this browser's progress with data, then reload
//   ACCOUNT.avatar(color, px)    SVG markup of the bunny avatar
//   ACCOUNT.onChange(fn)
//
// If real accounts come later, snapshot()/restore() are the two calls a sync service needs.

(() => {
  const NAME_KEY = 'pnw.name';
  const PROFILE_KEY = 'pnw.profile.v1';
  const PREFIX = 'pnw.';
  const CODE_TAG = 'PNW1';
  const COLORS = {
    pink: '#f4a6c0',
    lilac: '#c9b8e8',
    sky: '#a9cbe8',
    mint: '#b5dcc0',
    butter: '#f3d98b',
    peach: '#f5bfa0',
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

  const listeners = new Set();
  const changed = () => listeners.forEach((fn) => fn());

  function profile() {
    let p = {};
    try { p = JSON.parse(get(PROFILE_KEY)) || {}; } catch { /* default */ }
    return { name: (get(NAME_KEY) || '').slice(0, 40), color: COLORS[p.color] ? p.color : 'pink' };
  }

  function avatar(color = 'pink', px = 32) {
    const c = COLORS[color] || COLORS.pink;
    return `<svg class="avatar" width="${px}" height="${px}" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="20" fill="#fbf4f0"/>
      <rect x="11" y="4" width="7" height="17" rx="3.5" fill="${c}"/>
      <rect x="22" y="4" width="7" height="17" rx="3.5" fill="${c}"/>
      <ellipse cx="20" cy="25" rx="11" ry="9.5" fill="${c}"/>
      <circle cx="16" cy="24" r="1.4" fill="#221d33"/>
      <circle cx="24" cy="24" r="1.4" fill="#221d33"/>
      <ellipse cx="20" cy="27.5" rx="1.6" ry="1.1" fill="#c2386f"/>
    </svg>`;
  }

  // ---------- Save code ----------
  function snapshot() {
    const data = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PREFIX)) data[k] = localStorage.getItem(k);
      }
    } catch { /* nothing to pack */ }
    return data;
  }
  function restore(data) {
    try {
      Object.keys(snapshot()).forEach((k) => localStorage.removeItem(k));
      Object.entries(data).forEach(([k, v]) => { if (k.startsWith(PREFIX) && typeof v === 'string') localStorage.setItem(k, v); });
    } catch { return false; }
    return true;
  }

  const b64 = {
    enc: (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  };
  const canZip = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  const pipe = (bytes, stream) => new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then((b) => new Uint8Array(b));

  async function saveCode() {
    const json = new TextEncoder().encode(JSON.stringify(snapshot()));
    // "z" = deflated, "j" = plain JSON (older browsers)
    if (canZip) return `${CODE_TAG}z${b64.enc(await pipe(json, new CompressionStream('deflate-raw')))}`;
    return `${CODE_TAG}j${b64.enc(json)}`;
  }
  async function readCode(code) {
    try {
      code = String(code).replace(/\s+/g, '');
      if (!code.startsWith(CODE_TAG)) return null;
      const kind = code[CODE_TAG.length];
      let bytes = b64.dec(code.slice(CODE_TAG.length + 1));
      if (kind === 'z') {
        if (!canZip) return null;
        bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
      } else if (kind !== 'j') return null;
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (!data || typeof data !== 'object') return null;
      const keys = Object.keys(data).filter((k) => k.startsWith(PREFIX) && typeof data[k] === 'string');
      if (!keys.length) return null;
      const clean = Object.fromEntries(keys.map((k) => [k, data[k]]));
      let berries = null;
      try { berries = JSON.parse(clean['pnw.wallet.v1']).berries; } catch { /* no wallet in the code */ }
      let name = '';
      if (clean[NAME_KEY]) name = clean[NAME_KEY].slice(0, 40);
      return { data: clean, berries: typeof berries === 'number' ? berries : null, name };
    } catch { return null; }
  }
  function useCode(data) {
    if (!restore(data)) return false;
    location.reload();
    return true;
  }

  const ACCOUNT = {
    COLORS,
    profile,
    avatar,
    snapshot,
    restore,
    saveCode,
    readCode,
    useCode,
    setName(s) {
      s = String(s || '').trim().slice(0, 40);
      if (s) set(NAME_KEY, s); else { try { localStorage.removeItem(NAME_KEY); } catch { /* ignore */ } }
      changed();
    },
    setColor(id) {
      if (!COLORS[id]) return;
      set(PROFILE_KEY, JSON.stringify({ color: id }));
      changed();
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  window.ACCOUNT = ACCOUNT;

  window.addEventListener('storage', (e) => { if (e.key === NAME_KEY || e.key === PROFILE_KEY) changed(); });

  // ---------- Top bar button and menu ----------
  const btn = document.getElementById('account-btn');
  const menu = document.getElementById('account-menu');
  if (!btn || !menu) return;

  let panel = ''; // '', 'copy', 'paste'
  let code = '';
  let pending = null; // a read save code waiting for "Replace"
  let note = '';

  function paintButton() {
    const p = profile();
    btn.innerHTML = `${avatar(p.color, 32)}<span class="account-btn-name">${p.name ? esc(p.name) : 'Guest'}</span>`;
    btn.setAttribute('aria-label', `Your profile${p.name ? `, ${p.name}` : ''}`);
  }

  function render() {
    const p = profile();
    const W = window.WALLET;
    const bal = W ? W.balance() : 0;
    const box = W ? Object.values(W.box()).reduce((a, n) => a + n, 0) : 0;
    menu.innerHTML = `
      <div class="acct-head">
        ${avatar(p.color, 48)}
        <div>
          <strong>${p.name ? esc(p.name) : 'Guest'}</strong>
          <span>Saved in this browser</span>
        </div>
      </div>

      <form class="acct-name" data-name>
        <label for="acct-name-input">Name</label>
        <div>
          <input id="acct-name-input" name="name" maxlength="40" value="${esc(p.name)}" placeholder="Your name" autocomplete="nickname" />
          <button class="btn btn-secondary btn-sm">Save</button>
        </div>
      </form>

      <div class="acct-colors" role="radiogroup" aria-label="Bunny colour">
        ${Object.keys(COLORS).map((id) => `
          <button type="button" role="radio" aria-checked="${id === p.color}" aria-label="${id}" data-color="${id}" style="--c:${COLORS[id]}"></button>`).join('')}
      </div>

      <nav class="acct-links" aria-label="Your things">
        <a href="#/mystudio"><span class="acct-berries">${W ? W.ICON : ''}<strong>${bal}</strong> ${bal === 1 ? 'berry' : 'berries'}</span><span class="muted">My burrow</span></a>
        <a href="#/berries"><span>Get berries</span></a>
        <a href="#/shop"><span>Gift box</span><span class="muted">${box ? `${box} ${box === 1 ? 'gift' : 'gifts'}` : 'Empty'}</span></a>
        <a href="#/games"><span>Mini games</span></a>
        <a href="#/about"><span>About Berry Burrow</span><span class="muted">Contact, privacy</span></a>
      </nav>

      <div class="acct-move">
        <h3>Move to another device</h3>
        <p>There are no accounts. Copy your save code here, then paste it on the other device.</p>
        ${panel === 'copy' ? `
          <textarea readonly rows="3" aria-label="Your save code" data-code>${esc(code)}</textarea>
          <div class="acct-row">
            <button type="button" class="btn btn-primary btn-sm" data-act="copy">Copy code</button>
            <button type="button" class="btn btn-secondary btn-sm" data-act="close">Done</button>
          </div>`
        : panel === 'paste' ? (pending ? `
          <p class="acct-confirm">This code has ${pending.name ? `${esc(pending.name)}'s progress` : 'saved progress'}${pending.berries !== null ? ` with ${pending.berries} berries` : ''}. It will replace everything in this browser.</p>
          <div class="acct-row">
            <button type="button" class="btn btn-primary btn-sm" data-act="replace">Replace</button>
            <button type="button" class="btn btn-secondary btn-sm" data-act="close">Cancel</button>
          </div>` : `
          <textarea rows="3" placeholder="Paste a save code" aria-label="Paste a save code" data-paste></textarea>
          <div class="acct-row">
            <button type="button" class="btn btn-primary btn-sm" data-act="read">Load code</button>
            <button type="button" class="btn btn-secondary btn-sm" data-act="close">Cancel</button>
          </div>`)
        : `
          <div class="acct-row">
            <button type="button" class="btn btn-secondary btn-sm" data-act="show">Get save code</button>
            <button type="button" class="btn btn-secondary btn-sm" data-act="paste">Use a code</button>
          </div>`}
        ${note ? `<p class="acct-note" role="status">${esc(note)}</p>` : ''}
      </div>
    `;
  }

  function isOpen() { return !menu.hidden; }
  function open() {
    document.getElementById('nav-links')?.classList.remove('open');
    document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'false');
    panel = ''; pending = null; note = '';
    render();
    menu.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  }
  function close() {
    if (!isOpen()) return;
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }
  ACCOUNT.closeMenu = close;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isOpen()) close(); else open();
  });
  // Clicks inside the menu re-render it, so the clicked node may be gone by the time the click
  // reaches the document: stop it at the menu instead of checking contains().
  menu.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => { if (isOpen()) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { close(); btn.focus(); }
  });
  document.getElementById('menu-btn')?.addEventListener('click', close);
  window.addEventListener('hashchange', close);

  menu.addEventListener('submit', (e) => {
    e.preventDefault();
    ACCOUNT.setName(new FormData(e.target).get('name'));
    note = 'Name saved.';
    render();
  });

  menu.addEventListener('click', async (e) => {
    const sw = e.target.closest('[data-color]');
    if (sw) { ACCOUNT.setColor(sw.dataset.color); render(); menu.querySelector(`[data-color="${sw.dataset.color}"]`)?.focus(); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    note = '';
    if (act === 'show') {
      code = await saveCode();
      panel = 'copy';
      render();
      menu.querySelector('[data-code]')?.select();
    } else if (act === 'copy') {
      const ta = menu.querySelector('[data-code]');
      try { await navigator.clipboard.writeText(code); note = 'Copied. Paste it under "Use a code" on the other device.'; }
      catch { ta?.select(); note = 'Select the code and copy it.'; }
      render();
    } else if (act === 'paste') {
      panel = 'paste'; pending = null;
      render();
      menu.querySelector('[data-paste]')?.focus();
    } else if (act === 'read') {
      const text = menu.querySelector('[data-paste]')?.value || '';
      pending = await readCode(text);
      if (!pending) note = 'That code did not work. Check that you copied all of it.';
      render();
    } else if (act === 'replace' && pending) {
      if (!useCode(pending.data)) { note = 'This browser would not save it. Private browsing can block saving.'; render(); }
    } else if (act === 'close') {
      panel = ''; pending = null;
      render();
    }
  });

  ACCOUNT.onChange(() => { paintButton(); if (isOpen() && !panel) render(); });
  window.WALLET?.onChange(() => { if (isOpen() && !panel) render(); });
  paintButton();
})();
