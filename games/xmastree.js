// Christmas tree and your 2027: hang ornaments on a tree, put on a topper and lights, then read what
// the tree says about your next year. The fortune comes from the tree itself (which ornaments you
// used most, and a hash of where they hang), so a shared tree shows the same fortune to a friend.
//
//   #/play/xmastree          decorate a tree
//   #/play/xmastree/<code>   look at a tree someone sent (the whole tree lives in the link, no server)
//
// Festival funnel (funnel.js): after the first reveal, the "earned 50 berries, sign up to claim" popup.
// The tree is 3D (3d/tree.min.js, Three.js) where the phone can run it, and a flat 600 x 680 drawing
// everywhere else. Both use the same ornament data: { k: kind, a: angle round the trunk, h: height in
// metres, w: wish text, p: shown to the world }. Saved data: localStorage pnw.xmastree.v1.
//
// Wish tags: a wish ticked "Show to the world" goes to WISHWALL.post(). Today that only keeps it on this
// device and the wall shows sample wishes; when the Cloudflare Worker from docs/DATABASE_PLAN.md exists,
// swap WISHWALL.list/post for API calls (with a word filter and a report button). Nothing else changes.

(() => {
  const W = 600;
  const H = 680;
  const SCALE = 2;
  const MIN = 5;   // ornaments before the tree can be finished
  const MAX = 40;
  const FIRST_BERRIES = 10;
  const KEY = 'pnw.xmastree.v1'; // { draft: tree, first: t, last: code }
  const FESTIVAL = 'christmas';

  const year = () => { const d = new Date(); return d.getMonth() >= 10 ? d.getFullYear() + 1 : d.getFullYear(); };

  // ---- Ornaments. theme decides the year, colour is the lucky colour when it is the most used ----
  const ORNS = [
    { id: 'red', label: 'Red bauble', theme: 'love', colour: ['Cherry red', '#c74a5a'] },
    { id: 'pink', label: 'Pink bauble', theme: 'soft', colour: ['Rose pink', '#f2a3bd'] },
    { id: 'gold', label: 'Gold bauble', theme: 'plenty', colour: ['Honey gold', '#e8b94a'] },
    { id: 'bow', label: 'Bow', theme: 'love', colour: ['Raspberry', '#c2386f'] },
    { id: 'bell', label: 'Bell', theme: 'fun', colour: ['Butter yellow', '#f3d98b'] },
    { id: 'cane', label: 'Candy cane', theme: 'fun', colour: ['Peppermint', '#e9f3ee'] },
    { id: 'berry', label: 'Strawberry', theme: 'plenty', colour: ['Strawberry red', '#e0406e'] },
    { id: 'snow', label: 'Snowflake', theme: 'fresh', colour: ['Snow white', '#ffffff'] },
    { id: 'bunny', label: 'Gingerbread bunny', theme: 'soft', colour: ['Ginger brown', '#c98b55'] },
    { id: 'wish', label: 'Wish tag', theme: 'fresh', colour: ['Paper cream', '#fbf3e4'] },
  ];
  const WISH = ORNS.findIndex((o) => o.id === 'wish');
  const MAX_WISH = 80;
  const TOPPERS = [
    { id: 'star', label: 'Star' },
    { id: 'heart', label: 'Heart' },
    { id: 'bunny', label: 'Bunny' },
    { id: 'bow', label: 'Big bow' },
  ];
  const LIGHTS = [
    { id: 'none', label: 'None', cols: [] },
    { id: 'warm', label: 'Warm', cols: ['#ffd98a'] },
    { id: 'pink', label: 'Pink', cols: ['#f7a8c6', '#ffe1ea'] },
    { id: 'mix', label: 'Colours', cols: ['#ffd98a', '#f7a8c6', '#9fd3c7', '#a9b4f5'] },
  ];

  // ---- Edit the fortunes here ----
  const THEMES = {
    love: {
      title: 'A year of close people',
      text: 'People come nearer this year. Expect long talks, a reunion you did not plan, and someone who remembers the small things you said.',
      what: 'red baubles and bows',
    },
    plenty: {
      title: 'A year that pays you back',
      text: 'Work you did quietly starts to count. Put a little aside each month, and by autumn there is enough for something you really want.',
      what: 'gold baubles and strawberries',
    },
    soft: {
      title: 'A gentle year',
      text: 'This year asks you to rest more and explain less. Home becomes your favourite place, and a new habit sticks by March.',
      what: 'pink baubles and gingerbread bunnies',
    },
    fun: {
      title: 'A loud, happy year',
      text: 'More plans, more trips, more group chats. Say yes to the invitation you almost turn down. It becomes the best story of the year.',
      what: 'bells and candy canes',
    },
    fresh: {
      title: 'A clean-slate year',
      text: 'Something old ends early in the year, and that is good news. By the middle of the year you are doing a thing you cannot picture yet.',
      what: 'snowflakes and wish tags',
    },
  };
  const THEME_ORDER = ['love', 'plenty', 'soft', 'fun', 'fresh'];
  const LOVE = [
    'Someone you lost touch with gets back in touch, and it feels like no time passed.',
    'A friend becomes as close as family by the end of the year.',
    'You stop waiting for a message and send it first. It goes well.',
    'A small coffee date turns into a whole afternoon.',
    'Someone notices how hard you have been trying, and says so.',
    'You meet someone through a friend of a friend. Keep their number.',
    'An old in-joke comes back and makes the whole year lighter.',
    'You say no to one person and yes to yourself. Nobody minds as much as you feared.',
  ];
  const WORK = [
    'A task you dread in January takes one afternoon.',
    'Someone asks for your help because you are the best at it. Name your price.',
    'A side project you keep putting off takes its first real step in spring.',
    'You learn one new skill properly, and it opens a door by October.',
    'A plan that fell through last year comes back in a better shape.',
    'Your desk, your inbox or your notes finally get organised, and it lasts.',
    'A small win early in the year gives you courage for a bigger one.',
    'You finish something. Not perfectly, but finished, and that is what counts.',
  ];
  const SELF = [
    'Go to bed earlier on Sundays. The whole week goes better.',
    'A new walk, cafe or corner of your city becomes your place.',
    'You take the trip you have been talking about for years.',
    'A hobby from when you were little comes back.',
    'You change your hair or your room, and you love it.',
    'Your plants, your pet or your room look happier by June.',
    'You spend less on things and more on time with people. It feels rich.',
    'You keep one promise to yourself all year. Just one is enough.',
  ];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ---------- Tree shape ----------
  const CX = 320;
  const TIERS = [
    { top: 120, base: 290, half: 110 },
    { top: 200, base: 420, half: 160 },
    { top: 300, base: 560, half: 210 },
  ];
  const treePath = (() => {
    const p = new Path2D();
    TIERS.forEach((t) => { p.moveTo(CX, t.top); p.lineTo(CX + t.half, t.base); p.lineTo(CX - t.half, t.base); p.closePath(); });
    return p;
  })();
  const hitCtx = document.createElement('canvas').getContext('2d');
  const onTree = (x, y) => y > 150 && hitCtx.isPointInPath(treePath, x, y);
  const STRINGS = [
    { a: [244, 236], c: [320, 290], b: [396, 262], n: 7 },
    { a: [206, 352], c: [320, 420], b: [434, 380], n: 9 },
    { a: [170, 482], c: [320, 556], b: [470, 512], n: 11 },
  ];

  // ---------- Flat view <-> tree positions ----------
  const H_MIN = 0.5;
  const H_MAX = 2.1;
  const PX = 1.6 / 440; // metres per flat-view pixel
  const yOf = (h) => 560 - (h - H_MIN) / PX;
  const hOf = (y) => H_MIN + (560 - y) * PX;
  function half2d(y) {
    let r = 0;
    TIERS.forEach((t) => { if (y >= t.top && y <= t.base) r = Math.max(r, (t.half * (y - t.top)) / (t.base - t.top)); });
    return r;
  }
  const to2d = (o) => { const y = yOf(o.h); return { x: CX + Math.sin(o.a) * half2d(y) * 0.88, y, front: Math.cos(o.a) }; };
  function from2d(x, y) {
    const r = half2d(y) * 0.88 || 1;
    return { a: Math.asin(Math.max(-1, Math.min(1, (x - CX) / r))), h: hOf(y) };
  }
  const round2 = (n) => Math.round(n * 100) / 100;

  // ---------- Share codes: base64url of [2, topper, lights, from, [[k, a*100, h*100, wish?], ...]] ----------
  // Only wishes ticked "Show to the world" travel in a link. Private wish tags go as empty tags.
  const b64 = {
    enc: (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
  };
  const encode = (t) => b64.enc(JSON.stringify([2, TOPPERS.findIndex((x) => x.id === t.topper), LIGHTS.findIndex((x) => x.id === t.lights), t.from || '',
    t.orns.map((o) => (o.k === WISH && o.p && o.w ? [o.k, Math.round(o.a * 100), Math.round(o.h * 100), o.w] : [o.k, Math.round(o.a * 100), Math.round(o.h * 100)]))]));
  function decode(code) {
    try {
      const [v, top, li, from, list] = JSON.parse(b64.dec(code));
      if (v !== 2 || !Array.isArray(list)) return null;
      const orns = list.slice(0, MAX).map(([k, a, h, w]) => ({ k: Number(k), a: Number(a) / 100, h: Number(h) / 100, ...(w ? { w: String(w).slice(0, MAX_WISH), p: true } : {}) }))
        .filter((o) => ORNS[o.k] && Number.isFinite(o.a) && o.h >= H_MIN && o.h <= H_MAX);
      if (!orns.length) return null;
      return { topper: TOPPERS[top]?.id || 'star', lights: LIGHTS[li]?.id || 'warm', from: String(from || '').slice(0, 24), orns };
    } catch { return null; }
  }

  // ---------- Fortune ----------
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function fortuneOf(t) {
    const total = t.orns.length;
    const byTheme = {};
    const byKind = {};
    t.orns.forEach((o) => {
      const th = ORNS[o.k].theme;
      byTheme[th] = (byTheme[th] || 0) + 1;
      byKind[o.k] = (byKind[o.k] || 0) + 1;
    });
    const most = Math.max(...Object.values(byTheme));
    const tied = THEME_ORDER.filter((th) => byTheme[th] === most);
    // A tie goes to the first ornament hung that belongs to one of the tied themes
    const first = t.orns.find((o) => tied.includes(ORNS[o.k].theme));
    const theme = tied.length === 1 ? tied[0] : ORNS[first.k].theme;
    const topKind = Object.keys(byKind).map(Number).sort((a, b) => byKind[b] - byKind[a] || a - b)[0] ?? 0;
    const sig = `${t.topper}|${t.lights}|${t.orns.map((o) => `${o.k},${Math.round(o.a * 4)},${Math.round(o.h * 20)}`).sort().join(';')}`;
    const h = hash(sig);
    const pick = (arr, salt) => arr[hash(`${salt}${h}`) % arr.length];
    return {
      theme,
      ...THEMES[theme],
      love: pick(LOVE, 'l'),
      work: pick(WORK, 'w'),
      self: pick(SELF, 's'),
      month: MONTHS[hash(`m${h}`) % 12],
      colour: ORNS[topKind].colour,
      why: tied.length === 1
        ? `You hung more ${THEMES[theme].what} than anything else: ${most} of ${total}.`
        : `Your tree is an even mix, so the first ornament you hung, a ${ORNS[first.k].label.toLowerCase()}, decided the year.`,
    };
  }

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
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
      c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      const mx = x + Math.cos(a) * r * 0.6, my = y + Math.sin(a) * r * 0.6;
      [-0.7, 0.7].forEach((d) => { c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + Math.cos(a + d) * r * 0.32, my + Math.sin(a + d) * r * 0.32); c.stroke(); });
    }
    c.restore();
  }
  function bow(c, x, y, s, col = '#c2386f', knot = '#a82d5e') {
    c.save(); c.translate(x, y); c.scale(s, s);
    tri(c, -2, 2, -10, 18, -3, 16, col); tri(c, 2, 2, 10, 18, 3, 16, col);
    ell(c, -9, -1, 10, 7, col, -0.35); ell(c, 9, -1, 10, 7, col, 0.35);
    ell(c, 0, 0, 4.5, 4.5, knot);
    c.restore();
  }
  function bunnyHead(c, x, y, s, body = '#ffffff') {
    c.save(); c.translate(x, y); c.scale(s, s);
    ell(c, -9, -20, 6, 16, body, -0.15); ell(c, 9, -20, 6, 16, body, 0.15);
    ell(c, -9, -19, 2.8, 11, '#f4b6c8', -0.15); ell(c, 9, -19, 2.8, 11, '#f4b6c8', 0.15);
    ell(c, 0, 2, 18, 15, body);
    c.fillStyle = '#221d33';
    c.beginPath(); c.arc(-6, 0, 2, 0, Math.PI * 2); c.arc(6, 0, 2, 0, Math.PI * 2); c.fill();
    ell(c, 0, 5, 2.2, 1.6, '#c2386f');
    ell(c, -11, 5, 3.4, 2, 'rgba(242,140,170,0.55)'); ell(c, 11, 5, 3.4, 2, 'rgba(242,140,170,0.55)');
    c.restore();
  }
  function bauble(c, x, y, col) {
    rect(c, x - 5, y - 21, 10, 6, 2, '#d9b36a');
    ell(c, x, y, 16, 16, col);
    ell(c, x - 6, y - 6, 4.5, 2.6, 'rgba(255,255,255,0.65)', -0.7);
  }
  const DRAW = {
    red: (c, x, y) => bauble(c, x, y, '#c74a5a'),
    pink: (c, x, y) => bauble(c, x, y, '#f2a3bd'),
    gold: (c, x, y) => bauble(c, x, y, '#e8b94a'),
    bow: (c, x, y) => bow(c, x, y - 4, 1.05),
    bell(c, x, y) {
      ell(c, x, y + 13, 4, 4, '#a87c2a');
      c.beginPath(); c.moveTo(x - 15, y + 10); c.quadraticCurveTo(x - 13, y - 16, x, y - 16); c.quadraticCurveTo(x + 13, y - 16, x + 15, y + 10); c.closePath(); c.fillStyle = '#e8b94a'; c.fill();
      rect(c, x - 16, y + 7, 32, 6, 3, '#d9a83a');
      rect(c, x - 3, y - 21, 6, 6, 3, '#d9a83a');
    },
    cane(c, x, y) {
      c.save(); c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + 5, y + 18); c.lineTo(x + 5, y - 6); c.arc(x - 3, y - 6, 8, 0, Math.PI, true); c.lineTo(x - 11, y - 2);
      c.strokeStyle = '#ffffff'; c.stroke();
      c.setLineDash([5, 6]); c.strokeStyle = '#c74a5a'; c.stroke();
      c.restore();
    },
    berry(c, x, y) {
      c.beginPath(); c.moveTo(x, y - 12); c.bezierCurveTo(x + 19, y - 14, x + 19, y + 8, x, y + 18); c.bezierCurveTo(x - 19, y + 8, x - 19, y - 14, x, y - 12); c.fillStyle = '#e0406e'; c.fill();
      tri(c, x - 10, y - 13, x, y - 21, x + 10, y - 13, '#7fae74');
      c.fillStyle = '#ffd9e3'; [[-5, -2], [5, -2], [0, 6], [-4, 11], [4, 11]].forEach(([a, b]) => { c.beginPath(); c.arc(x + a, y + b, 1.4, 0, Math.PI * 2); c.fill(); });
    },
    snow: (c, x, y) => snowflake(c, x, y, 16, '#ffffff', 3),
    bunny(c, x, y) {
      bunnyHead(c, x, y + 3, 0.9, '#c98b55');
      c.save(); c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; c.lineCap = 'round';
      c.beginPath(); c.arc(x, y + 8, 5, 0.2, Math.PI - 0.2); c.stroke(); c.restore();
    },
  };
  DRAW.wish = (c, x, y) => {
    c.save(); c.translate(x, y); c.rotate(0.08);
    c.strokeStyle = '#c2386f'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -20); c.lineTo(0, -10); c.stroke();
    c.beginPath(); c.moveTo(-8, -12); c.lineTo(8, -12); c.lineTo(12, -6); c.lineTo(12, 20); c.lineTo(-12, 20); c.lineTo(-12, -6); c.closePath(); c.fillStyle = '#fbf3e4'; c.fill();
    ell(c, 0, -6, 2.5, 2.5, '#c2386f');
    c.fillStyle = '#d7a3b8'; [2, 8, 14].forEach((ly, i) => c.fillRect(-8, ly, i === 2 ? 10 : 16, 2));
    c.restore();
  };
  const drawOrn = (c, k, x, y) => DRAW[ORNS[k].id](c, x, y);

  const TOP = {
    star: (c) => star(c, CX, 106, 30, '#e8b94a'),
    heart: (c) => heart(c, CX, 112, 26, '#e0406e'),
    bunny: (c) => bunnyHead(c, CX, 104, 1.5),
    bow: (c) => bow(c, CX, 104, 2.1),
  };

  function bunnyFull(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    const body = '#ffffff';
    ell(c, -16, -92, 10, 30, body, -0.12); ell(c, 16, -92, 10, 30, body, 0.12);
    ell(c, -16, -90, 5, 21, '#f4b6c8', -0.12); ell(c, 16, -90, 5, 21, '#f4b6c8', 0.12);
    ell(c, 0, 6, 40, 44, body);
    ell(c, 0, -46, 36, 32, body);
    rect(c, -30, -20, 60, 12, 6, '#c74a5a');
    rect(c, 12, -14, 12, 30, 5, '#c74a5a');
    c.fillStyle = '#221d33';
    c.beginPath(); c.arc(-9, -48, 3.6, 0, Math.PI * 2); c.arc(15, -48, 3.6, 0, Math.PI * 2); c.fill();
    ell(c, 3, -38, 4, 3, '#c2386f');
    ell(c, -19, -36, 6, 3.6, 'rgba(242,140,170,0.5)'); ell(c, 25, -36, 6, 3.6, 'rgba(242,140,170,0.5)');
    ell(c, -18, 46, 14, 8, body); ell(c, 18, 46, 14, 8, body);
    c.restore();
  }

  function scene(c, t, { glow = 1, gifts = false, twinkle = -1 } = {}) {
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    // starry night and snow
    c.fillStyle = '#18204a'; c.fillRect(0, 0, W, H);
    let seed = 13;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = rnd() * 520, r = 0.8 + rnd() * 1.6; c.globalAlpha = 0.5 + rnd() * 0.5; ell(c, x, y, r, r, '#ffffff'); }
    c.globalAlpha = 1;
    ell(c, 96, 96, 30, 30, 'rgba(255,240,200,0.18)'); ell(c, 96, 96, 20, 20, '#fff4d6');
    ell(c, 120, 600, 260, 70, '#dfe6f5'); ell(c, 520, 590, 220, 60, '#dfe6f5');
    c.fillStyle = '#eef2fb'; c.fillRect(0, 600, W, H - 600);
    ell(c, CX, 612, 110, 18, '#f7f9ff');
    rect(c, CX - 16, 548, 32, 66, 4, '#7a4e32');
    // tree tiers, back to front, with a scalloped hem
    [...TIERS].reverse().forEach((tr) => {
      tri(c, CX, tr.top, CX + tr.half, tr.base, CX - tr.half, tr.base, '#2f5d50');
      const n = Math.round(tr.half / 16);
      for (let i = 0; i <= n; i++) ell(c, CX - tr.half + 8 + (i * (tr.half * 2 - 16)) / n, tr.base, 14, 9, '#2f5d50');
    });
    tri(c, CX, 132, CX - 60, 260, CX - 24, 260, 'rgba(255,255,255,0.06)');
    // lights
    const L = LIGHTS.find((l) => l.id === t.lights) || LIGHTS[0];
    if (L.cols.length) {
      let bulb = 0;
      STRINGS.forEach((s) => {
        c.save(); c.strokeStyle = '#1f3f37'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(...s.a); c.quadraticCurveTo(...s.c, ...s.b); c.stroke(); c.restore();
        for (let i = 0; i < s.n; i++) {
          const u = (i + 0.5) / s.n;
          const x = (1 - u) ** 2 * s.a[0] + 2 * (1 - u) * u * s.c[0] + u * u * s.b[0];
          const y = (1 - u) ** 2 * s.a[1] + 2 * (1 - u) * u * s.c[1] + u * u * s.b[1];
          const col = L.cols[bulb % L.cols.length];
          const on = twinkle < 0 ? 1 : (Math.sin(twinkle / 140 + bulb * 1.7) + 1) / 2;
          const lit = glow * on > 0.45;
          ell(c, x, y + 6, 5.5, 7.5, lit ? col : '#5f7d73');
          if (lit) ell(c, x - 1.6, y + 3.5, 1.6, 2.4, 'rgba(255,255,255,0.75)');
          rect(c, x - 2.5, y - 3, 5, 4, 1, '#1f3f37');
          bulb++;
        }
      });
    }
    t.orns.map((o) => to2d(o)).map((p, i) => ({ ...p, k: t.orns[i].k })).filter((p) => p.front > -0.15)
      .sort((p, q) => p.front - q.front).forEach((p) => drawOrn(c, p.k, p.x, p.y));
    if (t.topper === 'star') { ell(c, CX, 106, 54, 54, 'rgba(255,215,120,0.16)'); ell(c, CX, 106, 38, 38, 'rgba(255,215,120,0.22)'); }
    TOP[t.topper]?.(c);
    // gifts appear when the tree is done
    if (gifts) {
      const gift = (x, w, h, col, rib) => {
        const g = 626;
        rect(c, x, g - h, w, h, 4, col);
        rect(c, x + w / 2 - 4, g - h, 8, h, 0, rib);
        rect(c, x, g - h + h * 0.3, w, 7, 0, rib);
        ell(c, x + w / 2 - 8, g - h - 4, 9, 5, rib, -0.4); ell(c, x + w / 2 + 8, g - h - 4, 9, 5, rib, 0.4);
      };
      gift(392, 62, 48, '#f2a3bd', '#ffffff');
      gift(460, 44, 34, '#36457a', '#f3d98b');
      gift(206, 50, 38, '#e8b94a', '#c74a5a');
    }
    bunnyFull(c, 96, 630, 0.72);
  }

  function wrap(c, text, maxW) {
    const out = [];
    let line = '';
    String(text).split(/\s+/).forEach((word) => {
      const test = line ? `${line} ${word}` : word;
      if (c.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
    });
    if (line) out.push(line);
    return out;
  }

  // The saved picture: the tree on top, the fortune underneath.
  function cardCanvas(t, f, sceneCanvas) {
    const pad = 36;
    const textW = W - pad * 2;
    const measure = document.createElement('canvas').getContext('2d');
    const SANS = 'Montserrat, system-ui, sans-serif';
    const SERIF = '"Playfair Display", Georgia, serif';
    measure.font = `400 18px ${SANS}`;
    const blocks = [['Love', f.love], ['Work', f.work], ['You', f.self]].map(([k, v]) => [k, wrap(measure, v, textW - 70)]);
    measure.font = `400 18px ${SANS}`;
    const intro = wrap(measure, f.text, textW);
    const bodyH = 40 + 44 + 16 + intro.length * 26 + 24 + blocks.reduce((s, [, l]) => s + l.length * 25 + 14, 0) + 20 + 40 + 56;
    const out = document.createElement('canvas');
    out.width = W * SCALE; out.height = (H + bodyH) * SCALE;
    const c = out.getContext('2d');
    c.drawImage(sceneCanvas, 0, 0, W * SCALE, H * SCALE);
    c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    c.fillStyle = '#fbf7f0'; c.fillRect(0, H, W, bodyH);
    let y = H + 48;
    c.fillStyle = '#6f6884'; c.font = `500 15px ${SANS}`;
    c.fillText(t.from ? `${t.from}'s ${year()}` : `My ${year()}`, pad, y);
    y += 40;
    c.fillStyle = '#221d33'; c.font = `italic 500 34px ${SERIF}`;
    c.fillText(f.title, pad, y);
    y += 30;
    c.font = `400 18px ${SANS}`; c.fillStyle = '#3d3750';
    intro.forEach((l) => { c.fillText(l, pad, y); y += 26; });
    y += 22;
    blocks.forEach(([k, lines]) => {
      c.fillStyle = '#c2386f'; c.font = `600 14px ${SANS}`; c.fillText(k, pad, y);
      c.fillStyle = '#221d33'; c.font = `400 18px ${SANS}`;
      lines.forEach((l) => { c.fillText(l, pad + 70, y); y += 25; });
      y += 14;
    });
    y += 14;
    c.fillStyle = '#6f6884'; c.font = `500 15px ${SANS}`;
    const lm = `Lucky month: ${f.month}`;
    c.fillText(lm, pad, y);
    const cx = pad + c.measureText(lm).width + 28;
    c.fillText('Lucky colour:', cx, y);
    const sx = cx + c.measureText('Lucky colour:').width + 10;
    c.beginPath(); c.arc(sx + 8, y - 5, 8, 0, Math.PI * 2); c.fillStyle = f.colour[1]; c.fill();
    c.strokeStyle = 'rgba(34,29,51,0.2)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#6f6884'; c.fillText(f.colour[0], sx + 22, y);
    y += 46;
    c.strokeStyle = 'rgba(34,29,51,0.12)'; c.beginPath(); c.moveTo(pad, y - 22); c.lineTo(W - pad, y - 22); c.stroke();
    c.fillStyle = '#6f6884'; c.font = `400 14px ${SANS}`; c.fillText('Decorate yours on Berry Burrow', pad, y);
    c.font = `italic 500 18px ${SERIF}`; c.textAlign = 'right'; c.fillText('Berry Burrow ♡', W - pad, y);
    return out;
  }

  // ---------- Styles ----------
  const CSS = `
    .xt-stage { max-width: min(520px, calc((100vh - 280px) * 0.88)); }
    .xt-view { position: relative; aspect-ratio: 600 / 680; border-radius: 16px; overflow: hidden; border: 1px solid var(--line); background: #18204a; touch-action: none; }
    .xt-view canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; cursor: pointer; }
    .xt-view .xt-3d { cursor: grab; }
    .xt-view[data-mode="3d"] .xt-2d { visibility: hidden; }
    .xt-badge { position: absolute; left: 10px; top: 10px; padding: 4px 10px; border-radius: 999px; background: rgba(24, 32, 74, 0.7); color: #fff; font-size: 12px; line-height: 18px; pointer-events: none; }
    .xt-link { border: 0; background: none; padding: 6px 0; min-height: 44px; font: inherit; font-size: 14px; color: var(--text-2); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 4px; align-self: center; }
    .xt-link:hover { color: var(--text); }
    .xt-wish-box textarea { width: 100%; padding: 10px 12px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); font: inherit; font-size: 16px; color: var(--text); resize: none; }
    .xt-wish-box textarea:focus { outline: 2px solid var(--accent); outline-offset: 1px; }
    .xt-wish-box label.xt-check { display: flex; gap: 10px; align-items: flex-start; margin: 12px 0 4px; font-size: 15px; line-height: 21px; color: var(--text); cursor: pointer; text-align: left; }
    .xt-wish-box .xt-check input { width: 22px; height: 22px; margin: 0; accent-color: var(--accent); flex: none; }
    .xt-wish-box .xt-check small { display: block; color: var(--text-3); font-size: 13px; line-height: 18px; }
    .xt-wish-box .btn { margin-top: 12px; }
    .xt-wish-box .funnel-later { display: block; margin: 8px auto 0; min-height: 44px; }
    .xt-wish-box .xt-wish-read { font-family: var(--serif); font-size: 22px; line-height: 1.35; color: var(--text); margin: 8px 0 6px; }
    .xt-wall { display: grid; gap: 8px; max-height: min(52dvh, 420px); overflow-y: auto; margin: 12px 0 4px; padding: 0; }
    .xt-their .xt-wall { max-height: none; margin: 6px 0 0; }
    .xt-wall li { list-style: none; padding: 10px 12px; border-radius: 10px; background: #fbf3e4; font-size: 15px; line-height: 21px; color: var(--text); text-align: left; }
    .xt-wall li small { display: block; margin-top: 2px; font-size: 12px; color: var(--text-3); }
    .xt-orns { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
    .xt-tops { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .xt-pick { display: grid; place-items: center; min-height: 48px; aspect-ratio: 1; padding: 0; border: 1px solid var(--line-strong); border-radius: 10px; background: #2f5d50; transition: box-shadow var(--fast) var(--ease), transform var(--fast) var(--ease); }
    .xt-pick canvas { width: 80%; height: 80%; }
    .xt-pick:active { transform: scale(0.96); }
    .xt-pick[aria-pressed="true"] { box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--accent); }
    .xt-count { font-variant-numeric: tabular-nums; }
    .xt-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
    .xt-title { font-family: var(--serif); font-size: 26px; line-height: 1.25; }
    .xt-lines { display: grid; grid-template-columns: auto 1fr; gap: 10px 14px; margin: 4px 0 0; font-size: 15px; line-height: 22px; }
    .xt-lines dt { font-weight: 600; color: var(--accent); }
    .xt-lines dd { margin: 0; color: var(--text); }
    .xt-lucky { margin-top: 4px; display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 14px; color: var(--text-2); }
    .xt-dot { display: inline-block; width: 14px; height: 14px; margin: 0 6px -2px 0; border-radius: 50%; border: 1px solid var(--line-strong); background: var(--c); }
    .xt-why { font-size: 13px; line-height: 19px; color: var(--text-3); }
    .xt-earned { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 500; color: var(--text); }
    .xt-earned .berry-icon { width: 18px; height: 18px; }
    @media (max-width: 760px) {
      .xt-stage { min-width: 0; }
      body.play-mode .xt-stage { max-width: min(100%, 38dvh); }
      body.play-mode .xt-stage[data-phase="reveal"], body.play-mode .xt-stage[data-phase="view"] { max-width: min(100%, 30dvh); }
      .xt-game .steps { display: none; }
      .xt-orns { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
      .xt-pick { min-height: 44px; aspect-ratio: auto; height: 44px; }
      .xt-pick canvas { width: 36px; height: 36px; }
      .xt-game .panel { gap: 14px; padding: 14px; }
    }
`;
  function injectCss() {
    if (document.getElementById('xt-css')) return;
    const st = document.createElement('style');
    st.id = 'xt-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  function store(patch) { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch })); } catch { /* private mode */ } }

  // ---- Wish wall. The one place to swap for the server later (see the top of this file). ----
  const SAMPLE_WISHES = [
    'A calm year for my mum and dad',
    'Pass my driving test on the first try',
    'More picnics, fewer late nights at work',
    'A little flat with a window that gets morning sun',
    'That my cat stays healthy',
    'Visit Japan in the spring',
    'Find people who like the same weird music as me',
    'Be kinder to myself when things go wrong',
    'Learn to swim properly',
    'My brother finds a job he likes',
    'Bake one new thing every month',
    'Call my grandma every Sunday',
  ];
  const WISHWALL = {
    async list() {
      const mine = (load().wall || []).map((w) => ({ text: w.text, mine: true }));
      return [...mine, ...SAMPLE_WISHES.map((text) => ({ text, sample: true }))];
    },
    async post(text) {
      const wall = load().wall || [];
      if (!wall.some((w) => w.text === text)) store({ wall: [{ text, t: Date.now() }, ...wall].slice(0, 30) });
      return { ok: true };
    },
    async remove(text) { store({ wall: (load().wall || []).filter((w) => w.text !== text) }); },
  };

  const fortuneHtml = (f) => `
    <p class="xt-title">${esc(f.title)}</p>
    <p class="panel-text">${esc(f.text)}</p>
    <dl class="xt-lines">
      <dt>Love</dt><dd>${esc(f.love)}</dd>
      <dt>Work</dt><dd>${esc(f.work)}</dd>
      <dt>You</dt><dd>${esc(f.self)}</dd>
    </dl>
    <div class="xt-lucky"><span>Lucky month: ${esc(f.month)}</span><span>Lucky colour: <i class="xt-dot" style="--c:${f.colour[1]}"></i>${esc(f.colour[0])}</span></div>
    <p class="xt-why">${esc(f.why)}</p>`;

  // ---------- Small dialogs: write a wish, read a wish, the wish wall ----------
  let dialog = null;
  function closeDialog() {
    if (!dialog) return;
    dialog.remove();
    dialog = null;
    document.removeEventListener('keydown', onDialogKey);
  }
  function onDialogKey(e) { if (e.key === 'Escape') closeDialog(); }
  window.addEventListener('hashchange', closeDialog);
  function openDialog(html, label, bind) {
    closeDialog();
    dialog = document.createElement('div');
    dialog.className = 'modal';
    dialog.innerHTML = `<div class="modal-box xt-wish-box" role="dialog" aria-modal="true" aria-label="${label}">${html}</div>`;
    document.body.appendChild(dialog);
    dialog.addEventListener('click', (e) => { if (e.target === dialog) closeDialog(); });
    document.addEventListener('keydown', onDialogKey);
    dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeDialog));
    bind(dialog.querySelector('.modal-box'));
  }

  function writeWish(onDone) {
    openDialog(`
      <h3>Write a wish</h3>
      <p>It hangs on your tree as a paper tag.</p>
      <form data-wish novalidate>
        <textarea name="w" rows="3" maxlength="${MAX_WISH}" placeholder="What do you wish for next year?" aria-label="Your wish"></textarea>
        <label class="xt-check"><input type="checkbox" name="p" /><span>Show to the world<small>Anyone can read it on the wish wall. Your name is not shown.</small></span></label>
        <button class="btn btn-primary btn-block">Hang my wish</button>
      </form>
      <button type="button" class="funnel-later" data-close>Cancel</button>`, 'Write a wish', (box) => {
      const form = box.querySelector('[data-wish]');
      const ta = form.querySelector('textarea');
      ta.focus({ preventScroll: true });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = ta.value.replace(/\s+/g, ' ').trim().slice(0, MAX_WISH);
        if (!text) { ta.focus(); ta.placeholder = 'Write a few words first'; return; }
        closeDialog();
        onDone(text, form.querySelector('[name="p"]').checked);
      });
    });
  }

  function readWish(o, { canRemove, onRemove }) {
    openDialog(`
      <h3>${o.w ? 'A wish' : 'A private wish'}</h3>
      <p class="xt-wish-read">${o.w ? esc(o.w) : 'Only the person who wrote it can read this one.'}</p>
      ${o.w ? `<p>${o.p ? 'Shown to the world on the wish wall.' : 'Only on this device.'}</p>` : ''}
      ${canRemove ? '<button type="button" class="btn btn-secondary btn-block" data-remove>Take it off the tree</button>' : ''}
      <button type="button" class="funnel-later" data-close>Close</button>`, 'A wish', (box) => {
      box.querySelector('[data-remove]')?.addEventListener('click', () => { closeDialog(); onRemove(); });
    });
  }

  async function openWall() {
    const list = await WISHWALL.list();
    openDialog(`
      <h3>Wish wall</h3>
      <p>Wishes people chose to show the world. Sharing between phones starts soon. Until then you see your own and some samples.</p>
      <ul class="xt-wall">${list.map((w) => `<li>${esc(w.text)}${w.mine ? '<small>Your wish</small>' : w.sample ? '<small>Sample wish</small>' : ''}</li>`).join('')}</ul>
      <button type="button" class="funnel-later" data-close>Close</button>`, 'Wish wall', () => {});
  }

  // ---------- Game ----------
  const validOrn = (o) => o && ORNS[o.k] && Number.isFinite(o.a) && o.h >= H_MIN && o.h <= H_MAX;

  function mount(root, { backHref, backLabel }) {
    injectCss();
    const F = window.FUNNEL;
    const ICON = window.WALLET?.ICON || '';
    const code = location.hash.split('/')[3];
    const got = code ? decode(code) : null;
    const saved = load();
    const draft = !got && saved.draft && Array.isArray(saved.draft.orns) ? saved.draft : null;
    const tree = got ? { ...got } : {
      topper: draft?.topper || 'star',
      lights: draft?.lights || 'warm',
      from: '',
      orns: (draft?.orns || []).filter(validOrn).slice(0, MAX),
    };
    let phase = got ? 'view' : 'decorate';
    let kind = 0;
    const undo = [];
    let fortune = null;
    let anim = 0;
    let view3d = null;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const owner = got?.from || '';
    const theirWishes = got ? got.orns.filter((o) => o.w) : [];

    root.innerHTML = `
      <section class="game xt-game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>${got ? (owner ? `${esc(owner)}'s Christmas tree` : 'A friend\'s Christmas tree') : `Decorate a tree, see your ${year()}`}</h1>
          ${got ? '' : `
          <ol class="steps" aria-label="Steps">
            <li data-step="decorate">Hang ornaments</li>
            <li data-step="finish">Topper and lights</li>
            <li data-step="reveal">Your ${year()}</li>
          </ol>`}
        </div>

        <div class="game-body">
          <div class="stage xt-stage" data-phase="${phase}">
            <div class="xt-view" data-mode="2d">
              <canvas class="xt-2d" width="${W * SCALE}" height="${H * SCALE}" role="img" aria-label="A Christmas tree in the snow under a starry night"></canvas>
              <span class="xt-badge" data-badge hidden>Loading the 3D tree</span>
            </div>
            <p class="stage-hint" aria-live="polite" data-hint></p>
          </div>

          <div>
            <div class="panel" data-panel="decorate" hidden>
              <div class="xt-head"><span class="tool-label">Ornaments</span><span class="tool-label xt-count" data-count></span></div>
              <div class="xt-orns" role="group" aria-label="Ornaments">
                ${ORNS.map((o, i) => `<button class="xt-pick" data-orn="${i}" aria-label="${o.label}" aria-pressed="false"><canvas width="88" height="88"></canvas></button>`).join('')}
              </div>
              <div class="tool-row">
                <button class="btn btn-secondary btn-sm" data-act="undo">Undo</button>
                <button class="btn btn-secondary btn-sm" data-act="fill">Fill for me</button>
              </div>
              <button class="btn btn-primary btn-block" data-go="finish">Next: topper and lights</button>
              <button class="xt-link" data-act="wall">Read the wish wall</button>
            </div>

            <div class="panel" data-panel="finish" hidden>
              <span class="tool-label">Topper</span>
              <div class="xt-tops" role="group" aria-label="Topper">
                ${TOPPERS.map((t) => `<button class="xt-pick" data-top="${t.id}" aria-label="${t.label}" aria-pressed="false"><canvas width="88" height="88"></canvas></button>`).join('')}
              </div>
              <span class="tool-label">Lights</span>
              <div class="seg" role="group" aria-label="Lights">
                ${LIGHTS.map((l) => `<button class="seg-btn" data-lights="${l.id}" aria-pressed="false">${l.label}</button>`).join('')}
              </div>
              <button class="btn btn-primary btn-block" data-act="reveal">Light it up and see ${year()}</button>
              <button class="btn btn-secondary btn-sm" data-go="decorate">Back to ornaments</button>
            </div>

            <div class="panel" data-panel="reveal" hidden>
              <span class="tool-label">${got ? (owner ? `${esc(owner)}'s ${year()}` : `Their ${year()}`) : `Your ${year()}`}</span>
              <div data-fortune></div>
              ${theirWishes.length ? `<div class="xt-their"><span class="tool-label">Their wishes</span><ul class="xt-wall">${theirWishes.map((o) => `<li>${esc(o.w)}</li>`).join('')}</ul></div>` : ''}
              <p class="xt-earned" data-earned hidden></p>
              ${got ? `
                <p class="panel-text">Every tree gives a different year. Decorate yours to see your own, it takes about two minutes.</p>
                <button class="btn btn-primary btn-block" data-act="own">Decorate your own tree</button>
                <button class="btn btn-secondary btn-block" data-act="save">Save picture</button>` : `
                <button class="btn btn-primary btn-block" data-act="send">Send my tree</button>
                <button class="btn btn-secondary btn-block" data-act="save">Save picture</button>
                <button class="btn btn-secondary btn-sm" data-act="again">Decorate again</button>`}
              <button class="xt-link" data-act="wall">Read the wish wall</button>
            </div>
          </div>
        </div>
      </section>
    `;

    const $ = (s) => root.querySelector(s);
    const viewEl = $('.xt-view');
    const canvas = $('.xt-2d');
    const ctx = canvas.getContext('2d');
    const stage = $('.xt-stage');
    const hint = $('[data-hint]');
    const press = (attr, val) => root.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === String(val))));
    const done = () => phase === 'reveal' || phase === 'view';
    const cols = () => (LIGHTS.find((l) => l.id === tree.lights) || LIGHTS[0]).cols;
    const paint = (opts = {}) => {
      scene(ctx, tree, { gifts: done(), ...opts });
      view3d?.update(tree, { gifts: done(), cols: cols() });
    };
    const keep = () => { if (!got) store({ draft: { topper: tree.topper, lights: tree.lights, orns: tree.orns } }); };

    const countEl = $('[data-count]');
    const updateCount = () => { countEl.textContent = `${tree.orns.length} on the tree`; };
    const decorateHint = () => {
      const what = kind === WISH ? 'a wish tag and write your wish' : `a ${ORNS[kind].label.toLowerCase()}`;
      hint.textContent = view3d
        ? `Tap a branch to hang ${what}. Drag to turn the tree.`
        : `Tap the tree to hang ${what}. Tap one to take it off.`;
    };
    const changed = () => { keep(); updateCount(); decorateHint(); paint(); };

    function setPhase(next) {
      phase = next;
      stage.dataset.phase = next;
      const panel = next === 'view' ? 'reveal' : next;
      root.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== panel; });
      const order = ['decorate', 'finish', 'reveal'];
      root.querySelectorAll('.steps li').forEach((li) => {
        const d = order.indexOf(li.dataset.step) - order.indexOf(next);
        li.classList.toggle('active', d === 0);
        li.classList.toggle('done', d < 0);
      });
      if (next === 'decorate') { decorateHint(); updateCount(); }
      if (next === 'finish') hint.textContent = view3d ? 'Pick what goes on top. Drag to turn the tree.' : 'Pick what goes on top';
      if (done()) hint.textContent = view3d ? 'Drag to turn the tree. Tap a wish tag to read it.' : '';
      cancelAnimationFrame(anim);
      paint();
    }

    // Thumbnails
    root.querySelectorAll('[data-orn]').forEach((b) => {
      const c = b.querySelector('canvas').getContext('2d');
      c.setTransform(1.9, 0, 0, 1.9, 0, 0);
      drawOrn(c, Number(b.dataset.orn), 23, 24);
      b.addEventListener('click', () => { kind = Number(b.dataset.orn); press('data-orn', kind); if (phase === 'decorate') decorateHint(); });
    });
    root.querySelectorAll('[data-top]').forEach((b) => {
      const c = b.querySelector('canvas').getContext('2d');
      c.setTransform(1.1, 0, 0, 1.1, -CX * 1.1 + 44, -106 * 1.1 + 46);
      TOP[b.dataset.top](c);
      b.addEventListener('click', () => { tree.topper = b.dataset.top; press('data-top', tree.topper); keep(); paint(); });
    });
    root.querySelectorAll('[data-lights]').forEach((b) => b.addEventListener('click', () => {
      tree.lights = b.dataset.lights; press('data-lights', tree.lights); keep(); paint();
    }));

    // ---- Hanging and taking off ornaments (the same for the 3D and the flat tree) ----
    const snapshot = () => { undo.push(tree.orns.map((o) => ({ ...o }))); if (undo.length > 60) undo.shift(); };
    function addAt(a, h) {
      if (phase !== 'decorate') return;
      if (a == null) { hint.textContent = view3d ? 'Tap the green branches to hang it' : 'Hang it on the green part of the tree'; return; }
      if (tree.orns.length >= MAX) { hint.textContent = `The tree is full at ${MAX}. Tap one to take it off.`; return; }
      const o = { k: kind, a: round2(a), h: round2(h) };
      if (kind === WISH) {
        writeWish((text, pub) => {
          snapshot();
          tree.orns.push({ ...o, w: text, p: pub });
          if (pub) WISHWALL.post(text);
          changed();
          hint.textContent = pub ? 'Your wish is on the tree and on the wish wall' : 'Your wish is on the tree. Only you can read it.';
        });
        return;
      }
      snapshot();
      tree.orns.push(o);
      changed();
    }
    function tapOrn(i) {
      const o = tree.orns[i];
      if (!o) return;
      if (o.k === WISH) {
        readWish(o, {
          canRemove: phase === 'decorate',
          onRemove: () => { snapshot(); tree.orns.splice(tree.orns.indexOf(o), 1); if (o.p) WISHWALL.remove(o.w); changed(); },
        });
        return;
      }
      if (phase !== 'decorate') return;
      snapshot();
      tree.orns.splice(i, 1);
      changed();
    }

    // Flat tree taps
    canvas.addEventListener('pointerdown', (e) => {
      if (view3d) return;
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * W;
      const y = ((e.clientY - r.top) / r.height) * H;
      let hit = -1;
      let best = 22;
      tree.orns.forEach((o, i) => {
        const p = to2d(o);
        const d = Math.hypot(p.x - x, p.y - y);
        if (p.front > -0.15 && d < best) { best = d; hit = i; }
      });
      if (hit >= 0) { tapOrn(hit); return; }
      if (!onTree(x, y)) { addAt(null); return; }
      const p = from2d(x, y);
      addAt(p.a, p.h);
    });

    $('[data-act="undo"]').addEventListener('click', () => {
      const prev = undo.pop();
      if (!prev) return;
      tree.orns = prev;
      changed();
    });
    $('[data-act="fill"]').addEventListener('click', () => {
      snapshot();
      let tries = 0;
      const want = Math.min(MAX, tree.orns.length + 8);
      const pos = (o) => { const r = half2d(yOf(o.h)) * PX * 0.88; return [Math.sin(o.a) * r, o.h, Math.cos(o.a) * r]; };
      while (tree.orns.length < want && tries++ < 500) {
        const o = { k: Math.floor(Math.random() * (ORNS.length - 1)), a: round2(view3d ? Math.random() * Math.PI * 2 - Math.PI : (Math.random() - 0.5) * 2.4), h: round2(0.62 + Math.random() * 1.3) };
        const p = pos(o);
        if (tree.orns.every((q) => { const s = pos(q); return Math.hypot(p[0] - s[0], p[1] - s[1], p[2] - s[2]) > 0.17; })) tree.orns.push(o);
      }
      changed();
    });
    root.querySelectorAll('[data-act="wall"]').forEach((b) => b.addEventListener('click', openWall));

    root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.go === 'finish' && tree.orns.length < MIN) {
        hint.textContent = `Hang at least ${MIN} ornaments first. ${MIN - tree.orns.length} more to go.`;
        return;
      }
      setPhase(b.dataset.go);
    }));

    // ---- Reveal ----
    function showFortune() {
      fortune = fortuneOf(tree);
      $('[data-fortune]').innerHTML = fortuneHtml(fortune);
    }
    $('[data-act="reveal"]')?.addEventListener('click', () => {
      tree.from = window.ACCOUNT?.profile().name || '';
      showFortune();
      setPhase('reveal');
      if (view3d) view3d.reveal();
      else if (!reduce) {
        const start = performance.now();
        const tick = (now) => {
          if (!canvas.isConnected) return;
          const ms = now - start;
          if (ms < 1800) { scene(ctx, tree, { gifts: true, twinkle: ms, glow: Math.min(ms / 400, 1) }); anim = requestAnimationFrame(tick); } else paint();
        };
        anim = requestAnimationFrame(tick);
      }
      const data = load();
      const earned = $('[data-earned]');
      if (!data.first && window.WALLET) {
        window.WALLET.earn(FIRST_BERRIES, 'Christmas tree');
        earned.innerHTML = `${ICON}+${FIRST_BERRIES} berries for your first tree`;
        earned.hidden = false;
      } else earned.hidden = true;
      store({ first: data.first || Date.now(), last: encode(tree) });
      if (matchMedia('(max-width: 760px)').matches) stage.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      F?.offer(FESTIVAL, {
        game: 'xmastree',
        body: 'A Christmas gift for finishing your tree.',
        share: { url: F.shareUrl('#/play/xmastree', FESTIVAL), title: 'Christmas tree fortune', text: `Decorate a Christmas tree and see what ${year()} has for you.` },
        delay: 3200,
      });
    });

    const shareInfo = () => ({
      url: F ? F.shareUrl(`#/play/xmastree/${encode(tree)}`, FESTIVAL) : `${location.href.split('#')[0]}#/play/xmastree/${encode(tree)}`,
      title: `My ${year()} Christmas tree`,
      text: `My tree says ${year()} is "${fortune.title.toLowerCase()}". Decorate yours and see what yours says.`,
    });
    $('[data-act="send"]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (F) await F.share(FESTIVAL, shareInfo(), btn, 'xmastree');
      else {
        try { await navigator.clipboard.writeText(shareInfo().url); btn.textContent = 'Link copied'; setTimeout(() => { btn.textContent = 'Send my tree'; }, 1600); } catch { prompt('Copy this link', shareInfo().url); }
      }
    });
    $('[data-act="save"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      cancelAnimationFrame(anim);
      paint();
      const pic = view3d ? view3d.snapshot(W * SCALE, H * SCALE) : canvas;
      const out = cardCanvas(tree, fortune, pic);
      const blob = await new Promise((r) => out.toBlob(r, 'image/png'));
      const file = new File([blob], `my-${year()}-tree.png`, { type: 'image/png' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: `My ${year()}` }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      const old = btn.textContent; btn.textContent = 'Saved'; setTimeout(() => { btn.textContent = old; }, 1600);
    });
    $('[data-act="again"]')?.addEventListener('click', () => {
      snapshot();
      tree.orns = [];
      keep();
      setPhase('decorate');
    });
    $('[data-act="own"]')?.addEventListener('click', () => { location.hash = '#/play/xmastree'; });

    // ---- 3D, where the phone can run it. The flat tree shows (and works) until it is ready. ----
    function load3D() {
      const weak = navigator.deviceMemory < 2 || navigator.hardwareConcurrency < 4 || navigator.connection?.saveData;
      const test = document.createElement('canvas');
      const webgl = !!(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
      if (weak || !webgl || /[?&]flat\b/.test(location.search)) return;
      const badge = $('[data-badge]');
      badge.hidden = false;
      import(new URL('3d/tree.min.js?v=6', document.baseURI).href)
        .then((m) => {
          if (!viewEl.isConnected) return;
          view3d = m.mount(viewEl, { kinds: ORNS.map((o) => o.id), onTapTree: (a, h) => addAt(a, h), onTapOrn: tapOrn, reduce });
          viewEl.dataset.mode = '3d';
          paint();
          setPhase(phase);
        })
        .catch(() => { /* keep the flat tree */ })
        .finally(() => { badge.hidden = true; });
    }

    // ---- Start ----
    press('data-orn', kind);
    press('data-top', tree.topper);
    press('data-lights', tree.lights);
    if (got) showFortune();
    setPhase(phase);
    if (code && !got) hint.textContent = 'That tree link looks broken, so here is a new tree to decorate';
    else if (draft?.orns?.length) hint.textContent = 'Your tree from last time is still here. Keep going.';
    F?.track('start', FESTIVAL, { game: got ? 'xmastree-open' : 'xmastree' });
    document.fonts?.ready.then(() => { if (canvas.isConnected) scene(ctx, tree, { gifts: done() }); });
    load3D();
  }

  window.XMASTREE = { fortuneOf, encode, decode, ORNS, WISHWALL, drawOrn, MAX_WISH, injectCss };
  window.GAMES = Object.assign(window.GAMES || {}, {
    xmastree: { title: 'Christmas tree fortune', back: { href: '#/festive/christmas', label: 'Festive activities' }, mount },
  });
})();
