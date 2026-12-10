// Berry Burrow economy: berries you earn by playing and spend on gifts.
// Play-only and kept in this browser (localStorage). No real money, no server.
//
//   WALLET.balance()            current berries
//   WALLET.earn(n, reason)      add berries (from a game, the daily bonus...)
//   WALLET.spend(n, reason)     take berries away; returns false if there aren't enough
//   WALLET.box()                { giftId: count } of gifts you own
//   WALLET.buy(giftId)          spend the price and put one in your gift box
//   WALLET.takeFromBox(giftId)  use one gift from the box (when you send it)
//   WALLET.claimDaily()         daily bonus, once per local day; returns the amount or 0
//   WALLET.onChange(fn)         called after every change
//   WALLET.received()           gifts friends sent you, newest first (the gift shelf)
//   WALLET.keepGift(gift)       keep an opened gift and give OPEN_BERRIES, once per link
//
// GIFTS lists what the shop sells. Each gift draws itself on a 120 x 120 canvas space.

(() => {
  const KEY = 'pnw.wallet.v1';
  const STARTER = 30;
  const DAILY = 20;

  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  };

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s.berries === 'number') return { box: {}, log: [], ...s };
    } catch { /* fall through to a new wallet */ }
    return { berries: STARTER, box: {}, daily: '', log: [{ t: Date.now(), n: STARTER, why: 'Welcome gift' }], best: {} };
  }

  let state = load();
  const listeners = new Set();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: keep it in memory */ }
    listeners.forEach((fn) => fn(state));
  }
  function log(n, why) {
    state.log.unshift({ t: Date.now(), n, why });
    state.log.length = Math.min(state.log.length, 20);
  }

  // Another tab changed the wallet
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = load();
    listeners.forEach((fn) => fn(state));
  });

  const WALLET = {
    DAILY,
    balance: () => state.berries,
    box: () => ({ ...state.box }),
    history: () => state.log.slice(),
    best: (game) => state.best?.[game] || 0,
    setBest(game, score) {
      state.best = state.best || {};
      if (score <= (state.best[game] || 0)) return false;
      state.best[game] = score;
      save();
      return true;
    },
    earn(n, why) {
      n = Math.max(0, Math.floor(n));
      if (!n) return 0;
      state.berries += n;
      log(n, why);
      save();
      return n;
    },
    spend(n, why) {
      if (n > state.berries) return false;
      state.berries -= n;
      log(-n, why);
      save();
      return true;
    },
    buy(id) {
      const g = GIFTS[id];
      if (!g || !WALLET.spend(g.price, `Bought ${g.label.toLowerCase()}`)) return false;
      state.box[id] = (state.box[id] || 0) + 1;
      save();
      return true;
    },
    takeFromBox(id) {
      if (!state.box[id]) return false;
      state.box[id] -= 1;
      if (!state.box[id]) delete state.box[id];
      save();
      return true;
    },
    canClaimDaily: () => state.daily !== today(),
    claimDaily() {
      if (state.daily === today()) return 0;
      state.daily = today();
      return WALLET.earn(DAILY, 'Daily visit');
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };

  // ---------- Gift links ----------
  // A sent gift is a link: #/opengift/<code>. The code holds the gift, names, note, the sender's
  // avatar colour and a random id, so it works without accounts. Opening it keeps the gift on the
  // receiver's shelf and gives them OPEN_BERRIES once per link. The berries come from opening, not
  // from the sender's wallet, so copying a link gives nothing away beyond one small reward.
  const b64 = {
    enc: (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
  };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 10);
  // Links made before gifts had ids: a short hash of the code stands in
  const hashId = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return `h${(h >>> 0).toString(36)}`; };

  const RECEIVED_KEY = 'pnw.gifts.received.v1';
  const SENT_KEY = 'pnw.gifts.sent.v1';
  const OPEN_BERRIES = 10;
  const readList = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const writeList = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

  WALLET.OPEN_BERRIES = OPEN_BERRIES;
  WALLET.giftCode = ({ gift, to, from, note, color }) => {
    const id = newId();
    writeList(SENT_KEY, [id, ...readList(SENT_KEY)].slice(0, 300));
    return b64.enc(JSON.stringify({ g: gift, t: to, f: from, m: note, c: color, i: id }));
  };
  WALLET.readGift = (code) => {
    try {
      const o = JSON.parse(b64.dec(code));
      if (!GIFTS[o.g]) return null;
      const clip = (s, n) => String(s || '').slice(0, n);
      return {
        id: /^[a-z0-9]{4,12}$/.test(o.i || '') ? o.i : hashId(code),
        gift: o.g, to: clip(o.t, 40), from: clip(o.f, 40), note: clip(o.m, 280), color: clip(o.c, 12),
      };
    } catch { return null; }
  };

  // Gifts you were sent. Each entry: { id, gift, from, color, to, note, at, spot }.
  // `gift` draws with WALLET.drawGift; `spot` is null until the 3D room places it somewhere.
  WALLET.received = () => readList(RECEIVED_KEY);
  WALLET.isMine = (g) => readList(SENT_KEY).includes(g.id);
  // Called when a gift box is opened. Returns { mine, isNew, berries }.
  WALLET.keepGift = (g) => {
    if (WALLET.isMine(g)) return { mine: true, isNew: false, berries: 0 };
    const list = readList(RECEIVED_KEY);
    if (list.some((x) => x.id === g.id)) return { mine: false, isNew: false, berries: 0 };
    list.unshift({ id: g.id, gift: g.gift, from: g.from, color: g.color, to: g.to, note: g.note, at: Date.now(), spot: null });
    writeList(RECEIVED_KEY, list);
    const berries = WALLET.earn(OPEN_BERRIES, `Opened a gift from ${g.from || 'a friend'}`);
    return { mine: false, isNew: true, berries };
  };

  // ---------- Gift catalogue ----------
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
  function star(ctx, cx, cy, r, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * 0.45 : r;
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  const GIFTS = {
    cocoa: {
      label: 'Hot cocoa', price: 25, text: 'A warm mug with marshmallows',
      draw(ctx) {
        ctx.strokeStyle = '#e7a9bf'; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(86, 66, 15, -Math.PI / 2, Math.PI / 2); ctx.stroke();
        rr(ctx, 26, 40, 62, 60, 12, '#f2b8cb');
        ellipse(ctx, 57, 42, 31, 8, '#7a4a35');
        rr(ctx, 42, 34, 12, 10, 3, '#fff'); rr(ctx, 58, 36, 12, 10, 3, '#fff7fb');
        ctx.strokeStyle = 'rgba(160,150,170,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        [44, 60].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 26); ctx.bezierCurveTo(x - 6, 18, x + 6, 14, x, 6); ctx.stroke(); });
        ellipse(ctx, 57, 104, 40, 5, 'rgba(0,0,0,0.06)');
      },
    },
    bouquet: {
      label: 'Flower bouquet', price: 45, text: 'Pink and white tulips',
      draw(ctx) {
        ctx.strokeStyle = '#7fae74'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        [[40, 38], [60, 28], [80, 38], [50, 48], [70, 48]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(60, 96); ctx.lineTo(x, y); ctx.stroke(); });
        [[40, 38, '#f4a6c0'], [60, 28, '#ffffff'], [80, 38, '#f4a6c0'], [50, 48, '#f9d4e0'], [70, 48, '#ffffff']].forEach(([x, y, c]) => {
          ctx.beginPath();
          ctx.moveTo(x - 9, y - 6); ctx.lineTo(x - 5, y - 12); ctx.lineTo(x, y - 7); ctx.lineTo(x + 5, y - 12); ctx.lineTo(x + 9, y - 6);
          ctx.quadraticCurveTo(x + 9, y + 9, x, y + 9); ctx.quadraticCurveTo(x - 9, y + 9, x - 9, y - 6);
          ctx.fillStyle = c; ctx.fill();
          ctx.strokeStyle = 'rgba(194,56,111,0.25)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.strokeStyle = '#7fae74'; ctx.lineWidth = 4;
        });
        ctx.beginPath(); ctx.moveTo(38, 70); ctx.lineTo(82, 70); ctx.lineTo(68, 108); ctx.lineTo(52, 108); ctx.closePath();
        ctx.fillStyle = '#e3dcf1'; ctx.fill();
        ellipse(ctx, 60, 76, 7, 5, '#c2386f');
      },
    },
    lamp: {
      label: 'Star lamp', price: 60, text: 'A little light for the night',
      draw(ctx) {
        const g = ctx.createRadialGradient(60, 52, 4, 60, 52, 52);
        g.addColorStop(0, 'rgba(255,226,140,0.7)'); g.addColorStop(1, 'rgba(255,226,140,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 120, 120);
        star(ctx, 60, 52, 32, '#ffd76e');
        star(ctx, 60, 52, 20, '#fff0b8');
        rr(ctx, 56, 80, 8, 16, 3, '#c9b8a6');
        rr(ctx, 38, 94, 44, 10, 5, '#a88f7a');
      },
    },
    cake: {
      label: 'Strawberry cake', price: 80, text: 'Two layers, cream and berries',
      draw(ctx) {
        ellipse(ctx, 60, 100, 46, 8, '#e3dcf1');
        rr(ctx, 22, 56, 76, 42, 10, '#fff7f0');
        rr(ctx, 22, 74, 76, 6, 0, '#f4a6c0');
        ellipse(ctx, 60, 56, 38, 10, '#fffaf4');
        [36, 52, 68, 84].forEach((x, i) => {
          ellipse(ctx, x, 48 - (i % 2) * 3, 7, 8, '#e0406e');
          ellipse(ctx, x, 41 - (i % 2) * 3, 5, 2.5, '#7fae74');
        });
      },
    },
    globe: {
      label: 'Snow globe', price: 110, text: 'Shake it for a tiny winter',
      draw(ctx) {
        rr(ctx, 30, 88, 60, 18, 6, '#c2386f');
        ellipse(ctx, 60, 54, 38, 38, 'rgba(214,230,243,0.9)');
        ctx.save(); ctx.beginPath(); ctx.ellipse(60, 54, 38, 38, 0, 0, Math.PI * 2); ctx.clip();
        ellipse(ctx, 60, 92, 40, 16, '#ffffff');
        ctx.beginPath(); ctx.moveTo(60, 40); ctx.lineTo(74, 74); ctx.lineTo(46, 74); ctx.closePath(); ctx.fillStyle = '#7fae74'; ctx.fill();
        [[40, 34], [78, 30], [52, 22], [84, 52], [36, 56], [66, 18]].forEach(([x, y]) => ellipse(ctx, x, y, 2.2, 2.2, '#fff'));
        ctx.restore();
        ellipse(ctx, 46, 36, 8, 13, 'rgba(255,255,255,0.5)', -0.5);
      },
    },
    plush: {
      label: 'Plush bunny', price: 150, text: 'Soft, round, and very huggable',
      draw(ctx) {
        ellipse(ctx, 46, 30, 9, 22, '#f6ecdc', -0.15); ellipse(ctx, 46, 31, 4, 15, '#f4c1d2', -0.15);
        ellipse(ctx, 74, 30, 9, 22, '#f6ecdc', 0.15); ellipse(ctx, 74, 31, 4, 15, '#f4c1d2', 0.15);
        ellipse(ctx, 60, 86, 30, 24, '#f6ecdc');
        ellipse(ctx, 60, 60, 28, 24, '#fbf4ea');
        ellipse(ctx, 50, 58, 3, 3.5, '#2e2438'); ellipse(ctx, 70, 58, 3, 3.5, '#2e2438');
        ellipse(ctx, 43, 66, 5, 3, 'rgba(244,166,192,0.7)'); ellipse(ctx, 77, 66, 5, 3, 'rgba(244,166,192,0.7)');
        ellipse(ctx, 60, 65, 2.5, 2, '#c2386f');
        ctx.beginPath(); ctx.moveTo(52, 80); ctx.lineTo(60, 84); ctx.lineTo(68, 80); ctx.lineTo(60, 76); ctx.closePath(); ctx.fillStyle = '#c2386f'; ctx.fill();
      },
    },
  };

  // Draw a gift into a canvas whose width/height are a multiple of 120
  WALLET.drawGift = (canvas, id) => {
    const ctx = canvas.getContext('2d');
    const s = canvas.width / 120;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, 120, 120);
    GIFTS[id]?.draw(ctx);
  };

  // A strawberry icon for counts: inline SVG so it inherits size from text
  WALLET.ICON = '<svg class="berry-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7c4.5 0 7 2.5 7 5.5S15.5 21 12 21 5 15.5 5 12.5 7.5 7 12 7Z" fill="#e0406e"/><path d="M12 8 8.5 5.5 11 6 12 3l1 3 2.5-.5Z" fill="#7fae74"/><circle cx="9.5" cy="12" r=".8" fill="#ffd9e3"/><circle cx="14.5" cy="12" r=".8" fill="#ffd9e3"/><circle cx="12" cy="15.5" r=".8" fill="#ffd9e3"/><circle cx="9.8" cy="17.5" r=".7" fill="#ffd9e3"/><circle cx="14.2" cy="17.5" r=".7" fill="#ffd9e3"/></svg>';

  window.GIFTS = GIFTS;
  window.WALLET = WALLET;
})();
