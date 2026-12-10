// Festival funnel: a seasonal game shared by link -> play with no gate -> finish ->
// "You earned 50 berries, sign up to claim" -> your burrow and 3D room.
//
//   FUNNEL.offer(festival, opts)   after a festival game ends: count "finish" and show the claim popup
//                                  (only once per festival per device)
//   FUNNEL.claimed(festival)       true once this device has claimed that festival's berries
//   FUNNEL.shareUrl(hashPath, festival)  a link for sharing; it tags the visit so arrivals are counted
//   FUNNEL.share(festival, { url, text, title }, btn)  share sheet on phones, copy link elsewhere
//   FUNNEL.track(step, festival, extra)  count a funnel step (see STEPS)
//   FUNNEL.stats()                 { festival: { step: count } } counted in this browser
//   FUNNEL.signUp({ name })        THE HOOK: today it names the local guest profile. When real
//                                  accounts ship (docs/DATABASE_PLAN.md: Cloudflare D1, an invisible
//                                  account first, then Google or email), replace this one function
//                                  with the Worker call. Everything else stays the same.
//   FUNNEL.onTrack(fn)             placeholder analytics hook: fn({ step, festival, t, ...extra })
//                                  runs for every step. No third-party tracking is loaded.
//
// Data lives in localStorage under pnw.* so the save code carries it to other devices.

