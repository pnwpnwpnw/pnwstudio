// Wish lantern: decorate a paper lantern, write a wish, and let it float up into the night sky
// with other wishes. Ends in a picture to save and a link a friend can open to see your lantern.
//
//   #/play/wishlantern           make a lantern
//   #/play/wishlantern/<code>    see a lantern someone shared (the wish lives in the link, no server)
//
// The sky is one canvas in a 600 x 750 space, drawn at 2x. The wishes already in the sky are the
// samples in SKY_WISHES below plus the last few lanterns you let go in this browser.

(() => {
  // ---- Edit the wishes in the sky here ----
  const SKY_WISHES = [
    'More cozy mornings with tea',
    'A trip to the sea with my best friend',
    'Good health for my grandma',
    'Pass my exams this term',
    'A puppy, someday soon',
    'Learn to bake bread that rises',
    'Find a job I love',
    'Less worry, more naps',
    'My family all together for New Year',
    'Finish the book I started',
    'Be a little braver every day',
    'Strawberries all year round',
    'See snow for the first time',
    'Make one new friend this month',
    'Sleep before midnight (sometimes)',
    'For everyone I love to be okay',
    'Grow a tiny garden on my balcony',
    'Say thank you more often',
  ];

  const FIRST_REWARD = 10; // berries for the first lantern you let go
  const MAX_WISH = 60;
  const MAX_NAME = 20;
  const W = 600;
  const H = 750;
  const SCALE = 2;
  const STORE = 'pnw.wishlantern.v1';

  const SHAPES = [
    { id: 'round', label: 'Round' },
    { id: 'tall', label: 'Tall' },
    { id: 'heart', label: 'Heart' },
    { id: 'bunny', label: 'Bunny' },
  ];
  const COLORS = [
    { id: 'pink', label: 'Pink', c: '#f7a8c6' },
    { id: 'peach', label: 'Peach', c: '#ffbe94' },
    { id: 'butter', label: 'Butter', c: '#ffe08a' },
    { id: 'mint', label: 'Mint', c: '#9fe3c6' },
    { id: 'lilac', label: 'Lilac', c: '#c9b6f7' },
    { id: 'sky', label: 'Sky', c: '#a9d4f5' },
  ];
  const PATTERNS = [
    { id: 'plain', label: 'Plain' },
    { id: 'dots', label: 'Dots' },
    { id: 'stars', label: 'Stars' },
    { id: 'hearts', label: 'Hearts' },
  ];

  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Saved lanterns (this browser only) ----------
  function loadStore() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE));
      if (s && Array.isArray(s.mine)) return s;
    } catch { /* new store */ }
    return { released: 0, mine: [] };
  }
  function saveStore(s) {
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* private mode */ }
  }

  // ---------- Share codes: "<shape><color><pattern>.<base64url of [wish, name]>" ----------
  function b64url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(s) {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
  }
  function encode(l) {
    return `${SHAPES.findIndex((x) => x.id === l.shape)}${COLORS.findIndex((x) => x.id === l.color)}${PATTERNS.findIndex((x) => x.id === l.pattern)}.${b64url(JSON.stringify([l.wish, l.name]))}`;
  }
  function decode(code) {
    try {
      const m = /^(\d)(\d)(\d)\.([\w-]+)$/.exec(code || '');
      if (!m) return null;
      const [wish, name] = JSON.parse(unb64url(m[4]));
      const lantern = {
        shape: SHAPES[+m[1]]?.id,
        color: COLORS[+m[2]]?.id,
        pattern: PATTERNS[+m[3]]?.id,
        wish: String(wish || '').trim().slice(0, MAX_WISH),
        name: String(name || '').trim().slice(0, MAX_NAME),
      };
      return lantern.shape && lantern.color && lantern.pattern && lantern.wish ? lantern : null;
    } catch { return null; }
  }

  // ---------- Drawing helpers ----------
  const colorOf = (id) => (COLORS.find((c) => c.id === id) || COLORS[0]).c;

  function mix(hex, to, t) {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    const ch = (sh) => Math.round(((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t);
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }

  function heartPath(ctx, cx, cy, s) {
    ctx.moveTo(cx, cy + s * 0.9);
    ctx.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 1.05, cy - s * 0.95, cx, cy - s * 0.42);
    ctx.bezierCurveTo(cx + s * 1.05, cy - s * 0.95, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.9);
  }
  function starPath(ctx, cx, cy, r) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  }

  // Lantern body path, centred on (0, 0), about 130 tall
  function bodyPath(ctx, shape) {
    ctx.beginPath();
    if (shape === 'tall') {
      ctx.roundRect(-44, -62, 88, 124, 30);
    } else if (shape === 'heart') {
      heartPath(ctx, 0, 0, 70);
    } else if (shape === 'bunny') {
      ctx.ellipse(-22, -58, 12, 28, -0.22, 0, Math.PI * 2);
      ctx.moveTo(34, -58);
      ctx.ellipse(22, -58, 12, 28, 0.22, 0, Math.PI * 2);
      ctx.moveTo(58, 8);
      ctx.ellipse(0, 8, 58, 54, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(0, 0, 58, 62, 0, 0, Math.PI * 2);
    }
  }
  const TOP = { round: -62, tall: -62, heart: -40, bunny: -84 };
  const BOTTOM = { round: 62, tall: 62, heart: 63, bunny: 62 };

  // Draws a glowing lantern at (x, y), s = scale, a = opacity, t = time in seconds (flicker)
  function drawLantern(ctx, l, x, y, s, a = 1, t = 0) {
    const base = colorOf(l.color);
    const flicker = 1 + Math.sin(t * 7 + x) * 0.04 + Math.sin(t * 11.3 + y) * 0.03;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.globalAlpha = a;

    // halo
    const halo = ctx.createRadialGradient(0, 10, 10, 0, 10, 120 * flicker);
    halo.addColorStop(0, 'rgba(255, 214, 150, 0.55)');
    halo.addColorStop(0.5, 'rgba(255, 180, 160, 0.16)');
    halo.addColorStop(1, 'rgba(255, 180, 160, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-130, -120, 260, 260);

    // paper, lit from inside
    bodyPath(ctx, l.shape);
    const glow = ctx.createRadialGradient(0, 30, 6, 0, 10, 80);
    glow.addColorStop(0, '#fff6dc');
    glow.addColorStop(0.45, mix(base, '#ffffff', 0.35));
    glow.addColorStop(1, mix(base, '#6b4a8a', 0.12));
    ctx.fillStyle = glow;
    ctx.fill();

    // pattern and ribs, kept inside the paper
    ctx.save();
    bodyPath(ctx, l.shape);
    ctx.clip();
    ctx.fillStyle = mix(base, '#ffffff', 0.75);
    ctx.globalAlpha = a * 0.9;
    const deco = mix(base, '#7a3d5c', 0.35);
    if (l.pattern === 'dots') {
      ctx.fillStyle = '#ffffff';
      for (let r = -4; r <= 4; r++) for (let c = -4; c <= 4; c++) {
        ctx.beginPath();
        ctx.arc(c * 24 + (r % 2 ? 12 : 0), r * 22, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (l.pattern === 'stars') {
      ctx.fillStyle = '#fff8e0';
      [[-26, -24, 9], [24, -10, 7], [-4, 22, 10], [-34, 30, 6], [32, 34, 8], [6, -42, 6]].forEach(([sx, sy, r]) => {
        ctx.beginPath(); starPath(ctx, sx, sy, r); ctx.fill();
      });
    } else if (l.pattern === 'hearts') {
      ctx.fillStyle = deco;
      [[-24, -20, 9], [22, -6, 8], [-2, 26, 10], [30, 36, 6], [-34, 32, 6], [6, -40, 6]].forEach(([hx, hy, r]) => {
        ctx.beginPath(); heartPath(ctx, hx, hy, r); ctx.fill();
      });
    }
    ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(122, 61, 92, 0.16)';
    ctx.lineWidth = 2;
    [-30, 0, 30].forEach((rx) => {
      ctx.beginPath();
      ctx.moveTo(rx * 0.6, -90);
      ctx.quadraticCurveTo(rx * 1.5, 0, rx * 0.6, 90);
      ctx.stroke();
    });
    ctx.restore();

    // outline
    bodyPath(ctx, l.shape);
    ctx.strokeStyle = mix(base, '#7a3d5c', 0.45);
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // bunny face
    if (l.shape === 'bunny') {
      ctx.fillStyle = '#5a3a4a';
      ctx.beginPath(); ctx.arc(-17, 4, 4, 0, Math.PI * 2); ctx.arc(17, 4, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(240, 110, 140, 0.45)';
      ctx.beginPath(); ctx.ellipse(-28, 16, 8, 5, 0, 0, Math.PI * 2); ctx.ellipse(28, 16, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a3a4a';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-3.5, 11, 3.5, 0.3, Math.PI - 0.3); ctx.moveTo(6.8, 12.1); ctx.arc(3.5, 11, 3.5, 0.3, Math.PI - 0.3); ctx.stroke();
    }

    // wooden cap and rim
    ctx.fillStyle = '#a8755c';
    const top = TOP[l.shape];
    const bot = BOTTOM[l.shape];
    if (l.shape !== 'bunny') { ctx.beginPath(); ctx.roundRect(-18, top - 7, 36, 9, 4); ctx.fill(); }
    ctx.beginPath(); ctx.roundRect(-22, bot - 3, 44, 9, 4); ctx.fill();

    // tassel
    ctx.strokeStyle = '#c2386f';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, bot + 6); ctx.lineTo(0, bot + 18); ctx.stroke();
    ctx.fillStyle = '#e0406e';
    ctx.beginPath();
    ctx.moveTo(0, bot + 16); ctx.lineTo(-6, bot + 32); ctx.lineTo(6, bot + 32); ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  // ---------- Sky ----------
  function rand(seed) {
    let s = seed;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  const STARS = (() => {
    const r = rand(7);
    return Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * 520, r: 0.6 + r() * 1.6, p: r() * 6 }));
  })();

  function drawSky(ctx, t, still) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d1a45');
    g.addColorStop(0.55, '#4a3a7a');
    g.addColorStop(0.85, '#9a6b9e');
    g.addColorStop(1, '#e8a3a8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    STARS.forEach((s) => {
      ctx.globalAlpha = still ? 0.8 : 0.45 + 0.45 * Math.sin(t * 1.6 + s.p);
      ctx.fillStyle = '#fff8e6';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    // moon
    const mg = ctx.createRadialGradient(492, 104, 10, 492, 104, 90);
    mg.addColorStop(0, 'rgba(255, 244, 214, 0.35)');
    mg.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = mg;
    ctx.fillRect(400, 14, 184, 184);
    ctx.fillStyle = '#fff4d6';
    ctx.beginPath(); ctx.arc(492, 104, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2556';
    ctx.beginPath(); ctx.arc(506, 94, 27, 0, Math.PI * 2); ctx.fill();
  }

  function drawHills(ctx) {
    ctx.fillStyle = '#3b2d5c';
    ctx.beginPath();
    ctx.moveTo(0, 640);
    ctx.quadraticCurveTo(140, 580, 300, 625);
    ctx.quadraticCurveTo(460, 668, 600, 600);
    ctx.lineTo(600, H); ctx.lineTo(0, H); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b2147';
    ctx.beginPath();
    ctx.moveTo(0, 690);
    ctx.quadraticCurveTo(220, 640, 420, 690);
    ctx.quadraticCurveTo(520, 712, 600, 680);
    ctx.lineTo(600, H); ctx.lineTo(0, H); ctx.closePath();
    ctx.fill();

    // a little bunny on the hill, watching the lanterns
    ctx.fillStyle = '#2b2147';
    ctx.save();
    ctx.translate(118, 600);
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(4, -16, 10, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(0, -32, 3.5, 11, -0.25, 0, Math.PI * 2);
    ctx.ellipse(8, -32, 3.5, 11, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath(); ctx.arc(-15, 4, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Wraps text to lines no wider than maxW. Splits on spaces, and inside long words
  // (Thai and other scripts without spaces) between characters.
  function wrap(ctx, text, maxW, maxLines) {
    const lines = [];
    let line = '';
    const push = (piece) => {
      const next = line ? `${line}${piece}` : piece.trimStart();
      if (ctx.measureText(next).width <= maxW) { line = next; return; }
      if (line) lines.push(line.trimEnd());
      line = piece.trimStart();
      if (ctx.measureText(line).width > maxW) {
        let cut = '';
        for (const ch of Array.from(line)) {
          if (ctx.measureText(cut + ch).width > maxW) { lines.push(cut); cut = ch; } else cut += ch;
        }
        line = cut;
      }
    };
    text.split(/(?=\s)/).forEach(push);
    if (line) lines.push(line.trimEnd());
    if (lines.length > maxLines) {
      lines.length = maxLines;
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s*\S?$/, '')}…`;
    }
    return lines;
  }

  function drawWishCard(ctx, l, placeholder) {
    const x = 40;
    const y = 596;
    const w = W - 80;
    const h = 124;
    ctx.save();
    ctx.shadowColor = 'rgba(20, 12, 40, 0.3)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = 'rgba(255, 251, 245, 0.95)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
    ctx.restore();

    const wish = l.wish.trim();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 500 24px "Playfair Display", Georgia, serif';
    ctx.fillStyle = wish ? '#221d33' : '#9a93ad';
    const lines = wrap(ctx, wish ? `“${wish}”` : placeholder, w - 48, 2);
    const nameLine = l.name.trim() ? `from ${l.name.trim()}` : '';
    const blockH = lines.length * 30 + (nameLine ? 24 : 0);
    let ty = y + (h - 16) / 2 - blockH / 2 + 15;
    lines.forEach((ln) => { ctx.fillText(ln, W / 2, ty); ty += 30; });
    if (nameLine) {
      ctx.font = '500 14px Montserrat, system-ui, sans-serif';
      ctx.fillStyle = '#59526b';
      ctx.fillText(nameLine, W / 2, ty - 4);
    }
    ctx.font = '500 11px Montserrat, system-ui, sans-serif';
    ctx.fillStyle = '#c2386f';
    ctx.textAlign = 'right';
    ctx.fillText('pnw studio ♡', x + w - 16, y + h - 12);
  }

  // ---------- Game ----------
  function mount(root, { backHref = '#/mystudio', backLabel = 'My studio' } = {}) {
    injectStyles();
    const code = location.hash.split('/')[3];
    const shared = code ? decode(code) : null;
    const store = loadStore();
    const mine = { shape: 'round', color: 'pink', pattern: 'stars', wish: '', name: localStorage.getItem('pnw.wishlantern.name') || '' };
    let phase = shared ? 'friend' : 'decorate';
    let rise = null; // { start } while your lantern floats up
    let earned = 0;
    let readIdx = 0;
    let highlight = null; // the sky lantern whose wish is showing
    let stopped = false;

    root.innerHTML = `
      <section class="game wl">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>Wish lantern</h1>
          <ol class="steps" aria-label="Steps" ${shared ? 'hidden' : ''}>
            <li data-step="decorate">Decorate</li>
            <li data-step="wish">Make a wish</li>
            <li data-step="float">Let it go</li>
          </ol>
        </div>

        <div class="game-body">
          <div class="stage wl-stage">
            <div class="oven wl-frame">
              <canvas width="${W * SCALE}" height="${H * SCALE}" aria-label="A night sky with paper lanterns"></canvas>
            </div>
            <p class="stage-hint" aria-live="polite"></p>
          </div>

          <div class="panel" data-panel="decorate">
            <div class="tool-group">
              <span class="tool-label">Shape</span>
              <div class="seg" data-group="shape">
                ${SHAPES.map((s) => `<button class="seg-btn" data-shape="${s.id}" aria-pressed="${s.id === mine.shape}">${s.label}</button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label">Paper</span>
              <div class="swatches">
                ${COLORS.map((c) => `<button class="swatch" data-color="${c.id}" style="--c:${c.c}" aria-label="${c.label} paper" aria-pressed="${c.id === mine.color}"></button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label">Pattern</span>
              <div class="seg" data-group="pattern">
                ${PATTERNS.map((p) => `<button class="seg-btn" data-pattern="${p.id}" aria-pressed="${p.id === mine.pattern}">${p.label}</button>`).join('')}
              </div>
            </div>
            <button class="btn btn-primary btn-block" data-act="to-wish">Next: make a wish</button>
          </div>

          <div class="panel" data-panel="wish" hidden>
            <label class="wl-field">
              <span class="tool-label">Your wish</span>
              <textarea data-input="wish" rows="2" maxlength="${MAX_WISH}" placeholder="I wish…"></textarea>
              <span class="wl-count"><span data-count>0</span> / ${MAX_WISH}</span>
            </label>
            <label class="wl-field">
              <span class="tool-label">Your name (optional)</span>
              <input data-input="name" maxlength="${MAX_NAME}" placeholder="Shown on your picture" />
            </label>
            <div class="tool-row">
              <button class="btn btn-secondary btn-sm" data-act="to-decorate">Back</button>
              <button class="btn btn-primary btn-sm" data-act="release" disabled>Let it go</button>
            </div>
          </div>

          <div class="panel" data-panel="float" hidden>
            <span class="tool-label">Floating up</span>
            <p class="panel-text">Your lantern is joining the other wishes in the sky.</p>
          </div>

          <div class="panel" data-panel="done" hidden>
            <span class="tool-label">Your lantern is up</span>
            <p class="fortune-text" data-mywish></p>
            <p class="panel-text wl-berries" data-berries hidden></p>
            <button class="btn btn-primary btn-block" data-act="save">Save picture</button>
            <button class="btn btn-secondary btn-block" data-act="copy">Copy link for a friend</button>
            <button class="btn btn-secondary btn-block" data-act="read">Read a wish in the sky</button>
            <button class="btn btn-secondary btn-block" data-act="again">Make another lantern</button>
          </div>

          <div class="panel" data-panel="friend" hidden>
            <span class="tool-label" data-from></span>
            <p class="fortune-text" data-friendwish></p>
            <a class="btn btn-primary btn-block" href="#/play/wishlantern">Make your own lantern</a>
            <button class="btn btn-secondary btn-block" data-act="read">Read a wish in the sky</button>
          </div>
        </div>
      </section>
    `;

    const $ = (s) => root.querySelector(s);
    const canvas = $('canvas');
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    const hint = $('.stage-hint');
    const wishInput = $('[data-input="wish"]');
    const nameInput = $('[data-input="name"]');
    nameInput.value = mine.name;

    // Lanterns already in the sky: your earlier ones first, then the samples
    const r = rand(Date.now() % 100000 + 1);
    const pool = [
      ...store.mine.slice(0, 4).map((l) => ({ ...l, yours: true })),
      ...SKY_WISHES.map((wish) => ({
        wish,
        shape: SHAPES[Math.floor(r() * SHAPES.length)].id,
        color: COLORS[Math.floor(r() * COLORS.length)].id,
        pattern: PATTERNS[Math.floor(r() * PATTERNS.length)].id,
      })),
    ];
    let next = 0;
    const takeWish = () => pool[next++ % pool.length];
    const sky = Array.from({ length: 11 }, (_, i) => {
      const z = 0.22 + r() * 0.3;
      return { l: takeWish(), x: 40 + r() * (W - 80), y: 40 + (i / 11) * 620 + r() * 40, z, p: r() * 6 };
    }).sort((a, b) => a.z - b.z);

    // Where your lantern sits in each phase
    const HOME = { x: W / 2, y: 300, s: 1.9 };
    const UP = { x: W / 2, y: 250, s: 1.15 };
    const ease = (k) => 1 - (1 - k) ** 3;
    function myPose(t) {
      if (phase === 'decorate' || phase === 'wish') return { ...HOME, y: HOME.y + Math.sin(t * 1.4) * 4 };
      let k = 1;
      if (rise) k = Math.min((performance.now() - rise.start) / 4500, 1);
      const e = ease(k);
      const bob = Math.sin(t * 1.2) * 5 * e;
      return {
        x: UP.x + Math.sin(k * Math.PI * 2) * 10 * (1 - k),
        y: HOME.y + 40 + (UP.y - HOME.y - 40) * e + bob,
        s: HOME.s + (UP.s - HOME.s) * e,
      };
    }

    // ---- Drawing ----
    let last = performance.now();
    function frame(now) {
      if (stopped || !canvas.isConnected) { stopped = true; return; }
      const still = reduceMotion();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      const floating = phase === 'float' || phase === 'done' || phase === 'friend';

      drawSky(ctx, t, still);
      // sky lanterns drift up; more of them show once yours is floating
      sky.forEach((o, i) => {
        if (!still) {
          o.y -= dt * (6 + o.z * 26);
          if (o.y < -60) { o.y = H + 40; o.x = 40 + Math.random() * (W - 80); o.l = takeWish(); }
        }
        const visible = floating || i % 2 === 0;
        o.a = visible ? Math.min(1, o.a === undefined ? 1 : o.a + dt) : Math.max(0, (o.a ?? 0) - dt);
        o.cx = o.x + Math.sin(t * 0.6 + o.p) * 8;
        if (o.a > 0) drawLantern(ctx, o.l, o.cx, o.y, o.z, (0.55 + o.z * 0.8) * o.a * (highlight === o ? 1 : 0.85), t);
      });
      drawHills(ctx);

      const lantern = phase === 'friend' ? shared : mine;
      const pose = myPose(still ? 0 : t);
      drawLantern(ctx, lantern, pose.x, pose.y, pose.s, 1, t);

      if (highlight && highlight.a > 0) {
        ctx.strokeStyle = 'rgba(255, 244, 214, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.beginPath(); ctx.arc(highlight.cx, highlight.y, 86 * highlight.z, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }

      if (phase !== 'decorate') drawWishCard(ctx, lantern, 'Your wish appears here');

      if (rise && performance.now() - rise.start > 4500) { rise = null; setPhase('done'); }
      requestAnimationFrame(frame);
    }

    // ---- Phases ----
    const ORDER = ['decorate', 'wish', 'float'];
    function setPhase(p) {
      phase = p;
      root.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== p; });
      const stepIdx = ORDER.indexOf(p === 'done' ? 'float' : p);
      root.querySelectorAll('.steps li').forEach((li, i) => {
        li.classList.toggle('active', i === stepIdx && p !== 'done');
        li.classList.toggle('done', i < stepIdx || p === 'done');
      });
      highlight = null;
      hint.textContent = {
        decorate: 'Pick a shape, paper and pattern',
        wish: 'Write a wish to send up with your lantern',
        float: 'There it goes…',
        done: 'Tap any lantern in the sky to read its wish',
        friend: 'Tap any lantern in the sky to read its wish',
      }[p];
    }

    function pick(group, attr, val) {
      root.querySelectorAll(`[data-${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === val)));
      mine[group] = val;
    }
    root.querySelectorAll('[data-shape]').forEach((b) => b.addEventListener('click', () => pick('shape', 'shape', b.dataset.shape)));
    root.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => pick('color', 'color', b.dataset.color)));
    root.querySelectorAll('[data-pattern]').forEach((b) => b.addEventListener('click', () => pick('pattern', 'pattern', b.dataset.pattern)));

    $('[data-act="to-wish"]').addEventListener('click', () => { setPhase('wish'); wishInput.focus({ preventScroll: true }); });
    $('[data-act="to-decorate"]').addEventListener('click', () => setPhase('decorate'));
    const releaseBtn = $('[data-act="release"]');
    wishInput.addEventListener('input', () => {
      mine.wish = wishInput.value.replace(/\s+/g, ' ');
      $('[data-count]').textContent = Array.from(wishInput.value).length;
      releaseBtn.disabled = !mine.wish.trim();
    });
    nameInput.addEventListener('input', () => { mine.name = nameInput.value.replace(/\s+/g, ' '); });

    releaseBtn.addEventListener('click', () => {
      if (!mine.wish.trim()) return;
      mine.wish = mine.wish.trim();
      mine.name = mine.name.trim();
      try { localStorage.setItem('pnw.wishlantern.name', mine.name); } catch { /* ignore */ }
      const s = loadStore();
      s.released += 1;
      s.mine.unshift({ shape: mine.shape, color: mine.color, pattern: mine.pattern, wish: mine.wish });
      s.mine.length = Math.min(s.mine.length, 8);
      earned = 0;
      if (!s.rewarded && window.WALLET) {
        earned = window.WALLET.earn(FIRST_REWARD, 'Wish lantern');
        s.rewarded = true;
      }
      saveStore(s);
      $('[data-mywish]').textContent = `“${mine.wish}”`;
      const berries = $('[data-berries]');
      berries.hidden = !earned;
      berries.textContent = earned ? `+${earned} berries for your first lantern` : '';
      document.activeElement?.blur();
      if (reduceMotion()) { setPhase('done'); return; }
      rise = { start: performance.now() };
      setPhase('float');
    });

    // ---- Reading wishes in the sky ----
    function show(o) {
      highlight = o;
      hint.textContent = o.l.yours ? `Your earlier wish: “${o.l.wish}”` : `A wish in the sky: “${o.l.wish}”`;
    }
    canvas.addEventListener('pointerdown', (e) => {
      if (!['done', 'friend'].includes(phase)) return;
      const rect = canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * W;
      const py = ((e.clientY - rect.top) / rect.height) * H;
      let best = null;
      let bestD = Infinity;
      sky.forEach((o) => {
        if (!(o.a > 0.3)) return;
        const d = Math.hypot(o.cx - px, o.y - py);
        if (d < 90 * o.z + 18 && d < bestD) { best = o; bestD = d; }
      });
      if (best) show(best);
    });
    root.querySelectorAll('[data-act="read"]').forEach((b) => b.addEventListener('click', () => {
      const seen = sky.filter((o) => o.y > 20 && o.y < 580);
      if (seen.length) show(seen[readIdx++ % seen.length]);
    }));

    // ---- Sharing ----
    const shareLink = () => `${location.href.split('#')[0]}#/play/wishlantern/${encode(mine)}`;
    $('[data-act="save"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      highlight = null;
      await document.fonts?.ready;
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      const file = new File([blob], 'my-wish-lantern.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ files: [file], title: 'My wish lantern', url: shareLink() }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      btn.textContent = 'Saved';
      setTimeout(() => { btn.textContent = 'Save picture'; }, 1600);
    });
    $('[data-act="copy"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const link = shareLink();
      try {
        await navigator.clipboard.writeText(link);
        btn.textContent = 'Link copied';
        setTimeout(() => { btn.textContent = 'Copy link for a friend'; }, 1600);
      } catch {
        hint.textContent = link; // no clipboard here: show the link so it can be copied by hand
      }
    });
    $('[data-act="again"]').addEventListener('click', () => {
      mine.wish = '';
      wishInput.value = '';
      $('[data-count]').textContent = '0';
      releaseBtn.disabled = true;
      setPhase('decorate');
    });

    if (shared) {
      $('[data-from]').textContent = shared.name ? `A lantern from ${shared.name}` : 'A lantern from a friend';
      $('[data-friendwish]').textContent = `“${shared.wish}”`;
    }
    setPhase(phase);
    if (code && !shared) hint.textContent = 'That lantern link looks broken, so here is a fresh lantern to decorate';
    requestAnimationFrame(frame);
  }

  // A few styles only this game uses, so it doesn't touch the shared stylesheet
  function injectStyles() {
    if (document.getElementById('wl-styles')) return;
    const style = document.createElement('style');
    style.id = 'wl-styles';
    style.textContent = `
      .wl .wl-stage { max-width: min(520px, calc((100vh - 220px) * 0.8)); }
      .wl .wl-frame { padding: 0; }
      .wl .wl-frame canvas { aspect-ratio: 4 / 5; cursor: pointer; border-radius: 20px; touch-action: manipulation; }
      .wl-field { display: flex; flex-direction: column; gap: 8px; }
      .wl-field textarea, .wl-field input {
        font: inherit; font-size: 16px; padding: 10px 12px; border: 1px solid var(--line-strong);
        border-radius: 10px; background: var(--bg); color: var(--text); resize: none;
      }
      .wl-field textarea:focus, .wl-field input:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
      .wl-count { align-self: flex-end; font-size: 12px; line-height: 16px; color: var(--text-3); font-variant-numeric: tabular-nums; }
      .wl-berries { color: #3f7a3a; font-weight: 500; }
      .wl .panel a.btn { text-align: center; }
      .wl .swatches { gap: 10px; }
    `;
    document.head.appendChild(style);
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    wishlantern: { title: 'Wish lantern', back: { href: '#/mystudio', label: 'My studio' }, mount },
  });
})();
