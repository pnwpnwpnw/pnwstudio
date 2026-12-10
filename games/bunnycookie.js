// Bunny fortune cookie: one cookie a day. Tap it three times to crack it open for a cute fortune,
// a lucky colour and a lucky number. Cracking it earns a few berries, more on a daily streak.
// The result is a card to save and a link to share (#/play/bunnycookie/<fortune>-<colour>-<number>).
// Drawn on one canvas in a 600 x 600 coordinate space, rendered at 2x.

(() => {
  // ---- Edit the fortunes here ----
  const FORTUNES = [
    'A small, soft surprise is hopping your way',
    'Someone is smiling right now because of you',
    'Today is a good day to eat the nice snack first',
    'A message you were hoping for is on its way',
    'Your cozy plans will turn out even cozier',
    'A new friend is closer than you think',
    'You will find something cute when you least expect it',
    'Say yes to the next little adventure',
    'A kind word from you will be remembered for a long time',
    'Good things grow slowly, like strawberries',
    'Take a nap. The bunny insists',
    'The thing you are nervous about will go just fine',
    'Your laugh will make someone’s whole day',
    'Check your coat pockets. Something nice is in one',
    'Something you lost is about to turn up',
    'Order the dessert. You will not regret it',
    'A warm drink and a good song will fix this afternoon',
    'You are braver than your to-do list thinks',
    'A tiny win today becomes a big one later',
    'Someone wants to share a dessert with you',
    'Your next idea is a good one. Write it down',
    'The universe is saving you the window seat',
    'Leave one thing on the to-do list for tomorrow',
    'Hop over the small stuff today',
    'A sweet message will reach you before bedtime',
    'Your plants, pets and friends are proud of you',
    'Pick the cutest mug today. It matters',
    'A good surprise is wrapped and waiting',
    'The bus will pull up just as you reach the stop',
    'Call someone you miss. They miss you too',
    'Today’s luck comes in pink',
    'Clean one little corner and feel brand new',
    'Someone will borrow your umbrella and return it with a snack',
    'The bunny believes in you. Very much',
    'A slow morning will lead to a lovely evening',
    'Someone is about to say something nice about you',
    'Follow the smell of something baking',
    'Rest now. The good news can wait for you',
    'Water your plant today. It has been waiting',
    'A wish you made a while ago is getting closer',
  ];

  // ---- Lucky colours ----
  const COLOURS = [
    { name: 'Strawberry pink', hex: '#f08aa8', tip: 'Wear something pink or eat a strawberry' },
    { name: 'Butter yellow', hex: '#f6d77a', tip: 'Sit by a sunny window for a while' },
    { name: 'Mint green', hex: '#9ad9bd', tip: 'Have something fresh, like tea or a salad' },
    { name: 'Sky blue', hex: '#9cc7ee', tip: 'Look up at the sky once today' },
    { name: 'Lavender', hex: '#bfa9e8', tip: 'Light a candle or take a slow bath' },
    { name: 'Peach', hex: '#f8b896', tip: 'Share a snack with someone' },
    { name: 'Cocoa brown', hex: '#b98a6c', tip: 'A warm drink brings luck today' },
    { name: 'Cherry red', hex: '#e4566e', tip: 'Be bold. Say the thing' },
    { name: 'Cloud white', hex: '#f4f1ec', tip: 'Tidy one small space' },
    { name: 'Lilac grey', hex: '#a9a3bd', tip: 'A quiet hour is your lucky hour' },
    { name: 'Matcha', hex: '#a9c47f', tip: 'Go for a little walk' },
    { name: 'Blueberry', hex: '#6f88d6', tip: 'Listen to a favourite song twice' },
  ];

  const TAPS = 3;
  const BASE_BERRIES = 5;
  const MAX_STREAK_BONUS = 5;
  const SIZE = 600;
  const SCALE = 2;
  const KEY = 'pnw.bunnycookie.v1';
  const NAME_KEY = 'pnw.name';

  const COOKIE = { fill: '#f3c47e', shade: '#e3a65a', edge: '#c9853e', light: '#fbdca8' };
  const INK = '#2e2438';

  // ---------- Saved state ----------
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* ignore */ }
    if (!s || typeof s !== 'object') s = {};
    if (!s.salt) s.salt = Math.random().toString(36).slice(2, 10);
    return { streak: 0, best: 0, total: 0, ...s };
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
  }

  // A small string hash so each visitor gets their own fortune, the same all day.
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function todaysPick(s) {
    const h = hash(`${s.salt}|${dayKey()}`);
    let f = h % FORTUNES.length;
    if (s.lastFortune === f && s.day !== dayKey()) f = (f + 7) % FORTUNES.length; // no repeat from yesterday
    return { f, c: Math.floor(h / 97) % COLOURS.length, n: 1 + (Math.floor(h / 7919) % 99) };
  }

  function readShared() {
    const code = location.hash.split('/')[3];
    if (!code) return null;
    const [f, c, n] = code.split('-').map(Number);
    if (!FORTUNES[f] || !COLOURS[c] || !(n >= 1 && n <= 99)) return null;
    return { f, c, n };
  }

  // ---------- Drawing helpers ----------
  function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function heart(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.6, y - r * 1.1, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.6, y - r * 1.1, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function wrap(ctx, text, maxW) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    words.forEach((w) => {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    return lines;
  }

  // The cookie outline, centred on (0, 0): a folded fortune cookie seen from the front.
  function cookiePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-140, 30);
    ctx.bezierCurveTo(-140, -70, -60, -115, 0, -115);
    ctx.bezierCurveTo(60, -115, 140, -70, 140, 30);
    ctx.bezierCurveTo(140, 68, 98, 78, 60, 62);
    ctx.bezierCurveTo(34, 52, 14, 40, 0, 70);
    ctx.bezierCurveTo(-14, 40, -34, 52, -60, 62);
    ctx.bezierCurveTo(-98, 78, -140, 68, -140, 30);
    ctx.closePath();
  }

  function drawEars(ctx) {
    [[-52, -1], [52, 1]].forEach(([x, side]) => {
      ctx.save();
      ctx.translate(x, -118);
      ctx.rotate(side * 0.22);
      ellipse(ctx, 0, -42, 22, 52, COOKIE.edge);
      ellipse(ctx, 0, -42, 19, 49, COOKIE.fill);
      ellipse(ctx, 0, -38, 9, 34, '#f6b3c8');
      ctx.restore();
    });
  }

  // The whole cookie with ears and face. crack: 0..TAPS
  function drawCookie(ctx, crack, blink, broken = false) {
    drawEars(ctx);
    cookiePath(ctx);
    const g = ctx.createLinearGradient(0, -115, 0, 75);
    g.addColorStop(0, COOKIE.light);
    g.addColorStop(0.55, COOKIE.fill);
    g.addColorStop(1, COOKIE.shade);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COOKIE.edge;
    ctx.stroke();

    // the fold in the middle
    ctx.save();
    cookiePath(ctx);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(-26, 75);
    ctx.bezierCurveTo(-18, 20, -8, -10, 0, -30);
    ctx.bezierCurveTo(8, -10, 18, 20, 26, 75);
    ctx.closePath();
    ctx.fillStyle = 'rgba(201,133,62,0.35)';
    ctx.fill();
    // little sugar sparkles
    [[-90, -30], [-70, 10], [80, -40], [100, 0], [-30, -80], [40, -85]].forEach(([x, y]) => ellipse(ctx, x, y, 3, 3, 'rgba(255,244,220,0.9)'));
    ctx.restore();

    // face
    if (blink) {
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
      [-42, 42].forEach((x) => { ctx.beginPath(); ctx.moveTo(x - 8, -28); ctx.quadraticCurveTo(x, -22, x + 8, -28); ctx.stroke(); });
    } else {
      [-42, 42].forEach((x) => { ellipse(ctx, x, -28, 7, 9, INK); ellipse(ctx, x + 2.5, -31, 2.5, 3, '#fff'); });
    }
    ellipse(ctx, -70, -6, 14, 8, 'rgba(240,120,150,0.45)');
    ellipse(ctx, 70, -6, 14, 8, 'rgba(240,120,150,0.45)');
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath();
    if (broken) { /* no mouth on the halves */ }
    else if (crack >= 2) { ctx.arc(0, -10, 7, 0, Math.PI * 2); } // little "o" mouth when it is about to pop
    else { ctx.moveTo(-9, -12); ctx.quadraticCurveTo(-4, -5, 0, -11); ctx.quadraticCurveTo(4, -5, 9, -12); }
    ctx.stroke();

    // crack lines
    if (crack > 0) {
      ctx.save();
      cookiePath(ctx);
      ctx.clip();
      ctx.strokeStyle = '#8a5527';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      const lines = [
        [[0, -115], [-8, -95], [6, -80], [-4, -62]],
        [[-4, -62], [10, -50], [-2, -40], [8, -20]],
        [[8, -20], [-6, 0], [6, 20], [0, 45], [4, 70]],
      ];
      lines.slice(0, crack).forEach((pts) => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      });
      if (crack >= 2) {
        ctx.beginPath(); ctx.moveTo(-4, -62); ctx.lineTo(-24, -70); ctx.lineTo(-34, -60); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -20); ctx.lineTo(30, -26); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Zigzag break line used to split the cookie in two
  const BREAK = [[0, -240], [-8, -95], [6, -80], [-4, -62], [10, -50], [-2, -40], [8, -20], [-6, 0], [6, 20], [0, 45], [4, 140]];
  function half(ctx, side) {
    ctx.beginPath();
    ctx.moveTo(side * 300, -240);
    BREAK.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(side * 300, 140);
    ctx.closePath();
  }

  function drawPlate(ctx) {
    ellipse(ctx, 300, 470, 210, 46, 'rgba(34,29,51,0.06)');
    ellipse(ctx, 300, 458, 200, 44, '#ffffff');
    ellipse(ctx, 300, 456, 160, 30, '#fdf3f6');
    ctx.strokeStyle = '#f2c6d4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(300, 458, 200, 44, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function drawBackground(ctx, t, tint) {
    ctx.fillStyle = '#f7f5fa';
    ctx.fillRect(0, 0, SIZE, SIZE);
    if (tint) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.globalAlpha = 1;
    }
    // a few crumbs on the table
    [[132, 486, 4], [470, 492, 3], [498, 478, 2.5], [112, 474, 2.5]].forEach(([x, y, r]) => ellipse(ctx, x, y, r, r * 0.8, '#e8c49a'));
  }

  // ---------- Scene ----------
  // st: { crack, wobble, open (0..1 or -1), pick, t, blink }
  function drawScene(ctx, st) {
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const col = st.pick ? COLOURS[st.pick.c].hex : null;
    drawBackground(ctx, st.t, st.open >= 0 ? col : null);
    drawPlate(ctx);

    const cx = 300;
    const cy = 370;
    if (st.open < 0) {
      const bob = Math.sin(st.t * 2) * 4;
      const wob = Math.sin(st.t * 40) * st.wobble * 0.12;
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.rotate(wob);
      ctx.scale(1 + st.wobble * 0.04, 1 - st.wobble * 0.04);
      drawCookie(ctx, st.crack, st.blink);
      ctx.restore();
      return;
    }

    const p = Math.min(1, st.open);
    const e = 1 - (1 - p) ** 3;
    // confetti in the lucky colour
    if (st.confetti) {
      st.confetti.forEach((c) => {
        const k = Math.min(1, st.open * 1.2);
        const x = cx + c.vx * k * 220;
        const y = cy - 40 + c.vy * k * 200 + k * k * 160;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(c.r + k * 6);
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, st.open - 1.2));
        if (c.heart) heart(ctx, 0, 0, 9, c.col);
        else { ctx.fillStyle = c.col; ctx.fillRect(-6, -3, 12, 6); }
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    }

    // the two halves fall apart
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(cx + side * e * 85, cy + e * 40);
      ctx.rotate(side * e * 0.4);
      half(ctx, side);
      ctx.clip();
      drawCookie(ctx, TAPS, false, true);
      ctx.restore();
    });

    // the fortune slip slides out
    const slipW = 60 + e * 440;
    const slipH = 30 + e * 110;
    const sy = cy - 40 - e * 150;
    ctx.save();
    ctx.translate(cx, sy);
    ctx.rotate((1 - e) * -0.2);
    ctx.shadowColor = 'rgba(34,29,51,0.12)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.roundRect(-slipW / 2, -slipH / 2, slipW, slipH, 10);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = col || '#f2c6d4';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (e > 0.85) {
      ctx.globalAlpha = (e - 0.85) / 0.15;
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 500 22px "Playfair Display", Georgia, serif';
      const lines = wrap(ctx, FORTUNES[st.pick.f], slipW - 60).slice(0, 3);
      lines.forEach((l, i) => ctx.fillText(l, 0, (i - (lines.length - 1) / 2) * 28));
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  // ---------- Share card (1080 x 1350) ----------
  function drawCard(canvas, pick, name) {
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const col = COLOURS[pick.c];
    ctx.fillStyle = '#f7f5fa';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = col.hex;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#59526b';
    ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
    ctx.fillText(name ? `${name}’s fortune · ${date}` : `Today’s fortune · ${date}`, W / 2, 120);

    // the broken cookie
    ctx.save();
    ctx.translate(W / 2, 400);
    ctx.scale(1.5, 1.5);
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(side * 120, 50);
      ctx.rotate(side * 0.55);
      half(ctx, side);
      ctx.clip();
      drawCookie(ctx, TAPS, false, true);
      ctx.restore();
    });
    ctx.restore();

    // the slip
    ctx.font = 'italic 500 58px "Playfair Display", Georgia, serif';
    const lines = wrap(ctx, FORTUNES[pick.f], 780);
    const slipH = 70 + lines.length * 74;
    const sy = 640;
    ctx.save();
    ctx.shadowColor = 'rgba(34,29,51,0.12)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 12;
    ctx.beginPath();
    ctx.roundRect(110, sy, W - 220, slipH, 28);
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = col.hex;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(110, sy, W - 220, slipH, 28);
    ctx.stroke();
    ctx.fillStyle = '#221d33';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, sy + 95 + i * 74));

    // lucky colour and number
    const ly = Math.max(sy + slipH + 90, 1000);
    ctx.fillStyle = '#59526b';
    ctx.font = '500 30px Montserrat, system-ui, sans-serif';
    ctx.fillText('Lucky colour', W / 2 - 220, ly);
    ctx.fillText('Lucky number', W / 2 + 220, ly);
    ellipse(ctx, W / 2 - 220, ly + 80, 44, 44, '#ffffff');
    ellipse(ctx, W / 2 - 220, ly + 80, 36, 36, col.hex);
    ctx.fillStyle = '#221d33';
    ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    ctx.fillText(col.name, W / 2 - 220, ly + 170);
    ctx.font = '400 96px "Playfair Display", Georgia, serif';
    ctx.fillText(String(pick.n), W / 2 + 220, ly + 115);

    ctx.font = 'italic 500 34px "Playfair Display", Georgia, serif';
    ctx.fillText('Berry Burrow', W / 2, H - 50);
  }

  // A few styles only this game needs
  function addStyle() {
    if (document.getElementById('bunnycookie-style')) return;
    const st = document.createElement('style');
    st.id = 'bunnycookie-style';
    st.textContent = `
      .bc-oven canvas { cursor: pointer; }
      .bc-oven[data-phase="open"] canvas, .bc-oven[data-phase="shared"] canvas { cursor: default; }
      .bc-lucky { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      .bc-lucky > div { display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 12px; background: var(--raised); }
      .bc-swatch { width: 28px; height: 28px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 0 1px var(--line-strong); background: var(--c); }
      .bc-big { font-family: var(--serif); font-size: 28px; line-height: 1; }
      .bc-taps { display: flex; gap: 8px; }
      .bc-taps span { width: 12px; height: 12px; border-radius: 50%; background: var(--raised); transition: background-color 200ms; }
      .bc-taps span.on { background: var(--accent); }
    `;
    document.head.appendChild(st);
  }

  // ---------- Game ----------
  function mount(root, { backHref, backLabel }) {
    addStyle();
    const wallet = window.WALLET;
    let saved = load();
    const shared = readShared();
    const today = dayKey();
    const pick = shared || (saved.day === dayKey() && saved.pick) || todaysPick(saved);
    const openedToday = !shared && saved.day === today;
    let name = '';
    try { name = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }

    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>Bunny fortune cookie</h1>
          <ol class="steps" aria-label="Steps">
            <li data-step="ready">Crack the cookie</li>
            <li data-step="open">Read your fortune</li>
            <li data-step="share">Share it</li>
          </ol>
        </div>

        <div class="game-body">
          <div class="stage">
            <div class="oven bc-oven" data-phase="ready">
              <canvas width="${SIZE * SCALE}" height="${SIZE * SCALE}" aria-label="A fortune cookie with bunny ears on a plate" tabindex="0"></canvas>
            </div>
            <p class="stage-hint" aria-live="polite">Tap the cookie to crack it</p>
          </div>

          <div class="panel" data-panel="ready">
            <p class="panel-text">One cookie a day. Tap it three times and read what's inside.</p>
            <div class="bc-taps" aria-hidden="true">${'<span></span>'.repeat(TAPS)}</div>
            <p class="panel-text" data-reward></p>
            <button class="btn btn-primary btn-block" data-act="tap">Crack it</button>
          </div>

          <div class="panel" data-panel="open" hidden>
            <span class="tool-label" data-who>Your fortune today</span>
            <p class="fortune-text" data-fortune></p>
            <div class="bc-lucky">
              <div><span class="tool-label">Lucky colour</span><span class="bc-swatch" data-swatch></span><strong data-colour></strong></div>
              <div><span class="tool-label">Lucky number</span><span class="bc-big" data-number></span></div>
            </div>
            <p class="panel-text" data-tip></p>
            <p class="panel-text" data-earned></p>
            <div data-mine>
              <button class="btn btn-primary btn-block" data-act="save">Save card</button>
              <button class="btn btn-secondary btn-block" data-act="copy" style="margin-top:8px">Copy link to share</button>
              <p class="panel-text muted" data-next style="margin-top:12px"></p>
            </div>
            <div data-theirs hidden>
              <a class="btn btn-primary btn-block" href="#/play/bunnycookie">Crack your own cookie</a>
            </div>
          </div>
        </div>
      </section>
    `;

    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const oven = root.querySelector('.oven');
    const hint = root.querySelector('.stage-hint');
    const $ = (sel) => root.querySelector(sel);

    const st = { crack: 0, wobble: 0, open: -1, pick, t: 0, blink: false, confetti: null };
    let raf = 0;
    let last = performance.now();
    let nextBlink = 2;

    function setPhase(p) {
      oven.dataset.phase = p;
      root.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== (p === 'ready' ? 'ready' : 'open'); });
      const order = ['ready', 'open', 'share'];
      const at = p === 'ready' ? 0 : p === 'open' ? 1 : 2;
      root.querySelectorAll('.steps li').forEach((li) => {
        const i = order.indexOf(li.dataset.step);
        li.classList.toggle('active', i === at);
        li.classList.toggle('done', i < at);
      });
    }

    function streakNow() {
      return saved.lastDay === yesterdayKey() || saved.day === yesterdayKey() ? (saved.streak || 0) + 1 : 1;
    }
    const rewardFor = (streak) => BASE_BERRIES + Math.min(MAX_STREAK_BONUS, streak - 1);

    function nextIn() {
      const d = new Date();
      const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      const m = Math.max(1, Math.round((mid - d) / 60000));
      return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
    }

    function makeConfetti() {
      const col = COLOURS[pick.c].hex;
      st.confetti = Array.from({ length: 26 }, (_, i) => ({
        vx: Math.cos((i / 26) * Math.PI * 2) * (0.6 + Math.random() * 0.6),
        vy: Math.sin((i / 26) * Math.PI * 2) * (0.6 + Math.random() * 0.6) - 0.5,
        r: Math.random() * 6,
        heart: i % 3 === 0,
        col: i % 2 ? col : '#ffffff',
      }));
    }

    function showOpen(earned, mine, streak) {
      const col = COLOURS[pick.c];
      $('[data-who]').textContent = mine ? 'Your fortune today' : 'A friend’s fortune';
      $('[data-fortune]').textContent = FORTUNES[pick.f];
      $('[data-swatch]').style.setProperty('--c', col.hex);
      $('[data-colour]').textContent = col.name;
      $('[data-number]').textContent = pick.n;
      $('[data-tip]').textContent = col.tip;
      $('[data-earned]').innerHTML = !mine ? ''
        : earned ? `${wallet ? wallet.ICON : ''} +${earned} berries${streak > 1 ? ` · ${streak} day streak` : ''}`
          : `${streak > 1 ? `${streak} day streak · ` : ''}Already cracked today`;
      $('[data-mine]').hidden = !mine;
      $('[data-theirs]').hidden = mine;
      $('[data-next]').textContent = `Next cookie in ${nextIn()}`;
      hint.textContent = mine ? 'Come back tomorrow for a new one' : 'Sent by a friend';
      setPhase('open');
    }

    function tap() {
      if (st.open >= 0) return;
      st.crack += 1;
      st.wobble = 1;
      root.querySelectorAll('.bc-taps span').forEach((s, i) => s.classList.toggle('on', i < st.crack));
      if (st.crack < TAPS) {
        hint.textContent = st.crack === 1 ? 'It cracked a little' : 'One more';
        return;
      }
      // Open it
      st.open = 0;
      makeConfetti();
      const streak = streakNow();
      saved = load();
      let earned = 0;
      if (saved.day !== today) {
        saved.lastDay = saved.day;
        saved.day = today;
        saved.lastFortune = pick.f;
        saved.pick = pick;
        saved.streak = streak;
        saved.best = Math.max(saved.best || 0, streak);
        saved.total = (saved.total || 0) + 1;
        save(saved);
        earned = wallet ? wallet.earn(rewardFor(streak), 'Bunny fortune cookie') : 0;
      }
      setTimeout(() => { if (canvas.isConnected) showOpen(earned, true, saved.streak || streak); }, 700);
    }

    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
    canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
    $('[data-act="tap"]').addEventListener('click', tap);

    $('[data-act="save"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const card = document.createElement('canvas');
      await document.fonts?.ready;
      drawCard(card, pick, name);
      const blob = await new Promise((res) => card.toBlob(res, 'image/png'));
      const file = new File([blob], 'bunny-fortune.png', { type: 'image/png' });
      setPhase('share');
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ files: [file], title: 'My bunny fortune' }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      btn.textContent = 'Saved';
      setTimeout(() => { if (btn.isConnected) btn.textContent = 'Save card'; }, 1600);
    });
    $('[data-act="copy"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const link = `${location.origin}${location.pathname}#/play/bunnycookie/${pick.f}-${pick.c}-${pick.n}`;
      setPhase('share');
      try { await navigator.clipboard.writeText(link); btn.textContent = 'Link copied'; } catch { btn.textContent = link; }
      setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy link to share'; }, 1600);
    });

    function loop(now) {
      if (!canvas.isConnected) return cancelAnimationFrame(raf);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      st.t += dt;
      st.wobble = Math.max(0, st.wobble - dt * 3);
      if (st.open >= 0) st.open += dt * 1.1;
      nextBlink -= dt;
      st.blink = nextBlink < 0.12;
      if (nextBlink < 0) nextBlink = 2 + Math.random() * 3;
      drawScene(ctx, st);
      raf = requestAnimationFrame(loop);
    }

    // Start
    if (shared || openedToday) {
      st.crack = TAPS;
      st.open = 2; // already open, no animation
      showOpen(0, !shared, saved.streak || 1);
    } else {
      const streak = streakNow();
      $('[data-reward]').innerHTML = `${wallet ? wallet.ICON : ''} +${rewardFor(streak)} berries today${streak > 1 ? ` · day ${streak} of your streak` : ''}`;
      setPhase('ready');
    }
    raf = requestAnimationFrame(loop);
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    bunnycookie: { title: 'Bunny fortune cookie', back: { href: '#/games', label: 'Mini games' }, mount },
  });
})();
