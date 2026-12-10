// Christmas and New Year postcard: pick a front, write to someone you love, add a stamp, send the link.
// The person who opens it reads the card and gets 50 berries by signing up (funnel.js), so every
// postcard sent can bring one new person into the burrow.
//
//   #/play/postcard          make a postcard
//   #/play/postcard/<code>   open a postcard someone sent (everything lives in the link, no server)
//
// Each side is a 600 x 400 canvas drawn at 2x.

(() => {
  // ---- Edit the ready-made messages here ----
  const SAMPLES = [
    'Thank you for every small thing you did for me this year. I noticed all of them.',
    'Wishing you warm socks, long naps and good news all winter.',
    'This year was better because you were in it. See you soon.',
    'I hope the new year is gentle with you. You deserve it.',
    'Missing you a little extra this December. Let us get dessert soon.',
    'To more laughing, more snacks and more of us next year.',
  ];
  const MAX_MSG = 180;
  const MAX_NAME = 24;
  const W = 600;
  const H = 400;
  const SCALE = 2;

  const year = () => { const d = new Date(); return d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(); };

  const FRONTS = [
    { id: 'tree', label: 'Bunny and tree', festival: 'christmas' },
    { id: 'house', label: 'Snowy house', festival: 'christmas' },
    { id: 'gift', label: 'A gift for you', festival: 'christmas' },
    { id: 'newyear', label: 'New Year', festival: 'newyear' },
  ];
  const STAMPS = [
    { id: 'berry', label: 'Strawberry', bg: '#f9e6e9' },
    { id: 'snow', label: 'Snowflake', bg: '#dfe9f5' },
    { id: 'heart', label: 'Heart', bg: '#fbe3d6' },
    { id: 'bunny', label: 'Bunny', bg: '#e3efe0' },
  ];

  // ---------- Share codes: base64url of [1, front, stamp, to, message, from] ----------
  const b64 = {
    enc: (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
  };
  const encode = (c) => b64.enc(JSON.stringify([1, c.front, c.stamp, c.to, c.msg, c.from]));
  function decode(code) {
    try {
      const [v, front, stamp, to, msg, from] = JSON.parse(b64.dec(code));
      if (v !== 1 || !FRONTS.some((f) => f.id === front)) return null;
      const s = (x, n) => String(x || '').slice(0, n);
      return { front, stamp: STAMPS.some((t) => t.id === stamp) ? stamp : 'berry', to: s(to, MAX_NAME), msg: s(msg, MAX_MSG), from: s(from, MAX_NAME) };
    } catch { return null; }
  }
  const festivalOf = (front) => FRONTS.find((f) => f.id === front)?.festival || 'christmas';

  // ---------- Drawing ----------
  const ell = (c, x, y, rx, ry, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fillStyle = f; c.fill(); };
  const rect = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
  const tri = (c, x1, y1, x2, y2, x3, y3, f) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.closePath(); c.fillStyle = f; c.fill(); };
  function heart(c, x, y, r, f) {
    c.beginPath();
    c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
    c.fillStyle = f; c.fill();
  }
  function star(c, x, y, r, f) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath(); c.fillStyle = f; c.fill();
  }
  function snowflake(c, x, y, r, col, lw = 2) {
    c.save(); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
      c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      const mx = x + Math.cos(a) * r * 0.6, my = y + Math.sin(a) * r * 0.6;
      [-0.6, 0.6].forEach((d) => { c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + Math.cos(a + d) * r * 0.3, my + Math.sin(a + d) * r * 0.3); c.stroke(); });
    }
    c.restore();
  }
  // Fixed "random" so a card always looks the same
  function dots(c, n, seed, col, maxY = H) {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.fillStyle = col;
    for (let i = 0; i < n; i++) { c.beginPath(); c.arc(rnd() * W, rnd() * maxY, 1.5 + rnd() * 2.5, 0, Math.PI * 2); c.fill(); }
  }
  function bunny(c, x, y, s, { scarf = '#c2386f', body = '#ffffff', look = 0 } = {}) {
    c.save(); c.translate(x, y); c.scale(s, s);
    ell(c, -16, -92, 10, 30, body, -0.12); ell(c, 16, -92, 10, 30, body, 0.12);
    ell(c, -16, -90, 5, 21, '#f4b6c8', -0.12); ell(c, 16, -90, 5, 21, '#f4b6c8', 0.12);
    ell(c, 0, 6, 40, 44, body);
    ell(c, 0, -46, 36, 32, body);
    rect(c, -30, -20, 60, 12, 6, scarf);
    rect(c, 12, -14, 12, 30, 5, scarf);
    c.fillStyle = '#221d33';
    c.beginPath(); c.arc(-12 + look, -48, 3.6, 0, Math.PI * 2); c.arc(12 + look, -48, 3.6, 0, Math.PI * 2); c.fill();
    ell(c, look, -38, 4, 3, '#c2386f');
    ell(c, -22, -36, 6, 3.6, 'rgba(242,140,170,0.5)'); ell(c, 22, -36, 6, 3.6, 'rgba(242,140,170,0.5)');
    ell(c, -18, 46, 14, 8, body); ell(c, 18, 46, 14, 8, body);
    c.restore();
  }
  function title(c, text, x, y, size, col, align = 'left') {
    c.save(); c.fillStyle = col; c.font = `italic 500 ${size}px "Playfair Display", Georgia, serif`; c.textAlign = align; c.fillText(text, x, y); c.restore();
  }

  const FRONT_ART = {
    tree(c) {
      c.fillStyle = '#c74a5a'; c.fillRect(0, 0, W, H);
      dots(c, 60, 7, 'rgba(255,255,255,0.35)');
      ell(c, 300, 430, 420, 90, '#fbf7f0');
      // tree
      rect(c, 422, 318, 24, 34, 4, '#8a5a3a');
      tri(c, 434, 120, 360, 230, 508, 230, '#2f5d50');
      tri(c, 434, 170, 344, 290, 524, 290, '#2f5d50');
      tri(c, 434, 220, 330, 330, 538, 330, '#2f5d50');
      [[410, 200, '#f3d98b'], [458, 214, '#f4b6c8'], [392, 268, '#fff'], [440, 256, '#f3d98b'], [486, 280, '#f4b6c8'], [372, 316, '#f3d98b'], [420, 304, '#fff'], [500, 318, '#fff']]
        .forEach(([x, y, f]) => { c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fillStyle = f; c.fill(); });
      star(c, 434, 116, 18, '#f3d98b');
      rect(c, 488, 318, 40, 30, 4, '#f3d98b'); rect(c, 504, 318, 8, 30, 0, '#c2386f');
      bunny(c, 230, 300, 1, { scarf: '#2f5d50', look: 3 });
      title(c, 'Merry Christmas', 36, 76, 44, '#fff');
    },
    house(c) {
      c.fillStyle = '#36457a'; c.fillRect(0, 0, W, H);
      c.beginPath(); c.arc(500, 78, 30, 0, Math.PI * 2); c.fillStyle = '#fff4d6'; c.fill();
      dots(c, 70, 19, 'rgba(255,255,255,0.55)');
      ell(c, 300, 440, 440, 110, '#fbf7f0');
      // house
      rect(c, 196, 210, 208, 130, 4, '#f6e7cf');
      tri(c, 180, 216, 300, 130, 420, 216, '#c74a5a');
      c.beginPath(); c.moveTo(176, 218); c.lineTo(300, 128); c.lineTo(424, 218); c.lineWidth = 10; c.strokeStyle = '#fff'; c.lineJoin = 'round'; c.stroke();
      rect(c, 352, 140, 22, 46, 2, '#8a5a3a'); rect(c, 348, 136, 30, 10, 4, '#fff');
      rect(c, 220, 242, 46, 40, 4, '#ffd98a'); rect(c, 334, 242, 46, 40, 4, '#ffd98a');
      c.fillStyle = '#f6e7cf'; c.fillRect(241, 242, 4, 40); c.fillRect(355, 242, 4, 40); c.fillRect(220, 260, 46, 4); c.fillRect(334, 260, 46, 4);
      rect(c, 282, 270, 36, 70, 4, '#2f5d50'); c.beginPath(); c.arc(309, 308, 3, 0, Math.PI * 2); c.fillStyle = '#f3d98b'; c.fill();
      c.beginPath(); c.arc(300, 254, 12, 0, Math.PI * 2); c.lineWidth = 5; c.strokeStyle = '#2f5d50'; c.stroke();
      bunny(c, 470, 330, 0.62, { scarf: '#c74a5a', look: -3 });
      title(c, 'Warm wishes', 36, 76, 44, '#fff');
    },
    gift(c) {
      c.fillStyle = '#f4d6de'; c.fillRect(0, 0, W, H);
      [[70, 300, 10], [540, 90, 12], [500, 330, 9], [120, 150, 8], [560, 220, 7]].forEach(([x, y, r]) => heart(c, x, y, r, '#fff'));
      bunny(c, 300, 300, 1.15, { scarf: '#fff', look: 0 });
      // gift held in front
      rect(c, 254, 282, 92, 70, 6, '#c2386f');
      rect(c, 292, 282, 16, 70, 0, '#fff'); rect(c, 254, 308, 92, 14, 0, '#fff');
      ell(c, 288, 276, 16, 9, '#fff', -0.4); ell(c, 312, 276, 16, 9, '#fff', 0.4);
      title(c, 'A little something for you', 300, 60, 34, '#221d33', 'center');
    },
    newyear(c) {
      c.fillStyle = '#221d33'; c.fillRect(0, 0, W, H);
      dots(c, 30, 31, 'rgba(255,255,255,0.3)', 300);
      const burst = (x, y, r, col) => {
        c.save(); c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round';
        for (let i = 0; i < 14; i++) {
          const a = (i * Math.PI * 2) / 14;
          c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke();
        }
        c.restore();
      };
      burst(120, 210, 62, '#f3d98b'); burst(482, 196, 56, '#f4b6c8'); burst(300, 176, 34, '#b5dcc0');
      ell(c, 300, 450, 420, 90, '#36457a');
      bunny(c, 300, 340, 0.8, { scarf: '#f3d98b', look: 0 });
      title(c, 'Happy New Year', 300, 70, 44, '#fff', 'center');
      c.save(); c.fillStyle = '#f3d98b'; c.font = '600 22px Montserrat, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(String(year()), 300, 108); c.restore();
    },
  };

  const STAMP_ART = {
    berry(c, x, y) {
      c.beginPath(); c.moveTo(x, y - 14); c.bezierCurveTo(x + 22, y - 16, x + 22, y + 10, x, y + 22); c.bezierCurveTo(x - 22, y + 10, x - 22, y - 16, x, y - 14); c.fillStyle = '#e0406e'; c.fill();
      tri(c, x - 12, y - 16, x, y - 24, x + 12, y - 16, '#7fae74');
      c.fillStyle = '#ffd9e3'; [[-6, -2], [6, -2], [0, 8], [-5, 14], [5, 14]].forEach(([a, b]) => { c.beginPath(); c.arc(x + a, y + b, 1.6, 0, Math.PI * 2); c.fill(); });
    },
    snow(c, x, y) { snowflake(c, x, y, 22, '#36457a', 3); },
    heart(c, x, y) { heart(c, x, y + 2, 22, '#c74a5a'); },
    bunny(c, x, y) { bunny(c, x, y + 18, 0.32, { scarf: '#c2386f' }); },
  };

  function drawStamp(c, id, x, y, w, h) {
    const s = STAMPS.find((t) => t.id === id) || STAMPS[0];
    // perforated edge: white paper with little bites
    c.save();
    rect(c, x, y, w, h, 2, '#fff');
    c.globalCompositeOperation = 'destination-out';
    const step = 10;
    for (let i = x + step / 2; i < x + w; i += step) { c.beginPath(); c.arc(i, y, 3, 0, Math.PI * 2); c.arc(i, y + h, 3, 0, Math.PI * 2); c.fill(); }
    for (let j = y + step / 2; j < y + h; j += step) { c.beginPath(); c.arc(x, j, 3, 0, Math.PI * 2); c.arc(x + w, j, 3, 0, Math.PI * 2); c.fill(); }
    c.restore();
    rect(c, x + 7, y + 7, w - 14, h - 14, 2, s.bg);
    STAMP_ART[s.id](c, x + w / 2, y + h / 2);
  }

  function wrap(c, text, maxW) {
    const out = [];
    String(text).split('\n').forEach((para) => {
      let line = '';
      para.split(/\s+/).forEach((word) => {
        const test = line ? `${line} ${word}` : word;
        if (c.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
      });
      out.push(line);
    });
    return out;
  }

  function drawFront(c, card) {
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    c.clearRect(0, 0, W, H);
    (FRONT_ART[card.front] || FRONT_ART.tree)(c);
  }

  function drawBack(c, card, placeholder = false) {
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    c.fillStyle = '#fbf7f0'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(34,29,51,0.12)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(352, 40); c.lineTo(352, 360); c.stroke();

    const muted = '#9a93ab';
    const to = card.to || (placeholder ? 'someone you love' : '');
    title(c, `Dear ${to},`, 32, 66, 28, card.to ? '#221d33' : muted);
    c.font = '400 21px Montserrat, system-ui, sans-serif';
    c.fillStyle = card.msg ? '#221d33' : muted;
    const lines = wrap(c, card.msg || (placeholder ? 'Your message goes here' : ''), 300).slice(0, 7);
    lines.forEach((l, i) => c.fillText(l, 32, 112 + i * 31));
    const from = card.from || (placeholder ? 'you' : '');
    title(c, `Love, ${from}`, 32, 350, 26, card.from ? '#221d33' : muted);

    drawStamp(c, card.stamp, 478, 30, 90, 108);
    // postmark
    c.save();
    c.strokeStyle = 'rgba(194,56,111,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.arc(450, 120, 42, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(450, 120, 35, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(194,56,111,0.7)'; c.font = '600 9px Montserrat, system-ui, sans-serif'; c.textAlign = 'center';
    const d = new Date();
    c.fillText('Berry Burrow', 450, 117);
    c.fillText(`${d.toLocaleString('en', { month: 'short' })} ${d.getFullYear()}`, 450, 131);
    [0, 1, 2].forEach((i) => { c.beginPath(); c.moveTo(380, 160 + i * 8); c.bezierCurveTo(400, 154 + i * 8, 420, 166 + i * 8, 440, 160 + i * 8); c.stroke(); });
    c.restore();

    c.strokeStyle = 'rgba(34,29,51,0.16)';
    [236, 280, 324].forEach((y) => { c.beginPath(); c.moveTo(380, y); c.lineTo(568, y); c.stroke(); });
    if (card.to) title(c, card.to, 384, 226, 26, '#221d33');
    c.save(); c.fillStyle = muted; c.font = '500 12px Montserrat, system-ui, sans-serif'; c.textAlign = 'right';
    c.fillText('Berry Burrow ♡', 568, 372); c.restore();
  }

  // ---------- Styles ----------
  const CSS = `
    .pc-stage { max-width: min(640px, calc((100vh - 280px) * 1.5)); }
    .pc-flip { perspective: 1400px; }
    .pc-inner { position: relative; aspect-ratio: 3 / 2; transform-style: preserve-3d; transition: transform 700ms var(--ease); }
    .pc-flip.flipped .pc-inner { transform: rotateY(180deg); }
    .pc-face { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 12px; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 6px 20px rgba(34, 29, 51, 0.10); background: #fbf7f0; }
    .pc-face[data-side="back"] { transform: rotateY(180deg); }
    .pc-flip { cursor: pointer; }
    .pc-env { position: relative; aspect-ratio: 3 / 2; border-radius: 12px; background: #f2e3cc; overflow: hidden; box-shadow: 0 6px 20px rgba(34, 29, 51, 0.10); cursor: pointer; border: 0; width: 100%; padding: 0; font: inherit; color: inherit; }
    .pc-env::before { content: ""; position: absolute; inset: 0 0 auto; height: 58%; background: #e8d3b4; clip-path: polygon(0 0, 100% 0, 50% 100%); transform-origin: top; transition: transform 500ms var(--ease); }
    .pc-env.open::before { transform: scaleY(-1); }
    .pc-env-to { position: absolute; left: 0; right: 0; bottom: 18%; text-align: center; font-family: var(--serif); font-style: italic; font-size: clamp(20px, 4vw, 28px); }
    .pc-env-from { position: absolute; left: 0; right: 0; bottom: 9%; text-align: center; font-size: 13px; color: var(--text-2); }
    .pc-seal { position: absolute; left: 50%; top: 58%; width: 52px; height: 52px; margin: -26px 0 0 -26px; border-radius: 50%; background: var(--accent); display: grid; place-items: center; color: #fff; transition: opacity 300ms var(--ease); }
    .pc-env.open .pc-seal { opacity: 0; }
    .pc-env.gone { animation: pc-drop 400ms var(--ease) forwards; }
    @keyframes pc-drop { to { opacity: 0; transform: translateY(24px); } }
    .pc-show { animation: rise 500ms var(--ease) both; }
    .pc-fronts, .pc-stamps { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .pc-stamps { grid-template-columns: repeat(4, 1fr); }
    .pc-pick { padding: 0; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); overflow: hidden; transition: box-shadow var(--fast) var(--ease); }
    .pc-pick canvas { display: block; width: 100%; }
    .pc-pick[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--accent); }
    .pc-field { display: flex; flex-direction: column; gap: 6px; }
    .pc-field input, .pc-field textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); font: inherit; font-size: 16px; color: var(--text); resize: none; }
    .pc-field input:focus, .pc-field textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
    .pc-count { align-self: flex-end; font-size: 12px; color: var(--text-3); }
    .pc-link { border: 0; background: none; padding: 4px 0; font: inherit; font-size: 14px; color: var(--text-2); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 4px; align-self: flex-start; }
    .pc-link:hover { color: var(--text); }
    .pc-big { font-family: var(--serif); font-size: 24px; line-height: 1.3; }
    @media (max-width: 760px) {
      .pc-stage { max-width: 100%; }
    }`;
  function injectCss() {
    if (document.getElementById('pc-css')) return;
    const st = document.createElement('style');
    st.id = 'pc-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let prefillTo = ''; // "Write one back" fills in who it goes to

  // ---------- Game ----------
  function mount(root, { backHref, backLabel }) {
    injectCss();
    const F = window.FUNNEL;
    const code = location.hash.split('/')[3];
    const got = code ? decode(code) : null;
    const myName = window.ACCOUNT?.profile().name || '';
    const card = got ? { ...got } : { front: new Date().getMonth() === 0 ? 'newyear' : 'tree', stamp: 'berry', to: prefillTo, msg: '', from: myName };
    prefillTo = '';
    let phase = got ? 'envelope' : 'front';
    let sent = false;

    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>${got ? `A postcard for ${esc(got.to || 'you')}` : 'Send a postcard'}</h1>
          ${got ? '' : `
          <ol class="steps" aria-label="Steps">
            <li data-step="front">Pick a front</li>
            <li data-step="write">Write</li>
            <li data-step="send">Stamp and send</li>
          </ol>`}
        </div>

        <div class="game-body">
          <div class="stage pc-stage">
            <button class="pc-env" data-env ${got ? '' : 'hidden'} aria-label="Open the envelope">
              <span class="pc-seal">${window.WALLET?.ICON || ''}</span>
              <span class="pc-env-to">To ${esc(card.to || 'you')}</span>
              <span class="pc-env-from">from ${esc(card.from || 'a friend')}</span>
            </button>
            <div class="pc-flip" data-flip ${got ? 'hidden' : ''} role="button" tabindex="0" aria-label="Turn the postcard over">
              <div class="pc-inner">
                <canvas class="pc-face" data-side="front" width="${W * SCALE}" height="${H * SCALE}" aria-label="Postcard front"></canvas>
                <canvas class="pc-face" data-side="back" width="${W * SCALE}" height="${H * SCALE}" aria-label="Postcard message"></canvas>
              </div>
            </div>
            <p class="stage-hint" aria-live="polite" data-hint></p>
          </div>

          <div>
            <div class="panel" data-panel="front">
              <span class="tool-label">Front</span>
              <div class="pc-fronts">
                ${FRONTS.map((f) => `<button class="pc-pick" data-front="${f.id}" aria-label="${f.label}" aria-pressed="false"><canvas width="${W / 2}" height="${H / 2}"></canvas></button>`).join('')}
              </div>
              <button class="btn btn-primary btn-block" data-go="write">Next: write</button>
            </div>

            <div class="panel" data-panel="write" hidden>
              <label class="pc-field"><span class="tool-label">To</span><input data-in="to" maxlength="${MAX_NAME}" placeholder="Mom, Nok, my best friend" autocomplete="off" /></label>
              <label class="pc-field"><span class="tool-label">Message</span><textarea data-in="msg" rows="4" maxlength="${MAX_MSG}" placeholder="Write something only they would understand"></textarea><span class="pc-count" data-count></span></label>
              <button class="pc-link" data-act="sample">Need words? Try one of ours</button>
              <label class="pc-field"><span class="tool-label">From</span><input data-in="from" maxlength="${MAX_NAME}" placeholder="Your name" autocomplete="nickname" /></label>
              <div class="tool-row">
                <button class="btn btn-secondary btn-sm" data-go="front">Back</button>
                <button class="btn btn-primary btn-sm" data-go="send">Next</button>
              </div>
            </div>

            <div class="panel" data-panel="send" hidden>
              <span class="tool-label">Stamp</span>
              <div class="pc-stamps">
                ${STAMPS.map((s) => `<button class="pc-pick" data-stamp="${s.id}" aria-label="${s.label}" aria-pressed="false"><canvas width="120" height="144"></canvas></button>`).join('')}
              </div>
              <button class="btn btn-primary btn-block" data-act="send">Send postcard</button>
              <button class="btn btn-secondary btn-block" data-act="save">Save picture</button>
              <div class="tool-row">
                <button class="btn btn-secondary btn-sm" data-go="write">Edit</button>
                <button class="btn btn-secondary btn-sm" data-act="another">Make another</button>
              </div>
              <p class="panel-text" data-sent hidden>Sent. Whoever opens it gets ${F?.REWARD || 50} berries to start their own burrow.</p>
            </div>

            <div class="panel" data-panel="envelope" hidden>
              <span class="tool-label">You have mail</span>
              <p class="pc-big">${esc(card.from || 'Someone')} sent you a postcard</p>
              <button class="btn btn-primary btn-block" data-act="open">Open it</button>
            </div>

            <div class="panel" data-panel="read" hidden>
              <span class="tool-label">From ${esc(card.from || 'a friend')}</span>
              <p class="panel-text">Tap the card to turn it over.</p>
              <button class="btn btn-primary btn-block" data-act="reply">Write one back</button>
              <button class="btn btn-secondary btn-block" data-act="save">Save picture</button>
            </div>
          </div>
        </div>
      </section>
    `;

    const $ = (s) => root.querySelector(s);
    const flip = $('[data-flip]');
    const env = $('[data-env]');
    const hint = $('[data-hint]');
    const front = $('[data-side="front"]').getContext('2d');
    const back = $('[data-side="back"]').getContext('2d');
    const festival = () => festivalOf(card.front);

    const paint = () => { drawFront(front, card); drawBack(back, card, !got); };
    const turn = (toBack) => flip.classList.toggle('flipped', toBack ?? !flip.classList.contains('flipped'));
    const press = (attr, val) => root.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)));

    function setPhase(next) {
      phase = next;
      root.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== next; });
      const order = ['front', 'write', 'send'];
      root.querySelectorAll('.steps li').forEach((li) => {
        const d = order.indexOf(li.dataset.step) - order.indexOf(next);
        li.classList.toggle('active', d === 0);
        li.classList.toggle('done', d < 0);
      });
      if (next === 'front') turn(false);
      if (next === 'write' || next === 'send') turn(true);
      hint.textContent = {
        front: 'Pick the picture they will see first',
        write: 'Tap the card to see the front',
        send: 'They get a link. Opening it is free.',
        envelope: 'Tap the envelope',
        read: '',
      }[next] || '';
      if (next === 'write') {
        const first = !card.to ? $('[data-in="to"]') : !card.msg ? $('[data-in="msg"]') : null;
        if (first && matchMedia('(pointer: fine)').matches) first.focus();
      }
    }

    // Thumbnails
    root.querySelectorAll('[data-front]').forEach((b) => {
      const c = b.querySelector('canvas').getContext('2d');
      c.setTransform(0.5, 0, 0, 0.5, 0, 0);
      (FRONT_ART[b.dataset.front])(c);
      b.addEventListener('click', () => { card.front = b.dataset.front; press('data-front', card.front); paint(); turn(false); });
    });
    root.querySelectorAll('[data-stamp]').forEach((b) => {
      const c = b.querySelector('canvas').getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      drawStamp(c, b.dataset.stamp, 6, 6, 108, 132);
      b.addEventListener('click', () => { card.stamp = b.dataset.stamp; press('data-stamp', card.stamp); paint(); });
    });

    // Inputs
    const count = $('[data-count]');
    root.querySelectorAll('[data-in]').forEach((el) => {
      el.value = card[el.dataset.in] || '';
      el.addEventListener('input', () => {
        card[el.dataset.in] = el.value.slice(0, el.dataset.in === 'msg' ? MAX_MSG : MAX_NAME);
        count.textContent = `${card.msg.length} / ${MAX_MSG}`;
        paint();
      });
    });
    count.textContent = `${card.msg.length} / ${MAX_MSG}`;
    let sample = Math.floor(Math.random() * SAMPLES.length);
    $('[data-act="sample"]').addEventListener('click', () => {
      sample = (sample + 1) % SAMPLES.length;
      card.msg = SAMPLES[sample];
      $('[data-in="msg"]').value = card.msg;
      count.textContent = `${card.msg.length} / ${MAX_MSG}`;
      paint();
      turn(true);
    });

    root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => setPhase(b.dataset.go)));
    flip.addEventListener('click', () => turn());
    flip.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); turn(); } });

    // Sending
    const link = () => (F ? F.shareUrl(`#/play/postcard/${encode(card)}`, festival()) : `${location.href.split('#')[0]}#/play/postcard/${encode(card)}`);
    const shareInfo = () => ({
      url: link(),
      title: 'A postcard for you',
      text: card.to ? `${card.to}, I made you a postcard.` : 'I made you a postcard.',
    });
    $('[data-act="send"]').addEventListener('click', async (e) => {
      if (!card.msg.trim()) { setPhase('write'); hint.textContent = 'Write a few words first'; $('[data-in="msg"]').focus(); return; }
      const btn = e.currentTarget;
      if (F) await F.share(festival(), shareInfo(), btn, 'postcard');
      else { try { await navigator.clipboard.writeText(link()); } catch { prompt('Copy this link', link()); } }
      $('[data-sent]').hidden = false;
      if (!sent) {
        sent = true;
        F?.offer(festival(), {
          game: 'postcard',
          share: { url: `${location.origin}${location.pathname}?s=${festival()}#/play/postcard`, title: 'Christmas postcards', text: 'Make a free Christmas postcard for someone.' },
          body: 'A thank-you for sending a postcard.',
          name: card.from,
          delay: 1200,
        });
      }
    });

    async function savePicture(btn) {
      const out = document.createElement('canvas');
      const pad = 24;
      out.width = (W + pad * 2) * SCALE; out.height = (H * 2 + pad * 3) * SCALE;
      const c = out.getContext('2d');
      c.fillStyle = '#efe9f3'; c.fillRect(0, 0, out.width, out.height);
      c.drawImage(front.canvas, pad * SCALE, pad * SCALE);
      c.drawImage(back.canvas, pad * SCALE, (H + pad * 2) * SCALE);
      const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
      const file = new File([blob], 'postcard.png', { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'Postcard' }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      const old = btn.textContent; btn.textContent = 'Saved'; setTimeout(() => { btn.textContent = old; }, 1600);
    }
    root.querySelectorAll('[data-act="save"]').forEach((b) => b.addEventListener('click', (e) => savePicture(e.currentTarget)));
    $('[data-act="another"]').addEventListener('click', () => {
      card.to = ''; card.msg = ''; sent = false;
      root.querySelectorAll('[data-in]').forEach((el) => { el.value = card[el.dataset.in] || ''; });
      $('[data-sent]').hidden = true;
      paint(); setPhase('front');
    });

    // Receiving
    function openEnvelope() {
      if (phase !== 'envelope') return;
      phase = 'opening';
      env.classList.add('open');
      setTimeout(() => env.classList.add('gone'), 450);
      setTimeout(() => {
        env.hidden = true;
        flip.hidden = false;
        flip.classList.add('pc-show');
        setPhase('read');
        setTimeout(() => turn(true), 1400);
        const who = card.from || 'A friend';
        F?.offer(festival(), {
          game: 'postcard-open',
          headline: `${who} sent you ${F.REWARD} berries`,
          body: 'They came with the postcard.',
          share: { url: `${location.origin}${location.pathname}?s=${festival()}#/play/postcard`, title: 'Christmas postcards', text: 'Make a free Christmas postcard for someone.' },
          delay: 5000,
        });
      }, 850);
    }
    env.addEventListener('click', openEnvelope);
    $('[data-act="open"]').addEventListener('click', openEnvelope);
    $('[data-act="reply"]').addEventListener('click', () => {
      prefillTo = card.from || '';
      location.hash = '#/play/postcard';
    });

    if (code && !got) hint.textContent = 'That postcard link looks broken, so here is a blank one';
    press('data-front', card.front);
    press('data-stamp', card.stamp);
    paint();
    setPhase(phase);
    F?.track('start', festival(), { game: got ? 'postcard-open' : 'postcard' });
    // Fonts arrive after the first paint
    document.fonts?.ready.then(() => { if (root.isConnected) paint(); });
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    postcard: { title: 'Christmas and New Year postcard', back: { href: '#/festive/christmas', label: 'Festive activities' }, mount },
  });
})();
