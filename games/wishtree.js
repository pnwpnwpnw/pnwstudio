// The big wish tree (#/play/wishtree): one shared Christmas tree. Everyone hangs one decoration with a
// wish on it, and anyone can tap a decoration to read its wish. Data comes from window.TREEAPI (api.js):
// the Worker in server/ when config.js has its address, otherwise a preview with sample wishes.
//
// Wishes show at once (pnw's choice): the Worker has a word filter, 3 reports hide a wish, and pnw can
// hide or show wishes on the review page (#/wishreview).

(() => {
  const H_MIN = 0.5;
  const H_MAX = 2.1;
  const toLocal = (h) => H_MIN + h * (H_MAX - H_MIN);
  const toShared = (h) => (h - H_MIN) / (H_MAX - H_MIN);
  const REFRESH = 30000;
  const FESTIVAL = 'christmas';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n).toLocaleString('en');

  const CSS = `
    .wt-sub { margin-top: 8px; font-size: 15px; line-height: 22px; color: var(--text-2); }
    .wt-count { font-weight: 600; color: var(--text); }
    .wt-game .xt-badge { z-index: 1; }
    .wt-zoom { z-index: 1; position: absolute; right: 10px; bottom: 10px; display: flex; flex-direction: column; gap: 6px; }
    .wt-zoom button { width: 44px; height: 44px; border: 0; border-radius: 12px; background: rgba(255, 255, 255, 0.92); color: var(--text); font-size: 22px; line-height: 1; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15); }
    .wt-list { position: absolute; inset: 0; overflow-y: auto; padding: 12px; display: grid; gap: 8px; align-content: start; background: #18204a; }
    .wt-list li { list-style: none; padding: 10px 12px; border-radius: 10px; background: #fbf3e4; font-size: 15px; line-height: 21px; color: var(--text); }
    .wt-list li small { display: block; color: var(--text-3); font-size: 12px; }
    .wt-quote { font-family: var(--serif); font-size: 22px; line-height: 1.35; color: var(--text); }
    .wt-field { display: flex; flex-direction: column; gap: 6px; }
    .wt-field input, .wt-field textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); font: inherit; font-size: 16px; color: var(--text); resize: none; }
    .wt-field input:focus, .wt-field textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
    .wt-err { color: #b3261e; font-size: 14px; line-height: 20px; }
    .wt-status { font-size: 13px; line-height: 19px; color: var(--text-3); }
    .wt-dialog .wt-quote { margin: 8px 0; }
    .wt-dialog .btn { margin-top: 12px; }
    .wt-review { margin: 16px 0 0; padding: 0; }
    .wt-review li { list-style: none; padding: 14px 0; border-top: 1px solid var(--line); }
    .wt-review small { display: block; margin-top: 4px; color: var(--text-2); font-size: 14px; line-height: 20px; }
    .wt-dialog .funnel-later { display: block; margin: 8px auto 0; min-height: 44px; }
    .xt-view[data-mode="list"] .xt-2d, .xt-view[data-mode="loading"] .xt-2d { display: none; }
    @media (max-width: 760px) {
      body.play-mode .wt-game .xt-stage { max-width: min(100%, 44dvh); }
      body.play-mode .wt-game .xt-stage[data-phase="make"] { max-width: min(100%, 36dvh); }
    }`;
  function injectCss() {
    if (document.getElementById('wt-css')) return;
    const st = document.createElement('style');
    st.id = 'wt-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // ---------- Dialog ----------
  let dialog = null;
  const onKey = (e) => { if (e.key === 'Escape') closeDialog(); };
  function closeDialog() { if (!dialog) return; dialog.remove(); dialog = null; document.removeEventListener('keydown', onKey); }
  window.addEventListener('hashchange', closeDialog);
  function openDialog(html, label, bind = () => {}) {
    closeDialog();
    dialog = document.createElement('div');
    dialog.className = 'modal';
    dialog.innerHTML = `<div class="modal-box xt-wish-box wt-dialog" role="dialog" aria-modal="true" aria-label="${label}">${html}</div>`;
    document.body.appendChild(dialog);
    dialog.addEventListener('click', (e) => { if (e.target === dialog) closeDialog(); });
    document.addEventListener('keydown', onKey);
    dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeDialog));
    bind(dialog.querySelector('.modal-box'));
  }

  function mount(root, { backHref, backLabel }) {
    const XT = window.XMASTREE;
    XT.injectCss();
    injectCss();
    const API = window.TREEAPI;
    const ORNS = XT.ORNS;
    const KINDS = ORNS.map((o) => o.id);
    const F = window.FUNNEL;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let data = null;      // { count, items, mine, preview }
    let mode = 'loading'; // loading | error | start | make | mine
    let view = null;      // the 3D tree, when it runs
    let flat = false;     // no 3D: wishes as a list
    const draft = { kind: 0, wish: '', name: window.ACCOUNT?.profile().name || '', a: null, h: null };
    let busy = false;
    let timer = 0;

    root.innerHTML = `
      <section class="game xt-game wt-game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>The big wish tree</h1>
          <p class="wt-sub"><span class="wt-count" data-count>…</span> Everyone hangs one decoration with a wish. Tap any decoration to read it.</p>
        </div>
        <div class="game-body">
          <div class="stage xt-stage" data-phase="loading">
            <div class="xt-view" data-mode="loading">
              <canvas class="xt-2d" width="10" height="10" aria-hidden="true"></canvas>
              <span class="xt-badge" data-badge>Loading the tree</span>
              <div class="wt-zoom" data-zoom hidden>
                <button type="button" data-z="1" aria-label="Zoom in">+</button>
                <button type="button" data-z="-1" aria-label="Zoom out">&minus;</button>
              </div>
            </div>
            <p class="stage-hint" aria-live="polite" data-hint></p>
          </div>
          <div>
            <div class="panel" data-panel="loading"><p class="panel-text">Loading the tree</p></div>
            <div class="panel" data-panel="error" hidden>
              <p class="panel-text" data-errtext></p>
              <button class="btn btn-primary btn-block" data-act="retry">Try again</button>
            </div>
            <div class="panel" data-panel="start" hidden>
              <span class="tool-label">Your decoration</span>
              <p class="panel-text">One decoration per person, with a wish everyone can read.</p>
              <button class="btn btn-primary btn-block" data-act="make">Hang a decoration</button>
            </div>
            <div class="panel" data-panel="make" hidden>
              <div class="xt-head"><span class="tool-label">Pick a decoration</span><span class="tool-label" data-kindname></span></div>
              <div class="xt-orns" role="group" aria-label="Decorations">
                ${ORNS.map((o, i) => `<button class="xt-pick" data-orn="${i}" aria-label="${o.label}" aria-pressed="false"><canvas width="88" height="88"></canvas></button>`).join('')}
              </div>
              <label class="wt-field"><span class="tool-label">Your wish</span>
                <textarea data-in="wish" rows="2" maxlength="${XT.MAX_WISH}" placeholder="What do you wish for next year?"></textarea></label>
              <label class="wt-field"><span class="tool-label">Name on it (optional)</span>
                <input data-in="name" maxlength="24" placeholder="Leave empty to stay anonymous" autocomplete="nickname" /></label>
              <p class="wt-err" data-err role="alert" hidden></p>
              <button class="btn btn-primary btn-block" data-act="hang">Hang it</button>
              <div class="tool-row">
                <button class="btn btn-secondary btn-sm" data-act="place">Place it for me</button>
                <button class="btn btn-secondary btn-sm" data-act="cancel">Cancel</button>
              </div>
            </div>
            <div class="panel" data-panel="mine" hidden>
              <span class="tool-label">Your decoration</span>
              <p class="wt-quote" data-minewish></p>
              <p class="wt-status" data-minestatus></p>
              <button class="btn btn-primary btn-block" data-act="invite">Invite friends to hang one</button>
              <button class="btn btn-secondary btn-block" data-act="find">Find mine on the tree</button>
              <div class="tool-row">
                <button class="btn btn-secondary btn-sm" data-act="edit">Change it</button>
                <button class="btn btn-secondary btn-sm" data-act="remove">Take it down</button>
              </div>
            </div>
            <a class="xt-link" href="#/play/xmastree" style="display:block;text-align:center">Decorate your own tree and see your next year</a>
          </div>
        </div>
      </section>`;

    const $ = (s) => root.querySelector(s);
    const viewEl = $('.xt-view');
    const stage = $('.xt-stage');
    const hint = $('[data-hint]');
    const badge = $('[data-badge]');
    const press = () => root.querySelectorAll('[data-orn]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.orn) === draft.kind)));

    // ---------- Showing the tree ----------
    const others = () => (data?.items || []).filter((it) => !it.mine);
    function draw() {
      if (!data) return;
      $('[data-count]').textContent = data.count ? `${fmt(data.count)} ${data.count === 1 ? 'wish' : 'wishes'} on the tree.` : 'No wishes yet. Yours can be the first.';
      if (view) {
        const mine = data.mine && mode !== 'make' ? { kind: data.mine.kind, a: data.mine.a, h: toLocal(data.mine.h) } : null;
        const pending = mode === 'make' && draft.a != null ? { kind: KINDS[draft.kind], a: draft.a, h: draft.h } : null;
        view.setShared(others().map((it) => ({ id: it.id, kind: it.kind, a: it.a, h: toLocal(it.h) })), { mine, pending, cols: ['#ffd98a', '#f7a8c6', '#9fd3c7', '#a9b4f5'] });
      } else if (flat) {
        let list = viewEl.querySelector('.wt-list');
        if (!list) { list = document.createElement('ul'); list.className = 'wt-list'; viewEl.appendChild(list); }
        const all = [...(data.mine ? [{ ...data.mine, mine: true }] : []), ...others()];
        list.innerHTML = all.map((it) => `<li>${esc(it.wish)}<small>${it.mine ? 'Your wish' : it.name ? `from ${esc(it.name)}` : 'from someone'}${it.sample ? ' · sample' : ''}</small></li>`).join('');
      }
      badge.hidden = !data.preview;
      badge.textContent = 'Preview with sample wishes';
    }

    function setMode(next) {
      mode = next;
      stage.dataset.phase = next;
      root.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== next; });
      if (next === 'make') {
        hint.textContent = view ? 'Tap the tree where it should hang. Drag to turn it, pinch or use + to zoom.' : 'Write your wish, then Hang it.';
        $('[data-kindname]').textContent = ORNS[draft.kind].label;
        $('[data-in="wish"]').value = draft.wish;
        $('[data-in="name"]').value = draft.name;
        $('[data-err]').hidden = true;
        press();
      } else if (next === 'mine') {
        const m = data.mine;
        $('[data-minewish]').textContent = m.wish;
        $('[data-minestatus]').textContent = m.hidden
          ? 'Hidden for now: people reported it, and it stays hidden until it has been checked. Change the wish to show it again.'
          : `${m.name ? `Signed ${m.name}` : 'Anonymous'}${data.preview ? ' · saved on this device until the shared tree goes live' : ''}`;
        hint.textContent = view ? 'Drag to turn the tree. Tap a decoration to read its wish.' : '';
      } else if (next === 'start') {
        hint.textContent = view ? 'Drag to turn the tree. Pinch or use + to look closer. Tap a decoration to read its wish.' : '';
      } else hint.textContent = '';
      draw();
    }

    async function refresh(first = false) {
      try {
        data = await API.get();
        if (first || mode === 'loading' || mode === 'error') setMode(data.mine ? 'mine' : 'start');
        else draw();
      } catch (e) {
        if (first || !data) { $('[data-errtext]').textContent = e.message; setMode('error'); }
      }
    }

    // ---------- Reading and reporting ----------
    function read(id) {
      if (id === 'pending') return;
      const it = id === 'mine' ? data.mine && { ...data.mine, mine: true } : (data.items || []).find((x) => x.id === id);
      if (!it) return;
      openDialog(`
        <h3>${it.mine ? 'Your wish' : it.name ? `A wish from ${esc(it.name)}` : 'A wish'}</h3>
        <p class="wt-quote">${esc(it.wish)}</p>
        ${it.sample ? '<p>Sample wish, until the shared tree goes live.</p>' : ''}
        ${!it.mine && !it.sample ? '<button type="button" class="xt-link" data-report>Report this wish</button>' : ''}
        <button type="button" class="funnel-later" data-close>Close</button>`, 'A wish', (box) => {
        box.querySelector('[data-report]')?.addEventListener('click', () => confirmReport(it));
      });
    }
    function confirmReport(it) {
      openDialog(`
        <h3>Report this wish?</h3>
        <p>Report it if it is unkind, rude or shares someone's private details. It is hidden once 3 people report it, until it has been checked.</p>
        <p class="wt-err" data-err hidden></p>
        <button type="button" class="btn btn-primary btn-block" data-yes>Report</button>
        <button type="button" class="funnel-later" data-close>Cancel</button>`, 'Report a wish', (box) => {
        box.querySelector('[data-yes]').addEventListener('click', async (e) => {
          e.currentTarget.disabled = true;
          try {
            await API.report(it.id);
            openDialog('<h3>Thanks for telling us</h3><p>We will take a look.</p><button type="button" class="funnel-later" data-close>Close</button>', 'Reported');
            refresh();
          } catch (err) {
            const p = box.querySelector('[data-err]'); p.textContent = err.message; p.hidden = false; e.currentTarget.disabled = false;
          }
        });
      });
    }

    // ---------- Hanging yours ----------
    function placeForMe() {
      // A spot on the side facing you, away from the others
      const front = view ? view.front() : 0;
      const taken = (data?.items || []).map((it) => [it.a, toLocal(it.h)]);
      let best = null;
      for (let i = 0; i < 40; i++) {
        const a = front + (Math.random() - 0.5) * 1.6;
        const h = 0.7 + Math.random() * 1.25;
        const gap = taken.reduce((m, [ta, th]) => Math.min(m, Math.hypot(Math.atan2(Math.sin(a - ta), Math.cos(a - ta)) * 0.6, h - th)), 9);
        if (!best || gap > best.gap) best = { a, h, gap };
      }
      draft.a = Math.atan2(Math.sin(best.a), Math.cos(best.a));
      draft.h = best.h;
      draw();
    }
    function tapTree(a, h) {
      if (mode !== 'make') return;
      if (a == null) { hint.textContent = 'Tap the green branches to hang it there'; return; }
      draft.a = a; draft.h = h;
      hint.textContent = 'There. Tap somewhere else to move it, or Hang it.';
      draw();
    }
    root.querySelectorAll('[data-orn]').forEach((b) => {
      const c = b.querySelector('canvas').getContext('2d');
      c.setTransform(1.9, 0, 0, 1.9, 0, 0);
      XT.drawOrn(c, Number(b.dataset.orn), 23, 24);
      b.addEventListener('click', () => { draft.kind = Number(b.dataset.orn); press(); $('[data-kindname]').textContent = ORNS[draft.kind].label; draw(); });
    });
    $('[data-in="wish"]').addEventListener('input', (e) => { draft.wish = e.target.value; });
    $('[data-in="name"]').addEventListener('input', (e) => { draft.name = e.target.value; });

    $('[data-act="make"]').addEventListener('click', () => { setMode('make'); if (draft.a == null) placeForMe(); });
    $('[data-act="edit"]').addEventListener('click', () => {
      const m = data.mine;
      Object.assign(draft, { kind: Math.max(0, KINDS.indexOf(m.kind)), wish: m.wish, name: m.name, a: m.a, h: toLocal(m.h) });
      setMode('make');
    });
    $('[data-act="cancel"]').addEventListener('click', () => setMode(data.mine ? 'mine' : 'start'));
    $('[data-act="place"]').addEventListener('click', () => { placeForMe(); hint.textContent = 'Placed on the side facing you. Tap the tree to move it.'; });
    $('[data-act="hang"]').addEventListener('click', async (e) => {
      if (busy) return;
      const err = $('[data-err]');
      const wish = draft.wish.replace(/\s+/g, ' ').trim();
      if (!wish) { err.textContent = 'Write a wish first.'; err.hidden = false; $('[data-in="wish"]').focus(); return; }
      if (draft.a == null) placeForMe();
      busy = true;
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = 'Hanging it';
      const first = !data.mine;
      try {
        data = await API.hang({ kind: KINDS[draft.kind], a: Math.round(draft.a * 1000) / 1000, h: Math.round(toShared(draft.h) * 1000) / 1000, wish, name: draft.name.trim() });
        setMode('mine');
        if (view && data.mine) view.focus(data.mine.a, toLocal(data.mine.h));
        if (first) {
          F?.offer(FESTIVAL, {
            game: 'wishtree',
            body: 'A Christmas gift for hanging a wish.',
            share: inviteInfo(),
            delay: 1600,
          });
        }
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
      } finally {
        busy = false; btn.disabled = false; btn.textContent = 'Hang it';
      }
    });
    $('[data-act="remove"]').addEventListener('click', () => {
      openDialog(`
        <h3>Take your decoration down?</h3>
        <p>Your wish comes off the tree. You can hang a new one any time.</p>
        <button type="button" class="btn btn-primary btn-block" data-yes>Take it down</button>
        <button type="button" class="funnel-later" data-close>Keep it</button>`, 'Take it down', (box) => {
        box.querySelector('[data-yes]').addEventListener('click', async () => {
          closeDialog();
          try { data = await API.remove(); draft.a = null; draft.wish = ''; setMode('start'); } catch (ex) { hint.textContent = ex.message; }
        });
      });
    });
    $('[data-act="find"]').addEventListener('click', () => {
      if (view && data.mine) { view.focus(data.mine.a, toLocal(data.mine.h)); hint.textContent = 'Yours is the one with the pink glow.'; }
    });
    const inviteInfo = () => ({
      url: F ? F.shareUrl('#/play/wishtree', FESTIVAL) : `${location.href.split('#')[0]}#/play/wishtree`,
      title: 'The big wish tree',
      text: 'I hung a wish on the big Christmas tree. Hang yours next to mine.',
    });
    $('[data-act="invite"]').addEventListener('click', (e) => F?.share(FESTIVAL, inviteInfo(), e.currentTarget, 'wishtree'));
    $('[data-act="retry"]').addEventListener('click', () => { setMode('loading'); refresh(true); });
    root.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => view?.zoom(Number(b.dataset.z))));

    // ---------- 3D, or the list for phones that can't ----------
    function start3D() {
      const weak = navigator.deviceMemory < 2 || navigator.hardwareConcurrency < 4 || navigator.connection?.saveData;
      const test = document.createElement('canvas');
      const webgl = !!(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
      const useList = () => { flat = true; viewEl.dataset.mode = 'list'; draw(); };
      if (weak || !webgl || /[?&]flat\b/.test(location.search)) { useList(); return; }
      import(new URL('3d/tree.min.js?v=5', document.baseURI).href)
        .then((m) => {
          if (!viewEl.isConnected) return;
          view = m.mount(viewEl, { kinds: KINDS, shared: true, reduce, onTapTree: tapTree, onTapOrn: read });
          viewEl.dataset.mode = '3d';
          $('[data-zoom]').hidden = false;
          setMode(mode);
        })
        .catch((e) => { console.warn('wish tree 3D failed', e); useList(); });
    }

    F?.track('start', FESTIVAL, { game: 'wishtree' });
    start3D();
    refresh(true);
    timer = setInterval(() => {
      if (!root.isConnected || !$('.wt-game')) { clearInterval(timer); return; }
      if (!document.hidden && mode !== 'make' && !busy) refresh();
    }, REFRESH);
  }

  // ---------- Review page for reported wishes (#/wishreview), for pnw ----------
  function review(root) {
    injectCss();
    const KEY = 'pnw.review.key';
    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <h1>Wish review</h1>
          <p class="wt-sub">Wishes people reported. A wish hides itself at 3 reports. Hide keeps it hidden even if it is edited. Show puts it back and clears its reports.</p>
        </div>
        <div class="panel" style="max-width:640px;margin-top:20px">
          <form class="wt-field" data-keyform>
            <span class="tool-label">Review key</span>
            <input type="password" name="k" autocomplete="off" placeholder="The ADMIN_KEY secret on the Worker" />
            <button class="btn btn-primary btn-sm">Load</button>
          </form>
          <p class="wt-err" data-err hidden></p>
          <ul class="wt-review" data-list></ul>
        </div>
      </section>`;
    const list = root.querySelector('[data-list]');
    const err = root.querySelector('[data-err]');
    let key = sessionStorage.getItem(KEY) || '';
    async function load() {
      err.hidden = true;
      if (!window.TREEAPI.live()) { err.textContent = 'There is no server address in config.js yet, so there is nothing to review.'; err.hidden = false; return; }
      try {
        const d = await window.TREEAPI.admin.list(key);
        sessionStorage.setItem(KEY, key);
        list.innerHTML = d.items.length ? d.items.map((it) => `
          <li><span class="wt-quote" style="font-size:18px">${esc(it.wish)}</span>
            <small>${it.name ? `Signed ${esc(it.name)} · ` : ''}${it.reports} report${it.reports === 1 ? '' : 's'} · ${it.blocked ? 'Hidden by you' : it.reports >= d.hideAt ? 'Hidden by reports' : 'Showing'}</small>
            <div class="tool-row" style="margin-top:8px">
              <button class="btn btn-secondary btn-sm" data-set="${it.id}" data-b="1">Hide</button>
              <button class="btn btn-secondary btn-sm" data-set="${it.id}" data-b="0">Show</button>
            </div></li>`).join('') : '<li>Nothing reported. All clear.</li>';
        list.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', async () => {
          try { await window.TREEAPI.admin.set(key, b.dataset.set, b.dataset.b === '1'); load(); } catch (e) { err.textContent = e.message; err.hidden = false; }
        }));
      } catch (e) { err.textContent = e.message; err.hidden = false; }
    }
    root.querySelector('[data-keyform]').addEventListener('submit', (e) => { e.preventDefault(); key = new FormData(e.target).get('k'); load(); });
    if (key) load();
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    wishtree: { title: 'The big wish tree', back: { href: '#/festive/christmas', label: 'Festive activities' }, mount },
  });
  window.VIEWS = Object.assign(window.VIEWS || {}, {
    wishreview: { title: 'Wish review', mount: review },
  });
})();
