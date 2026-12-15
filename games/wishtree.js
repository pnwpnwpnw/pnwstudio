// Christmas wish (#/tree; "The big wish tree" until pnw renamed it, Dec 14): one shared Christmas tree for everyone.
//
// Its own full-screen place, not a mini game (pnw, Dec 14): no Berry Burrow header, menu or footer, a warm
// night scene with hopping bunnies, deep red and gold with pine green. You land on the tree. "Hang your wish" opens a panel
// over it with three steps: 1. draw on a bauble, 2. pick a tag, 3. write your wish on the tag. Then Hang it,
// and the tree turns to yours, glowing gold. Tap any decoration to read its wish; Prev / Next walks
// through them. Old links to #/play/wishtree land here too (app.js).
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


  // The wish tree is its own full-screen place (pnw, Dec 14): no Berry Burrow header, menu or footer, a warm
  // night scene with hopping bunnies, deep red buttons with gold trim and pine green titles. Panels open over the tree: a bottom
  // sheet on phones, a panel on the right on wider screens, so the tree stays in view.
  const CSS = `
    body.wt-full { --accent: #8e1f2b; --accent-hover: #771a24; background: #1e1f38; overflow: hidden; }
    body.wt-full .nav, body.wt-full .footer, body.wt-full .tabbar { display: none !important; }
    body.wt-full #sub-view { padding: 0; margin: 0; max-width: none; }
    .wt-app { --wt-red: #8e1f2b; --wt-red-hover: #771a24; --wt-gold: #c9a24a; --wt-gold-ink: #85661c; --wt-green: #2f5d45; --wt-green-ink: #24463a; --wt-beige: #f3e7d7; --wt-night: #1e1f38; --wt-cream: #fffdf8; --wt-ink: #3b2f2a;
      position: fixed; inset: 0; z-index: 30; overflow: hidden; background: var(--wt-night); color: var(--wt-ink); }
    .wt-scene.xt-view { position: absolute; inset: 0; aspect-ratio: auto; border: 0; border-radius: 0; background: var(--wt-night); }
    .wt-scene .xt-2d { display: none; }
    .wt-scene canvas.xt-3d { touch-action: none; }

    .wt-top { position: absolute; left: 0; right: 0; top: 0; z-index: 2; display: grid; grid-template-columns: 44px 1fr 44px; align-items: start; gap: 8px;
      padding: calc(14px + env(safe-area-inset-top)) 16px 44px; background: linear-gradient(rgba(30, 31, 56, 0.9) 45%, rgba(30, 31, 56, 0)); pointer-events: none; }
    .wt-top > * { pointer-events: auto; }
    .wt-round { width: 44px; height: 44px; display: grid; place-items: center; border: 0; border-radius: 50%; background: rgba(255, 253, 248, 0.92); color: var(--wt-ink); box-shadow: 0 1px 6px rgba(80, 50, 30, 0.14); padding: 0; cursor: pointer; }
    .wt-round svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .wt-round:focus-visible, .wt-cta:focus-visible, .wt-quiet:focus-visible, .wt-sheet button:focus-visible { outline: 2px solid var(--wt-gold); outline-offset: 2px; }
    .wt-titles { text-align: center; min-width: 0; }
    .wt-titles h1 { display: inline-block; margin: 0; padding-bottom: 4px; border-bottom: 1.5px solid var(--wt-gold); font-family: var(--serif); font-weight: 400; font-size: 28px; line-height: 1.15; color: #fbf3e4; }
    .wt-meta { margin: 6px 0 0; font-size: 13px; line-height: 18px; color: #e9e3f2; }
    .wt-meta b { font-weight: 600; color: #e6c66f; }
    .wt-brand { position: absolute; z-index: 2; right: 16px; bottom: calc(138px + env(safe-area-inset-bottom)); padding: 4px 10px; border-radius: 999px; background: rgba(255, 253, 248, 0.85);
      font-family: var(--serif); font-style: italic; font-size: 14px; line-height: 20px; color: var(--wt-ink); text-decoration: none; }
    .wt-brand span { color: var(--wt-red); font-style: normal; }

    .wt-zoom { position: absolute; z-index: 2; right: 16px; bottom: calc(176px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; }
    .wt-zoom button { width: 44px; height: 44px; border: 0; border-radius: 12px; background: rgba(255, 253, 248, 0.92); color: var(--wt-ink); font-size: 22px; line-height: 1; box-shadow: 0 1px 6px rgba(80, 50, 30, 0.14); }

    .wt-dock { position: absolute; z-index: 2; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; gap: 10px;
      padding: 0 16px calc(20px + env(safe-area-inset-bottom)); pointer-events: none; }
    .wt-dock > * { pointer-events: auto; }
    .wt-hint { margin: 0; padding: 6px 12px; border-radius: 999px; background: rgba(255, 253, 248, 0.9); font-size: 13px; line-height: 18px; color: var(--wt-ink); text-align: center; max-width: 100%; }
    .wt-hint:empty { display: none; }
    .wt-dock-row { display: flex; gap: 10px; width: 100%; max-width: 420px; }
    .wt-cta { flex: 1; min-height: 52px; padding: 0 20px; border: 1.5px solid var(--wt-gold); border-radius: 16px; background: var(--wt-red); color: #fffaf0; font: inherit; font-size: 17px; font-weight: 600; cursor: pointer; }
    .wt-cta:hover { background: var(--wt-red-hover); }
    .wt-cta[disabled] { opacity: 0.7; cursor: default; }
    .wt-quiet { min-height: 52px; padding: 0 18px; border: 1.5px solid var(--wt-green); border-radius: 16px; background: var(--wt-cream); color: var(--wt-green); font: inherit; font-size: 16px; font-weight: 600; cursor: pointer; }
    .wt-quiet:hover { background: #f1f5f0; }
    .wt-block { display: block; width: 100%; }

    .wt-sheet { position: absolute; z-index: 3; left: 0; right: 0; bottom: 0; max-height: 88dvh; overflow-y: auto; overscroll-behavior: contain;
      background: var(--wt-cream); border-radius: 28px 28px 0 0; box-shadow: 0 -8px 30px rgba(80, 50, 30, 0.18);
      padding: 12px 20px calc(24px + env(safe-area-inset-bottom)); }
    .wt-sheet[hidden] { display: none; }
    .wt-handle { width: 40px; height: 5px; border-radius: 3px; background: #e2d8c8; margin: 0 auto 8px; }
    .wt-x { position: absolute; top: 10px; right: 12px; width: 44px; height: 44px; border: 0; border-radius: 50%; background: #f1e9dc; color: var(--wt-ink); display: grid; place-items: center; padding: 0; cursor: pointer; }
    .wt-x svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
    .wt-pane { display: flex; flex-direction: column; gap: 12px; }
    .wt-pane[hidden] { display: none; }
    .wt-pane h2 { margin: 0; padding-right: 52px; font-family: var(--serif); font-weight: 400; font-size: 24px; line-height: 1.2; color: var(--wt-green-ink); }
    .wt-step-title { font-size: 13px; line-height: 18px; color: #6f6458; }
    .wt-steps { display: flex; gap: 6px; margin-right: 56px; margin-top: 8px; }
    .wt-steps span { flex: 1; height: 4px; border-radius: 2px; background: #e8decf; }
    .wt-steps span[data-on] { background: var(--wt-gold); }
    .wt-label { font-size: 13px; line-height: 18px; color: #6f6458; }
    .wt-err { margin: 0; color: #b3261e; font-size: 14px; line-height: 20px; }
    .wt-note { margin: 0; font-size: 14px; line-height: 20px; color: #6f6458; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

    /* Making a decoration */
    .wt-maker { position: relative; align-self: center; width: min(100%, 300px, 25dvh); aspect-ratio: 1; display: grid; place-items: center; touch-action: none; }
    .wt-maker canvas { display: block; }
    .wt-pad { width: 100%; aspect-ratio: 1; cursor: crosshair; touch-action: none; }
    .wt-pair { display: grid; grid-template-columns: 0.85fr 1fr; gap: 4%; align-items: center; width: 100%; }
    .wt-pair canvas { width: 100%; }
    .wt-pair .wt-pairtag { aspect-ratio: 3 / 4; }
    .wt-pair .wt-pairball { aspect-ratio: 1 / 1.1; }
    .wt-swatches { display: flex; gap: 8px; overflow-x: auto; padding: 4px; margin: -4px; scrollbar-width: none; }
    .wt-swatches .wt-sw { flex: none; }
    .wt-sw { width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--wt-cream); box-shadow: 0 0 0 1px rgba(59, 47, 42, 0.18); padding: 0; cursor: pointer; }
    .wt-sw[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--wt-cream), 0 0 0 4px var(--wt-gold); }
    .wt-sizes { display: flex; gap: 6px; }
    .wt-size { flex: 1; min-height: 44px; display: grid; place-items: center; border: 1px solid rgba(59, 47, 42, 0.18); border-radius: 12px; background: #fff; padding: 0; cursor: pointer; }
    .wt-size i { display: block; border-radius: 50%; background: var(--wt-ink); }
    .wt-size[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--wt-gold); border-color: transparent; }
    .wt-row { display: flex; gap: 8px; }
    .wt-row > * { flex: 1; }
    .wt-small { min-height: 44px; border: 1px solid rgba(59, 47, 42, 0.18); border-radius: 12px; background: #fff; font: inherit; font-size: 15px; color: var(--wt-ink); cursor: pointer; }
    .wt-tags { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
    .wt-tagbtn { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 2px; border: 1px solid rgba(59, 47, 42, 0.18); border-radius: 12px; background: #fff; font-size: 12px; line-height: 16px; color: #6f6458; min-height: 44px; cursor: pointer; }
    .wt-tagbtn canvas { width: 100%; max-width: 54px; aspect-ratio: 3 / 4; }
    .wt-tagbtn[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--wt-gold); border-color: transparent; color: var(--wt-ink); }
    .wt-field { display: flex; flex-direction: column; gap: 6px; }
    .wt-field input, .wt-field textarea { width: 100%; padding: 10px 12px; border: 1px solid rgba(59, 47, 42, 0.22); border-radius: 12px; background: #fff; font: inherit; font-size: 16px; color: var(--wt-ink); resize: none; }
    .wt-field input:focus, .wt-field textarea:focus { outline: 2px solid var(--wt-gold); outline-offset: 1px; }

    /* Reading a wish */
    .wt-readball { align-self: center; width: 132px; height: 145px; margin-top: 4px; }
    .wt-tagcard { position: relative; padding: 28px 20px 18px; border: 1.5px solid var(--wt-gold); border-radius: 16px; background: #fff; text-align: center; }
    .wt-tagcard::before { content: ""; position: absolute; top: 10px; left: 50%; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; box-shadow: inset 0 0 0 3px #e3d6bf; }
    .wt-wish { margin: 0; font-family: var(--serif); font-size: 26px; line-height: 1.3; color: var(--wt-ink); overflow-wrap: anywhere; }
    .wt-from { margin: 12px 0 0; font-size: 14px; line-height: 20px; color: #6f6458; }
    .wt-from b { font-weight: 600; color: var(--wt-ink); }
    .wt-chip { display: inline-block; margin-left: 6px; padding: 2px 9px; border-radius: 999px; background: #f6ecd0; color: var(--wt-gold-ink); font-size: 12px; font-weight: 600; line-height: 18px; vertical-align: 1px; }
    .wt-pager { display: grid; grid-template-columns: 1fr 1.3fr 1fr; align-items: center; gap: 8px; }
    .wt-pos { margin-top: -4px; text-align: center; font-size: 13px; color: #6f6458; }
    .wt-rand { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
    .wt-rand svg { flex: none; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; }
    .wt-rand svg circle { fill: currentColor; stroke: none; }
    .wt-pager .wt-rand { background: #fff; box-shadow: inset 0 0 0 1.5px var(--wt-gold); }
    .wt-dock-row .wt-quiet { flex: none; padding: 0 14px; white-space: nowrap; }
    .wt-dock-row .wt-cta { white-space: nowrap; padding: 0 14px; }
    .wt-three .wt-quiet { flex: none; padding: 0 12px; font-size: 15px; }
    .wt-three .wt-icon { width: 52px; padding: 0; }
    .wt-three .wt-icon svg { width: 22px; height: 22px; }
    .wt-three .wt-cta { padding: 0 12px; font-size: 16px; }
    .wt-pager button { min-height: 44px; padding: 0 10px; border: 0; border-radius: 12px; background: #f1e9dc; font: inherit; font-size: 15px; font-weight: 600; color: var(--wt-ink); cursor: pointer; }
    .wt-pager button[disabled] { opacity: 0.4; cursor: default; }
    .wt-link { align-self: center; min-height: 44px; border: 0; background: none; font: inherit; font-size: 14px; color: #6f6458; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }

    /* A wish a bunny brought you, and hope stickers */
    .wt-gift { margin: 0; padding-right: 52px; font-family: var(--serif); font-size: 22px; line-height: 1.3; color: var(--wt-green-ink); }
    .wt-hope { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; padding: 0 18px; border: 1.5px solid var(--wt-gold); border-radius: 16px;
      background: var(--wt-cream); color: var(--wt-red); font: inherit; font-size: 16px; font-weight: 600; cursor: pointer; }
    .wt-hope:hover { background: #fbf4e4; }
    .wt-hope svg, .wt-hoped svg, .wt-hopes svg { flex: none; width: 20px; height: 20px; fill: var(--wt-gold); stroke: var(--wt-gold-ink); stroke-width: 1.2; stroke-linejoin: round; }
    .wt-sheet [hidden] { display: none !important; }
    .wt-gift-on .wt-hope { background: var(--wt-red); color: #fffaf0; }
    .wt-gift-on .wt-hope:hover { background: var(--wt-red-hover); }
    .wt-hoped, .wt-hopes { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 52px; margin: 0; font-size: 15px; line-height: 20px; color: var(--wt-gold-ink); font-weight: 600; text-align: center; }
    .wt-hopes { min-height: 0; font-weight: 400; color: #6f6458; }
    .wt-hopes b { color: var(--wt-ink); font-weight: 600; }
    .wt-sticker { position: absolute; top: -14px; right: -10px; width: 46px; height: 46px; display: grid; place-items: center; border-radius: 50%; background: var(--wt-red);
      border: 2px solid var(--wt-gold); transform: rotate(12deg); box-shadow: 0 2px 6px rgba(80, 50, 30, 0.2); }
    .wt-sticker svg { width: 24px; height: 24px; fill: #f3d98b; stroke: none; }
    .wt-sticker.wt-pop { animation: wt-pop 420ms cubic-bezier(.2, 1.6, .4, 1); }
    @keyframes wt-pop { from { transform: rotate(-20deg) scale(0.2); opacity: 0; } to { transform: rotate(12deg) scale(1); opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .wt-sticker.wt-pop { animation: none; } }

    /* No 3D: the wishes as a list */
    .wt-list { position: absolute; inset: 0; overflow-y: auto; margin: 0; display: grid; gap: 8px; align-content: start; background: var(--wt-night);
      padding: calc(130px + env(safe-area-inset-top)) 16px calc(120px + env(safe-area-inset-bottom)); }
    .wt-list li { list-style: none; }
    .wt-list button { width: 100%; display: flex; gap: 10px; align-items: center; padding: 10px 12px; border: 1px solid rgba(59, 47, 42, 0.12); border-radius: 12px; background: #fff; font: inherit; font-size: 15px; line-height: 21px; color: var(--wt-ink); text-align: left; cursor: pointer; }
    .wt-list canvas { flex: none; width: 40px; height: 40px; }
    .wt-list small { display: block; color: #6f6458; font-size: 12px; }
    .wt-loading { position: absolute; inset: 0; display: grid; place-items: center; color: #e9e3f2; font-size: 15px; }
    .wt-loading[hidden] { display: none; }

    /* Review page */
    .wt-sub { margin-top: 8px; font-size: 15px; line-height: 22px; color: var(--text-2); }
    .wt-quote { font-family: var(--serif); font-size: 22px; line-height: 1.35; color: var(--text); }
    .wt-review { margin: 16px 0 0; padding: 0; }
    .wt-review li { list-style: none; display: flex; gap: 12px; padding: 14px 0; border-top: 1px solid var(--line); }
    .wt-review li img { width: 56px; height: 56px; border-radius: 50%; flex: none; }
    .wt-review small { display: block; margin-top: 4px; color: var(--text-2); font-size: 14px; line-height: 20px; }
    .wt-dialog .btn { margin-top: 12px; }
    .wt-dialog .funnel-later { display: block; margin: 8px auto 0; min-height: 44px; }

    @media (min-width: 900px) {
      .wt-top { padding: 20px 24px 48px; }
      .wt-brand { right: 24px; bottom: 24px; font-size: 15px; }
      .wt-titles h1 { font-size: 34px; }
      .wt-meta { font-size: 14px; }
      .wt-zoom { right: 24px; bottom: 72px; }
      .wt-dock { padding-bottom: 28px; }
      .wt-dock-row { max-width: 380px; }
      .wt-sheet { left: auto; top: 16px; right: 16px; bottom: 16px; width: 400px; max-height: none; border-radius: 24px; padding: 20px 24px 24px; box-shadow: 0 12px 40px rgba(80, 50, 30, 0.2); }
      .wt-handle { display: none; }
      .wt-maker { width: min(100%, 300px, 34dvh); }
      .wt-swatches { flex-wrap: wrap; overflow: visible; }
      .wt-readball { width: 150px; height: 165px; }
      .wt-wish { font-size: 28px; }
      /* with a panel open, the tree and its controls move into the space beside it */
      .wt-app[data-sheet] .wt-scene, .wt-app[data-sheet] .wt-top, .wt-app[data-sheet] .wt-dock { right: 432px; }
      .wt-app[data-sheet] .wt-zoom { right: 448px; }
      .wt-app[data-sheet] .wt-brand { right: 448px; }
    }
    @media (max-width: 899px) {
      .wt-app[data-sheet] .wt-dock, .wt-app[data-sheet] .wt-zoom, .wt-app[data-sheet] .wt-brand { display: none; }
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
  const load3D = () => (module3d = module3d || import(new URL('3d/tree.min.js?v=9', document.baseURI).href));


  const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>';
  const ICON_DICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" /><circle cx="9" cy="9" r="1.2" /><circle cx="15" cy="15" r="1.2" /><circle cx="15" cy="9" r="1.2" /><circle cx="9" cy="15" r="1.2" /></svg>';
  const ICON_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" /></svg>';
  const ICON_SHARE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>';

  function mount(root) {
    const XT = window.XMASTREE;
    XT.injectCss();
    injectCss();
    const API = window.TREEAPI;
    const F = window.FUNNEL;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let data = null;      // { count, items, mine, preview }
    let step = '';        // draw | tag | write, while making a decoration
    let pane = '';        // the open panel: make | read | mine | error, or '' for none
    let reading = null;   // the wish open in the read panel
    let view = null;      // the 3D tree
    let flat = false;     // no 3D: wishes as a list
    const draft = { base: BASES[0][0], ink: INKS[0][0], size: 1, strokes: [], underlay: null, tag: 'kraft', wish: '', name: window.ACCOUNT?.profile().name || '' };
    let editing = false;
    let busy = false;
    let hideMine = false;   // while a bunny carries yours up the tree
    let offerLater = false; // the berries popup waits until you close the wish a bunny brought you
    const hoped = new Set(); // wishes you left an "I hope it comes true" on
    const syncHoped = () => (data?.hoped || []).forEach((id) => hoped.add(id));
    let timer = 0;
    const imgs = new Map(); // key -> loaded Image of a drawing

    root.innerHTML = `
      <section class="wt-app">
        <div class="xt-view wt-scene" data-mode="loading">
          <canvas class="xt-2d" width="10" height="10" aria-hidden="true"></canvas>
          <p class="wt-loading" data-loading>Getting the tree ready</p>
        </div>
        <header class="wt-top">
          <a class="wt-round" href="#/" aria-label="Close the tree and go to Berry Burrow">${ICON_X}</a>
          <div class="wt-titles">
            <h1>Christmas wish</h1>
            <p class="wt-meta"><b>2026</b><span data-count></span></p>
          </div>
          <button type="button" class="wt-round" data-act="share" aria-label="Share the tree">${ICON_SHARE}</button>
        </header>
        <a class="wt-brand" href="#/" aria-label="Berry Burrow home">Berry Burrow <span aria-hidden="true">&#9825;</span></a>
        <div class="wt-zoom" data-zoom hidden>
          <button type="button" data-z="1" aria-label="Zoom in">+</button>
          <button type="button" data-z="-1" aria-label="Zoom out">&minus;</button>
        </div>
        <div class="wt-dock" data-dock hidden>
          <p class="wt-hint" aria-live="polite" data-hint></p>
          <div class="wt-dock-row" data-dock-new>
            <button type="button" class="wt-quiet wt-rand" data-act="random">${ICON_DICE}Random wish</button>
            <button type="button" class="wt-cta" data-act="make">Hang your wish</button>
          </div>
          <div class="wt-dock-row wt-three" data-dock-mine hidden>
            <button type="button" class="wt-quiet" data-act="mine">Your wish</button>
            <button type="button" class="wt-quiet wt-rand wt-icon" data-act="random2" aria-label="Random wish" title="Random wish">${ICON_DICE}</button>
            <button type="button" class="wt-cta" data-act="invite">Invite friends</button>
          </div>
        </div>

        <aside class="wt-sheet" data-sheet hidden aria-labelledby="wt-sheet-title">
          <div class="wt-handle" aria-hidden="true"></div>
          <button type="button" class="wt-x" data-act="close" aria-label="Close">${ICON_X}</button>

          <div class="wt-pane" data-pane="make" hidden>
            <div class="wt-steps" aria-hidden="true"><span></span><span></span><span></span></div>
            <span class="wt-step-title" data-steptitle></span>
            <h2 data-steph></h2>
            <div class="wt-maker">
              <canvas class="wt-pad" data-pad hidden role="img" aria-label="Your bauble. Draw on it with your finger or mouse."></canvas>
              <div class="wt-pair" data-pair hidden><canvas class="wt-pairball" data-pairball aria-hidden="true"></canvas><canvas class="wt-pairtag" data-pairtag role="img" aria-label="Your tag"></canvas></div>
            </div>
            <div class="wt-pane" data-step="draw" hidden>
              <span class="wt-label">Bauble colour</span>
              <div class="wt-swatches" role="group" aria-label="Bauble colour">${BASES.map(([c, l]) => `<button type="button" class="wt-sw" data-base="${c}" style="background:${c}" aria-label="${l} bauble" aria-pressed="false"></button>`).join('')}</div>
              <span class="wt-label">Pen</span>
              <div class="wt-swatches" role="group" aria-label="Pen colour">${INKS.map(([c, l]) => `<button type="button" class="wt-sw" data-ink="${c}" style="background:${c}" aria-label="${l} pen" aria-pressed="false"></button>`).join('')}</div>
              <div class="wt-sizes" role="group" aria-label="Pen size">${SIZES.map(([l, w], i) => `<button type="button" class="wt-size" data-size="${i}" aria-label="${l} pen" aria-pressed="false"><i style="width:${Math.round(w * 160)}px;height:${Math.round(w * 160)}px"></i></button>`).join('')}</div>
              <div class="wt-row">
                <button type="button" class="wt-small" data-act="undo">Undo</button>
                <button type="button" class="wt-small" data-act="clear">Start over</button>
              </div>
              <p class="wt-err" data-err="draw" role="alert" hidden></p>
              <button type="button" class="wt-cta wt-block" data-act="to-tag">Next: pick a tag</button>
            </div>
            <div class="wt-pane" data-step="tag" hidden>
              <div class="wt-tags" role="group" aria-label="Tags">${TAGS.map((t) => `<button type="button" class="wt-tagbtn" data-tag="${t.id}" aria-pressed="false"><canvas width="108" height="144" aria-hidden="true"></canvas>${t.label}</button>`).join('')}</div>
              <div class="wt-row">
                <button type="button" class="wt-quiet" data-act="to-draw">Back</button>
                <button type="button" class="wt-cta" data-act="to-write">Next: write it</button>
              </div>
            </div>
            <div class="wt-pane" data-step="write" hidden>
              <label class="wt-field"><span class="wt-label">Your wish</span>
                <textarea data-in="wish" rows="2" maxlength="${XT.MAX_WISH}" placeholder="What do you wish for next year?"></textarea></label>
              <label class="wt-field"><span class="wt-label">Sign it (optional)</span>
                <input data-in="name" maxlength="24" placeholder="Leave empty to stay anonymous" autocomplete="nickname" /></label>
              <p class="wt-note">Everyone can read the wishes on the tree, so leave out anything private.</p>
              <p class="wt-err" data-err="write" role="alert" hidden></p>
              <div class="wt-row">
                <button type="button" class="wt-quiet" data-act="to-tag2">Back</button>
                <button type="button" class="wt-cta" data-act="hang">Hang it</button>
              </div>
            </div>
          </div>

          <div class="wt-pane" data-pane="read" hidden>
            <h2 class="sr-only" data-readh></h2>
            <p class="wt-gift" data-gift hidden>A bunny brought you a wish from someone on the tree.</p>
            <canvas class="wt-readball" width="300" height="330" aria-hidden="true" data-readball></canvas>
            <div class="wt-tagcard">
              <span class="wt-sticker" data-sticker hidden aria-hidden="true">${ICON_STAR}</span>
              <p class="wt-wish" data-readwish></p>
              <p class="wt-from" data-readfrom></p>
            </div>
            <button type="button" class="wt-hope" data-act="hope">${ICON_STAR}I hope it comes true</button>
            <p class="wt-hoped" data-hoped tabindex="-1" hidden>${ICON_STAR}You hoped for this one</p>
            <div class="wt-row" data-giftrow hidden>
              <button type="button" class="wt-quiet" data-act="random4">Another wish</button>
              <button type="button" class="wt-quiet" data-act="close2">See the tree</button>
            </div>
            <div class="wt-pager" data-pager>
              <button type="button" data-act="prev" aria-label="Previous wish">&lsaquo; Prev</button>
              <button type="button" class="wt-rand" data-act="random3">${ICON_DICE}Random</button>
              <button type="button" data-act="next" aria-label="Next wish">Next &rsaquo;</button>
            </div>
            <span class="wt-pos" data-readpos></span>
            <button type="button" class="wt-quiet wt-block" data-act="make2">Hang your own wish</button>
            <button type="button" class="wt-link" data-act="report" hidden>Report this wish</button>
          </div>

          <div class="wt-pane" data-pane="mine" hidden>
            <h2>Your wish</h2>
            <canvas class="wt-readball" width="300" height="330" aria-hidden="true" data-mineball></canvas>
            <div class="wt-tagcard">
              <p class="wt-wish" data-minewish></p>
              <p class="wt-from" data-minefrom></p>
            </div>
            <p class="wt-hopes" data-minehopes></p>
            <p class="wt-err" data-minehidden hidden>Hidden for now: people reported it, and it stays hidden until it has been checked. Change the wish to show it again.</p>
            <button type="button" class="wt-quiet wt-block" data-act="find">Find it on the tree</button>
            <div class="wt-row">
              <button type="button" class="wt-small" data-act="edit">Change it</button>
              <button type="button" class="wt-small" data-act="remove">Take it down</button>
            </div>
          </div>

          <div class="wt-pane" data-pane="error" hidden>
            <h2>The tree didn't load</h2>
            <p class="wt-note" data-errtext></p>
            <button type="button" class="wt-cta wt-block" data-act="retry">Try again</button>
          </div>
          <span id="wt-sheet-title" class="sr-only" data-sheettitle></span>
        </aside>
      </section>`;

    const $ = (s) => root.querySelector(s);
    const app = $('.wt-app');
    const viewEl = $('.wt-scene');
    const sheet = $('[data-sheet]');
    const hint = $('[data-hint]');
    const pad = $('[data-pad]');
    // The hint fades after a few seconds, so the bunnies under the tree stay in view
    let hintTimer = 0;
    new MutationObserver(() => {
      clearTimeout(hintTimer);
      if (hint.textContent) hintTimer = setTimeout(() => { hint.textContent = ''; }, 6000);
    }).observe(hint, { childList: true, characterData: true, subtree: true });
    document.body.classList.add('wt-full');

    // ---------- The panel over the tree ----------
    let opener = null;
    function openPane(name, title) {
      if (!sheet.hidden && pane === name) return;
      if (sheet.hidden) opener = document.activeElement;
      pane = name;
      sheet.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== name; });
      $('[data-sheettitle]').textContent = title;
      sheet.hidden = false;
      sheet.scrollTop = 0;
      app.dataset.sheet = name;
      sheet.querySelector('[data-act="close"]').focus({ preventScroll: true });
    }
    function closePane() {
      if (sheet.hidden) return;
      sheet.hidden = true;
      pane = '';
      step = '';
      delete app.dataset.sheet;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      if (offerLater) { offerLater = false; offerNow(900); }
    }
    $('[data-act="close"]').addEventListener('click', closePane);
    const onKey = (e) => { if (e.key === 'Escape' && !dialog && root.isConnected) closePane(); };
    document.addEventListener('keydown', onKey);

    // ---------- Making a decoration (3 steps) ----------
    const press = () => {
      root.querySelectorAll('[data-base]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.base === draft.base)));
      root.querySelectorAll('[data-ink]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ink === draft.ink)));
      root.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.size) === draft.size)));
      root.querySelectorAll('[data-tag]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tag === draft.tag)));
    };
    function drawPad() {
      if (step !== 'draw') return;
      const [w] = sizeCanvas(pad);
      paintBauble(pad.getContext('2d'), w, draft);
    }
    function drawPair() {
      if (step !== 'tag' && step !== 'write') return;
      const ball = $('[data-pairball]'), tag = $('[data-pairtag]');
      const [bw, bh] = sizeCanvas(ball);
      drawBaubleScene(ball.getContext('2d'), bw, bh, (c, size) => paintBauble(c, size, draft));
      const [tw, th] = sizeCanvas(tag);
      drawTag(tag.getContext('2d'), tw, th, draft.tag, draft.wish.trim(), draft.name.trim(), { placeholder: step === 'write' ? 'Your wish goes here' : '' });
    }
    const drawMaker = () => (step === 'draw' ? drawPad() : drawPair());
    const STEPS = {
      draw: ['Step 1 of 3', 'Draw your decoration', 'Draw on the bauble with your finger or mouse.'],
      tag: ['Step 2 of 3', 'Pick a tag for your wish', 'Your wish goes on the tag. It hangs beside your bauble.'],
      write: ['Step 3 of 3', 'Write your wish', 'Your tag shows the wish as you type.'],
    };
    function setStep(next) {
      step = next;
      openPane('make', 'Hang your wish');
      const n = Object.keys(STEPS).indexOf(next);
      sheet.querySelectorAll('.wt-steps span').forEach((s, i) => { if (i <= n) s.setAttribute('data-on', ''); else s.removeAttribute('data-on'); });
      $('[data-steptitle]').textContent = STEPS[next][0];
      $('[data-steph]').textContent = STEPS[next][1];
      sheet.querySelectorAll('[data-step]').forEach((p) => { p.hidden = p.dataset.step !== next; });
      pad.hidden = next !== 'draw';
      $('[data-pair]').hidden = next === 'draw';
      press();
      if (next === 'write') { $('[data-in="wish"]').value = draft.wish; $('[data-in="name"]').value = draft.name; $('[data-err="write"]').hidden = true; }
      requestAnimationFrame(drawMaker);
    }
    function startMaking() {
      if (data?.mine) { openMine(); return; }
      editing = false;
      setStep('draw');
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

    function artCanvas(px) { const cv = document.createElement('canvas'); cv.width = cv.height = px; paintBauble(cv.getContext('2d'), px, draft, { shine: false }); return cv; }
    function exportArt() {
      const cv = artCanvas(ART_PX);
      const make = artCanvas;
      let url = cv.toDataURL('image/png');
      if (url.length > 15000) {
        const webp = cv.toDataURL('image/webp', 0.85);
        url = webp.startsWith('data:image/webp') && webp.length <= 15000 ? webp : make(64).toDataURL('image/png');
      }
      return url;
    }

    $('[data-act="to-tag"]').addEventListener('click', () => {
      if (!draft.strokes.length && !draft.underlay) {
        const e = $('[data-err="draw"]'); e.textContent = 'Draw something on your bauble first: a heart, a star, your initials.'; e.hidden = false; return;
      }
      setStep('tag');
    });
    $('[data-act="to-draw"]').addEventListener('click', () => setStep('draw'));
    $('[data-act="to-write"]').addEventListener('click', () => { setStep('write'); $('[data-in="wish"]').focus({ preventScroll: true }); });
    $('[data-act="to-tag2"]').addEventListener('click', () => setStep('tag'));
    $('[data-in="wish"]').addEventListener('input', (e) => { draft.wish = e.target.value; $('[data-err="write"]').hidden = true; drawPair(); });
    $('[data-in="name"]').addEventListener('input', (e) => { draft.name = e.target.value; drawPair(); });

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
    // Every wish in reading order: yours first, then everyone else's
    const allWishes = () => [...(data?.mine ? [{ ...data.mine, id: 'mine', mine: true }] : []), ...others()];

    function drawDock() {
      if (!data) return;
      const n = data.count || 0;
      $('[data-count]').textContent = n ? ` · ${fmt(n)} ${n === 1 ? 'wish' : 'wishes'} hanging${data.preview ? ' (samples for now)' : ''}` : '';
      $('[data-dock]').hidden = false;
      $('[data-dock-new]').hidden = !!data.mine;
      $('[data-dock-mine]').hidden = !data.mine;
    }
    function drawTree() {
      if (!data) return;
      drawDock();
      if (view) {
        const m = hideMine ? null : data.mine;
        const mine = m ? { key: `mine:${m.v || 0}`, seed: 7, img: mineImg(), tag: m.tag, a: m.a, h: toLocal(m.h) } : null;
        view.setShared(others().map(itemFor), { mine, cols: ['#ffd98a', '#f4b7a1', '#f7e3b0', '#e9a36f'] });
      } else if (flat) {
        let list = viewEl.querySelector('.wt-list');
        if (!list) { list = document.createElement('ul'); list.className = 'wt-list'; viewEl.appendChild(list); }
        const all = allWishes();
        list.innerHTML = all.map((it, i) => `<li><button type="button" data-li="${i}"><canvas width="80" height="80" aria-hidden="true"></canvas><span>${esc(it.wish)}<small>${it.mine ? 'Your wish' : it.name ? `from ${esc(it.name)}` : 'from someone'}${it.sample ? ' · sample' : ''}</small></span></button></li>`).join('');
        list.querySelectorAll('[data-li]').forEach((b) => {
          const it = all[Number(b.dataset.li)];
          paintThumb(b.querySelector('canvas'), it.mine ? mineImg() : imgs.get(keyOf(it)), it.mine ? 7 : it.id);
          b.addEventListener('click', () => read(it.id));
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
      if (view || flat) { drawTree(); return Promise.resolve(); }
      const weak = navigator.deviceMemory < 2 || navigator.hardwareConcurrency < 4 || navigator.connection?.saveData;
      const test = document.createElement('canvas');
      const webgl = !!(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
      const done = () => { $('[data-loading]').hidden = true; };
      const useList = () => { flat = true; viewEl.dataset.mode = 'list'; done(); drawTree(); hint.textContent = 'Tap a wish to read it.'; };
      if (weak || !webgl || /[?&]flat\b/.test(location.search)) { useList(); return Promise.resolve(); }
      return load3D()
        .then((m) => {
          if (!viewEl.isConnected) return;
          view = m.mount(viewEl, { kinds: XT.ORNS.map((o) => o.id), shared: true, cozy: true, fill: true, reduce, onTapTree: () => {}, onTapOrn: read });
          viewEl.dataset.mode = '3d';
          $('[data-zoom]').hidden = false;
          done();
          hint.textContent = 'Drag to turn the tree. Tap a decoration to read its wish.';
          drawTree();
        })
        .catch((e) => { console.warn('wish tree 3D failed', e); useList(); });
    }

    async function refresh(first = false) {
      try {
        data = await API.get();
        syncHoped();
        if (first) await show3D(); else drawTree();
        if (pane === 'mine' && data.mine) fillMine();
        fetchArt();
      } catch (e) {
        if (first || !data) { $('[data-loading]').hidden = true; $('[data-errtext]').textContent = e.message; openPane('error', 'The tree didn\'t load'); }
      }
    }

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
    const showMine = () => {
      if (view && data?.mine) { view.focus(data.mine.a, toLocal(data.mine.h)); hint.textContent = 'Yours is the one with the gold glow.'; }
    };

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
      sound.wake(); // sound has to start from a tap
      try {
        data = await API.hang({ kind: 'drawn', art: exportArt(), tag: draft.tag, a: Math.round(spot.a * 1000) / 1000, h: Math.round(spot.h * 1000) / 1000, wish, name: draft.name.trim() });
        syncHoped();
        editing = false;
        closePane();
        fetchArt();
        if (first && view && !reduce) {
          // Bunny delivery (pnw, Dec 15): a bunny carries your bauble up the tree and hangs it
          hideMine = true;
          drawTree();
          hint.textContent = 'A bunny is taking your decoration up the tree.';
          sound.hops();
          view.deliver(data.mine.a, toLocal(data.mine.h), artCanvas(128), () => {
            hideMine = false;
            drawTree();
            sound.bell();
            hint.textContent = 'Your wish is on the tree. Yours has the gold glow.';
          });
          setTimeout(giftWish, 5000);
        } else {
          drawTree();
          sound.bell();
          // a beat on the whole tree, then in to yours
          setTimeout(showMine, reduce ? 0 : 700);
          if (first) setTimeout(giftWish, reduce ? 600 : 1800);
        }
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
      } finally {
        busy = false; btn.disabled = false; btn.textContent = 'Hang it';
      }
    });

    const offerNow = (delay) => F?.offer(FESTIVAL, { game: 'wishtree', body: 'A Christmas gift for hanging a wish.', share: inviteInfo(), delay });
    // Wish reply (pnw, Dec 15): after you hang yours, a bunny brings you someone else's wish to read.
    // The berries popup waits until you close it.
    function giftWish() {
      if (!root.isConnected) return;
      const pool = others().filter((x) => !hoped.has(x.id));
      const list = pool.length ? pool : others();
      if (!list.length || (pane && pane !== 'read')) { offerNow(600); return; }
      const it = list[Math.floor(Math.random() * list.length)];
      $('[data-gift]').textContent = 'A bunny brought you a wish from someone on the tree.';
      read(it.id, { gift: true });
      offerLater = true;
    }

    // Soft sounds: little rising steps while the bunny hops, and a bell when it hangs yours. Quiet, and
    // only after a tap.
    const sound = (() => {
      let ac = null;
      const wake = () => {
        try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; }
      };
      const tone = (f, at, len, vol, type = 'sine') => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(vol, at + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, at + len);
        o.connect(g).connect(ac.destination);
        o.start(at); o.stop(at + len + 0.05);
      };
      return {
        wake,
        hops() { if (!ac) return; const t = ac.currentTime; [523.3, 587.3, 659.3, 784].forEach((f, i) => tone(f, t + 0.95 + i * 0.5, 0.18, 0.05, 'triangle')); },
        bell() { if (!ac) return; const t = ac.currentTime; [[1318.5, 0], [1568, 0.11], [2093, 0.22]].forEach(([f, d]) => { tone(f, t + d, 1.4, 0.06); tone(f * 2.76, t + d, 0.5, 0.015); }); },
        tick() { if (!ac) return; const t = ac.currentTime; tone(1568, t, 0.5, 0.05); tone(2093, t + 0.08, 0.7, 0.04); },
      };
    })();

    function showHope(it, pop = false) {
      const own = it.mine;
      const did = !own && hoped.has(it.id);
      $('[data-act="hope"]').hidden = own || did;
      $('[data-hoped]').hidden = !did;
      const st = $('[data-sticker]');
      st.hidden = !did;
      st.classList.toggle('wt-pop', did && pop);
    }
    $('[data-act="hope"]').addEventListener('click', async () => {
      const it = reading;
      if (!it || it.mine || hoped.has(it.id)) return;
      sound.wake();
      hoped.add(it.id);
      showHope(it, true);
      sound.tick();
      $('[data-hoped]').focus?.();
      try { await API.hope(it.id); } catch (ex) {
        hoped.delete(it.id);
        if (reading === it) showHope(it);
        hint.textContent = ex.message;
      }
    });

    // ---------- Your own decoration ----------
    function paintBall(cv, it) {
      const c = cv.getContext('2d');
      const img = it.mine ? mineImg() : imgs.get(keyOf(it));
      if (img) drawBaubleScene(c, cv.width, cv.height, img);
      else {
        c.clearRect(0, 0, cv.width, cv.height);
        const seed = it.mine ? 7 : it.id;
        load3D().then((m) => drawBaubleScene(c, cv.width, cv.height, (cc, size) => m.doodle(cc, 0, 0, size, seed))).catch(() => {});
      }
    }
    function fillMine() {
      const m = data.mine;
      $('[data-minewish]').textContent = `“${m.wish}”`;
      $('[data-minefrom]').textContent = m.name ? `from ${m.name}` : 'Not signed';
      $('[data-minehidden]').hidden = !m.hidden;
      const n = m.hopes || 0;
      $('[data-minehopes]').innerHTML = n
        ? `${ICON_STAR}<span><b>${fmt(n)} ${n === 1 ? 'person hopes' : 'people hope'}</b> it comes true${data.preview ? ' (samples for now)' : ''}</span>`
        : 'No hopes on it yet. When people read your wish, they can leave an \u201cI hope it comes true\u201d.';
      paintBall($('[data-mineball]'), { ...m, mine: true });
    }
    function openMine() {
      if (!data?.mine) { startMaking(); return; }
      openPane('mine', 'Your wish');
      fillMine();
    }
    $('[data-act="mine"]').addEventListener('click', openMine);
    $('[data-act="find"]').addEventListener('click', () => { if (matchMedia('(max-width: 899px)').matches) closePane(); showMine(); });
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
      setStep('draw');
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
            closePane();
            drawTree();
            hint.textContent = 'Your decoration is down. Hang a new one any time.';
          } catch (ex) { hint.textContent = ex.message; }
        });
      });
    });
    const inviteInfo = () => ({
      url: F ? F.shareUrl('#/tree', FESTIVAL) : `${location.href.split('#')[0]}#/tree`,
      title: 'Christmas wish',
      text: data?.mine
        ? 'I drew a decoration and hung my wish on the big Christmas tree. Make yours and hang it next to mine.'
        : 'One big Christmas tree for everyone. Draw a decoration, write a wish and hang it.',
    });
    $('[data-act="invite"]').addEventListener('click', (e) => F?.share(FESTIVAL, inviteInfo(), e.currentTarget, 'wishtree'));
    $('[data-act="share"]').addEventListener('click', (e) => F?.share(FESTIVAL, inviteInfo(), e.currentTarget, 'wishtree'));
    $('[data-act="make"]').addEventListener('click', startMaking);
    $('[data-act="make2"]').addEventListener('click', startMaking);
    $('[data-act="retry"]').addEventListener('click', () => { closePane(); $('[data-loading]').hidden = false; refresh(true); });
    root.querySelectorAll('[data-z]').forEach((b) => b.addEventListener('click', () => view?.zoom(Number(b.dataset.z))));

    // ---------- Reading and reporting ----------
    function read(id, { gift = false } = {}) {
      if (id === 'pending' || !data) return;
      const all = allWishes();
      const i = all.findIndex((x) => x.id === id);
      if (i < 0) return;
      const it = all[i];
      reading = it;
      const title = gift ? 'A bunny brought you a wish' : it.mine ? 'Your wish' : it.name ? `A wish from ${it.name}` : 'A wish';
      openPane('read', title);
      const rp = $('[data-pane="read"]');
      rp.classList.toggle('wt-gift-on', gift);
      $('[data-gift]').hidden = !gift;
      $('[data-giftrow]').hidden = !gift;
      $('[data-pager]').hidden = gift;
      $('[data-readpos]').hidden = gift;
      showHope(it);
      $('[data-readh]').textContent = title;
      $('[data-readwish]').textContent = `“${it.wish}”`;
      $('[data-readfrom]').innerHTML = `${it.mine ? 'Your wish' : it.name ? `from <b>${esc(it.name)}</b>` : 'from someone'}${it.sample ? '<span class="wt-chip">Sample</span>' : ''}`;
      $('[data-readpos]').textContent = `${i + 1} of ${fmt(all.length)}`;
      $('[data-act="prev"]').disabled = i === 0;
      $('[data-act="next"]').disabled = i === all.length - 1;
      $('[data-act="make2"]').hidden = !!data.mine || gift;
      $('[data-act="report"]').hidden = it.mine || it.sample;
      paintBall($('[data-readball]'), it);
    }
    const step1 = (d) => {
      const all = allWishes();
      const i = all.findIndex((x) => x.id === reading?.id);
      const it = all[i + d];
      if (!it) return;
      read(it.id);
      // turn the tree to it, on wide screens where the panel leaves the tree in view
      if (view && matchMedia('(min-width: 900px)').matches) view.focus(it.a, toLocal(it.h));
    };
    // A wish picked at random, not the one open now
    function randomWish() {
      const all = allWishes().filter((x) => x.id !== reading?.id);
      if (!all.length) return;
      const it = all[Math.floor(Math.random() * all.length)];
      read(it.id);
      if (view && matchMedia('(min-width: 900px)').matches) view.focus(it.a, toLocal(it.h));
    }
    ['random', 'random2', 'random3'].forEach((a) => $(`[data-act="${a}"]`).addEventListener('click', randomWish));
    $('[data-act="random4"]').addEventListener('click', () => {
      const pool = others().filter((x) => x.id !== reading?.id && !hoped.has(x.id));
      const list = pool.length ? pool : others().filter((x) => x.id !== reading?.id);
      if (list.length) read(list[Math.floor(Math.random() * list.length)].id, { gift: true });
      $('[data-gift]').textContent = 'Another wish from the tree.';
    });
    $('[data-act="close2"]').addEventListener('click', closePane);
    $('[data-act="prev"]').addEventListener('click', () => step1(-1));
    $('[data-act="next"]').addEventListener('click', () => step1(1));
    $('[data-act="report"]').addEventListener('click', () => reading && confirmReport(reading));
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

    const onResize = () => { if (!root.isConnected) return; drawMaker(); };
    window.addEventListener('resize', onResize);
    // Leaving the tree: put Berry Burrow's header and footer back
    const onLeave = () => {
      if (location.hash.startsWith('#/tree')) return;
      document.body.classList.remove('wt-full');
      window.removeEventListener('hashchange', onLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onKey);
      clearInterval(timer);
    };
    window.addEventListener('hashchange', onLeave);

    F?.track('start', FESTIVAL, { game: 'wishtree' });
    refresh(true);
    timer = setInterval(() => {
      if (!root.isConnected || !$('.wt-app')) { clearInterval(timer); return; }
      if (!document.hidden && !busy && pane !== 'make') refresh();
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
    // old links; app.js sends #/play/wishtree to #/tree before it gets here
    wishtree: { title: 'Christmas wish', back: { href: '#/festive/christmas', label: 'Festive activities' }, mount: () => location.replace('#/tree') },
  });
  window.VIEWS = Object.assign(window.VIEWS || {}, {
    tree: { title: 'Christmas wish', mount: (root) => mount(root) },
    wishreview: { title: 'Wish review', mount: review },
  });
})();
