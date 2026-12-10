// Seasonal memory: flip tiles to find 8 matching pairs. Three sets: Christmas, Loy Krathong, Songkran.
// Ends with a result card (time, moves, stars) to save, and a challenge link a friend can try to beat:
//   #/play/memorymatch/<season>/c<seconds>-<moves>
// Berries go to the wallet (economy.js). Each tile picture is drawn on a 100 x 100 canvas space.

(() => {
  const PAIRS = 8;
  const PREVIEW_MS = 1400;
  const STARS = [12, 16]; // moves for 3 stars, 2 stars
  const BERRIES = [0, 10, 15, 20]; // by stars
  const BEST_KEY = 'pnw.memory.best.v1';
  const TAU = Math.PI * 2;

  // ---------- Drawing helpers (100 x 100 space) ----------
  const INK = '#4a3b52';
  const BLUSH = 'rgba(244, 128, 160, 0.55)';
  function ell(c, x, y, rx, ry, fill, rot = 0) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill();
  }
  const circ = (c, x, y, r, fill) => ell(c, x, y, r, r, fill);
  function rr(c, x, y, w, h, r, fill) {
    c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
  }
  function poly(c, pts, fill) {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
    c.fillStyle = fill; c.fill();
  }
  function stroke(c, pts, color, w, cap = 'round') {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = cap; c.lineJoin = 'round'; c.stroke();
  }
  function starPts(x, y, R, r, n = 5, rot = -Math.PI / 2) {
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const rad = i % 2 ? r : R;
      const a = rot + (i * Math.PI) / n;
      pts.push([x + rad * Math.cos(a), y + rad * Math.sin(a)]);
    }
    return pts;
  }
  function roundStar(c, x, y, R, r, fill) {
    c.save(); c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = fill;
    poly(c, starPts(x, y, R, r), fill); c.stroke(); c.restore();
  }
  // A small kawaii face: two eyes, a smile, pink cheeks.
  function face(c, x, y, s = 1, ink = INK) {
    circ(c, x - 7 * s, y, 2.2 * s, ink);
    circ(c, x + 7 * s, y, 2.2 * s, ink);
    ell(c, x - 11 * s, y + 4.5 * s, 3.2 * s, 2 * s, BLUSH);
    ell(c, x + 11 * s, y + 4.5 * s, 3.2 * s, 2 * s, BLUSH);
    c.beginPath(); c.arc(x, y + 2.5 * s, 2.6 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    c.strokeStyle = ink; c.lineWidth = 1.6 * s; c.lineCap = 'round'; c.stroke();
  }
  function flame(c, x, y, s = 1) {
    ell(c, x, y - 2 * s, 9 * s, 12 * s, 'rgba(255, 214, 120, 0.35)');
    c.beginPath();
    c.moveTo(x, y - 12 * s);
    c.quadraticCurveTo(x + 7 * s, y - 2 * s, x, y + 5 * s);
    c.quadraticCurveTo(x - 7 * s, y - 2 * s, x, y - 12 * s);
    c.fillStyle = '#ffb347'; c.fill();
    ell(c, x, y + 1 * s, 2.5 * s, 4 * s, '#fff1b8');
  }
  function bunny(c, fur = '#ffffff', inner = '#f8c6d4') {
    const edge = '#e9dfeb'; // soft outline so a white bunny shows on a light tile
    ell(c, 38, 30, 10, 24, edge, -0.15);
    ell(c, 62, 30, 10, 24, edge, 0.15);
    ell(c, 50, 62, 29, 25, edge);
    ell(c, 38, 30, 8, 22, fur, -0.15);
    ell(c, 62, 30, 8, 22, fur, 0.15);
    ell(c, 38, 31, 4, 15, inner, -0.15);
    ell(c, 62, 31, 4, 15, inner, 0.15);
    ell(c, 50, 62, 27, 23, fur);
    face(c, 50, 62, 1.15);
  }
  function flower(c, x, y, r, petal, mid = '#ffd36b', n = 5) {
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n;
      circ(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.9, petal);
    }
    circ(c, x, y, r * 0.7, mid);
  }

  // ---------- Tile pictures ----------
  const CHRISTMAS = [
    { id: 'tree', label: 'Christmas tree', draw(c) {
      rr(c, 44, 74, 12, 14, 3, '#a0714f');
      poly(c, [[50, 30], [78, 78], [22, 78]], '#5fae84');
      poly(c, [[50, 20], [72, 58], [28, 58]], '#7cc49a');
      face(c, 50, 62, 0.9);
      circ(c, 34, 72, 3.5, '#f48fb1'); circ(c, 66, 70, 3.5, '#8ab4f8'); circ(c, 58, 46, 3, '#ffd36b');
      roundStar(c, 50, 18, 9, 4.5, '#ffd36b');
    } },
    { id: 'star', label: 'Star', draw(c) {
      roundStar(c, 50, 53, 36, 17, '#ffd36b');
      face(c, 50, 56, 1);
    } },
    { id: 'gift', label: 'Gift box', draw(c) {
      rr(c, 22, 44, 56, 40, 6, '#f48fb1');
      rr(c, 18, 36, 64, 14, 5, '#f7a8c6');
      rr(c, 45, 36, 10, 48, 2, '#9fe3c6');
      ell(c, 41, 30, 10, 7, '#9fe3c6', 0.4);
      ell(c, 59, 30, 10, 7, '#9fe3c6', -0.4);
      circ(c, 50, 33, 5, '#7fd1ad');
      face(c, 50, 66, 0.9);
    } },
    { id: 'bell', label: 'Bell', draw(c) {
      c.beginPath();
      c.moveTo(22, 74); c.quadraticCurveTo(30, 66, 30, 50); c.quadraticCurveTo(30, 26, 50, 26);
      c.quadraticCurveTo(70, 26, 70, 50); c.quadraticCurveTo(70, 66, 78, 74); c.closePath();
      c.fillStyle = '#ffcf5c'; c.fill();
      rr(c, 20, 72, 60, 7, 3.5, '#f2b84b');
      circ(c, 50, 82, 6, '#e09a3a');
      ell(c, 42, 22, 8, 5, '#e2566d', 0.4); ell(c, 58, 22, 8, 5, '#e2566d', -0.4); circ(c, 50, 24, 4, '#c94a5a');
      face(c, 50, 54, 0.9);
    } },
    { id: 'snowman', label: 'Snowman', draw(c) {
      circ(c, 50, 70, 22, '#ffffff'); circ(c, 50, 38, 17, '#ffffff');
      c.lineWidth = 1.5; c.strokeStyle = '#d9e3f0';
      c.beginPath(); c.arc(50, 70, 22, 0, TAU); c.stroke(); c.beginPath(); c.arc(50, 38, 17, 0, TAU); c.stroke();
      rr(c, 32, 50, 36, 7, 3.5, '#e2566d'); rr(c, 56, 52, 7, 16, 3, '#e2566d');
      rr(c, 36, 17, 28, 6, 3, '#5a4a6b'); rr(c, 41, 4, 18, 15, 3, '#5a4a6b');
      face(c, 50, 38, 0.85);
      poly(c, [[50, 41], [60, 43], [50, 45]], '#ff9f45');
      circ(c, 50, 66, 2.2, '#8ab4f8'); circ(c, 50, 76, 2.2, '#8ab4f8');
    } },
    { id: 'cane', label: 'Candy cane', draw(c) {
      const path = [[60, 88], [60, 36], [58, 24], [50, 18], [40, 20], [34, 30]];
      stroke(c, path, '#ffffff', 14);
      c.setLineDash([7, 7]); stroke(c, path, '#e2566d', 14, 'butt'); c.setLineDash([]);
      ell(c, 66, 70, 9, 6, '#7cc49a', 0.5); ell(c, 54, 70, 9, 6, '#7cc49a', -0.5); circ(c, 60, 70, 4, '#e2566d');
    } },
    { id: 'mitten', label: 'Mitten', draw(c) {
      ell(c, 30, 56, 9, 14, '#8ab4f8', -0.6);
      rr(c, 30, 24, 40, 56, 20, '#8ab4f8');
      rr(c, 28, 72, 44, 16, 6, '#ffffff');
      circ(c, 36, 80, 2.4, '#d9e3f0'); circ(c, 50, 80, 2.4, '#d9e3f0'); circ(c, 64, 80, 2.4, '#d9e3f0');
      face(c, 52, 48, 0.9);
    } },
    { id: 'bunny', label: 'Bunny in a Santa hat', draw(c) {
      bunny(c);
      poly(c, [[26, 44], [74, 44], [60, 14]], '#e2566d');
      circ(c, 62, 13, 6, '#ffffff');
      rr(c, 22, 40, 56, 10, 5, '#ffffff');
    } },
  ];

  const LOYKRATHONG = [
    { id: 'krathong', label: 'Krathong', draw(c) {
      ell(c, 50, 80, 34, 8, 'rgba(120, 170, 230, 0.45)');
      c.beginPath(); c.ellipse(50, 66, 34, 14, 0, 0, Math.PI); c.fillStyle = '#6fae7a'; c.fill();
      ell(c, 50, 66, 34, 8, '#8cc98f');
      for (let i = 0; i < 7; i++) {
        const x = 24 + i * 8.7;
        poly(c, [[x - 6, 66], [x, 48 + Math.abs(i - 3) * 2], [x + 6, 66]], i % 2 ? '#f7a8c6' : '#f48fb1');
      }
      rr(c, 46, 40, 8, 22, 2, '#fff3d6');
      flame(c, 50, 34, 0.9);
      flower(c, 32, 60, 3, '#ffffff'); flower(c, 68, 60, 3, '#ffffff');
    } },
    { id: 'moon', label: 'Full moon', draw(c) {
      circ(c, 50, 48, 32, '#fff1b8');
      circ(c, 36, 36, 5, '#f8e39a'); circ(c, 66, 60, 4, '#f8e39a');
      face(c, 50, 50, 1.1);
      ell(c, 30, 80, 16, 7, '#d6dcf5'); ell(c, 44, 78, 12, 8, '#d6dcf5'); ell(c, 76, 82, 14, 6, '#d6dcf5');
    } },
    { id: 'lantern', label: 'Sky lantern', draw(c) {
      ell(c, 50, 48, 34, 38, 'rgba(255, 200, 120, 0.25)');
      c.beginPath(); c.moveTo(30, 24); c.quadraticCurveTo(50, 14, 70, 24);
      c.lineTo(64, 72); c.quadraticCurveTo(50, 78, 36, 72); c.closePath();
      c.fillStyle = '#ffb36b'; c.fill();
      stroke(c, [[42, 22], [40, 72]], 'rgba(255,255,255,0.4)', 2);
      stroke(c, [[58, 22], [60, 72]], 'rgba(255,255,255,0.4)', 2);
      face(c, 50, 46, 0.9);
      flame(c, 50, 84, 0.7);
    } },
    { id: 'lotus', label: 'Lotus', draw(c) {
      ell(c, 50, 78, 32, 7, '#6fae7a');
      ell(c, 30, 62, 10, 20, '#f7a8c6', -0.8); ell(c, 70, 62, 10, 20, '#f7a8c6', 0.8);
      ell(c, 38, 56, 10, 24, '#f48fb1', -0.35); ell(c, 62, 56, 10, 24, '#f48fb1', 0.35);
      ell(c, 50, 52, 12, 28, '#f9b9cf');
      face(c, 50, 58, 0.8);
    } },
    { id: 'candle', label: 'Candle', draw(c) {
      ell(c, 50, 84, 26, 6, '#c9a46b');
      rr(c, 34, 36, 32, 48, 8, '#fff3d6');
      ell(c, 50, 37, 16, 4, '#ffe9b8');
      c.beginPath(); c.moveTo(60, 38); c.quadraticCurveTo(64, 46, 60, 52); c.quadraticCurveTo(57, 46, 58, 38);
      c.fillStyle = '#ffe9b8'; c.fill();
      stroke(c, [[50, 34], [50, 28]], INK, 2);
      flame(c, 50, 22, 1);
      face(c, 50, 60, 0.95);
    } },
    { id: 'fish', label: 'Little fish', draw(c) {
      poly(c, [[70, 50], [90, 34], [88, 66]], '#7fc8c8');
      ell(c, 46, 50, 30, 22, '#ffa86b');
      poly(c, [[40, 30], [52, 18], [58, 32]], '#ff9150');
      stroke(c, [[56, 36], [60, 50], [56, 64]], 'rgba(255,255,255,0.5)', 3);
      face(c, 36, 50, 0.9);
      circ(c, 18, 30, 3, 'rgba(160, 200, 240, 0.8)'); circ(c, 12, 22, 2, 'rgba(160, 200, 240, 0.8)');
    } },
    { id: 'firework', label: 'Firework', draw(c) {
      const cols = ['#ffd36b', '#f48fb1', '#8ab4f8', '#9fe3c6'];
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        const col = cols[i % 4];
        stroke(c, [[50 + Math.cos(a) * 14, 50 + Math.sin(a) * 14], [50 + Math.cos(a) * 32, 50 + Math.sin(a) * 32]], col, 4);
        circ(c, 50 + Math.cos(a) * 39, 50 + Math.sin(a) * 39, 3.5, col);
      }
      circ(c, 50, 50, 11, '#fff1b8');
      face(c, 50, 50, 0.55);
    } },
    { id: 'bunny', label: 'Bunny with a flower crown', draw(c) {
      bunny(c);
      flower(c, 32, 44, 4, '#f7a8c6'); flower(c, 50, 40, 4.5, '#ffffff'); flower(c, 68, 44, 4, '#f7a8c6');
    } },
  ];

  const SONGKRAN = [
    { id: 'bowl', label: 'Water bowl with jasmine', draw(c) {
      c.beginPath(); c.moveTo(16, 46); c.lineTo(84, 46); c.quadraticCurveTo(82, 82, 50, 84); c.quadraticCurveTo(18, 82, 16, 46);
      c.fillStyle = '#e8c77a'; c.fill();
      rr(c, 38, 82, 24, 6, 3, '#d4ae5f');
      ell(c, 50, 46, 34, 8, '#9ed8f0');
      flower(c, 36, 44, 3.5, '#ffffff'); flower(c, 52, 42, 3.5, '#ffffff'); flower(c, 66, 46, 3.5, '#ffffff');
      stroke(c, [[28, 60], [72, 60]], 'rgba(255,255,255,0.45)', 2);
      face(c, 50, 66, 0.85);
    } },
    { id: 'blaster', label: 'Water blaster', draw(c) {
      rr(c, 18, 40, 52, 20, 9, '#f48fb1');
      rr(c, 66, 45, 14, 10, 4, '#ffd36b');
      rr(c, 26, 56, 14, 24, 5, '#f48fb1');
      rr(c, 34, 26, 22, 16, 7, '#8ab4f8');
      face(c, 42, 50, 0.7);
      circ(c, 88, 48, 3, '#7cc8ee'); circ(c, 92, 56, 2.4, '#7cc8ee'); circ(c, 86, 40, 2, '#7cc8ee');
    } },
    { id: 'garland', label: 'Jasmine garland', draw(c) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU;
        circ(c, 50 + Math.cos(a) * 26, 38 + Math.sin(a) * 22, 6.2, '#d9d2bf');
        circ(c, 50 + Math.cos(a) * 26, 38 + Math.sin(a) * 22, 5, i % 2 ? '#ffffff' : '#fbf6e6');
      }
      flower(c, 50, 62, 6, '#f48fb1', '#e2566d');
      stroke(c, [[46, 74], [44, 90]], '#7cc49a', 3); stroke(c, [[54, 74], [56, 90]], '#7cc49a', 3);
      circ(c, 44, 90, 3, '#ffd36b'); circ(c, 56, 90, 3, '#ffd36b');
    } },
    { id: 'elephant', label: 'Elephant', draw(c) {
      ell(c, 26, 46, 16, 20, '#b7c4e8'); ell(c, 74, 46, 16, 20, '#b7c4e8');
      ell(c, 26, 46, 10, 14, '#f8c6d4');  ell(c, 74, 46, 10, 14, '#f8c6d4');
      ell(c, 50, 48, 24, 22, '#c9d3f0');
      c.beginPath(); c.moveTo(44, 58); c.quadraticCurveTo(44, 84, 64, 82); c.lineTo(64, 74); c.quadraticCurveTo(54, 74, 56, 58);
      c.fillStyle = '#c9d3f0'; c.fill();
      face(c, 50, 44, 0.9);
      circ(c, 72, 70, 3, '#7cc8ee'); circ(c, 78, 62, 2.5, '#7cc8ee'); circ(c, 80, 74, 2, '#7cc8ee');
    } },
    { id: 'sun', label: 'Sun', draw(c) {
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        ell(c, 50 + Math.cos(a) * 36, 50 + Math.sin(a) * 36, 6, 10, '#ffcf5c', a + Math.PI / 2);
      }
      circ(c, 50, 50, 26, '#ffdf7e');
      face(c, 50, 52, 1.1);
      rr(c, 34, 42, 13, 8, 4, INK); rr(c, 53, 42, 13, 8, 4, INK); stroke(c, [[47, 45], [53, 45]], INK, 2);
    } },
    { id: 'shirt', label: 'Flower shirt', draw(c) {
      poly(c, [[30, 22], [42, 18], [50, 26], [58, 18], [70, 22], [88, 38], [76, 50], [70, 44], [70, 84], [30, 84], [30, 44], [24, 50], [12, 38]], '#7cc8ee');
      poly(c, [[42, 18], [50, 32], [58, 18], [50, 26]], '#ffffff');
      flower(c, 40, 50, 3.5, '#f48fb1'); flower(c, 60, 62, 3.5, '#ffd36b', '#f48fb1');
      flower(c, 42, 74, 3, '#ffffff'); flower(c, 62, 40, 3, '#ffffff'); flower(c, 22, 38, 2.5, '#f48fb1');
    } },
    { id: 'drop', label: 'Water drop', draw(c) {
      c.beginPath(); c.moveTo(50, 12);
      c.bezierCurveTo(62, 34, 78, 48, 78, 64); c.bezierCurveTo(78, 80, 66, 90, 50, 90);
      c.bezierCurveTo(34, 90, 22, 80, 22, 64); c.bezierCurveTo(22, 48, 38, 34, 50, 12);
      c.fillStyle = '#7cc8ee'; c.fill();
      ell(c, 38, 52, 4, 8, 'rgba(255,255,255,0.7)', 0.4);
      face(c, 50, 66, 1, '#2f4b6b');
    } },
    { id: 'bunny', label: 'Bunny in sunglasses', draw(c) {
      bunny(c, '#ffffff', '#bfe6f5');
      rr(c, 31, 52, 16, 10, 5, INK); rr(c, 53, 52, 16, 10, 5, INK); stroke(c, [[47, 56], [53, 56]], INK, 2.4);
      circ(c, 82, 26, 4, '#7cc8ee'); circ(c, 18, 30, 3, '#7cc8ee');
    } },
  ];

  // ---------- Seasons ----------
  const SEASONS = {
    christmas: {
      label: 'Christmas', sub: 'Snowmen, bells and a bunny in a Santa hat',
      back: '#d0607a', backDot: 'rgba(255,255,255,0.2)', mark: 'snow', faceBg: '#fff8f4', board: '#f9e6e9',
      titles: ['Cozy and merry', 'Quick as a reindeer', 'Sharp as a snowflake'],
      tiles: CHRISTMAS,
    },
    loykrathong: {
      label: 'Loy Krathong', sub: 'Krathongs, lanterns and a full moon',
      back: '#36457a', backDot: 'rgba(255,230,160,0.22)', mark: 'moon', faceBg: '#fffaf0', board: '#e6e8f5',
      titles: ['Gentle as the river', 'Bright as a lantern', 'Clear as the full moon'],
      tiles: LOYKRATHONG,
    },
    songkran: {
      label: 'Songkran', sub: 'Water bowls, jasmine and a sunny elephant',
      back: '#3fa9c9', backDot: 'rgba(255,255,255,0.24)', mark: 'drop', faceBg: '#f6fcff', board: '#e2f3f8',
      titles: ['Splashy and happy', 'Fresh as cool water', 'Splash champion'],
      tiles: SONGKRAN,
    },
  };
  const ORDER = ['christmas', 'loykrathong', 'songkran'];
  function seasonForToday() {
    const m = new Date().getMonth();
    if (m === 10) return 'loykrathong';
    if (m >= 2 && m <= 4) return 'songkran';
    return 'christmas';
  }

  function drawTile(canvas, season, tileId, bg) {
    const s = SEASONS[season];
    const t = s.tiles.find((x) => x.id === tileId);
    const ctx = canvas.getContext('2d');
    const k = canvas.width / 100;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 100, 100);
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, 100, 100); }
    ctx.save(); ctx.translate(50, 50); ctx.scale(0.86, 0.86); ctx.translate(-50, -50);
    t.draw(ctx);
    ctx.restore();
  }

  // The little mark in the middle of each card back
  function drawMark(c, mark, x, y, r) {
    if (mark === 'snow') {
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        stroke(c, [[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r]], '#ffffff', r * 0.16);
        const bx = x + Math.cos(a) * r * 0.6; const by = y + Math.sin(a) * r * 0.6;
        stroke(c, [[bx + Math.cos(a + 0.9) * r * 0.25, by + Math.sin(a + 0.9) * r * 0.25], [bx, by], [bx + Math.cos(a - 0.9) * r * 0.25, by + Math.sin(a - 0.9) * r * 0.25]], '#ffffff', r * 0.14);
      }
    } else if (mark === 'moon') {
      circ(c, x, y, r, '#ffe9a8');
      circ(c, x + r * 0.45, y - r * 0.25, r * 0.85, '#36457a');
    } else {
      c.beginPath(); c.moveTo(x, y - r);
      c.bezierCurveTo(x + r * 0.5, y - r * 0.3, x + r * 0.75, y, x + r * 0.75, y + r * 0.3);
      c.bezierCurveTo(x + r * 0.75, y + r * 0.8, x + r * 0.4, y + r, x, y + r);
      c.bezierCurveTo(x - r * 0.4, y + r, x - r * 0.75, y + r * 0.8, x - r * 0.75, y + r * 0.3);
      c.bezierCurveTo(x - r * 0.75, y, x - r * 0.5, y - r * 0.3, x, y - r);
      c.fillStyle = '#ffffff'; c.fill();
    }
  }
  const backCache = {};
  const backImg = {};
  function backImage(season) {
    if (backCache[season]) return backCache[season];
    const s = SEASONS[season];
    const cv = document.createElement('canvas');
    cv.width = cv.height = 200;
    const c = cv.getContext('2d');
    c.scale(2, 2);
    c.fillStyle = s.back; c.fillRect(0, 0, 100, 100);
    for (let y = 8; y < 100; y += 14) for (let x = (y / 14) % 2 ? 8 : 15; x < 100; x += 14) circ(c, x, y, 2, s.backDot);
    circ(c, 50, 50, 20, s.back);
    drawMark(c, s.mark, 50, 50, 13);
    backImg[season] = cv;
    backCache[season] = cv.toDataURL();
    return backCache[season];
  }

  // ---------- Saved bests ----------
  function loadBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch { return {}; }
  }
  function saveBest(season, secs, moves) {
    const all = loadBest();
    const b = all[season];
    const better = !b || moves < b.m || (moves === b.m && secs < b.t);
    if (better) {
      all[season] = { t: secs, m: moves };
      try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch { /* private mode */ }
    }
    return better;
  }

  const fmt = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const starsFor = (moves) => (moves <= STARS[0] ? 3 : moves <= STARS[1] ? 2 : 1);
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };

  // ---------- Result card (600 x 760, rendered at 2x) ----------
  const CW = 600;
  const CH = 760;
  function drawStar(c, x, y, r, on) {
    c.save(); c.lineJoin = 'round'; c.lineWidth = r * 0.3;
    c.strokeStyle = c.fillStyle = on ? '#ffcf5c' : 'rgba(34,29,51,0.1)';
    c.beginPath(); starPts(x, y, r, r * 0.48).forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath();
    c.fill(); c.stroke(); c.restore();
  }
  function drawCard(canvas, r) {
    const s = SEASONS[r.season];
    const backTile = document.createElement('canvas');
    backTile.width = backTile.height = 64;
    backTile.getContext('2d').drawImage(backImg[r.season], 0, 0, 64, 64);
    const c = canvas.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.fillStyle = s.board; c.fillRect(0, 0, CW, CH);
    // the card back pattern as a border, so the card reads as this set's tiles
    const pat = c.createPattern(backTile, 'repeat');
    c.save(); c.globalAlpha = 0.9; c.fillStyle = pat; c.fillRect(0, 0, CW, CH); c.restore();
    c.save(); c.shadowColor = 'rgba(34,29,51,0.12)'; c.shadowBlur = 30; c.shadowOffsetY = 8;
    rr(c, 36, 36, CW - 72, CH - 72, 28, '#ffffff'); c.restore();

    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = '#7a7389'; c.font = '500 18px Montserrat, system-ui, sans-serif';
    c.fillText('Seasonal memory', CW / 2, 96);
    c.fillStyle = '#221d33'; c.font = '400 44px "Playfair Display", Georgia, serif';
    c.fillText(`${s.label} match`, CW / 2, 148);

    // the 8 pictures
    const size = 98; const gap = 14;
    const x0 = (CW - (size * 4 + gap * 3)) / 2;
    const tmp = document.createElement('canvas'); tmp.width = tmp.height = size * 2;
    s.tiles.forEach((t, i) => {
      const x = x0 + (i % 4) * (size + gap); const y = 182 + Math.floor(i / 4) * (size + gap);
      rr(c, x, y, size, size, 16, s.faceBg);
      c.lineWidth = 1.5; c.strokeStyle = 'rgba(34,29,51,0.08)'; c.beginPath(); c.roundRect(x, y, size, size, 16); c.stroke();
      drawTile(tmp, r.season, t.id);
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.drawImage(tmp, x, y, size, size);
    });

    const stars = starsFor(r.moves);
    [-1, 0, 1].forEach((d, i) => drawStar(c, CW / 2 + d * 52, 452, i === 1 ? 24 : 20, i < stars));
    c.fillStyle = '#221d33'; c.font = '500 italic 30px "Playfair Display", Georgia, serif';
    c.fillText(s.titles[stars - 1], CW / 2, 516);

    // stats
    [[fmt(r.secs), 'time'], [String(r.moves), 'moves']].forEach(([v, l], i) => {
      const x = CW / 2 + (i ? 90 : -90);
      c.fillStyle = '#221d33'; c.font = '500 40px Montserrat, system-ui, sans-serif'; c.fillText(v, x, 590);
      c.fillStyle = '#7a7389'; c.font = '500 16px Montserrat, system-ui, sans-serif'; c.fillText(l, x, 616);
    });
    c.strokeStyle = 'rgba(34,29,51,0.1)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(CW / 2, 560); c.lineTo(CW / 2, 620); c.stroke();

    c.fillStyle = '#c2386f'; c.font = '500 18px Montserrat, system-ui, sans-serif';
    c.fillText('Beat my score at Berry Burrow', CW / 2, 682);
  }

  // ---------- Styles (kept with the game so it ships as one file) ----------
  const CSS = `
  .mm-stage { max-width: min(560px, calc(100vh - 240px)); }
  .mm-board { display: grid; grid-template-columns: repeat(4, 1fr); gap: clamp(6px, 1.6vw, 12px); padding: clamp(8px, 2vw, 16px); border-radius: 24px; background: var(--mm-board); transition: background-color 400ms var(--ease); }
  .mm-tile { position: relative; aspect-ratio: 1; padding: 0; border: 0; background: none; perspective: 600px; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .mm-tile:disabled { cursor: default; }
  .mm-inner { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform 380ms var(--ease); }
  .mm-tile.up .mm-inner { transform: rotateY(180deg); }
  .mm-face, .mm-back { position: absolute; inset: 0; border-radius: clamp(10px, 2.4vw, 16px); backface-visibility: hidden; -webkit-backface-visibility: hidden; overflow: hidden; }
  .mm-back { background: var(--mm-back) center / cover; box-shadow: 0 2px 0 rgba(34,29,51,0.12); }
  .mm-face { transform: rotateY(180deg); background: var(--mm-face); border: 1px solid var(--line); display: grid; place-items: center; }
  .mm-face canvas { width: 100%; height: 100%; }
  .mm-tile:focus-visible { outline: none; }
  .mm-tile:focus-visible .mm-inner { box-shadow: 0 0 0 3px var(--card), 0 0 0 5px var(--accent); border-radius: 16px; }
  .mm-tile:not(:disabled):hover .mm-back { filter: brightness(1.06); }
  .mm-tile.matched .mm-face { animation: mm-pop 420ms var(--ease); }
  .mm-tile.matched { opacity: 0.55; transition: opacity 600ms var(--ease) 300ms; }
  .mm-tile.miss .mm-inner { animation: mm-shake 300ms ease; }
  @keyframes mm-pop { 40% { transform: rotateY(180deg) scale(1.1); } }
  @keyframes mm-shake { 25% { translate: -4px 0; } 75% { translate: 4px 0; } }
  .mm-card { display: block; width: 100%; aspect-ratio: ${CW} / ${CH}; border-radius: 20px; }
  .mm-seasons { display: grid; gap: 8px; }
  .mm-season { display: flex; align-items: center; gap: 12px; padding: 8px 12px 8px 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); text-align: left; transition: border-color var(--fast) var(--ease), box-shadow var(--fast) var(--ease); }
  .mm-season:hover { border-color: var(--line-strong); }
  .mm-season[aria-pressed="true"] { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .mm-season canvas { width: 48px; height: 48px; border-radius: 10px; flex-shrink: 0; }
  .mm-season strong { display: block; font-size: 15px; font-weight: 500; color: var(--text); }
  .mm-season span { display: block; font-size: 13px; line-height: 18px; color: var(--text-3); }
  .mm-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .mm-stats .timer { font-size: 32px; }
  .mm-challenge { padding: 12px 14px; border-radius: 12px; background: var(--raised); font-size: 14px; line-height: 20px; color: var(--text-2); }
  .mm-challenge strong { color: var(--text); font-weight: 600; }
  @media (max-width: 760px) {
    .mm-stage { max-width: 100%; min-width: 0; }
    .mm-stats .timer { font-size: 26px; }
  }`;
  function injectCss() {
    if (document.getElementById('mm-css')) return;
    const st = document.createElement('style');
    st.id = 'mm-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // ---------- Game ----------
  function mount(root, { backHref, backLabel }) {
    injectCss();
    const wallet = window.WALLET;
    const parts = location.hash.split('/');
    const linkSeason = SEASONS[parts[3]] ? parts[3] : null;
    const cm = /^c(\d{1,4})-(\d{1,3})$/.exec(parts[4] || '');
    const challenge = linkSeason && cm ? { season: linkSeason, secs: Number(cm[1]), moves: Number(cm[2]) } : null;
    let season = linkSeason || seasonForToday();

    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>Seasonal memory</h1>
          <ol class="steps" aria-label="Steps">
            <li data-step="pick">Pick a season</li>
            <li data-step="play">Match pairs</li>
            <li data-step="done">Share</li>
          </ol>
        </div>

        <div class="game-body">
          <div class="stage mm-stage">
            <div class="mm-board" data-board role="grid" aria-label="Memory tiles"></div>
            <canvas class="mm-card" data-card width="${CW * 2}" height="${CH * 2}" aria-label="Your result card" hidden></canvas>
            <p class="stage-hint" aria-live="polite" data-hint></p>
          </div>

          <div class="panel" data-panel="pick">
            ${challenge ? `<p class="mm-challenge">A friend matched the <strong>${SEASONS[challenge.season].label}</strong> set in <strong>${fmt(challenge.secs)}</strong> with <strong>${challenge.moves} moves</strong>. Can you beat it?</p>` : ''}
            <div class="tool-group">
              <span class="tool-label">Season</span>
              <div class="mm-seasons">
                ${ORDER.map((id) => `
                  <button class="mm-season" data-season="${id}" aria-pressed="false">
                    <canvas width="96" height="96" aria-hidden="true"></canvas>
                    <div><strong>${SEASONS[id].label}</strong><span>${SEASONS[id].sub}</span></div>
                  </button>`).join('')}
              </div>
            </div>
            <p class="panel-text">Turn over two tiles at a time and find all 8 pairs. Finish in 12 moves or fewer for 3 stars and 20 berries.</p>
            <p class="panel-text muted" data-best></p>
            <button class="btn btn-primary btn-block" data-act="start">Start</button>
          </div>

          <div class="panel" data-panel="play" hidden>
            <div class="mm-stats">
              <div><span class="tool-label">Time</span><div class="timer" data-time>0:00</div></div>
              <div><span class="tool-label">Moves</span><div class="timer" data-moves>0</div></div>
              <div><span class="tool-label">Pairs</span><div class="timer" data-pairs>0/${PAIRS}</div></div>
            </div>
            <button class="btn btn-secondary btn-block" data-act="restart">Start over</button>
          </div>

          <div class="panel" data-panel="done" hidden>
            <span class="tool-label" data-done-label>All pairs found</span>
            <p class="fortune-text" data-done-title></p>
            <p class="panel-text" data-done-text></p>
            <p class="panel-text" data-wallet></p>
            <button class="btn btn-primary btn-block" data-act="save">Save picture</button>
            <button class="btn btn-secondary btn-block" data-act="challenge">Challenge a friend</button>
            <button class="btn btn-secondary btn-block" data-act="again">Play again</button>
            <button class="btn btn-secondary btn-block" data-act="change">Change season</button>
          </div>
        </div>
      </section>
    `;

    const $ = (sel) => root.querySelector(sel);
    const board = $('[data-board]');
    const card = $('[data-card]');
    const hint = $('[data-hint]');
    let phase = 'pick';
    let tiles = [];
    let open = [];
    let lock = false;
    let moves = 0;
    let found = 0;
    let startAt = 0;
    let timer = 0;
    let result = null;
    let pending = [];
    const later = (fn, ms) => pending.push(setTimeout(() => { if (root.contains(board)) fn(); }, ms));
    const clearLater = () => { pending.forEach(clearTimeout); pending = []; };

    function setPhase(p) {
      phase = p;
      root.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== p; });
      const order = ['pick', 'play', 'done'];
      root.querySelectorAll('.steps li').forEach((li) => {
        const i = order.indexOf(li.dataset.step);
        li.classList.toggle('active', i === order.indexOf(p));
        li.classList.toggle('done', i < order.indexOf(p));
      });
      board.hidden = p === 'done';
      card.hidden = p !== 'done';
    }

    function paintSeason() {
      const s = SEASONS[season];
      board.style.setProperty('--mm-board', s.board);
      board.style.setProperty('--mm-back', `url(${backImage(season)})`);
      board.style.setProperty('--mm-face', s.faceBg);
      root.querySelectorAll('[data-season]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.season === season)));
      const best = loadBest()[season];
      $('[data-best]').textContent = best ? `Your best ${s.label} round: ${best.m} moves in ${fmt(best.t)}` : '';
    }

    function deal(faceUp) {
      clearLater();
      const s = SEASONS[season];
      const ids = shuffle(s.tiles.flatMap((t) => [t.id, t.id]));
      board.innerHTML = ids.map((id, i) => `
        <button class="mm-tile${faceUp ? ' up' : ''}" data-i="${i}" role="gridcell" aria-label="Hidden tile">
          <span class="mm-inner"><span class="mm-back"></span><span class="mm-face"><canvas width="200" height="200" aria-hidden="true"></canvas></span></span>
        </button>`).join('');
      tiles = [...board.querySelectorAll('.mm-tile')].map((el, i) => {
        drawTile(el.querySelector('canvas'), season, ids[i]);
        return { el, id: ids[i], label: s.tiles.find((t) => t.id === ids[i]).label, up: faceUp, done: false };
      });
    }

    function preview() {
      // A peek at the pictures on the pick screen: a few tiles turned over
      deal(false);
      tiles.forEach((t, i) => { t.el.disabled = true; if ([0, 5, 10, 15].includes(i)) t.el.classList.add('up'); });
      hint.textContent = 'Pick a season, then press Start';
    }

    function tick() {
      if (!root.contains(board)) return clearInterval(timer);
      $('[data-time]').textContent = fmt(Math.floor((performance.now() - startAt) / 1000));
    }

    function showStage() {
      const r = $('.mm-stage').getBoundingClientRect();
      if (r.top < 0 || r.top > innerHeight * 0.4) $('.mm-stage').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    function start() {
      clearInterval(timer);
      moves = 0; found = 0; open = []; lock = true; startAt = 0;
      window.FUNNEL?.track('start', season, { game: 'memorymatch' });
      $('[data-time]').textContent = '0:00';
      $('[data-moves]').textContent = '0';
      $('[data-pairs]').textContent = `0/${PAIRS}`;
      setPhase('play');
      deal(true);
      showStage();
      tiles.forEach((t) => { t.el.disabled = true; });
      hint.textContent = 'Remember where they are';
      later(() => {
        tiles.forEach((t) => { t.up = false; t.el.classList.remove('up'); t.el.disabled = false; });
        lock = false;
        hint.textContent = 'Find the pairs. The clock starts on your first flip';
        if (!matchMedia('(pointer: coarse)').matches) tiles[0].el.focus({ preventScroll: true });
      }, PREVIEW_MS);
    }

    function flip(t) {
      if (lock || t.up || t.done || phase !== 'play') return;
      if (!startAt) { startAt = performance.now(); timer = setInterval(tick, 250); }
      t.up = true;
      t.el.classList.add('up');
      t.el.setAttribute('aria-label', t.label);
      open.push(t);
      if (open.length < 2) return;

      moves += 1;
      $('[data-moves]').textContent = moves;
      const [a, b] = open;
      open = [];
      if (a.id === b.id) {
        [a, b].forEach((x) => { x.done = true; x.el.classList.add('matched'); x.el.disabled = true; x.el.setAttribute('aria-label', `${x.label}, matched`); });
        found += 1;
        $('[data-pairs]').textContent = `${found}/${PAIRS}`;
        hint.textContent = found === PAIRS ? 'All 8 pairs' : `${a.label} found, ${PAIRS - found} to go`;
        if (found === PAIRS) later(finish, 650);
      } else {
        lock = true;
        later(() => { a.el.classList.add('miss'); b.el.classList.add('miss'); }, 380);
        later(() => {
          [a, b].forEach((x) => { x.up = false; x.el.classList.remove('up', 'miss'); x.el.setAttribute('aria-label', 'Hidden tile'); });
          lock = false;
        }, 900);
      }
    }

    async function finish() {
      clearInterval(timer);
      const secs = Math.max(1, Math.round((performance.now() - startAt) / 1000));
      const stars = starsFor(moves);
      result = { season, secs, moves, stars };
      const newBest = saveBest(season, secs, moves);
      const earned = wallet ? wallet.earn(BERRIES[stars], `Seasonal memory: ${SEASONS[season].label}`) : 0;

      setPhase('done');
      try { await document.fonts?.ready; } catch { /* draw with fallback fonts */ }
      drawCard(card, result);
      showStage();
      $('[data-done-label]').textContent = `${stars} of 3 stars${newBest ? ' · your best yet' : ''}`;
      $('[data-done-title]').textContent = SEASONS[season].titles[stars - 1];
      let text = `${PAIRS} pairs in ${fmt(secs)} with ${moves} moves.`;
      if (challenge && challenge.season === season) {
        const beat = moves < challenge.moves || (moves === challenge.moves && secs < challenge.secs);
        text += beat ? ' You beat your friend.' : ` Your friend still wins with ${challenge.moves} moves.`;
      }
      $('[data-done-text]').textContent = text;
      $('[data-wallet]').innerHTML = wallet && earned ? `${wallet.ICON} +${earned} berries · ${wallet.balance()} in your wallet` : '';
      hint.textContent = 'Save the card, or send a friend the same tiles';
      window.FUNNEL?.offer(season, { game: 'memorymatch', share: challengeInfo() });
    }

    // ---- Sharing ----
    const touch = () => matchMedia('(pointer: coarse)').matches;
    async function savePicture(btn) {
      const blob = await new Promise((r) => card.toBlob(r, 'image/png'));
      const file = new File([blob], `my-${season}-memory.png`, { type: 'image/png' });
      if (touch() && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'My seasonal memory card' }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      flash(btn, 'Saved');
    }
    function challengeInfo() {
      const path = `#/play/memorymatch/${result.season}/c${result.secs}-${result.moves}`;
      const url = window.FUNNEL ? window.FUNNEL.shareUrl(path, result.season) : `${location.origin}${location.pathname}${path}`;
      const text = `I matched the ${SEASONS[result.season].label} tiles in ${fmt(result.secs)} with ${result.moves} moves. Your turn.`;
      return { url, text, title: 'Seasonal memory' };
    }
    async function shareChallenge(btn) {
      const { url, text } = challengeInfo();
      window.FUNNEL?.track('share', result.season, { game: 'memorymatch' });
      if (touch() && navigator.share) {
        try { await navigator.share({ title: 'Seasonal memory', text, url }); return; } catch { /* cancelled */ }
      }
      try { await navigator.clipboard.writeText(`${text} ${url}`); flash(btn, 'Link copied'); } catch { prompt('Copy this link', url); }
    }
    function flash(btn, msg) {
      const old = btn.dataset.label || btn.textContent;
      btn.dataset.label = old;
      btn.textContent = msg;
      setTimeout(() => { btn.textContent = old; }, 1600);
    }

    // ---- Wiring ----
    board.addEventListener('click', (e) => {
      const el = e.target.closest('.mm-tile');
      if (el) flip(tiles[Number(el.dataset.i)]);
    });
    board.addEventListener('keydown', (e) => {
      const el = e.target.closest('.mm-tile');
      if (!el) return;
      const i = Number(el.dataset.i);
      const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
      if (move === undefined) return;
      e.preventDefault();
      tiles[(i + move + tiles.length) % tiles.length].el.focus();
    });
    root.querySelectorAll('[data-season]').forEach((b) => {
      const id = b.dataset.season;
      drawTile(b.querySelector('canvas'), id, SEASONS[id].tiles[7].id, SEASONS[id].board);
      b.addEventListener('click', () => { season = id; paintSeason(); preview(); });
    });
    $('[data-act="start"]').addEventListener('click', start);
    $('[data-act="restart"]').addEventListener('click', start);
    $('[data-act="again"]').addEventListener('click', start);
    $('[data-act="change"]').addEventListener('click', () => { clearInterval(timer); setPhase('pick'); paintSeason(); preview(); });
    $('[data-act="save"]').addEventListener('click', (e) => savePicture(e.currentTarget));
    $('[data-act="challenge"]').addEventListener('click', (e) => shareChallenge(e.currentTarget));

    setPhase('pick');
    paintSeason();
    preview();
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    memorymatch: { title: 'Seasonal memory', back: { href: '#/games', label: 'Mini games' }, mount },
  });
})();
