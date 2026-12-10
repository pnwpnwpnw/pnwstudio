// Cake for a friend: stack up to three sponge layers, frost and top them, then send the cake
// as a birthday link (#/cake/<code>). The friend opens the link, sees the cake with lit
// candles, and taps to blow them out. The link holds the whole cake, so no server is needed.
// Drawn on one canvas in a 600 x 600 coordinate space, rendered at 2x.

(() => {
  const SIZE = 600;
  const SCALE = 2;
  const CX = 300;
  const BASE_Y = 505; // bottom edge of the bottom layer
  const TIER_H = 92;
  const TIER_W = [360, 280, 204];
  const MAX_TIERS = 3;
  const MAX_TOPPINGS = 40;
  const MAX_CANDLES = 6;
  const DAY_KEY = 'pnw.cake.day';
  const NAME_KEY = 'pnw.name';
  const DAILY_BERRIES = 15;

  const SPONGES = [
    { label: 'Vanilla', c: '#f3d9a4' },
    { label: 'Strawberry', c: '#f5b3c4' },
    { label: 'Chocolate', c: '#8a5a44' },
    { label: 'Matcha', c: '#b5d095' },
    { label: 'Ube', c: '#c3ace0' },
  ];
  const CREAMS = [
    { label: 'Cream', c: '#fffaf2' },
    { label: 'Pink', c: '#ffd0de' },
    { label: 'Lilac', c: '#e5d9fa' },
    { label: 'Mint', c: '#d2efe0' },
    { label: 'Butter', c: '#fff0b0' },
    { label: 'Cocoa', c: '#c9987c' },
  ];
  const EDGES = [
    { id: 'drip', label: 'Drip' },
    { id: 'smooth', label: 'Smooth' },
    { id: 'piped', label: 'Piped' },
  ];
  const TOPPINGS = [
    { id: 'strawberry', label: 'Strawberry' },
    { id: 'cherry', label: 'Cherry' },
    { id: 'macaron', label: 'Macaron' },
    { id: 'heart', label: 'Heart' },
    { id: 'star', label: 'Star' },
    { id: 'bunny', label: 'Bunny cookie' },
    { id: 'flower', label: 'Flower' },
    { id: 'sprinkles', label: 'Sprinkles' },
  ];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // A few styles only this game uses. Kept here so the shared stylesheet stays untouched.
  if (!document.getElementById('cake-css')) {
    const st = document.createElement('style');
    st.id = 'cake-css';
    st.textContent = `
      .cake-frame canvas { cursor: default; }
      .cake-frame[data-phase="frost"] canvas { cursor: copy; }
      .cake-frame[data-phase="wish"] canvas { cursor: pointer; }
      .cake-layers { display: flex; gap: 6px; min-height: 28px; flex-wrap: wrap; }
      .cake-chip { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 6px; border-radius: 999px; background: var(--raised); font-size: 12px; color: var(--text-2); }
      .cake-chip i { width: 16px; height: 16px; border-radius: 50%; background: var(--c); border: 1px solid var(--line-strong); }
      .cake-empty { font-size: 13px; line-height: 28px; }
      .cake-tray { grid-template-columns: repeat(4, 1fr); }
      .tray-item[aria-pressed="true"] { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); color: var(--text); }
      .cake-tray .tray-item canvas { width: 44px; height: 44px; }
      .cake-form { display: flex; flex-direction: column; gap: 12px; }
      .cake-form label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; font-weight: 500; color: var(--text-2); }
      .cake-form input, .cake-form textarea { padding: 9px 12px; font: inherit; font-size: 15px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--bg); color: var(--text); resize: vertical; }
      .cake-candles { grid-template-columns: repeat(7, 1fr); }
      .cake-link { padding: 8px 10px; border: 1px solid var(--line-strong); border-radius: 8px; background: var(--bg); color: var(--text-2); }
      .cake-open { text-align: center; }
      .cake-open .back-link { justify-content: center; }
      .cake-open .shop-sub { margin-left: auto; margin-right: auto; }
      .cake-open .stage { margin: 24px auto 0; max-width: min(560px, calc(100vh - 260px)); }
      .cake-open .cake-after { max-width: 32rem; margin: 16px auto 0; display: flex; flex-direction: column; gap: 16px; animation: rise var(--enter) var(--ease) both; }
      @media (max-width: 760px) { .cake-candles .seg-btn { font-size: 12px; } }
    `;
    document.head.appendChild(st);
  }

  // ---------- Small drawing helpers ----------
  function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function rr(ctx, x, y, w, h, r, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function starPath(ctx, cx, cy, r, inner = 0.45) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * inner : r;
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
  }
  function heartPath(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.9, y - s * 1.0, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.9, y - s * 1.0, x + s * 1.3, y + s * 0.1, x, y + s * 0.9);
    ctx.closePath();
  }
  // Mix a hex colour toward black (amt < 0) or white (amt > 0)
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const t = amt < 0 ? 0 : 255;
    const p = Math.abs(amt);
    const ch = (v) => Math.round(v + (t - v) * p);
    return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
  }
  // Same numbers every time for the same seed, so a cake looks the same on every phone
  function rng(seed) {
    let s = (seed * 9301 + 49297) % 233280;
    return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  }

  // ---------- Layout ----------
  const tierBox = (i) => {
    const w = TIER_W[i];
    const yb = BASE_Y - i * TIER_H;
    return { w, x: CX - w / 2, yb, yt: yb - TIER_H, ry: w * 0.12 };
  };

  // Is (x, y) somewhere a topping can sit?
  function onCake(cake, x, y) {
    for (let i = 0; i < cake.tiers.length; i++) {
      const b = tierBox(i);
      const inTop = ((x - CX) / (b.w / 2 + 4)) ** 2 + ((y - b.yt) / (b.ry + 4)) ** 2 <= 1;
      const inSide = x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.yt && y <= b.yb + b.ry * Math.sqrt(Math.max(0, 1 - ((x - CX) / (b.w / 2)) ** 2));
      if (inTop || inSide) return true;
    }
    return false;
  }

  // ---------- Scene ----------
  function drawBackdrop(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, SIZE);
    g.addColorStop(0, '#fbe7ee');
    g.addColorStop(1, '#f4effa');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
    // polka dots on the wall
    for (let y = 30; y < 470; y += 56) {
      for (let x = (y / 56) % 2 ? 28 : 56; x < SIZE; x += 56) ellipse(ctx, x, y, 3, 3, 'rgba(255,255,255,0.7)');
    }
    // bunting across the top
    ctx.strokeStyle = '#d9c4cf';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 18);
    ctx.quadraticCurveTo(300, 92, 610, 18);
    ctx.stroke();
    const flags = ['#f4a6c0', '#ffe08a', '#bfe3d0', '#d9c8f5', '#f4a6c0', '#ffe08a', '#bfe3d0', '#d9c8f5', '#f4a6c0'];
    flags.forEach((c, i) => {
      const t = (i + 0.5) / flags.length;
      const x = -10 + t * 620;
      const y = (1 - t) * (1 - t) * 18 + 2 * (1 - t) * t * 92 + t * t * 18;
      ctx.beginPath();
      ctx.moveTo(x - 20, y - 1);
      ctx.lineTo(x + 20, y - 1);
      ctx.lineTo(x, y + 34);
      ctx.closePath();
      ctx.fillStyle = c;
      ctx.fill();
    });
    // table
    ctx.fillStyle = '#efe2d6';
    ctx.fillRect(0, 470, SIZE, 130);
    ctx.fillStyle = '#e7d6c7';
    ctx.fillRect(0, 470, SIZE, 6);
  }

  function drawPlate(ctx) {
    ellipse(ctx, CX, BASE_Y + 22, 236, 40, 'rgba(120,90,110,0.12)');
    ellipse(ctx, CX, BASE_Y + 14, 230, 38, '#ffffff');
    ellipse(ctx, CX, BASE_Y + 10, 206, 30, '#f6f1f8');
    ctx.strokeStyle = 'rgba(194,56,111,0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.ellipse(CX, BASE_Y + 14, 222, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The side of one layer, including the rounded bottom edge
  function sidePath(ctx, b, top = b.yt, bottom = b.yb) {
    ctx.beginPath();
    ctx.moveTo(b.x, top);
    ctx.lineTo(b.x, bottom);
    ctx.ellipse(CX, bottom, b.w / 2, b.ry, 0, Math.PI, 0, true);
    ctx.lineTo(b.x + b.w, top);
    ctx.closePath();
  }

  function drawTier(ctx, i, sponge, cream, edge, drop = 0) {
    const b0 = tierBox(i);
    const b = { ...b0, yt: b0.yt - drop, yb: b0.yb - drop };
    const sc = SPONGES[sponge]?.c || SPONGES[0].c;
    const cc = cream == null ? null : CREAMS[cream]?.c || CREAMS[0].c;

    // sponge side
    sidePath(ctx, b);
    const g = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
    g.addColorStop(0, shade(sc, -0.12));
    g.addColorStop(0.35, sc);
    g.addColorStop(1, shade(sc, -0.18));
    ctx.fillStyle = g;
    ctx.fill();

    if (cc && edge === 'smooth') {
      sidePath(ctx, b);
      const gc = ctx.createLinearGradient(b.x, 0, b.x + b.w, 0);
      gc.addColorStop(0, shade(cc, -0.06));
      gc.addColorStop(0.35, cc);
      gc.addColorStop(1, shade(cc, -0.1));
      ctx.fillStyle = gc;
      ctx.fill();
    } else {
      // a cream filling stripe through the middle
      const mid = (b.yt + b.yb) / 2 + 4;
      ctx.save();
      sidePath(ctx, b);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(b.x, mid - 7);
      ctx.ellipse(CX, mid - 7, b.w / 2, b.ry, 0, Math.PI, 0, true);
      ctx.lineTo(b.x + b.w, mid + 7);
      ctx.ellipse(CX, mid + 7, b.w / 2, b.ry, 0, 0, Math.PI, false);
      ctx.closePath();
      ctx.fillStyle = cc || '#fffaf2';
      ctx.fill();
      ctx.restore();
    }

    // top
    ellipse(ctx, CX, b.yt, b.w / 2, b.ry, cc || shade(sc, 0.15));
    if (!cc) ellipse(ctx, CX, b.yt, b.w / 2 - 10, b.ry - 4, shade(sc, 0.25));

    if (cc && edge === 'drip') {
      const r = rng(i * 17 + 3);
      ctx.beginPath();
      ctx.moveTo(b.x, b.yt);
      const n = Math.round(b.w / 26);
      for (let k = 0; k <= n; k++) {
        const x = b.x + (k / n) * b.w;
        const ey = b.yt + b.ry * Math.sqrt(Math.max(0, 1 - ((x - CX) / (b.w / 2)) ** 2));
        const len = 10 + r() * 34;
        const half = (b.w / n) / 2;
        if (k === 0) { ctx.lineTo(x, ey + 6); continue; }
        const px = x - half;
        const pey = b.yt + b.ry * Math.sqrt(Math.max(0, 1 - ((px - CX) / (b.w / 2)) ** 2));
        ctx.quadraticCurveTo(px - half * 0.8, pey + 4, px - half * 0.5, pey + len - 6);
        ctx.arc(px, pey + len - 6, half * 0.5, Math.PI, 0, true);
        ctx.quadraticCurveTo(px + half * 0.8, pey + 4, x, ey + 6);
      }
      ctx.lineTo(b.x + b.w, b.yt);
      ctx.ellipse(CX, b.yt, b.w / 2, b.ry, 0, 0, Math.PI, true);
      ctx.closePath();
      ctx.fillStyle = cc;
      ctx.fill();
    }

    if (cc && edge === 'piped') {
      const dots = (y0, count, rad) => {
        for (let k = 0; k <= count; k++) {
          const a = Math.PI - (k / count) * Math.PI;
          const x = CX + Math.cos(a) * (b.w / 2 - 2);
          const y = y0 + Math.sin(a) * b.ry;
          ellipse(ctx, x, y, rad, rad * 0.85, shade(cc, -0.05));
          ellipse(ctx, x - rad * 0.3, y - rad * 0.3, rad * 0.35, rad * 0.3, 'rgba(255,255,255,0.8)');
        }
      };
      dots(b.yt, Math.round(b.w / 18), 8);
      dots(b.yb - 2, Math.round(b.w / 18), 8);
    }

    // a soft shine on the left
    ctx.save();
    sidePath(ctx, b);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(b.x + 14, b.yt, 14, TIER_H + b.ry);
    ctx.restore();
  }

  // ---------- Toppings ----------
  function drawTopping(ctx, id, x, y, s = 1, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    if (id === 'strawberry') {
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(18, -14, 18, 6, 0, 18);
      ctx.bezierCurveTo(-18, 6, -18, -14, 0, -12);
      ctx.fillStyle = '#e0406e';
      ctx.fill();
      [[-6, -3], [6, -3], [0, 3], [-4, 10], [4, 10]].forEach(([a, b]) => ellipse(ctx, a, b, 1.5, 2, '#ffd9e3'));
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.lineTo(-9, -16); ctx.lineTo(-3, -13); ctx.lineTo(0, -19); ctx.lineTo(3, -13); ctx.lineTo(9, -16); ctx.closePath();
      ctx.fillStyle = '#7fae74';
      ctx.fill();
    } else if (id === 'cherry') {
      ctx.strokeStyle = '#6f8f55';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(2, -16, 9, -22); ctx.stroke();
      ellipse(ctx, 0, 4, 11, 10, '#c9264f');
      ellipse(ctx, -4, 0, 3.5, 2.5, 'rgba(255,255,255,0.7)', -0.5);
    } else if (id === 'macaron') {
      ellipse(ctx, 0, 5, 15, 7, '#f29bb8');
      ctx.fillStyle = '#f6b5c9';
      for (let k = -12; k <= 12; k += 4) ellipse(ctx, k, 1, 2.4, 1.6, '#f6b5c9');
      rr(ctx, -13, -3, 26, 5, 2.5, '#fff7f0');
      ellipse(ctx, 0, -6, 15, 7, '#f6b5c9');
      for (let k = -12; k <= 12; k += 4) ellipse(ctx, k, -1, 2.4, 1.4, '#f29bb8');
      ellipse(ctx, -5, -8, 5, 2, 'rgba(255,255,255,0.6)');
    } else if (id === 'heart') {
      heartPath(ctx, 0, 0, 13);
      ctx.fillStyle = '#ff7fa6';
      ctx.fill();
      ellipse(ctx, -5, -4, 3, 2, 'rgba(255,255,255,0.65)', -0.6);
    } else if (id === 'star') {
      starPath(ctx, 0, 0, 15);
      ctx.fillStyle = '#ffd25e';
      ctx.fill();
      starPath(ctx, 0, 0, 8);
      ctx.fillStyle = '#fff0b8';
      ctx.fill();
    } else if (id === 'bunny') {
      ellipse(ctx, -6, -15, 4.5, 10, '#f1d2a8', -0.15);
      ellipse(ctx, 6, -15, 4.5, 10, '#f1d2a8', 0.15);
      ellipse(ctx, -6, -15, 2, 6.5, '#f4b8c9', -0.15);
      ellipse(ctx, 6, -15, 2, 6.5, '#f4b8c9', 0.15);
      ellipse(ctx, 0, 0, 14, 12, '#f1d2a8');
      ellipse(ctx, -5, -1, 1.8, 2.2, '#3a2a30');
      ellipse(ctx, 5, -1, 1.8, 2.2, '#3a2a30');
      ellipse(ctx, -9, 4, 3, 2, 'rgba(244,140,170,0.6)');
      ellipse(ctx, 9, 4, 3, 2, 'rgba(244,140,170,0.6)');
      ellipse(ctx, 0, 3, 1.6, 1.2, '#c2386f');
    } else if (id === 'flower') {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ellipse(ctx, Math.cos(a) * 8, Math.sin(a) * 8, 7, 7, '#ffffff');
      }
      ellipse(ctx, 0, 0, 5.5, 5.5, '#ffcf5a');
    } else if (id === 'sprinkles') {
      const r = rng(Math.round(Math.abs(x * 31 + y * 7)) || 1);
      const cols = ['#ff7fa6', '#7cc6e8', '#ffd25e', '#9ad0a0', '#b59ae8', '#ffffff'];
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      for (let k = 0; k < 9; k++) {
        const a = r() * Math.PI * 2;
        const d = r() * 18;
        const sx = Math.cos(a) * d;
        const sy = Math.sin(a) * d * 0.7;
        const t = r() * Math.PI;
        ctx.strokeStyle = cols[k % cols.length];
        ctx.beginPath();
        ctx.moveTo(sx - Math.cos(t) * 3.5, sy - Math.sin(t) * 3.5);
        ctx.lineTo(sx + Math.cos(t) * 3.5, sy + Math.sin(t) * 3.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- Candles ----------
  function candleSpots(cake) {
    const n = Math.min(cake.candles, MAX_CANDLES);
    if (!n || !cake.tiers.length) return [];
    const b = tierBox(cake.tiers.length - 1);
    const spots = [];
    for (let k = 0; k < n; k++) {
      const t = n === 1 ? 0.5 : k / (n - 1);
      const a = Math.PI * (0.88 - t * 0.76);
      // a gentle arc across the back half and front half of the top
      const back = k % 2 === 1 && n > 3;
      spots.push({ x: CX + Math.cos(a) * b.w * 0.33, y: b.yt + (back ? -1 : 1) * Math.sin(a) * b.ry * 0.45 });
    }
    return spots.sort((p, q) => p.y - q.y);
  }
  const CANDLE_COLS = [['#ffb3c8', '#ffffff'], ['#b7dcf5', '#ffffff'], ['#ffe39a', '#ffffff'], ['#cdb8f2', '#ffffff']];
  function drawCandle(ctx, x, y, k, lit, t, smoke) {
    const [a, b] = CANDLE_COLS[k % CANDLE_COLS.length];
    const h = 48;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x - 5, y - h, 10, h, 3);
    ctx.fillStyle = b;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = a;
    ctx.lineWidth = 4;
    for (let s = -h; s < 10; s += 10) { ctx.beginPath(); ctx.moveTo(x - 8, y + s); ctx.lineTo(x + 8, y + s - 10); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#5a4a50';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x, y - h - 6); ctx.stroke();
    if (lit) {
      const f = 1 + Math.sin(t * 13 + k * 1.7) * 0.08 + Math.sin(t * 7.3 + k) * 0.05;
      const sway = Math.sin(t * 5 + k * 2) * 1.5;
      const glow = ctx.createRadialGradient(x, y - h - 12, 2, x, y - h - 12, 34);
      glow.addColorStop(0, 'rgba(255,214,120,0.55)');
      glow.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 36, y - h - 48, 72, 72);
      ctx.beginPath();
      ctx.moveTo(x, y - h - 4);
      ctx.bezierCurveTo(x - 8, y - h - 8, x - 6 + sway, y - h - 18 * f, x + sway, y - h - 24 * f);
      ctx.bezierCurveTo(x + 6 + sway, y - h - 18 * f, x + 8, y - h - 8, x, y - h - 4);
      ctx.fillStyle = '#ffb347';
      ctx.fill();
      ellipse(ctx, x + sway * 0.4, y - h - 11, 2.6, 5 * f, '#fff3c4');
    } else if (smoke > 0) {
      for (let p = 0; p < 3; p++) {
        const age = smoke - p * 0.12;
        if (age <= 0 || age > 1.2) continue;
        ellipse(ctx, x + Math.sin(age * 6 + k) * 6, y - h - 10 - age * 60, 4 + age * 6, 4 + age * 5, `rgba(150,140,160,${0.35 * (1 - age / 1.2)})`);
      }
    }
  }

  // ---------- Whole cake ----------
  // cake = { tiers: [spongeIdx...], cream, edge, tops: [[toppingIdx, x, y]...], candles }
  function drawCake(ctx, cake, opts = {}) {
    const { lit = false, t = 0, smoke = 0, drop = null, frosted = true, sign = '', candles = true } = opts;
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    drawBackdrop(ctx);
    drawPlate(ctx);
    cake.tiers.forEach((sp, i) => {
      const d = drop && drop.i === i ? drop.y : 0;
      drawTier(ctx, i, sp, frosted ? cake.cream : null, EDGES[cake.edge]?.id, d);
    });
    const tops = cake.tops.map((p, k) => ({ p, k })).sort((a, b) => a.p[2] - b.p[2]);
    const spots = candles ? candleSpots(cake) : [];
    // toppings behind the candles first, then candles, then toppings in front
    const topY = cake.tiers.length ? tierBox(cake.tiers.length - 1).yt : 0;
    tops.filter(({ p }) => p[2] < topY).forEach(({ p, k }) => drawTopping(ctx, TOPPINGS[p[0]].id, p[1], p[2], 1, ((k * 37) % 9 - 4) * 0.06));
    spots.forEach((s, k) => drawCandle(ctx, s.x, s.y, k, lit, t, smoke));
    tops.filter(({ p }) => p[2] >= topY).forEach(({ p, k }) => drawTopping(ctx, TOPPINGS[p[0]].id, p[1], p[2], 1, ((k * 37) % 9 - 4) * 0.06));
    if (sign) {
      ctx.font = '500 15px Montserrat, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(89,82,107,0.75)';
      ctx.fillText(sign, SIZE - 18, SIZE - 18);
      ctx.textAlign = 'left';
    }
  }

  // Confetti for the moment the candles go out
  function makeConfetti() {
    const cols = ['#ff7fa6', '#ffd25e', '#7cc6e8', '#9ad0a0', '#b59ae8'];
    return Array.from({ length: 70 }, (_, i) => ({
      x: CX + (Math.random() - 0.5) * 60,
      y: 240,
      vx: (Math.random() - 0.5) * 520,
      vy: -260 - Math.random() * 320,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 10,
      c: cols[i % cols.length],
    }));
  }
  function drawConfetti(ctx, bits, dt) {
    bits.forEach((b) => {
      b.vy += 620 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.vr * dt;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.r);
      ctx.fillStyle = b.c;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    });
  }

  // ---------- Cake links ----------
  const b64 = {
    enc: (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
  };
  const encodeCake = (cake, to, from, note) => b64.enc(JSON.stringify({
    v: 1, s: cake.tiers, c: cake.cream, e: cake.edge, p: cake.tops, n: cake.candles, t: to, f: from, m: note,
  }));
  function decodeCake(code) {
    try {
      const o = JSON.parse(b64.dec(code));
      const int = (v, max) => (Number.isInteger(v) && v >= 0 && v < max ? v : 0);
      const tiers = (Array.isArray(o.s) ? o.s : []).slice(0, MAX_TIERS).map((v) => int(v, SPONGES.length));
      if (!tiers.length) return null;
      const tops = (Array.isArray(o.p) ? o.p : []).slice(0, MAX_TOPPINGS)
        .filter((p) => Array.isArray(p) && p.length === 3)
        .map(([k, x, y]) => [int(k, TOPPINGS.length), Math.max(0, Math.min(SIZE, Number(x) || 0)), Math.max(0, Math.min(SIZE, Number(y) || 0))]);
      const clip = (s, n) => String(s || '').slice(0, n);
      return {
        cake: { tiers, cream: int(o.c, CREAMS.length), edge: int(o.e, EDGES.length), tops, candles: int(o.n, MAX_CANDLES + 1) },
        to: clip(o.t, 40), from: clip(o.f, 40), note: clip(o.m, 280),
      };
    } catch { return null; }
  }

  async function savePicture(canvas, name, btn) {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ files: [file], title: 'A cake for you' }); return; } catch { /* cancelled */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    const label = btn.textContent;
    btn.textContent = 'Saved';
    setTimeout(() => { if (btn.isConnected) btn.textContent = label; }, 1600);
  }

  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';

  // ---------- The game ----------
  function mount(root, { backHref, backLabel }) {
    const cake = { tiers: [], cream: 0, edge: 0, tops: [], candles: 3 };
    let sponge = 0;
    let topping = 0;
    let phase = 'stack';
    let link = '';
    const undo = [];
    let name = '';
    try { name = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }

    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <a class="back-link" href="${backHref}">${ARROW_LEFT}${backLabel}</a>
          <h1>Cake for a friend</h1>
          <ol class="steps" aria-label="Steps">
            <li data-step="stack">Stack</li>
            <li data-step="frost">Frost</li>
            <li data-step="send">Send</li>
          </ol>
        </div>

        <div class="game-body">
          <div class="stage">
            <div class="oven cake-frame" data-phase="stack">
              <canvas width="${SIZE * SCALE}" height="${SIZE * SCALE}" aria-label="Your cake"></canvas>
            </div>
            <p class="stage-hint" aria-live="polite"></p>
          </div>

          <div class="panel" data-panel="stack">
            <div class="tool-group">
              <span class="tool-label">Sponge</span>
              <div class="swatches">
                ${SPONGES.map((s, i) => `<button class="swatch" data-sponge="${i}" style="--c:${s.c}" aria-label="${s.label} sponge" aria-pressed="${i === 0}"></button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label">Layers</span>
              <div class="cake-layers" data-layers></div>
              <div class="tool-row">
                <button class="btn btn-primary btn-sm" data-act="add">Add a layer</button>
                <button class="btn btn-secondary btn-sm" data-act="remove">Take one off</button>
              </div>
            </div>
            <button class="btn btn-primary btn-block" data-act="to-frost" disabled>Frost it</button>
          </div>

          <div class="panel" data-panel="frost" hidden>
            <div class="tool-group">
              <span class="tool-label">Cream</span>
              <div class="swatches">
                ${CREAMS.map((c, i) => `<button class="swatch" data-cream="${i}" style="--c:${c.c}" aria-label="${c.label} cream" aria-pressed="${i === 0}"></button>`).join('')}
              </div>
              <div class="seg seg-3" data-group="edge">
                ${EDGES.map((e, i) => `<button class="seg-btn" data-edge="${i}" aria-pressed="${i === 0}">${e.label}</button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label">Toppings</span>
              <div class="tray cake-tray">
                ${TOPPINGS.map((p, i) => `<button class="tray-item" data-top="${i}" aria-pressed="${i === 0}"><canvas width="88" height="88" aria-hidden="true"></canvas>${p.label.split(' ')[0]}</button>`).join('')}
              </div>
            </div>
            <div class="tool-row">
              <button class="btn btn-secondary btn-sm" data-act="undo">Undo</button>
              <button class="btn btn-secondary btn-sm" data-act="clear">Clear</button>
            </div>
            <div class="tool-row">
              <button class="btn btn-secondary btn-sm" data-act="to-stack">Back</button>
              <button class="btn btn-primary btn-sm" data-act="to-send">Next</button>
            </div>
          </div>

          <div class="panel" data-panel="send" hidden>
            <div class="tool-group">
              <span class="tool-label">Candles</span>
              <div class="seg cake-candles">
                ${Array.from({ length: MAX_CANDLES + 1 }, (_, i) => `<button class="seg-btn" data-candles="${i}" aria-pressed="${i === cake.candles}">${i}</button>`).join('')}
              </div>
            </div>
            <form class="cake-form" data-form>
              <label>To<input name="to" maxlength="40" required placeholder="Birthday star's name" /></label>
              <label>From<input name="from" maxlength="40" required placeholder="Your name" value="${esc(name)}" /></label>
              <label>Note<textarea name="note" maxlength="280" rows="3" placeholder="Happy birthday. See you Saturday"></textarea></label>
              <div class="tool-row">
                <button type="button" class="btn btn-secondary btn-sm" data-act="back-frost">Back</button>
                <button type="submit" class="btn btn-primary btn-sm">Box it up</button>
              </div>
            </form>
          </div>

          <div class="panel" data-panel="done" hidden>
            <span class="tool-label">Your cake is ready to send</span>
            <p class="panel-text" data-done-text></p>
            <input class="link-box cake-link" readonly aria-label="Cake link" />
            <div class="tool-row">
              <button class="btn btn-primary btn-sm" data-act="share">Send link</button>
              <button class="btn btn-secondary btn-sm" data-act="copy">Copy link</button>
            </div>
            <div class="tool-row">
              <button class="btn btn-secondary btn-sm" data-act="save">Save picture</button>
              <a class="btn btn-secondary btn-sm" data-preview target="_blank" rel="noopener">Preview</a>
            </div>
            <button class="btn btn-secondary btn-block" data-act="again">Bake another</button>
          </div>
        </div>
      </section>
    `;

    const $ = (s) => root.querySelector(s);
    const canvas = $('.cake-frame canvas');
    const ctx = canvas.getContext('2d');
    const frame = $('.cake-frame');
    const hint = $('.stage-hint');
    const panels = [...root.querySelectorAll('[data-panel]')];
    let drop = null;

    // Topping buttons get the same drawing as on the cake
    root.querySelectorAll('.cake-tray canvas').forEach((c, i) => {
      const cx = c.getContext('2d');
      cx.scale(2, 2);
      drawTopping(cx, TOPPINGS[i].id, 22, 24, 1.05);
    });

    const render = () => drawCake(ctx, cake, { drop, frosted: phase !== 'stack', lit: false, candles: phase === 'send' || phase === 'done' });

    function setPhase(next) {
      phase = next;
      frame.dataset.phase = next === 'done' ? 'send' : next;
      panels.forEach((p) => (p.hidden = p.dataset.panel !== next));
      const order = ['stack', 'frost', 'send'];
      const step = next === 'done' ? 'send' : next;
      root.querySelectorAll('.steps li').forEach((li) => {
        const d = order.indexOf(li.dataset.step) - order.indexOf(step);
        li.classList.toggle('active', d === 0);
        li.classList.toggle('done', d < 0 || next === 'done');
      });
      hint.textContent = {
        stack: cake.tiers.length ? 'Up to three layers. Pick a sponge for each one' : 'Pick a sponge, then add a layer',
        frost: 'Pick a topping, then tap the cake to put it there',
        send: 'Choose candles and who it is for',
        done: '',
      }[next];
      render();
    }

    function press(attr, value) {
      root.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === String(value))));
    }

    function updateLayers() {
      $('[data-layers]').innerHTML = cake.tiers.length
        ? cake.tiers.map((s, i) => `<span class="cake-chip"><i style="--c:${SPONGES[s].c}"></i>${i + 1}. ${SPONGES[s].label}</span>`).join('')
        : '<span class="muted cake-empty">No layers yet</span>';
      $('[data-act="add"]').disabled = cake.tiers.length >= MAX_TIERS;
      $('[data-act="remove"]').disabled = !cake.tiers.length;
      $('[data-act="to-frost"]').disabled = !cake.tiers.length;
      if (phase === 'stack') hint.textContent = cake.tiers.length ? 'Up to three layers. Pick a sponge for each one' : 'Pick a sponge, then add a layer';
    }

    // ---- Stack ----
    root.querySelectorAll('[data-sponge]').forEach((b) => b.addEventListener('click', () => {
      sponge = Number(b.dataset.sponge);
      press('data-sponge', sponge);
    }));
    $('[data-act="add"]').addEventListener('click', () => {
      if (cake.tiers.length >= MAX_TIERS) return;
      cake.tiers.push(sponge);
      updateLayers();
      // drop the new layer in with a little bounce
      const i = cake.tiers.length - 1;
      const start = performance.now();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const tick = (now) => {
        if (!canvas.isConnected) return;
        const t = reduce ? 1 : Math.min((now - start) / 520, 1);
        const fall = t < 0.6 ? 1 - (t / 0.6) ** 2 : 0;
        const bounce = t >= 0.6 ? Math.sin(((t - 0.6) / 0.4) * Math.PI) * 0.06 : 0;
        drop = t < 1 ? { i, y: (fall + bounce) * 260 } : null;
        render();
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    $('[data-act="remove"]').addEventListener('click', () => {
      cake.tiers.pop();
      cake.tops = cake.tops.filter((p) => onCake(cake, p[1], p[2]));
      updateLayers();
      render();
    });
    $('[data-act="to-frost"]').addEventListener('click', () => setPhase('frost'));

    // ---- Frost ----
    root.querySelectorAll('[data-cream]').forEach((b) => b.addEventListener('click', () => {
      cake.cream = Number(b.dataset.cream);
      press('data-cream', cake.cream);
      render();
    }));
    root.querySelectorAll('[data-edge]').forEach((b) => b.addEventListener('click', () => {
      cake.edge = Number(b.dataset.edge);
      press('data-edge', cake.edge);
      render();
    }));
    root.querySelectorAll('[data-top]').forEach((b) => b.addEventListener('click', () => {
      topping = Number(b.dataset.top);
      press('data-top', topping);
    }));
    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (phase !== 'frost') return;
      const p = toLocal(e);
      if (!onCake(cake, p.x, p.y)) { hint.textContent = 'Tap on the cake to place it'; return; }
      if (cake.tops.length >= MAX_TOPPINGS) { hint.textContent = `${MAX_TOPPINGS} toppings is the most a cake can hold. Undo one to add another`; return; }
      undo.push(cake.tops.slice());
      cake.tops.push([topping, Math.round(p.x), Math.round(p.y)]);
      hint.textContent = `${cake.tops.length} ${cake.tops.length === 1 ? 'topping' : 'toppings'}. Keep going, or tap Next`;
      render();
    });
    $('[data-act="undo"]').addEventListener('click', () => {
      if (!undo.length) return;
      cake.tops = undo.pop();
      render();
    });
    $('[data-act="clear"]').addEventListener('click', () => {
      if (!cake.tops.length) return;
      undo.push(cake.tops.slice());
      cake.tops = [];
      render();
    });
    $('[data-act="to-stack"]').addEventListener('click', () => { setPhase('stack'); updateLayers(); });
    $('[data-act="to-send"]').addEventListener('click', () => {
      setPhase('send');
      $('[data-form] input[name="to"]').focus({ preventScroll: true });
    });

    // ---- Send ----
    root.querySelectorAll('[data-candles]').forEach((b) => b.addEventListener('click', () => {
      cake.candles = Number(b.dataset.candles);
      press('data-candles', cake.candles);
      render();
    }));
    $('[data-act="back-frost"]').addEventListener('click', () => setPhase('frost'));
    let toName = '';
    $('[data-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const from = String(f.get('from')).trim();
      toName = String(f.get('to')).trim();
      try { localStorage.setItem(NAME_KEY, from); } catch { /* ignore */ }
      link = `${location.origin}${location.pathname}#/cake/${encodeCake(cake, toName, from, String(f.get('note')).trim())}`;
      $('.link-box').value = link;
      $('[data-preview]').href = link;

      // Berries for the first cake each day
      let earned = 0;
      const d = new Date();
      const today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      try {
        if (window.WALLET && localStorage.getItem(DAY_KEY) !== today) {
          earned = window.WALLET.earn(DAILY_BERRIES, 'Baked a cake');
          localStorage.setItem(DAY_KEY, today);
        }
      } catch { /* ignore */ }
      $('[data-done-text]').innerHTML = `Send this link to ${esc(toName)}. They'll see your cake and blow out the candles.${earned ? ` <br>${window.WALLET.ICON} +${earned} berries for your first cake today.` : ''}`;
      setPhase('done');
      drawCake(ctx, cake, { frosted: true, lit: true, t: 0.3, sign: `For ${toName} · Berry Burrow` });
    });
    $('[data-act="copy"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      try { await navigator.clipboard.writeText(link); } catch { $('.link-box').select(); document.execCommand('copy'); }
      btn.textContent = 'Copied';
      setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy link'; }, 1600);
    });
    $('[data-act="share"]').addEventListener('click', async (e) => {
      if (navigator.share) {
        try { await navigator.share({ title: 'A cake for you', text: `${toName}, I made you a cake`, url: link }); return; } catch { return; }
      }
      $('[data-act="copy"]').click();
      e.currentTarget.textContent = 'Link copied';
    });
    $('[data-act="save"]').addEventListener('click', (e) => savePicture(canvas, 'cake-for-a-friend.png', e.currentTarget));
    $('[data-act="again"]').addEventListener('click', () => {
      cake.tiers = [];
      cake.tops = [];
      undo.length = 0;
      link = '';
      $('[data-form]').reset();
      $('[data-form] input[name="from"]').value = name || $('[data-form] input[name="from"]').value;
      setPhase('stack');
      updateLayers();
    });

    updateLayers();
    setPhase('stack');
  }

  // ---------- Opening a cake link: #/cake/<code> ----------
  function mountOpen(root, code) {
    root._view = null;
    const got = decodeCake(code || '');
    if (!got) {
      root.innerHTML = `
        <section class="game cake-open">
          <div class="game-head"><a class="back-link" href="#/">${ARROW_LEFT}Home</a><h1>This cake link is broken</h1></div>
          <p class="panel-text">Part of the link may be missing. Ask the sender to copy it again.</p>
        </section>`;
      return;
    }
    const { cake, to, from, note } = got;
    const hasCandles = cake.candles > 0;
    root.innerHTML = `
      <section class="game cake-open">
        <div class="game-head">
          <a class="back-link" href="#/">${ARROW_LEFT}Home</a>
          <h1>${to ? `${esc(to)}, a` : 'A'} cake for you</h1>
          <p class="shop-sub">Made by ${esc(from || 'a friend')}</p>
        </div>
        <div class="stage">
          <div class="oven cake-frame" data-phase="wish">
            <canvas width="${SIZE * SCALE}" height="${SIZE * SCALE}" aria-label="A decorated cake${hasCandles ? ' with lit candles' : ''}"></canvas>
          </div>
          <p class="stage-hint" aria-live="polite">${hasCandles ? 'Make a wish, then tap the cake to blow out the candles' : 'Tap the cake'}</p>
        </div>
        <div class="cake-after" hidden>
          ${note ? `<p class="fortune-text">“${esc(note)}”</p>` : '<p class="fortune-text">Happy birthday</p>'}
          <div class="tool-row">
            <button class="btn btn-secondary btn-sm" data-act="save">Save picture</button>
            <a class="btn btn-primary btn-sm" href="#/play/cake">Make one back</a>
          </div>
        </div>
      </section>
    `;
    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const hint = root.querySelector('.stage-hint');
    let lit = hasCandles;
    let smoke = 0;
    let confetti = null;
    let opened = false;
    let last = performance.now();
    const sign = `${to ? `For ${to} · ` : ''}Berry Burrow`;

    function loop(now) {
      if (!canvas.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!lit) smoke += dt;
      drawCake(ctx, cake, { lit, t: now / 1000, smoke, sign });
      if (confetti) drawConfetti(ctx, confetti, dt);
      // keep animating while flames flicker or confetti is still falling
      if (lit || (confetti && confetti.some((b) => b.y < SIZE + 20))) requestAnimationFrame(loop);
      else drawCake(ctx, cake, { lit, t: now / 1000, smoke: 9, sign });
    }
    requestAnimationFrame(loop);

    function blow() {
      if (opened) return;
      opened = true;
      lit = false;
      smoke = 0;
      confetti = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : makeConfetti();
      last = performance.now();
      requestAnimationFrame(loop);
      hint.textContent = hasCandles ? 'Candles out. Hope the wish comes true' : '';
      root.querySelector('.cake-after').hidden = false;
    }
    canvas.addEventListener('pointerdown', blow);
    root.querySelector('[data-act="save"]').addEventListener('click', (e) => savePicture(canvas, 'my-birthday-cake.png', e.currentTarget));
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    cake: { title: 'Cake for a friend', back: { href: '#/games', label: 'Mini games' }, mount },
  });
  window.VIEWS = Object.assign(window.VIEWS || {}, {
    cake: { title: 'A cake for you', mount: (root, rest) => mountOpen(root, rest[0]) },
  });
})();
