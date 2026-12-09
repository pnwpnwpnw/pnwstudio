// Quiz: "Which room are you?"
//   #/play/roomquiz            take the quiz
//   #/play/roomquiz/<result>   a shared result, with a button to take it yourself
// Six questions; each answer adds points to one or two rooms and the top score wins (ties go to the earlier answer).
// Each room unlocks one decoration for your future 3D room. Unlocked ids are saved in localStorage
// under ROOM_KEY as a JSON list, e.g. ["moonlamp","teapot"]. window.ROOM_ITEMS has the names and a
// 2D drawing for each, so the room page can read and show them later.
// Finishing the quiz the first time adds berries to the wallet.

(() => {
  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';
  const REWARD = 10;
  const DONE_KEY = 'pnw.roomquiz.done';
  const ROOM_KEY = 'pnw.room.unlocked';

  // ---------- Drawing helpers ----------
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
  function poly(ctx, pts, fill) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function heart(ctx, x, y, s, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.45, y - s, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function star(ctx, x, y, r, fill) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r * 0.45 : r;
      pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    poly(ctx, pts, fill);
  }
  function face(ctx, x, y, s = 1) {
    ellipse(ctx, x - 9 * s, y, 2.6 * s, 3.2 * s, '#3b2f3f');
    ellipse(ctx, x + 9 * s, y, 2.6 * s, 3.2 * s, '#3b2f3f');
    ellipse(ctx, x - 15 * s, y + 7 * s, 4.5 * s, 2.6 * s, 'rgba(240, 120, 150, 0.45)');
    ellipse(ctx, x + 15 * s, y + 7 * s, 4.5 * s, 2.6 * s, 'rgba(240, 120, 150, 0.45)');
    ctx.beginPath();
    ctx.arc(x, y + 4 * s, 3.4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = '#3b2f3f';
    ctx.lineWidth = 1.8 * s;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // ---------- Room items (local space 200 x 200, origin at bottom centre, up is negative y) ----------
  const ITEMS = {
    moonlamp: {
      label: 'Moon lamp',
      draw(ctx) {
        rr(ctx, -34, -14, 68, 14, 7, '#c9b9e6');
        rr(ctx, -6, -54, 12, 42, 4, '#b3a2d6');
        const g = ctx.createRadialGradient(0, -110, 10, 0, -110, 95);
        g.addColorStop(0, 'rgba(255, 236, 170, 0.55)');
        g.addColorStop(1, 'rgba(255, 236, 170, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-100, -200, 200, 200);
        ellipse(ctx, 0, -110, 58, 58, '#ffe9a8');
        ellipse(ctx, -22, -126, 9, 7, 'rgba(230, 196, 110, 0.5)');
        ellipse(ctx, 20, -86, 12, 9, 'rgba(230, 196, 110, 0.45)');
        ellipse(ctx, 26, -136, 6, 5, 'rgba(230, 196, 110, 0.45)');
        face(ctx, -2, -108, 1.2);
        star(ctx, -70, -160, 9, '#fff3c4');
        star(ctx, 72, -150, 7, '#fff3c4');
      },
    },
    teapot: {
      label: 'Bunny teapot',
      draw(ctx) {
        ellipse(ctx, 0, -4, 80, 8, 'rgba(60, 40, 30, 0.1)');
        // spout and handle
        poly(ctx, [[48, -46], [86, -84], [94, -80], [62, -30]], '#9cc6e8');
        ctx.beginPath();
        ctx.arc(-58, -54, 22, Math.PI * 0.45, Math.PI * 1.55);
        ctx.strokeStyle = '#9cc6e8';
        ctx.lineWidth = 12;
        ctx.stroke();
        ellipse(ctx, 0, -50, 64, 48, '#bcdcf4');
        rr(ctx, -40, -10, 80, 10, 5, '#9cc6e8');
        // ears as the lid knob
        ellipse(ctx, -14, -112, 9, 22, '#bcdcf4', -0.15);
        ellipse(ctx, 14, -112, 9, 22, '#bcdcf4', 0.15);
        ellipse(ctx, -14, -112, 4, 14, '#f6c3d1', -0.15);
        ellipse(ctx, 14, -112, 4, 14, '#f6c3d1', 0.15);
        ellipse(ctx, 0, -94, 34, 10, '#9cc6e8');
        face(ctx, 0, -52, 1.1);
        // steam
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(92, -96); ctx.bezierCurveTo(80, -116, 104, -126, 92, -148);
        ctx.stroke();
      },
    },
    easel: {
      label: 'Little easel',
      draw(ctx) {
        ctx.strokeStyle = '#c99668';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-50, 0); ctx.lineTo(-8, -180);
        ctx.moveTo(50, 0); ctx.lineTo(8, -180);
        ctx.moveTo(0, -170); ctx.lineTo(0, -10);
        ctx.stroke();
        rr(ctx, -62, -66, 124, 10, 4, '#b98256');
        // canvas with a painted strawberry
        rr(ctx, -54, -168, 108, 102, 6, '#fffdf8');
        rr(ctx, -54, -168, 108, 102, 6, 'rgba(0,0,0,0)');
        ctx.strokeStyle = '#ead8c4';
        ctx.lineWidth = 3;
        ctx.strokeRect(-54, -168, 108, 102);
        ellipse(ctx, 0, -110, 26, 30, '#f07a95');
        poly(ctx, [[0, -142], [-16, -150], [-6, -138], [0, -156], [6, -138], [16, -150]], '#7fae74');
        [[-10, -116], [8, -112], [-2, -98], [12, -126], [-14, -100]].forEach(([x, y]) => ellipse(ctx, x, y, 2, 3, '#ffe0e8'));
        // paint palette
        ellipse(ctx, 62, -16, 30, 16, '#f3e2c8');
        [['#f07a95', 50, -20], ['#8ec5ea', 64, -24], ['#f2c26b', 76, -16], ['#9fd39a', 58, -10]].forEach(([c, x, y]) => ellipse(ctx, x, y, 5, 4, c));
      },
    },
    cakestand: {
      label: 'Cake stand',
      draw(ctx) {
        ellipse(ctx, 0, -4, 70, 8, 'rgba(60, 40, 30, 0.1)');
        rr(ctx, -30, -12, 60, 12, 6, '#f2c9d6');
        rr(ctx, -6, -46, 12, 36, 4, '#f6d9e2');
        ellipse(ctx, 0, -48, 74, 12, '#fbe6ec');
        // cake
        rr(ctx, -52, -122, 104, 70, 14, '#fff4ea');
        rr(ctx, -52, -96, 104, 14, 0, '#f6a6bb');
        ctx.beginPath();
        ctx.moveTo(-52, -112);
        for (let x = -52; x <= 52; x += 13) ctx.quadraticCurveTo(x + 6.5, -96, x + 13, -112);
        ctx.lineTo(52, -122); ctx.lineTo(-52, -122); ctx.closePath();
        ctx.fillStyle = '#ffd3df';
        ctx.fill();
        ellipse(ctx, 0, -122, 52, 10, '#ffd3df');
        // strawberries on top
        [[-24, -132], [0, -138], [24, -132]].forEach(([x, y]) => {
          ellipse(ctx, x, y, 10, 12, '#e8506f');
          poly(ctx, [[x - 8, y - 10], [x, y - 16], [x + 8, y - 10], [x, y - 7]], '#7fae74');
        });
        // glass dome
        ctx.beginPath();
        ctx.moveTo(-70, -50);
        ctx.bezierCurveTo(-70, -190, 70, -190, 70, -50);
        ctx.strokeStyle = 'rgba(190, 215, 240, 0.9)';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(220, 236, 250, 0.22)';
        ctx.fill();
        ellipse(ctx, 0, -170, 8, 6, '#c8dcef');
        ctx.beginPath();
        ctx.moveTo(-50, -100); ctx.bezierCurveTo(-50, -140, -30, -158, -16, -160);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 5;
        ctx.stroke();
      },
    },
    terrarium: {
      label: 'Mushroom terrarium',
      draw(ctx) {
        ellipse(ctx, 0, -4, 66, 8, 'rgba(60, 40, 30, 0.1)');
        rr(ctx, -50, -18, 100, 18, 8, '#c99668');
        // glass jar
        ctx.beginPath();
        ctx.moveTo(-50, -18);
        ctx.bezierCurveTo(-70, -80, -56, -150, -22, -160);
        ctx.lineTo(22, -160);
        ctx.bezierCurveTo(56, -150, 70, -80, 50, -18);
        ctx.closePath();
        ctx.fillStyle = 'rgba(214, 236, 226, 0.45)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(160, 200, 185, 0.9)';
        ctx.lineWidth = 4;
        ctx.stroke();
        rr(ctx, -26, -176, 52, 18, 6, '#b98256');
        // moss, plants and a mushroom
        ellipse(ctx, 0, -26, 50, 14, '#8cc79a');
        ellipse(ctx, -22, -32, 18, 10, '#9fd39a');
        ellipse(ctx, 24, -30, 16, 9, '#79b688');
        ctx.strokeStyle = '#6aa77b';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-26, -34); ctx.quadraticCurveTo(-34, -80, -20, -100);
        ctx.moveTo(-26, -50); ctx.quadraticCurveTo(-10, -70, -8, -78);
        ctx.stroke();
        ellipse(ctx, -20, -100, 8, 12, '#8cc79a', 0.4);
        ellipse(ctx, -8, -80, 7, 10, '#8cc79a', -0.6);
        rr(ctx, 14, -70, 14, 40, 6, '#fff4ea');
        ctx.beginPath();
        ctx.arc(21, -68, 26, Math.PI, 0);
        ctx.fillStyle = '#f07a95';
        ctx.fill();
        [[10, -78], [24, -86], [34, -74]].forEach(([x, y]) => ellipse(ctx, x, y, 4, 3.4, '#fff4ea'));
        ctx.beginPath();
        ctx.moveTo(-40, -120); ctx.bezierCurveTo(-46, -100, -46, -80, -42, -60);
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 5;
        ctx.stroke();
      },
    },
    beanbag: {
      label: 'Bunny beanbag',
      draw(ctx) {
        ellipse(ctx, 0, -4, 92, 10, 'rgba(60, 40, 30, 0.1)');
        // ears
        ellipse(ctx, -34, -118, 20, 46, '#fbe3ea', -0.25);
        ellipse(ctx, 34, -118, 20, 46, '#fbe3ea', 0.25);
        ellipse(ctx, -34, -116, 9, 32, '#f6b9ca', -0.25);
        ellipse(ctx, 34, -116, 9, 32, '#f6b9ca', 0.25);
        // squishy body
        ctx.beginPath();
        ctx.moveTo(-88, -10);
        ctx.bezierCurveTo(-100, -70, -60, -96, 0, -96);
        ctx.bezierCurveTo(60, -96, 100, -70, 88, -10);
        ctx.quadraticCurveTo(0, 6, -88, -10);
        ctx.fillStyle = '#fbe3ea';
        ctx.fill();
        ellipse(ctx, -50, -28, 30, 14, 'rgba(255,255,255,0.5)', -0.2);
        face(ctx, 0, -58, 1.3);
        heart(ctx, 58, -40, 12, '#f07a95');
        // little pillow
        rr(ctx, -84, -36, 40, 30, 10, '#bcdcf4');
      },
    },
  };

  // A small room scene behind each item: wall colour, floor colour and one wall detail.
  const RESULTS = {
    attic: {
      name: 'Moonlit attic',
      text: 'A sloped ceiling, a round window and a notebook under the pillow. You have your best ideas at 2 am and text them to no one.',
      item: 'moonlamp',
      wall: '#d9d2ee', floor: '#b8a7d8', detail: 'stars', night: true,
    },
    nook: {
      name: 'Rainy reading nook',
      text: 'A window seat with three blankets and a pot of tea that has gone cold twice. Friends come over just to sit near you and read.',
      item: 'teapot',
      wall: '#d6e6f3', floor: '#c9a27e', detail: 'books', rain: true,
    },
    studio: {
      name: 'Sunny art studio',
      text: 'Paint on your sleeve and four projects on the go, none of them finished. The fridge is covered in things you made.',
      item: 'easel',
      wall: '#f8ecd2', floor: '#e2c59f', detail: 'sketches', sun: true,
    },
    kitchen: {
      name: 'Strawberry kitchen',
      text: 'Something is always in the oven. You know how everyone takes their coffee, and nobody leaves your place hungry.',
      item: 'cakestand',
      wall: '#f6d9df', floor: '#f5f1ea', detail: 'jars', tiles: true,
    },
    greenhouse: {
      name: 'Greenhouse corner',
      text: 'Eleven plants, all with names. You water on Sundays, notice the first new leaf, and are very patient with slow things.',
      item: 'terrarium',
      wall: '#d8e6d3', floor: '#c9a27e', detail: 'hanging', leaves: true,
    },
    fort: {
      name: 'Pillow fort',
      text: 'Fairy lights, every cushion in the house, and the same film you have seen nine times. Your room is where sleepovers happen.',
      item: 'beanbag',
      wall: '#fbe7d6', floor: '#cfc3e2', detail: 'lights',
    },
  };

  const QUESTIONS = [
    {
      q: 'You get a free evening at home. First thing you do?',
      a: [
        { t: 'Make tea and open a book', p: { nook: 2 } },
        { t: 'Bake something to share', p: { kitchen: 2 } },
        { t: 'Build a nest of blankets', p: { fort: 2 } },
        { t: 'Get the paints out', p: { studio: 2 } },
      ],
    },
    {
      q: 'Pick a window for your room.',
      a: [
        { t: 'A round one full of stars', p: { attic: 2 } },
        { t: 'Glass walls and green leaves', p: { greenhouse: 2 } },
        { t: 'Rain sliding down the glass', p: { nook: 2 } },
        { t: 'Bright sun on the floor', p: { studio: 1, kitchen: 1 } },
      ],
    },
    {
      q: 'What is on your bedside table?',
      a: [
        { t: 'A sketchbook and pencils', p: { studio: 1, attic: 1 } },
        { t: 'A little plant with a name', p: { greenhouse: 2 } },
        { t: 'A plush that has seen everything', p: { fort: 2 } },
        { t: 'A half-eaten cookie', p: { kitchen: 2 } },
      ],
    },
    {
      q: 'Your friends come over. The plan is…',
      a: [
        { t: 'A movie in a pillow fort', p: { fort: 2 } },
        { t: 'A big dinner I cooked', p: { kitchen: 2 } },
        { t: 'Talking until 3 am', p: { attic: 2 } },
        { t: 'Quiet hangout, each with a hobby', p: { nook: 1, greenhouse: 1 } },
      ],
    },
    {
      q: 'Choose a room smell.',
      a: [
        { t: 'Fresh soil after watering', p: { greenhouse: 2 } },
        { t: 'Vanilla and warm butter', p: { kitchen: 2 } },
        { t: 'Old books and earl grey', p: { nook: 2 } },
        { t: 'Lavender on the pillow', p: { attic: 1, fort: 1 } },
      ],
    },
    {
      q: 'Last one. What makes a room feel like yours?',
      a: [
        { t: 'Things I made myself', p: { studio: 2 } },
        { t: 'Lots of soft things', p: { fort: 2 } },
        { t: 'Something alive and growing', p: { greenhouse: 2 } },
        { t: 'A light that glows at night', p: { attic: 2 } },
      ],
    },
  ];

  // ---------- Unlocked items (for the 3D room) ----------
  function unlocked() {
    try {
      const v = JSON.parse(localStorage.getItem(ROOM_KEY) || '[]');
      return Array.isArray(v) ? v.filter((id) => ITEMS[id]) : [];
    } catch { return []; }
  }
  function unlock(id) {
    const list = unlocked();
    if (list.includes(id)) return false;
    list.push(id);
    try { localStorage.setItem(ROOM_KEY, JSON.stringify(list)); } catch { /* ignore */ }
    return true;
  }

  // ---------- Room scene (any size, drawn in a 400 x 300 space) ----------
  function drawScene(ctx, id) {
    const r = RESULTS[id];
    const floorY = 210;
    ctx.fillStyle = r.wall;
    ctx.fillRect(0, 0, 400, floorY);

    // floor
    if (r.tiles) {
      for (let y = floorY, row = 0; y < 300; y += 22, row++) {
        for (let x = 0, c = 0; x < 400; x += 22, c++) {
          ctx.fillStyle = (row + c) % 2 ? '#f0c9d3' : r.floor;
          ctx.fillRect(x, y, 22, 22);
        }
      }
    } else {
      ctx.fillStyle = r.floor;
      ctx.fillRect(0, floorY, 400, 90);
      ctx.strokeStyle = 'rgba(90, 60, 40, 0.14)';
      ctx.lineWidth = 1;
      for (let y = floorY + 18; y < 300; y += 18) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(400, y); ctx.stroke(); }
    }
    ctx.fillStyle = '#fffaf2';
    ctx.fillRect(0, floorY - 6, 400, 6);

    // window
    const wx = 260;
    const wy = 40;
    if (r.night) {
      ellipse(ctx, wx + 50, wy + 50, 48, 48, '#fffaf2');
      ellipse(ctx, wx + 50, wy + 50, 40, 40, '#3f3a6b');
      star(ctx, wx + 34, wy + 36, 5, '#fff3c4');
      star(ctx, wx + 66, wy + 60, 4, '#fff3c4');
      star(ctx, wx + 52, wy + 24, 3, '#fff3c4');
      ctx.fillStyle = '#fffaf2';
      ctx.fillRect(wx + 48, wy + 10, 4, 80);
      ctx.fillRect(wx + 10, wy + 48, 80, 4);
    } else {
      rr(ctx, wx, wy, 100, 110, 8, '#fffaf2');
      const sky = ctx.createLinearGradient(0, wy, 0, wy + 110);
      sky.addColorStop(0, r.rain ? '#a9bfd6' : '#bfe0f5');
      sky.addColorStop(1, r.rain ? '#cddbe8' : '#e8f4fb');
      rr(ctx, wx + 8, wy + 8, 84, 94, 4, sky);
      if (r.sun) ellipse(ctx, wx + 66, wy + 34, 14, 14, '#ffe08a');
      if (r.rain) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          const x = wx + 14 + ((i * 29) % 76);
          const y = wy + 14 + ((i * 41) % 76);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 10); ctx.stroke();
        }
      }
      if (r.leaves) {
        [[wx + 20, wy + 90, 0.5], [wx + 40, wy + 84, -0.4], [wx + 76, wy + 88, 0.3], [wx + 86, wy + 70, -0.6]].forEach(([x, y, a]) => ellipse(ctx, x, y, 14, 7, '#8cc79a', a));
      }
      ctx.fillStyle = '#fffaf2';
      ctx.fillRect(wx + 48, wy + 8, 4, 94);
      ctx.fillRect(wx + 8, wy + 52, 84, 4);
    }

    // one wall detail on the left, different for each room
    const d = r.detail;
    if (d === 'lights') {
      ctx.strokeStyle = '#8f7f6e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(10, 22); ctx.quadraticCurveTo(120, 62, 230, 22);
      ctx.stroke();
      for (let i = 1; i < 10; i++) {
        const t = i / 10;
        const x = 10 + 220 * t;
        const y = (1 - t) * (1 - t) * 22 + 2 * (1 - t) * t * 62 + t * t * 22;
        ellipse(ctx, x, y + 6, 4, 5, ['#ffe08a', '#f6a6bb', '#bcdcf4'][i % 3]);
      }
    } else if (d === 'stars') {
      [[40, 40], [110, 70], [180, 30], [70, 120], [200, 110]].forEach(([x, y], i) => star(ctx, x, y, 4 + (i % 2) * 2, 'rgba(255, 255, 255, 0.8)'));
    } else if (d === 'books') {
      // a wall shelf with leaning books
      rr(ctx, 30, 110, 130, 7, 2, '#b98256');
      const cols = ['#e88aa8', '#7fa7d9', '#f2c26b', '#8cc7a0', '#b49be0', '#f09a73'];
      let x = 38;
      [30, 36, 26, 34, 30].forEach((h, i) => { rr(ctx, x, 110 - h, 12, h, 2, cols[i]); x += 14; });
      ctx.save();
      ctx.translate(x + 6, 110);
      ctx.rotate(0.3);
      rr(ctx, 0, -32, 12, 32, 2, cols[5]);
      ctx.restore();
      ellipse(ctx, 140, 102, 9, 8, '#fffaf2');
      rr(ctx, 131, 102, 18, 8, 0, '#fffaf2');
    } else if (d === 'sketches') {
      // pinned sketches, a little crooked
      [[40, 50, -0.08, '#fffdf8'], [100, 44, 0.06, '#fff4ea'], [64, 108, 0.04, '#fffdf8']].forEach(([x, y, rot, c], i) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        rr(ctx, 0, 0, 50, 58, 2, c);
        ctx.strokeStyle = ['#f07a95', '#8ec5ea', '#9fd39a'][i];
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (i === 0) { ctx.arc(25, 30, 13, 0, Math.PI * 2); }
        else if (i === 1) { ctx.moveTo(8, 44); ctx.lineTo(20, 22); ctx.lineTo(30, 36); ctx.lineTo(42, 16); }
        else { ctx.moveTo(10, 40); ctx.quadraticCurveTo(25, 10, 40, 40); }
        ctx.stroke();
        ellipse(ctx, 25, 4, 3.5, 3.5, '#f2c26b');
        ctx.restore();
      });
    } else if (d === 'jars') {
      // a shelf of jars and a hanging spoon rail
      rr(ctx, 30, 96, 140, 7, 2, '#ffffff');
      [[46, 22, '#f6a6bb'], [76, 30, '#f2c26b'], [106, 18, '#f07a95'], [136, 26, '#e3dcf1']].forEach(([x, h, c]) => {
        rr(ctx, x - 11, 96 - h, 22, h, 5, 'rgba(255,255,255,0.75)');
        rr(ctx, x - 9, 96 - h * 0.6, 18, h * 0.6 - 2, 4, c);
        rr(ctx, x - 12, 96 - h - 5, 24, 6, 2, '#c99668');
      });
      rr(ctx, 40, 140, 120, 4, 2, '#c9b9a6');
      [[60, 0], [90, 1], [120, 2]].forEach(([x, k]) => {
        rr(ctx, x - 1.5, 142, 3, 30, 1, '#c9b9a6');
        if (k === 0) ellipse(ctx, x, 176, 6, 8, '#c9b9a6');
        if (k === 1) rr(ctx, x - 7, 170, 14, 12, 3, '#c9b9a6');
        if (k === 2) { ctx.strokeStyle = '#c9b9a6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, 178, 7, 10, 0, 0, Math.PI * 2); ctx.stroke(); }
      });
    } else if (d === 'hanging') {
      // a hanging pot with trailing leaves
      ctx.strokeStyle = '#a08a74';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(90, 0); ctx.lineTo(70, 70); ctx.moveTo(90, 0); ctx.lineTo(110, 70);
      ctx.stroke();
      rr(ctx, 66, 68, 48, 26, 8, '#e4a67e');
      ellipse(ctx, 90, 68, 26, 6, '#79b688');
      [[72, 96, 120], [92, 98, 150], [108, 94, 112]].forEach(([x, y0, y1]) => {
        ctx.strokeStyle = '#6aa77b';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x, y0 - 6); ctx.quadraticCurveTo(x - 8, (y0 + y1) / 2, x + 2, y1); ctx.stroke();
        for (let y = y0 + 6; y < y1; y += 14) ellipse(ctx, x - 4 + ((y / 14) % 2) * 8, y, 6, 3.5, '#8cc79a', 0.5);
      });
    }
  }

  // ---------- Result card (1080 x 1350, saved as an image) ----------
  function drawCard(canvas, id) {
    const r = RESULTS[id];
    const it = ITEMS[r.item];
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = '#fdf6f3';
    ctx.fillRect(0, 0, W, H);

    // room picture with rounded corners
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(60, 60, 960, 720, 40);
    ctx.clip();
    ctx.scale(2.4, 2.4);
    ctx.translate(25, 25);
    drawScene(ctx, id);
    ctx.restore();
    // the unlocked item, big, on the floor
    ctx.save();
    ctx.translate(W / 2 - 120, 730);
    ctx.scale(2.1, 2.1);
    ellipse(ctx, 0, -2, 80, 10, 'rgba(60, 40, 30, 0.12)');
    it.draw(ctx);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#59526b';
    ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    ctx.fillText('My room is a', W / 2, 870);
    ctx.fillStyle = '#221d33';
    ctx.font = '400 92px "Playfair Display", Georgia, serif';
    ctx.fillText(r.name, W / 2, 975);

    // the description, wrapped
    ctx.fillStyle = '#59526b';
    ctx.font = '400 32px Montserrat, system-ui, sans-serif';
    const words = r.text.split(' ');
    const lines = [];
    let line = '';
    words.forEach((w) => {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > 820 && line) { lines.push(line); line = w; } else line = t;
    });
    lines.push(line);
    lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, W / 2, 1050 + i * 46));

    ctx.fillStyle = '#c2386f';
    ctx.font = '600 30px Montserrat, system-ui, sans-serif';
    ctx.fillText(`Unlocked: ${it.label.toLowerCase()}`, W / 2, 1222);
    ctx.fillStyle = '#6f6884';
    ctx.font = '500 26px Montserrat, system-ui, sans-serif';
    ctx.fillText('Which room are you? · pnwpnwpnw.github.io/pnwstudio', W / 2, 1290);
  }

  // Small square preview of a room item for buttons and lists.
  function drawItem(canvas, id) {
    const ctx = canvas.getContext('2d');
    const s = canvas.width / 200;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(s, s);
    ctx.translate(100, 192);
    ITEMS[id].draw(ctx);
    ctx.restore();
  }

  // ---------- View ----------
  function mount(root, { backHref, backLabel }) {
    const id0 = location.hash.split('/')[3];
    const shared = RESULTS[id0] ? id0 : null;
    let n = 0;
    let score = {};

    function head(sub) {
      return `
        <div class="game-head">
          <a class="back-link" href="${backHref}">${ARROW_LEFT}${backLabel}</a>
          <h1>Which room are you?</h1>
          ${sub}
        </div>`;
    }

    function intro() {
      const have = unlocked();
      root.innerHTML = `
        <section class="game quiz">
          ${head('<p class="shop-sub">Six questions about how you like to spend time at home. Your answer unlocks one decoration for your room.</p>')}
          <div class="quiz-intro">
            <div class="quiz-peek">${Object.keys(ITEMS).map((id) => `<canvas data-item="${id}" width="144" height="144" aria-hidden="true"${have.includes(id) ? '' : ' style="opacity:.55"'}></canvas>`).join('')}</div>
            ${have.length ? `<p class="panel-text">${have.length} of ${Object.keys(ITEMS).length} decorations unlocked. Retake it to find the others.</p>` : ''}
            <button class="btn btn-primary" data-act="begin">Start the quiz</button>
          </div>
        </section>`;
      root.querySelectorAll('canvas[data-item]').forEach((c) => drawItem(c, c.dataset.item));
      root.querySelector('[data-act="begin"]').addEventListener('click', () => { n = 0; score = {}; question(); });
    }

    function question() {
      const q = QUESTIONS[n];
      root.innerHTML = `
        <section class="game quiz">
          ${head(`<div class="progress quiz-progress" aria-hidden="true"><span style="transform: scaleX(${n / QUESTIONS.length})"></span></div>`)}
          <div class="quiz-card" aria-live="polite">
            <span class="tool-label">Question ${n + 1} of ${QUESTIONS.length}</span>
            <h2 class="quiz-q">${q.q}</h2>
            <div class="quiz-answers">
              ${q.a.map((a, i) => `<button class="quiz-answer" data-i="${i}">${a.t}</button>`).join('')}
            </div>
            ${n ? '<button class="btn btn-secondary btn-sm quiz-back" data-act="prev">Back</button>' : ''}
          </div>
        </section>`;
      root.querySelectorAll('.quiz-answer').forEach((b) => b.addEventListener('click', () => {
        score[n] = q.a[Number(b.dataset.i)].p;
        b.classList.add('picked');
        setTimeout(() => {
          n += 1;
          if (n < QUESTIONS.length) question();
          else result(tally(), true);
        }, 220);
      }));
      root.querySelector('[data-act="prev"]')?.addEventListener('click', () => { n -= 1; question(); });
      root.querySelector('.quiz-answer')?.focus({ preventScroll: true });
    }

    function tally() {
      const total = {};
      const first = {};
      Object.keys(score).sort((a, b) => a - b).forEach((qi) => {
        Object.entries(score[qi]).forEach(([id, p]) => {
          total[id] = (total[id] || 0) + p;
          if (!(id in first)) first[id] = Number(qi);
        });
      });
      return Object.keys(total).sort((a, b) => total[b] - total[a] || first[a] - first[b])[0];
    }

    function result(id, mine) {
      const r = RESULTS[id];
      const it = ITEMS[r.item];
      let earned = 0;
      let fresh = false;
      if (mine) {
        fresh = unlock(r.item);
        if (window.WALLET) {
          let done = false;
          try { done = localStorage.getItem(DONE_KEY) === '1'; localStorage.setItem(DONE_KEY, '1'); } catch { /* ignore */ }
          if (!done) earned = window.WALLET.earn(REWARD, 'Room quiz');
        }
      }
      const link = `${location.origin}${location.pathname}#/play/roomquiz/${id}`;
      root.innerHTML = `
        <section class="game quiz">
          ${head(mine ? '' : '<p class="shop-sub">Someone sent you their room. Take the quiz to find yours.</p>')}
          <div class="game-body quiz-result">
            <div class="stage quiz-stage"><canvas class="quiz-card-img" aria-label="Result card: ${r.name}. ${r.text} Unlocked: ${it.label.toLowerCase()}."></canvas></div>
            <div class="panel">
              <span class="tool-label">${mine ? 'Your room is a' : 'Their room is a'}</span>
              <p class="fortune-text">${r.name}</p>
              ${mine ? '' : `<p class="panel-text">${r.text}</p>`}
              ${mine ? `
                <div style="display:flex;align-items:center;gap:12px;padding:10px;border:1px solid var(--line);border-radius:14px;background:var(--card)">
                  <canvas data-item="${r.item}" width="128" height="128" style="width:64px;height:64px;flex:none" aria-hidden="true"></canvas>
                  <p class="panel-text" style="margin:0"><strong>${fresh ? 'New for your room' : 'Already unlocked'}:</strong> ${it.label.toLowerCase()}</p>
                </div>` : ''}
              ${earned ? `<p class="panel-text">${window.WALLET.ICON} +${earned} berries for your wallet</p>` : ''}
              ${mine ? `
                <button class="btn btn-primary btn-block" data-act="save">Save card</button>
                <button class="btn btn-secondary btn-block" data-act="copy">Copy link to share</button>
                <button class="btn btn-secondary btn-block" data-act="again">Take it again</button>
              ` : `
                <button class="btn btn-primary btn-block" data-act="again">Take the quiz</button>
              `}
            </div>
          </div>
        </section>`;
      const card = root.querySelector('.quiz-card-img');
      drawCard(card, id);
      document.fonts?.ready.then(() => { if (card.isConnected) drawCard(card, id); });
      root.querySelectorAll('canvas[data-item]').forEach((c) => drawItem(c, c.dataset.item));
      root.querySelector('[data-act="again"]').addEventListener('click', () => {
        if (location.hash !== '#/play/roomquiz') location.hash = '#/play/roomquiz';
        else intro();
      });
      root.querySelector('[data-act="save"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const blob = await new Promise((res) => card.toBlob(res, 'image/png'));
        const file = new File([blob], `my-room-${id}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
          try { await navigator.share({ files: [file], title: `My room is a ${r.name.toLowerCase()}` }); return; } catch { /* cancelled */ }
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        btn.textContent = 'Saved';
        setTimeout(() => { if (btn.isConnected) btn.textContent = 'Save card'; }, 1600);
      });
      root.querySelector('[data-act="copy"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        try { await navigator.clipboard.writeText(link); btn.textContent = 'Link copied'; } catch { btn.textContent = link; }
        setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy link to share'; }, 1600);
      });
    }

    if (shared) result(shared, false);
    else intro();
  }

  // For the future 3D room: names, drawings and what this browser has unlocked.
  window.ROOM_ITEMS = Object.assign(window.ROOM_ITEMS || {}, Object.fromEntries(
    Object.entries(ITEMS).map(([id, d]) => [id, { label: d.label, from: 'roomquiz', draw: d.draw }]),
  ));
  window.ROOM_UNLOCKED = unlocked;

  window.GAMES = Object.assign(window.GAMES || {}, {
    roomquiz: { title: 'Which room are you?', back: { href: '#/mystudio', label: 'My studio' }, mount },
  });
})();