(() => {
  const REWARD = 50;
  const KEY = 'pnw.funnel.v1';      // { claimed: { christmas: t }, counts: { christmas: { arrive: 3 } }, signedUp: t }
  const SEEN = 'pnw.funnel.arrived'; // sessionStorage: one "arrive" per visit
  const STEPS = ['arrive', 'start', 'finish', 'popup', 'signup', 'claim', 'share', 'room'];

  const FESTIVALS = {
    christmas: { label: 'Christmas', gift: 'Christmas gift' },
    newyear: { label: 'New Year', gift: 'New Year gift' },
    songkran: { label: 'Songkran', gift: 'Songkran gift' },
    loykrathong: { label: 'Loy Krathong', gift: 'Loy Krathong gift' },
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') return { claimed: {}, counts: {}, ...s }; } catch { /* new */ }
    return { claimed: {}, counts: {} };
  }
  let state = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ } };

  const hooks = new Set();
  function track(step, festival = 'none', extra = {}) {
    state = load();
    const c = (state.counts[festival] = state.counts[festival] || {});
    c[step] = (c[step] || 0) + 1;
    save();
    const ev = { step, festival, t: Date.now(), ...extra };
    hooks.forEach((fn) => { try { fn(ev); } catch { /* a broken hook must not break the game */ } });
  }

  const name = () => window.ACCOUNT?.profile().name || '';
  const signedUp = () => Boolean(load().signedUp || name());
  const claimed = (festival) => Boolean(load().claimed[festival]);

  // ---- The sign-up hook. Swap the body for the real call later. ----
  async function signUp({ name: n }) {
    n = String(n || '').trim().slice(0, 40);
    if (!n) return { ok: false, error: 'Add a name so your burrow knows you.' };
    window.ACCOUNT?.setName(n);
    state = load();
    state.signedUp = state.signedUp || Date.now();
    save();
    return { ok: true, name: n };
  }

  function claim(festival) {
    state = load();
    if (state.claimed[festival]) return 0;
    state.claimed[festival] = Date.now();
    save();
    const f = FESTIVALS[festival];
    return window.WALLET ? window.WALLET.earn(REWARD, f ? f.gift : 'Festival gift') : REWARD;
  }

  // Shared links look like  <site>/?s=christmas#/play/xmastree/<code>
  // The ?s= tag counts the visit as an arrival from a share, then is removed from the address bar.
  function shareUrl(hashPath, festival) {
    return `${location.origin}${location.pathname}?s=${encodeURIComponent(festival)}${hashPath}`;
  }
  (function countArrival() {
    const p = new URLSearchParams(location.search);
    const f = p.get('s');
    if (!f) return;
    let first = true;
    try { first = !sessionStorage.getItem(SEEN); sessionStorage.setItem(SEEN, '1'); } catch { /* ignore */ }
    if (first) track('arrive', FESTIVALS[f] ? f : 'other', { path: location.hash.split('/').slice(0, 3).join('/') });
    p.delete('s');
    const q = p.toString();
    history.replaceState(null, '', `${location.pathname}${q ? `?${q}` : ''}${location.hash}`);
  })();

  // ---------- The popup ----------
  let box = null;
  function close() {
    if (!box) return;
    box.remove();
    box = null;
    document.removeEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  window.addEventListener('hashchange', close);

  // opts: { game, share: { url, text, title }, delay, headline, body, name (prefills the sign-up field) }
  function offer(festival, opts = {}) {
    track('finish', festival, { game: opts.game });
    if (claimed(festival)) return false;
    setTimeout(() => open(festival, opts), opts.delay ?? 900);
    return true;
  }

  function open(festival, opts = {}) {
    close();
    const f = FESTIVALS[festival] || { label: 'Festival', gift: 'festival gift' };
    track('popup', festival, { game: opts.game });
    box = document.createElement('div');
    box.className = 'modal funnel';
    box.innerHTML = '<div class="modal-box funnel-box" role="dialog" aria-modal="true" aria-labelledby="funnel-title"></div>';
    document.body.appendChild(box);
    document.addEventListener('keydown', onKey);
    box.addEventListener('click', (e) => { if (e.target === box) close(); });
    const inner = box.querySelector('.funnel-box');
    const ICON = window.WALLET?.ICON || '';

    const paintOffer = (err = '') => {
      const known = name();
      inner.innerHTML = `
        <div class="funnel-berries">${ICON}<span>+${REWARD}</span></div>
        <h3 id="funnel-title">${esc(opts.headline || `You earned ${REWARD} berries`)}</h3>
        <p>${esc(opts.body || `A ${f.gift} for finishing.`)} ${known ? 'Claim them for your burrow' : 'Sign up to claim them'} and spend them on your own 3D room.</p>
        <form class="funnel-form" data-form novalidate>
          ${known ? '' : `
            <label for="funnel-name">Your name</label>
            <input id="funnel-name" name="name" maxlength="40" autocomplete="nickname" placeholder="What should we call you?" value="${esc(opts.name || '')}" />`}
          ${err ? `<p class="funnel-err" role="alert">${esc(err)}</p>` : ''}
          <button class="btn btn-primary btn-block">${known ? `Claim ${REWARD} berries` : `Sign up and claim ${REWARD} berries`}</button>
        </form>
        <p class="funnel-small">${known ? `Saved as ${esc(known)} on this device.` : 'Free. No email or password yet: your burrow is saved on this device.'}</p>
        <button type="button" class="funnel-later" data-later>Not now</button>`;
      inner.querySelector('[data-later]').addEventListener('click', close);
      inner.querySelector('[data-form]').addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = e.target.querySelector('button');
        btn.disabled = true;
        if (!known) {
          const res = await signUp({ name: new FormData(e.target).get('name') });
          if (!res.ok) { paintOffer(res.error); return; }
          track('signup', festival, { game: opts.game });
        }
        claim(festival);
        track('claim', festival, { game: opts.game });
        paintDone();
      });
      (inner.querySelector('#funnel-name') || inner.querySelector('.btn'))?.focus({ preventScroll: true });
    };

    const paintDone = () => {
      const bal = window.WALLET ? window.WALLET.balance() : REWARD;
      inner.innerHTML = `
        <div class="funnel-berries">${ICON}<span>${bal}</span></div>
        <h3 id="funnel-title">Welcome to your burrow${name() ? `, ${esc(name())}` : ''}</h3>
        <p>${REWARD} berries are in your wallet. Your room starts empty, so pick your first decorations with them.</p>
        <a class="btn btn-primary btn-block" href="#/room" data-room>Go to my room</a>
        ${opts.share ? '<button type="button" class="btn btn-secondary btn-block" data-share>Send to a friend</button>' : ''}
        <button type="button" class="funnel-later" data-later>Keep playing</button>`;
      inner.querySelector('[data-room]').addEventListener('click', () => { track('room', festival, { game: opts.game }); close(); });
      inner.querySelector('[data-later]').addEventListener('click', close);
      inner.querySelector('[data-share]')?.addEventListener('click', (e) => share(festival, opts.share, e.currentTarget, opts.game));
      inner.querySelector('[data-room]').focus({ preventScroll: true });
    };

    paintOffer();
  }

  async function share(festival, s, btn, game) {
    track('share', festival, { game });
    const touch = matchMedia('(pointer: coarse)').matches;
    if (touch && navigator.share) {
      try { await navigator.share({ title: s.title, text: s.text, url: s.url }); return true; } catch { return false; }
    }
    try {
      await navigator.clipboard.writeText(`${s.text} ${s.url}`);
      if (btn) { const old = btn.textContent; btn.textContent = 'Link copied'; setTimeout(() => { btn.textContent = old; }, 1600); }
    } catch { prompt('Copy this link', s.url); }
    return true;
  }

  window.FUNNEL = {
    REWARD,
    STEPS,
    FESTIVALS,
    offer,
    open,
    claimed,
    share,
    shareUrl,
    track,
    signUp,
    signedUp,
    stats: () => load().counts,
    onTrack(fn) { hooks.add(fn); return () => hooks.delete(fn); },
  };
})();
