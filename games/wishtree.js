// The big wish tree (#/play/wishtree): one shared Christmas tree for everyone.
//
// Flow (pnw, Dec 12): you don't see the tree first. You make your decoration in three steps:
//   1. draw on a bauble, 2. pick a tag, 3. write your wish on the tag,
// then Hang it, and the tree appears with yours glowing on it. After that you can look round the tree
// and tap anyone's decoration to read the wish on its tag. People who already hung one go straight to
// the tree.
//
// Data comes from window.TREEAPI (api.js): the Worker in server/ when config.js has its address,
// otherwise a preview with sample wishes. Wishes show at once (pnw's choice): the Worker has a word
// filter, 3 reports hide a wish, and pnw can hide or show wishes on the review page (#/wishreview).

(() => {
  const H_MIN = 0.5;
  const H_MAX = 2.1;
  const toLocal = (h) => H_MIN + h * (H_MAX - H_MIN);
  const REFRESH = 30000;
  const FESTIVAL = 'christmas';
  const ART_PX = 96;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n).toLocaleString('en');

  // ---------- Bauble and tag drawing (2D) ----------
  const BASES = [['#c8323f', 'Berry red'], ['#f2a9bf', 'Pink'], ['#e8b94a', 'Gold'], ['#2f5d45', 'Pine green'], ['#36457a', 'Night blue'], ['#fbf3e4', 'Snow white'], ['#8fc1d9', 'Ice blue'], ['#b06ab3', 'Plum']];
  const INKS = [['#ffffff', 'White'], ['#2b2b38', 'Black'], ['#c8323f', 'Red'], ['#e8b94a', 'Gold'], ['#2f5d45', 'Green'], ['#f2a9bf', 'Pink'], ['#4f7bd9', 'Blue'], ['#8a5a3a', 'Brown']];
  const SIZES = [['thin', 0.022], ['medium', 0.045], ['thick', 0.085]];
  const TAGS = [
    { id: 'kraft', label: 'Kraft paper', bg: '#c9a274', ink: '#3b2a1a', line: 'rgba(59,42,26,0.18)', hint: 'rgba(59,42,26,0.5)' },
    { id: 'snow', label: 'Snow white', bg: '#f4f1ea', ink: '#2b2b38', line: 'rgba(43,43,56,0.12)', hint: 'rgba(43,43,56,0.45)' },
    { id: 'berry', label: 'Berry red', bg: '#b8323f', ink: '#ffffff', line: 'rgba(255,255,255,0.2)', hint: 'rgba(255,255,255,0.6)' },
    { id: 'pine', label: 'Pine green', bg: '#2f5d45', ink: '#f4f1ea', line: 'rgba(244,241,234,0.18)', hint: 'rgba(244,241,234,0.6)' },
    { id: 'pink', label: 'Sugar pink', bg: '#f2a9bf', ink: '#5a2236', line: 'rgba(90,34,54,0.16)', hint: 'rgba(90,34,54,0.5)' },
  ];
  const tagOf = (id) => TAGS.find((t) => t.id === id) || TAGS[0];

  // A drawing: a base colour, an optional picture underneath (the old drawing, when changing it) and
  // strokes in 0..1 units, all clipped to a circle
  function paintBauble(c, size, d, { shine = true } = {}) {
    const R = size / 2;
    c.save();
    c.clearRect(0, 0, size, size);
    c.beginPath(); c.arc(R, R, R - 0.5, 0, Math.PI * 2); c.clip();
    c.fillStyle = d.base; c.fillRect(0, 0, size, size);
    if (d.underlay) c.drawImage(d.underlay, 0, 0, size, size);
    c.lineCap = 'round'; c.lineJoin = 'round';
    d.strokes.forEach((s) => {
      c.strokeStyle = s.col; c.fillStyle = s.col; c.lineWidth = s.w * size;
      if (s.pts.length === 1) { c.beginPath(); c.arc(s.pts[0][0] * size, s.pts[0][1] * size, (s.w * size) / 2, 0, Math.PI * 2); c.fill(); return; }
      c.beginPath();
      s.pts.forEach(([x, y], i) => (i ? c.lineTo(x * size, y * size) : c.moveTo(x * size, y * size)));
      c.stroke();
    });
    if (shine) {
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.beginPath(); c.ellipse(R * 0.62, R * 0.55, R * 0.3, R * 0.15, -0.6, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  // A bauble on the page: gold cap and loop above the drawing (or a picture, or a pattern)
  function drawBaubleScene(c, w, h, src) {
    c.clearRect(0, 0, w, h);
    const size = Math.min(w, h) * 0.78;
    const x = (w - size) / 2, y = h - size - h * 0.04;
    c.strokeStyle = '#d9b04f'; c.lineWidth = Math.max(2, size * 0.025);
    c.beginPath(); c.arc(w / 2, y - size * 0.1, size * 0.05, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#d9b04f';
    c.beginPath(); c.roundRect(w / 2 - size * 0.1, y - size * 0.07, size * 0.2, size * 0.1, 3); c.fill();
    c.save(); c.translate(x, y);
    if (typeof src === 'function') src(c, size);
    else if (src) { c.beginPath(); c.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); c.clip(); c.drawImage(src, 0, 0, size, size); }
    c.restore();
  }

  function wrap(c, text, maxW) {
    const words = String(text).split(/(\s+)/);
    const lines = [];
    let line = '';
    const push = (piece) => {
      if (c.measureText(line + piece).width <= maxW || !line) { line += piece; return; }
      lines.push(line.trim()); line = piece.trimStart();
    };
    words.forEach((w) => {
      if (c.measureText(w).width > maxW) [...w].forEach(push); // Thai has no spaces: break by character
      else push(w);
    });
    if (line.trim()) lines.push(line.trim());
    return lines;
  }

  // A wish tag with its wish written on it
  function drawTag(c, w, h, tagId, text, name, { placeholder = '' } = {}) {
    const t = tagOf(tagId);
    c.clearRect(0, 0, w, h);
    const m = w * 0.06, n = w * 0.16;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.18)'; c.shadowBlur = 8; c.shadowOffsetY = 3;
    c.fillStyle = t.bg;
    c.beginPath();
    c.moveTo(m + n, m); c.lineTo(w - m - n, m); c.lineTo(w - m, m + n); c.lineTo(w - m, h - m); c.lineTo(m, h - m); c.lineTo(m, m + n); c.closePath();
    c.fill();
    c.restore();
    // hole with a ring, and the thread
    c.fillStyle = t.line; c.beginPath(); c.arc(w / 2, m + n * 0.75, w * 0.055, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fbf7f0'; c.beginPath(); c.arc(w / 2, m + n * 0.75, w * 0.03, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#b8323f'; c.lineWidth = Math.max(1.5, w * 0.012);
    c.beginPath(); c.moveTo(w / 2, m + n * 0.75); c.quadraticCurveTo(w * 0.42, m * 0.2, w * 0.3, 0); c.stroke();
    // ruled lines and the wish
    const top = m + n * 1.5, bottom = h - m - (name ? h * 0.12 : h * 0.06);
    const fs = Math.round(w * 0.085);
    const lh = fs * 1.35;
    c.strokeStyle = t.line; c.lineWidth = 1;
    for (let y = top + lh; y < bottom + 2; y += lh) { c.beginPath(); c.moveTo(m + w * 0.08, y); c.lineTo(w - m - w * 0.08, y); c.stroke(); }
    c.font = `${fs}px Montserrat, "Noto Sans Thai", system-ui, sans-serif`;
    c.textBaseline = 'alphabetic';
    c.fillStyle = text ? t.ink : t.hint;
    const lines = wrap(c, text || placeholder, w - 2 * m - w * 0.16);
    const maxLines = Math.max(1, Math.floor((bottom - top) / lh));
    lines.slice(0, maxLines).forEach((ln, i) => c.fillText(ln, m + w * 0.08, top + lh * (i + 1) - fs * 0.3));
    if (name) {
      c.font = `${Math.round(fs * 0.8)}px Montserrat, "Noto Sans Thai", system-ui, sans-serif`;
      c.fillStyle = t.ink; c.textAlign = 'right';
      c.fillText(`from ${name}`, w - m - w * 0.08, h - m - h * 0.045);
      c.textAlign = 'left';
    }
  }

  const sizeCanvas = (cv) => {
    const r = cv.getBoundingClientRect();
    const k = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * k)), h = Math.max(1, Math.round(r.height * k));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return [w, h];
  };

  const CSS = `
    .wt-sub { margin-top: 8px; font-size: 15px; line-height: 22px; color: var(--text-2); }
    .wt-count { font-weight: 600; color: var(--text); }
    .wt-zoom { z-index: 1; position: absolute; right: 10px; bottom: 10px; display: flex; flex-direction: column; gap: 6px; }
    .wt-zoom button { width: 44px; height: 44px; border: 0; border-radius: 12px; background: rgba(255, 255, 255, 0.92); color: var(--text); font-size: 22px; line-height: 1; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.15); }
    .wt-game .xt-badge { z-index: 1; }
    .wt-list { position: absolute; inset: 0; overflow-y: auto; padding: 12px; margin: 0; display: grid; gap: 8px; align-content: start; background: #18204a; }
    .wt-list li { list-style: none; display: flex; gap: 10px; align-items: center; padding: 10px 12px; border-radius: 10px; background: #fbf3e4; font-size: 15px; line-height: 21px; color: var(--text); }
    .wt-list li canvas { flex: none; width: 40px; height: 40px; }
    .wt-list li small { display: block; color: var(--text-3); font-size: 12px; }
    .wt-quote { font-family: var(--serif); font-size: 22px; line-height: 1.35; color: var(--text); }
    .wt-field { display: flex; flex-direction: column; gap: 6px; }
    .wt-field input, .wt-field textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); font: inherit; font-size: 16px; color: var(--text); resize: none; }
    .wt-field input:focus, .wt-field textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
    .wt-err { color: #b3261e; font-size: 14px; line-height: 20px; }
    .wt-status { font-size: 13px; line-height: 19px; color: var(--text-3); }
    .wt-dialog .btn { margin-top: 12px; }
    .wt-dialog .funnel-later { display: block; margin: 8px auto 0; min-height: 44px; }
    .wt-read { display: grid; grid-template-columns: 0.8fr 1fr; gap: 12px; align-items: center; margin: 8px 0 4px; }
    .wt-read canvas { width: 100%; height: auto; }
    .wt-review { margin: 16px 0 0; padding: 0; }
    .wt-review li { list-style: none; display: flex; gap: 12px; padding: 14px 0; border-top: 1px solid var(--line); }
    .wt-review li img { width: 56px; height: 56px; border-radius: 50%; flex: none; }
    .wt-review small { display: block; margin-top: 4px; color: var(--text-2); font-size: 14px; line-height: 20px; }
    .xt-view[data-mode="list"] .xt-2d, .xt-view[data-mode="loading"] .xt-2d { display: none; }

    .wt-steps { display: flex; gap: 6px; }
    .wt-steps span { flex: 1; height: 4px; border-radius: 2px; background: var(--line-strong); }
    .wt-steps span[data-on] { background: var(--accent); }
    .wt-step-title { font-size: 13px; line-height: 18px; color: var(--text-3); }
    .wt-h { font-size: 17px; line-height: 24px; font-weight: 600; color: var(--text); margin: 0; }
    .wt-maker { position: relative; aspect-ratio: 600 / 680; border-radius: 16px; overflow: hidden; border: 1px solid var(--line); background: #18204a; display: grid; place-items: center; touch-action: none; }
    .wt-maker[hidden], .xt-view[hidden] { display: none; }
    .wt-maker canvas { display: block; position: relative; }
    .wt-paper { position: absolute !important; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .wt-pad { width: 84%; aspect-ratio: 1; cursor: crosshair; touch-action: none; }
    .wt-pair { position: relative; display: grid; grid-template-columns: 0.85fr 1fr; gap: 4%; align-items: center; width: 88%; }
    .wt-pair canvas { width: 100%; }
    .wt-pair .wt-pairtag { aspect-ratio: 3 / 4; }
    .wt-pair .wt-pairball { aspect-ratio: 1 / 1.1; }
    .wt-swatches { display: grid; grid-template-columns: repeat(4, 44px); gap: 8px; justify-content: space-between; max-width: 300px; }
    .wt-sw { width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--card); box-shadow: 0 0 0 1px var(--line-strong); padding: 0; }
    .wt-sw[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--accent); }
    .wt-sizes { display: flex; gap: 6px; }
    .wt-size { flex: 1; min-height: 44px; display: grid; place-items: center; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); padding: 0; }
    .wt-size i { display: block; border-radius: 50%; background: var(--text); }
    .wt-size[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--accent); border-color: transparent; }
    .wt-tags { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
    .wt-tagbtn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 2px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); font-size: 12px; line-height: 16px; color: var(--text-2); min-height: 44px; }
    .wt-tagbtn canvas { width: 100%; max-width: 54px; aspect-ratio: 3 / 4; }
    .wt-tagbtn[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--accent); border-color: transparent; color: var(--text); }
    .wt-nav { display: flex; gap: 8px; }
    .wt-nav .btn-primary { flex: 1; }
    @media (max-width: 760px) {
      body.play-mode .wt-game .xt-stage { max-width: min(100%, 44dvh); }
      body.play-mode .wt-game .xt-stage[data-phase="draw"], body.play-mode .wt-game .xt-stage[data-phase="tag"], body.play-mode .wt-game .xt-stage[data-phase="write"] { max-width: min(100%, 36dvh); }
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

  let module3d = null;
  const load3D = () => (module3d = module3d || import(new URL('3d/tree.min.js?v=6', document.baseURI).href));

  function mount(root, { backHref, backLabel }) {
    const XT = window.XMASTREE;
    XT.injectCss();
    injectCss();
    const API = window.TREEAPI;
    const F = window.FUNNEL;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let data = null;      // { count, items, mine, preview }
    let mode = 'loading'; // loading | error | draw | tag | write | tree
    let view = null;      // the 3D tree, once shown
    let flat = false;     // no 3D: wishes as a list
    const draft = { base: BASES[0][0], ink: INKS[0][0], size: 1, strokes: [], underlay: null, tag: 'kraft', wish: '', name: window.ACCOUNT?.profile().name || '' };
    let editing = false;
    let busy = false;
    let timer = 0;
    const imgs = new Map(); // key -> loaded Image of a drawing
    const INTRO = 'Draw a decoration, write your wish on its tag, and hang it on one big tree with everyone else\'s.';

    root.innerHTML = `
      <section class="game xt-game wt-game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>The big wish tree</h1>
          <p class="wt-sub" data-sub>${INTRO}</p>
        </div>
        <div class="game-body">
          <div class="stage xt-stage" data-phase="loading">
            <div class="wt-maker" data-maker>
              <canvas class="wt-paper" data-paper aria-hidden="true"></canvas>
              <canvas class="wt-pad" data-pad hidden role="img" aria-label="Your bauble. Draw on it with your finger or mouse."></canvas>
              <div class="wt-pair" data-pair hidden><canvas class="wt-pairball" data-pairball aria-hidden="true"></canvas><canvas class="wt-pairtag" data-pairtag role="img" aria-label="Your tag"></canvas></div>
            </div>
            <div class="xt-view" data-mode="loading" hidden>
              <canvas class="xt-2d" width="10" height="10" aria-hidden="true"></canvas>
              <span class="xt-badge" data-badge hidden>Preview with sample wishes</span>
              <div class="wt-zoom" data-zoom hidden>
                <button type="button" data-z="1" aria-label="Zoom in">+</button>
                <button type="button" data-z="-1" aria-label="Zoom out">&minus;</button>
              </div>
            </div>
            <p class="stage-hint" aria-live="polite" data-hint></p>
          </div>
          <div>
            <div class="panel" data-panel="loading"><p class="panel-text">Getting the tree ready</p></div>
            <div class="panel" data-panel="error" hidden>
              <p class="panel-text" data-errtext></p>
              <button class="btn btn-primary btn-block" data-act="retry">Try again</button>
            </div>
            <div class="panel" data-panel="draw" hidden>
              <div class="wt-steps" aria-hidden="true"><span data-on></span><span></span><span></span></div>
              <span class="wt-step-title">Step 1 of 3</span>
              <h2 class="wt-h">Draw your decoration</h2>
              <span class="tool-label">Bauble colour</span>
              <div class="wt-swatches" role="group" aria-label="Bauble colour">${BASES.map(([c, l]) => `<button type="button" class="wt-sw" data-base="${c}" style="background:${c}" aria-label="${l} bauble" aria-pressed="false"></button>`).join('')}</div>
              <span class="tool-label">Pen</span>
              <div class="wt-swatches" role="group" aria-label="Pen colour">${INKS.map(([c, l]) => `<button type="button" class="wt-sw" data-ink="${c}" style="background:${c}" aria-label="${l} pen" aria-pressed="false"></button>`).join('')}</div>
              <div class="wt-sizes" role="group" aria-label="Pen size">${SIZES.map(([l, w], i) => `<button type="button" class="wt-size" data-size="${i}" aria-label="${l} pen" aria-pressed="false"><i style="width:${Math.round(w * 160)}px;height:${Math.round(w * 160)}px"></i></button>`).join('')}</div>
              <div class="tool-row">
                <button class="btn btn-secondary btn-sm" data-act="undo">Undo</button>
                <button class="btn btn-secondary btn-sm" data-act="clear">Start over</button>
              </div>
              <p class="wt-err" data-err="draw" role="alert" hidden></p>
              <button class="btn btn-primary btn-block" data-act="to-tag">Next: pick a tag</button>
            </div>
            <div class="panel" data-panel="tag" hidden>
              <div class="wt-steps" aria-hidden="true"><span data-on></span><span data-on></span><span></span></div>
              <span class="wt-step-title">Step 2 of 3</span>
              <h2 class="wt-h">Pick a tag for your wish</h2>
              <div class="wt-tags" role="group" aria-label="Tags">${TAGS.map((t) => `<button type="button" class="wt-tagbtn" data-tag="${t.id}" aria-pressed="false"><canvas width="108" height="144" aria-hidden="true"></canvas>${t.label}</button>`).join('')}</div>
              <div class="wt-nav">
                <button class="btn btn-secondary" data-act="to-draw">Back</button>
                <button class="btn btn-primary" data-act="to-write">Next: write your wish</button>
              </div>
            </div>
            <div class="panel" data-panel="write" hidden>
              <div class="wt-steps" aria-hidden="true"><span data-on></span><span data-on></span><span data-on></span></div>
              <span class="wt-step-title">Step 3 of 3</span>
              <label class="wt-field"><span class="wt-h">Write your wish on the tag</span>
                <textarea data-in="wish" rows="2" maxlength="${XT.MAX_WISH}" placeholder="What do you wish for next year?"></textarea></label>
              <label class="wt-field"><span class="tool-label">Sign it (optional)</span>
                <input data-in="name" maxlength="24" placeholder="Leave empty to stay anonymous" autocomplete="nickname" /></label>
              <p class="wt-status">Everyone can read the wishes on the tree, so leave out anything private.</p>
              <p class="wt-err" data-err="write" role="alert" hidden></p>
              <button class="btn btn-primary btn-block" data-act="hang">Hang it on the tree</button>
              <button class="btn btn-secondary btn-block" data-act="to-tag2">Back</button>
            </div>
            <div class="panel" data-panel="tree" hidden>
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
    const maker = $('[data-maker]');
    const stage = $('.xt-stage');
    const hint = $('[data-hint]');
    const pad = $('[data-pad]');
    const paper = $('[data-paper]');
    const making = () => ['draw', 'tag', 'write'].includes(mode);

    // ---------- The maker (steps 1 to 3) ----------
    const press = () => {
      root.querySelectorAll('[data-base]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.base === draft.base)));
      root.querySelectorAll('[data-ink]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ink === draft.ink)));
      root.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.size) === draft.size)));
      root.querySelectorAll('[data-tag]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tag === draft.tag)));
    };
    function drawPaper() {
      const [w, h] = sizeCanvas(paper);
      const c = paper.getContext('2d');
      c.fillStyle = '#18204a'; c.fillRect(0, 0, w, h);
      // soft stars, so the maker feels like the same night as the tree
      let s = 3;
      const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(r() * w, r() * h, (0.4 + r() * 1.1) * (w / 300), 0, Math.PI * 2); c.fill(); }
    }
    function drawPad() {
      const [w] = sizeCanvas(pad);
      paintBauble(pad.getContext('2d'), w, draft);
    }
    function drawPair() {
      if (mode !== 'tag' && mode !== 'write') return;
      const ball = $('[data-pairball]'), tag = $('[data-pairtag]');
      const [bw, bh] = sizeCanvas(ball);
      drawBaubleScene(ball.getContext('2d'), bw, bh, (c, size) => paintBauble(c, size, draft));
      const [tw, th] = sizeCanvas(tag);
      drawTag(tag.getContext('2d'), tw, th, draft.tag, draft.wish.trim(), draft.name.trim(), { placeholder: mode === 'write' ? 'Your wish goes here' : '' });
    }
    function drawMaker() {
      if (!making()) return;
      pad.hidden = mode !== 'draw';
      $('[data-pair]').hidden = mode === 'draw';
      drawPaper();
      if (mode === 'draw') drawPad(); else drawPair();
    }
    root.querySelectorAll('[data-tag]').forEach((b) => {
      const cv = b.querySelector('canvas');
      drawTag(cv.getContext('2d'), cv.width, cv.height, b.dataset.tag, '', '');
      b.addEventListener('click', () => { draft.tag = b.dataset.tag; press(); drawPair(); });
    });
    root.querySelectorAll('[data-base]').forEach((b) => b.addEventListener('click', () => { draft.base = b.dataset.base; press(); drawPad(); }));
    root.querySelectorAll('[data-ink]').forEach((b) => b.addEventListener('click', () => { draft.ink = b.dataset.ink; press(); }));
    root.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => { draft.size = Number(b.dataset.size); press(); }));
    $('[data-act="undo"]').addEventListener('click', () => { if (draft.strokes.length) draft.strokes.pop(); else draft.underlay = null; drawPad(); });
    $('[data-act="clear"]').addEventListener('click', () => { draft.strokes = []; draft.underlay = null; drawPad(); });

    // Drawing with a finger or mouse
    let stroke = null;
    const at = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pad.setPointerCapture?.(e.pointerId);
      stroke = { col: draft.ink, w: SIZES[draft.size][1], pts: [at(e)] };
      draft.strokes.push(stroke);
      $('[data-err="draw"]').hidden = true;
      drawPad();
    });
    pad.addEventListener('pointermove', (e) => {
      if (!stroke) return;
      const p = at(e), q = stroke.pts[stroke.pts.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.006) return;
      stroke.pts.push(p);
      drawPad();
    });
    const end = () => { stroke = null; };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);

    function exportArt() {
      const make = (px) => { const cv = document.createElement('canvas'); cv.width = cv.height = px; paintBauble(cv.getContext('2d'), px, draft, { shine: false }); return cv; };
      const cv = make(ART_PX);
      let url = cv.toDataURL('image/png');
      if (url.length > 15000) {
        const webp = cv.toDataURL('image/webp', 0.85);
        url = webp.startsWith('data:image/webp') && webp.length <= 15000 ? webp : make(64).toDataURL('image/png');
      }
      return url;
    }

    // ---------- The tree ----------
    const others = () => (data?.items || []).filter((it) => !it.mine);
    const keyOf = (it) => `${it.id}:${it.v || 0}`;
    const itemFor = (it) => ({ id: it.id, key: keyOf(it), seed: it.id, img: imgs.get(keyOf(it)) || null, tag: it.tag, a: it.a, h: toLocal(it.h) });
    function mineImg() {
      if (!data?.mine?.art) return null;
      const k = `mine:${data.mine.v || 0}`;
      if (!imgs.has(k)) { const im = new Image(); im.onload = () => drawTree(); im.src = data.mine.art; imgs.set(k, im); }
      const im = imgs.get(k);
      return im.complete && im.naturalWidth ? im : null;
    }
    function paintThumb(cv, img, seed) {
      const c = cv.getContext('2d');
      c.clearRect(0, 0, cv.width, cv.height);
      if (img) { c.save(); c.beginPath(); c.arc(cv.width / 2, cv.height / 2, cv.width / 2, 0, Math.PI * 2); c.clip(); c.drawImage(img, 0, 0, cv.width, cv.height); c.restore(); }
      else load3D().then((m) => m.doodle(c, 0, 0, cv.width, seed)).catch(() => {});
    }
    function drawTree() {
      if (!data || mode !== 'tree') return;
      $('[data-sub]').innerHTML = data.count > 1
        ? `<span class="wt-count">${fmt(data.count)} wishes on the tree.</span> Tap any decoration to read the wish on its tag.`
        : 'Yours is the first wish on the tree. Invite friends to hang theirs next to it.';
      $('[data-badge]').hidden = !data.preview;
      if (view) {
        const m = data.mine;
        const mine = m ? { key: `mine:${m.v || 0}`, seed: 7, img: mineImg(), tag: m.tag, a: m.a, h: toLocal(m.h) } : null;
        view.setShared(others().map(itemFor), { mine, cols: ['#ffd98a', '#f7a8c6', '#9fd3c7', '#a9b4f5'] });
      } else if (flat) {
        let list = viewEl.querySelector('.wt-list');
        if (!list) { list = document.createElement('ul'); list.className = 'wt-list'; viewEl.appendChild(list); }
        const all = [...(data.mine ? [{ ...data.mine, mine: true }] : []), ...others()];
        list.innerHTML = all.map((it, i) => `<li><canvas width="80" height="80" data-li="${i}" aria-hidden="true"></canvas><span>${esc(it.wish)}<small>${it.mine ? 'Your wish' : it.name ? `from ${esc(it.name)}` : 'from someone'}${it.sample ? ' · sample' : ''}</small></span></li>`).join('');
        list.querySelectorAll('[data-li]').forEach((cv) => {
          const it = all[Number(cv.dataset.li)];
          paintThumb(cv, it.mine ? mineImg() : imgs.get(keyOf(it)), it.mine ? 7 : it.id);
        });
      }
    }

    // Drawings load after the tree, in batches; each one appears as it arrives
    let redraw = 0;
    async function fetchArt() {
      const need = others().filter((it) => it.drawn && !imgs.has(keyOf(it)));
      if (!need.length) return;
      const art = await API.art(need);
      Object.entries(art).forEach(([id, url]) => {
        const it = need.find((x) => String(x.id) === id);
        if (!it) return;
        const im = new Image();
        im.onload = () => { imgs.set(keyOf(it), im); clearTimeout(redraw); redraw = setTimeout(drawTree, 150); };
        im.src = url;
      });
    }

    function show3D() {
      maker.hidden = true;
      viewEl.hidden = false;
      if (view || flat) { drawTree(); return Promise.resolve(); }
      const weak = navigator.deviceMemory < 2 || navigator.hardwareConcurrency < 4 || navigator.connection?.saveData;
      const test = document.createElement('canvas');
      const webgl = !!(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
      const useList = () => { flat = true; viewEl.dataset.mode = 'list'; drawTree(); };
      if (weak || !webgl || /[?&]flat\b/.test(location.search)) { useList(); return Promise.resolve(); }
      return load3D()
        .then((m) => {
          if (!viewEl.isConnected) return;
          view = m.mount(viewEl, { kinds: XT.ORNS.map((o) => o.id), shared: true, reduce, onTapTree: () => {}, onTapOrn: read });
          viewEl.dataset.mode = '3d';
          $('[data-zoom]').hidden = false;
          drawTree();
        })
        .catch((e) => { console.warn('wish tree 3D failed', e); useList(); });
    }

    function setMode(next) {
      mode = next;
      stage.dataset.phase = next;
      root.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== next; });
      if (making()) {
        maker.hidden = false;
        viewEl.hidden = true;
        $('[data-sub]').textContent = INTRO;
        press();
        hint.textContent = { draw: 'Draw on the bauble with your finger or mouse.', tag: 'Your wish goes on the tag. It hangs beside your bauble.', write: 'Your tag shows the wish as you type.' }[next];
        if (next === 'write') { $('[data-in="wish"]').value = draft.wish; $('[data-in="name"]').value = draft.name; $('[data-err="write"]').hidden = true; }
        requestAnimationFrame(drawMaker);
      } else if (next === 'tree') {
        const m = data.mine;
        $('[data-minewish]').textContent = m?.wish || '';
        $('[data-minestatus]').textContent = m?.hidden
          ? 'Hidden for now: people reported it, and it stays hidden until it has been checked. Change the wish to show it again.'
          : `${m?.name ? `Signed ${m.name}` : 'Anonymous'}${data.preview ? ' · saved on this device until the shared tree goes live' : ''}`;
        hint.textContent = 'Drag to turn the tree. Pinch or use + to look closer. Tap a decoration to read its wish.';
      } else hint.textContent = '';
    }

    async function refresh(first = false) {
      try {
        data = await API.get();
        if (first || mode === 'loading' || mode === 'error') {
          if (data.mine) { setMode('tree'); await show3D(); } else setMode('draw');
        } else drawTree();
        fetchArt();
      } catch (e) {
        if (first || !data) { $('[data-errtext]').textContent = e.message; setMode('error'); }
      }
    }

    // ---------- Steps ----------
    $('[data-act="to-tag"]').addEventListener('click', () => {
      if (!draft.strokes.length && !draft.underlay) {
        const e = $('[data-err="draw"]'); e.textContent = 'Draw something on your bauble first: a heart, a star, your initials.'; e.hidden = false; return;
      }
      setMode('tag');
    });
    $('[data-act="to-draw"]').addEventListener('click', () => setMode('draw'));
    $('[data-act="to-write"]').addEventListener('click', () => { setMode('write'); $('[data-in="wish"]').focus({ preventScroll: true }); });
    $('[data-act="to-tag2"]').addEventListener('click', () => setMode('tag'));
    $('[data-in="wish"]').addEventListener('input', (e) => { draft.wish = e.target.value; $('[data-err="write"]').hidden = true; drawPair(); });
    $('[data-in="name"]').addEventListener('input', (e) => { draft.name = e.target.value; drawPair(); });

    function spotForMe() {
      // A spot on the side the camera starts on, away from the others
      const taken = others().map((it) => [it.a, it.h]);
      let best = null;
      for (let i = 0; i < 60; i++) {
        const a = (Math.random() - 0.5) * 1.4;
        const h = 0.15 + Math.random() * 0.62;
        const gap = taken.reduce((m, [ta, th]) => Math.min(m, Math.hypot(Math.atan2(Math.sin(a - ta), Math.cos(a - ta)) * 0.5, (h - th) * 1.6)), 9);
        if (!best || gap > best.gap) best = { a, h, gap };
      }
      return best;
    }

    $('[data-act="hang"]').addEventListener('click', async (e) => {
      if (busy) return;
      const err = $('[data-err="write"]');
      const wish = draft.wish.replace(/\s+/g, ' ').trim();
      if (!wish) { err.textContent = 'Write a wish on your tag first.'; err.hidden = false; $('[data-in="wish"]').focus(); return; }
      busy = true;
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = 'Hanging it';
      const first = !data.mine;
      const spot = editing && data.mine ? { a: data.mine.a, h: data.mine.h } : spotForMe();
      try {
        data = await API.hang({ kind: 'drawn', art: exportArt(), tag: draft.tag, a: Math.round(spot.a * 1000) / 1000, h: Math.round(spot.h * 1000) / 1000, wish, name: draft.name.trim() });
        editing = false;
        setMode('tree');
        await show3D();
        fetchArt();
        if (view && data.mine) {
          // a beat on the whole tree, then in to yours
          setTimeout(() => view?.focus(data.mine.a, toLocal(data.mine.h)), reduce ? 0 : 900);
          hint.textContent = 'Yours is the one with the pink glow. Drag to turn the tree and tap others to read their wishes.';
        }
        stage.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        if (first) F?.offer(FESTIVAL, { game: 'wishtree', body: 'A Christmas gift for hanging a wish.', share: inviteInfo(), delay: 4500 });
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
      } finally {
        busy = false; btn.disabled = false; btn.textContent = 'Hang it on the tree';
      }
    });

    $('[data-act="edit"]').addEventListener('click', () => {
      const m = data.mine;
      editing = true;
      Object.assign(draft, { tag: m.tag || 'kraft', wish: m.wish, name: m.name || '', strokes: [], underlay: null });
      if (m.art) {
        // start from the old drawing; new strokes go on top
        const img = new Image();
        img.onload = () => { draft.underlay = img; drawMaker(); };
        img.src = m.art;
      }
      setMode('draw');
    });
    $('[data-act="remove"]').addEventListener('click', () => {
      openDialog(`
        <h3>Take your decoration down?</h3>
        <p>Your decoration and its wish come off the tree. You can make a new one any time.</p>
        <button type="button" class="btn btn-primary btn-block" data-yes>Take it down</button>
        <button type="button" class="funnel-later" data-close>Keep it</button>`, 'Take it down', (box) => {
        box.querySelector('[data-yes]').addEventListener('click', async () => {
          closeDialog();
          try {
            data = await API.remove();
            Object.assign(draft, { strokes: [], underlay: null, wish: '' });
            editing = false;
            setMode('draw');
          } catch (ex) { hint.textContent = ex.message; }
        });
      });
    });
    $('[data-act="find"]').addEventListener('click', () => {
      if (view && data.mine) { view.focus(data.mine.a, toLocal(data.mine.h)); hint.textContent = 'Yours is the one with the pink glow.'; }
    });
    const inviteInfo = () => ({
      url: F ? F.shareUrl('#/play/wishtree', FESTIVAL) : `${location.href.split('#')[0]}#/play/wishtree`,
      title: 'The big wish tree',
      text: 'I drew a decoration and hung my wish on the big Christmas tree. Make yours and hang it next to mine.',
    });
    $('[data-act="invite"]').addEventListener('click', (e) => F?.share(FESTIVAL, inviteInfo(), e.currentTarget, 'wishtree'));
    $('[data-act="retry"]').addEventListener('click', () => { setMode('loading'); refresh(true); });
    root.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => view?.zoom(Number(b.dataset.z))));

    // ---------- Reading and reporting ----------
    function read(id) {
      if (id === 'pending') return;
      const it = id === 'mine' ? data.mine && { ...data.mine, mine: true } : (data.items || []).find((x) => x.id === id);
      if (!it) return;
      openDialog(`
        <h3>${it.mine ? 'Your wish' : it.name ? `A wish from ${esc(it.name)}` : 'A wish'}</h3>
        <div class="wt-read">
          <canvas class="wt-readball" width="220" height="242" aria-hidden="true"></canvas>
          <canvas class="wt-readtag" width="300" height="400" role="img" aria-label="${esc(it.wish)}"></canvas>
        </div>
        ${it.sample ? '<p>Sample wish, until the shared tree goes live.</p>' : ''}
        ${!it.mine && !it.sample ? '<button type="button" class="xt-link" data-report>Report this wish</button>' : ''}
        <button type="button" class="funnel-later" data-close>Close</button>`, 'A wish', (box) => {
        const ball = box.querySelector('.wt-readball');
        const img = it.mine ? mineImg() : imgs.get(keyOf(it));
        const bc = ball.getContext('2d');
        if (img) drawBaubleScene(bc, ball.width, ball.height, img);
        else {
          const seed = it.mine ? 7 : it.id;
          load3D().then((m) => drawBaubleScene(bc, ball.width, ball.height, (c, size) => m.doodle(c, 0, 0, size, seed))).catch(() => {});
        }
        const tg = box.querySelector('.wt-readtag');
        drawTag(tg.getContext('2d'), tg.width, tg.height, it.tag, it.wish, it.name);
        box.querySelector('[data-report]')?.addEventListener('click', () => confirmReport(it));
      });
    }
    function confirmReport(it) {
      openDialog(`
        <h3>Report this wish?</h3>
        <p>Report it if the wish or the drawing is unkind, rude or shares someone's private details. It is hidden once 3 people report it, until it has been checked.</p>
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

    const onResize = () => { if (!root.isConnected) { window.removeEventListener('resize', onResize); return; } drawMaker(); };
    window.addEventListener('resize', onResize);

    F?.track('start', FESTIVAL, { game: 'wishtree' });
    load3D().catch(() => {}); // fetch the tree's code while they draw
    refresh(true);
    timer = setInterval(() => {
      if (!root.isConnected || !$('.wt-game')) { clearInterval(timer); return; }
      if (!document.hidden && mode === 'tree' && !busy) refresh();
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
          <p class="wt-sub">Wishes and drawings people reported. One hides itself at 3 reports. Hide keeps it hidden even if it is edited. Show puts it back and clears its reports.</p>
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
    const safeArt = (a) => (/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(a || '') ? a : '');
    async function load() {
      err.hidden = true;
      if (!window.TREEAPI.live()) { err.textContent = 'There is no server address in config.js yet, so there is nothing to review.'; err.hidden = false; return; }
      try {
        const d = await window.TREEAPI.admin.list(key);
        sessionStorage.setItem(KEY, key);
        list.innerHTML = d.items.length ? d.items.map((it) => `
          <li>${safeArt(it.art) ? `<img src="${safeArt(it.art)}" alt="The drawing on this decoration" />` : ''}<div>
            <span class="wt-quote" style="font-size:18px">${esc(it.wish)}</span>
            <small>${it.name ? `Signed ${esc(it.name)} · ` : ''}${it.reports} report${it.reports === 1 ? '' : 's'} · ${it.blocked ? 'Hidden by you' : it.reports >= d.hideAt ? 'Hidden by reports' : 'Showing'}</small>
            <div class="tool-row" style="margin-top:8px">
              <button class="btn btn-secondary btn-sm" data-set="${it.id}" data-b="1">Hide</button>
              <button class="btn btn-secondary btn-sm" data-set="${it.id}" data-b="0">Show</button>
            </div></div></li>`).join('') : '<li>Nothing reported. All clear.</li>';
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
