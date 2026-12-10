// Christmas tree and your 2027: hang ornaments on a tree, put on a topper and lights, then read what
// the tree says about your next year. The fortune comes from the tree itself (which ornaments you
// used most, and a hash of where they hang), so a shared tree shows the same fortune to a friend.
//
//   #/play/xmastree          decorate a tree
//   #/play/xmastree/<code>   look at a tree someone sent (the whole tree lives in the link, no server)
//
// Festival funnel (funnel.js): after the first reveal, the "earned 50 berries, sign up to claim" popup.
// The scene is a 600 x 750 canvas drawn at 2x. Saved data: localStorage pnw.xmastree.v1.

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
  ];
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
      what: 'snowflakes',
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

  // ---------- Share codes: base64url of [1, topper, lights, from, [type, x, y, type, x, y, ...]] ----------
  const b64 = {
    enc: (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
  };
  const encode = (t) => b64.enc(JSON.stringify([1, TOPPERS.findIndex((x) => x.id === t.topper), LIGHTS.findIndex((x) => x.id === t.lights), t.from || '', t.orns.flatMap((o) => [o.k, Math.round(o.x), Math.round(o.y)])]));
  function decode(code) {
    try {
      const [v, top, li, from, flat] = JSON.parse(b64.dec(code));
      if (v !== 1 || !Array.isArray(flat)) return null;
      const orns = [];
      for (let i = 0; i + 2 < flat.length && orns.length < MAX; i += 3) {
        const [k, x, y] = flat.slice(i, i + 3).map(Number);
        if (ORNS[k] && onTree(x, y)) orns.push({ k, x, y });
      }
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
    const sig = `${t.topper}|${t.lights}|${t.orns.map((o) => `${o.k},${Math.round(o.x / 10)},${Math.round(o.y / 10)}`).sort().join(';')}`;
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
    // room
    c.fillStyle = '#f3ebe3'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#e8d3b4'; c.fillRect(0, 620, W, H - 620);
    c.fillStyle = '#dcc3a0'; c.fillRect(0, 618, W, 4);
    // window with snow
    rect(c, 36, 64, 132, 160, 8, '#ffffff');
    rect(c, 46, 74, 112, 140, 4, '#36457a');
    c.fillStyle = 'rgba(255,255,255,0.8)';
    [[60, 90], [92, 118], [134, 96], [70, 150], [120, 170], [146, 136], [84, 196], [56, 120], [110, 84]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 2.4, 0, Math.PI * 2); c.fill(); });
    rect(c, 46, 184, 112, 30, 0, '#fbf7f0');
    c.fillStyle = '#ffffff'; c.fillRect(100, 74, 4, 140); c.fillRect(46, 142, 112, 4);
    // pot and trunk
    rect(c, CX - 22, 552, 44, 48, 4, '#8a5a3a');
    c.beginPath(); c.moveTo(CX - 58, 588); c.lineTo(CX + 58, 588); c.lineTo(CX + 46, 652); c.lineTo(CX - 46, 652); c.closePath(); c.fillStyle = '#c74a5a'; c.fill();
    rect(c, CX - 64, 582, 128, 16, 5, '#a8394a');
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
    t.orns.forEach((o) => drawOrn(c, o.k, o.x, o.y));
    TOP[t.topper]?.(c);
    // gifts appear when the tree is done
    if (gifts) {
      const gift = (x, w, h, col, rib) => {
        rect(c, x, 652 - h, w, h, 4, col);
        rect(c, x + w / 2 - 4, 652 - h, 8, h, 0, rib);
        rect(c, x, 652 - h + h * 0.3, w, 7, 0, rib);
        ell(c, x + w / 2 - 8, 652 - h - 4, 9, 5, rib, -0.4); ell(c, x + w / 2 + 8, 652 - h - 4, 9, 5, rib, 0.4);
      };
      gift(392, 62, 48, '#f2a3bd', '#ffffff');
      gift(460, 44, 34, '#36457a', '#f3d98b');
      gift(206, 50, 38, '#e8b94a', '#c74a5a');
    }
    bunnyFull(c, 96, 610, 0.72);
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
    c.fillStyle = '#6f6884'; c.font = `400 14px ${SANS}`; c.fillText('Decorate yours on Cute Studio', pad, y);
    c.font = `italic 500 18px ${SERIF}`; c.textAlign = 'right'; c.fillText('Cute Studio ♡', W - pad, y);
    return out;
  }

  // ---------- Styles ----------
  const CSS = `
    .xt-stage { max-width: min(520px, calc((100vh - 280px) * 0.88)); }
    .xt-stage canvas { display: block; width: 100%; aspect-ratio: 600 / 680; border-radius: 16px; border: 1px solid var(--line); touch-action: none; cursor: pointer; background: #f3ebe3; }
    .xt-stage[data-phase="reveal"] canvas, .xt-stage[data-phase="view"] canvas, .xt-stage[data-phase="finish"] canvas { cursor: default; }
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

  // ---------- Game ----------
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
      orns: (draft?.orns || []).filter((o) => ORNS[o.k] && onTree(o.x, o.y)).slice(0, MAX),
    };
    let phase = got ? 'view' : 'decorate';
    let kind = 0;
    const undo = [];
    let fortune = null;
    let anim = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const owner = got?.from || '';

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
            <canvas width="${W * SCALE}" height="${H * SCALE}" role="img" aria-label="A Christmas tree"></canvas>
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
              <p class="xt-earned" data-earned hidden></p>
              ${got ? `
                <p class="panel-text">Every tree gives a different year. Decorate yours to see your own, it takes about two minutes.</p>
                <button class="btn btn-primary btn-block" data-act="own">Decorate your own tree</button>
                <button class="btn btn-secondary btn-block" data-act="save">Save picture</button>` : `
                <button class="btn btn-primary btn-block" data-act="send">Send my tree</button>
                <button class="btn btn-secondary btn-block" data-act="save">Save picture</button>
                <button class="btn btn-secondary btn-sm" data-act="again">Decorate again</button>`}
            </div>
          </div>
        </div>
      </section>
    `;

    const $ = (s) => root.querySelector(s);
    const canvas = $('canvas');
    const ctx = canvas.getContext('2d');
    const stage = $('.xt-stage');
    const hint = $('[data-hint]');
    const press = (attr, val) => root.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === String(val))));
    const done = () => phase === 'reveal' || phase === 'view';
    const render = (opts = {}) => scene(ctx, tree, { gifts: done(), ...opts });
    const keep = () => { if (!got) store({ draft: { topper: tree.topper, lights: tree.lights, orns: tree.orns } }); };

    const countEl = $('[data-count]');
    const updateCount = () => { countEl.textContent = `${tree.orns.length} on the tree`; };
    const decorateHint = () => {
      hint.textContent = tree.orns.length ? `Tap the tree to hang a ${ORNS[kind].label.toLowerCase()}. Drag one to move it, tap it to take it off.` : `Tap the tree to hang a ${ORNS[kind].label.toLowerCase()}`;
    };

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
      if (next === 'finish') hint.textContent = 'Pick what goes on top';
      if (done()) hint.textContent = '';
      cancelAnimationFrame(anim);
      render();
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
      b.addEventListener('click', () => { tree.topper = b.dataset.top; press('data-top', tree.topper); keep(); render(); });
    });
    root.querySelectorAll('[data-lights]').forEach((b) => b.addEventListener('click', () => {
      tree.lights = b.dataset.lights; press('data-lights', tree.lights); keep(); render();
    }));

    // ---- Hanging, moving and taking off ornaments ----
    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const snapshot = () => { undo.push(tree.orns.map((o) => ({ ...o }))); if (undo.length > 60) undo.shift(); };
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (phase !== 'decorate') return;
      const p = toLocal(e);
      let hit = -1;
      for (let i = tree.orns.length - 1; i >= 0; i--) {
        if (Math.hypot(tree.orns[i].x - p.x, tree.orns[i].y - p.y) < 20) { hit = i; break; }
      }
      if (hit >= 0) {
        snapshot();
        const o = tree.orns.splice(hit, 1)[0];
        tree.orns.push(o); // bring to front while moving
        drag = { o, sx: p.x, sy: p.y, ox: o.x, oy: o.y, moved: false };
        canvas.setPointerCapture(e.pointerId);
        return;
      }
      if (!onTree(p.x, p.y)) { hint.textContent = 'Hang it on the green part of the tree'; return; }
      if (tree.orns.length >= MAX) { hint.textContent = `The tree is full at ${MAX}. Tap one to take it off.`; return; }
      snapshot();
      tree.orns.push({ k: kind, x: Math.round(p.x), y: Math.round(p.y) });
      keep(); updateCount(); decorateHint(); render();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = toLocal(e);
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) < 6) return;
      drag.moved = true;
      drag.o.x = Math.round(drag.ox + p.x - drag.sx);
      drag.o.y = Math.round(drag.oy + p.y - drag.sy);
      render();
    });
    const endDrag = () => {
      if (!drag) return;
      const { o, moved } = drag;
      if (!moved) tree.orns.splice(tree.orns.indexOf(o), 1);
      else if (!onTree(o.x, o.y)) { o.x = drag.ox; o.y = drag.oy; }
      drag = null;
      keep(); updateCount(); decorateHint(); render();
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    $('[data-act="undo"]').addEventListener('click', () => {
      const prev = undo.pop();
      if (!prev) return;
      tree.orns = prev;
      keep(); updateCount(); render();
    });
    $('[data-act="fill"]').addEventListener('click', () => {
      snapshot();
      let tries = 0;
      const want = Math.min(MAX, tree.orns.length + 8);
      while (tree.orns.length < want && tries++ < 400) {
        const x = 120 + Math.random() * 400;
        const y = 160 + Math.random() * 390;
        if (onTree(x, y) && tree.orns.every((o) => Math.hypot(o.x - x, o.y - y) > 40)) tree.orns.push({ k: Math.floor(Math.random() * ORNS.length), x: Math.round(x), y: Math.round(y) });
      }
      keep(); updateCount(); decorateHint(); render();
    });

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
      if (!reduce) {
        const start = performance.now();
        const tick = (now) => {
          if (!canvas.isConnected) return;
          const ms = now - start;
          if (ms < 1800) { render({ twinkle: ms, glow: Math.min(ms / 400, 1) }); anim = requestAnimationFrame(tick); } else render();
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
      render();
      const out = cardCanvas(tree, fortune, canvas);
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

    // ---- Start ----
    press('data-orn', kind);
    press('data-top', tree.topper);
    press('data-lights', tree.lights);
    if (got) showFortune();
    setPhase(phase);
    if (code && !got) hint.textContent = 'That tree link looks broken, so here is a new tree to decorate';
    else if (draft?.orns?.length) hint.textContent = 'Your tree from last time is still here. Keep going.';
    F?.track('start', FESTIVAL, { game: got ? 'xmastree-open' : 'xmastree' });
    document.fonts?.ready.then(() => { if (canvas.isConnected) render(); });
  }

  window.XMASTREE = { fortuneOf, encode, decode, ORNS };
  window.GAMES = Object.assign(window.GAMES || {}, {
    xmastree: { title: 'Christmas tree fortune', back: { href: '#/festive/christmas', label: 'Festive activities' }, mount },
  });
})();
