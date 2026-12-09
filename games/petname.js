// Pet name generator (#/play/petname): spin three reels for a name, hatch a little pet,
// and adopt it. Adopted pets live in this browser (localStorage) so the studio and a
// future 3D room can show them. A shared pet is a link: #/play/petname/<code>.
//
//   PETS.list()               adopted pets, newest first
//   PETS.draw(canvas, pet)    draw a pet into any square canvas
//
// A pet is { id, species, fur, acc, name, trait, sparkly, born }.
// The first pet you adopt each day earns REWARD berries.

(() => {
  const KEY = 'pnw.pets.v1';
  const MAX_PETS = 40;
  const REWARD = 10;
  const SIZE = 600; // canvas coordinate space
  const SCALE = 2;

  // ---------- What a pet can be ----------
  const SPECIES = {
    bunny: { label: 'bunny', furs: ['cream', 'peach', 'cloud', 'cocoa', 'rose', 'lavender'] },
    kitten: { label: 'kitten', furs: ['cream', 'peach', 'cloud', 'cocoa', 'honey', 'lavender'] },
    puppy: { label: 'puppy', furs: ['cream', 'peach', 'cocoa', 'honey', 'cloud'] },
    hamster: { label: 'hamster', furs: ['honey', 'peach', 'cream', 'cloud', 'rose'] },
    bear: { label: 'bear cub', furs: ['cocoa', 'honey', 'cream', 'rose', 'sky'] },
    duckling: { label: 'duckling', furs: ['butter', 'cream', 'mint', 'sky'] },
    frog: { label: 'frog', furs: ['mint', 'leaf', 'sky', 'lavender', 'rose'] },
    lamb: { label: 'lamb', furs: ['cream', 'cloud', 'rose', 'lavender', 'sky'] },
  };
  const FURS = {
    cream: { label: 'cream', c: '#f7eedf' },
    peach: { label: 'peach', c: '#f8d3bd' },
    rose: { label: 'rose pink', c: '#f6c9d6' },
    cloud: { label: 'cloud grey', c: '#dedce6' },
    cocoa: { label: 'cocoa', c: '#c99d80' },
    lavender: { label: 'lavender', c: '#ddd2f1' },
    mint: { label: 'mint', c: '#c9e8d2' },
    leaf: { label: 'leafy green', c: '#a9d49a' },
    honey: { label: 'honey', c: '#f1cf8a' },
    butter: { label: 'buttercup', c: '#f8e08a' },
    sky: { label: 'sky blue', c: '#cfe1f4' },
  };
  const ACCS = {
    none: 'no hat, just vibes',
    beret: 'a blue beret',
    bow: 'a pink bow',
    flowers: 'a flower crown',
    strawberry: 'a strawberry hat',
    scarf: 'a cozy scarf',
    star: 'a star clip',
    crown: 'a tiny crown',
  };

  const TITLES = ['', '', '', '', 'Sir', 'Lady', 'Little', 'Captain', 'Princess', 'Professor', 'Baby', 'Duke', 'Auntie', 'Chef', 'Lord', 'Tiny'];
  const FIRSTS = ['Mochi', 'Boba', 'Tofu', 'Biscuit', 'Peaches', 'Sesame', 'Dumpling', 'Pudding', 'Marshmallow', 'Sprout', 'Clover', 'Button', 'Pebble',
    'Waffle', 'Noodle', 'Mango', 'Kiwi', 'Plum', 'Cocoa', 'Taro', 'Lychee', 'Pumpkin', 'Bao', 'Muffin', 'Pickle', 'Jellybean', 'Nori', 'Custard',
    'Cinnamon', 'Honey', 'Bubbles', 'Toffee', 'Pancake', 'Maple', 'Coconut', 'Daisy', 'Tapioca', 'Butter', 'Peanut', 'Sushi', 'Mallow', 'Churro'];
  const LASTS = ['Puffington', 'Snugglebun', 'Fluffbottom', 'Sprinkles', 'McNibble', 'Pawsley', 'Wigglesworth', 'Beanie', 'Cuddlecakes', 'Toes',
    'Snoot', 'Whiskerton', 'Pipsqueak', 'Sweetpea', 'Featherfoot', 'Fuzzle', 'Moonbeam', 'Starbutton', 'Picklepaw', 'Teacup', 'Velvet',
    'Dumplington', 'Doodle', 'Pocket', 'Pompom', 'Cloudberry', 'Hiccup', 'Sundae', 'Bubblegum', 'Nibbles', 'Snickerdoodle', 'Pillowfeet'];
  const TRAITS = [
    'Naps in every sunbeam',
    'Collects shiny buttons',
    'Hums while eating snacks',
    'Gives the best hugs',
    'Thinks every box is a castle',
    'Sneezes when happy',
    'Borrows one sock a day',
    'Brave about everything except thunder',
    'Waves at the moon every night',
    'Wants to be a pastry chef',
    'Keeps a tiny diary of good days',
    'Wiggles when you say their name',
    'Snores very, very softly',
    'Always shares the last cookie',
    'Has a favourite cloud',
    'Dances when the kettle sings',
    'Tells the best bedtime stories',
    'Is secretly very good at chess',
  ];

  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const fullName = (n) => [n.title, n.first, n.last].filter(Boolean).join(' ');
  const furLabel = (p) => FURS[p.fur]?.label || p.fur;
  const describe = (p) => `${p.sparkly ? 'sparkly ' : ''}${furLabel(p)} ${SPECIES[p.species].label}`;

  function randomName() {
    return { title: pick(TITLES), first: pick(FIRSTS), last: pick(LASTS) };
  }
  function randomPet() {
    const species = pick(Object.keys(SPECIES));
    return {
      species,
      fur: pick(SPECIES[species].furs),
      acc: pick(Object.keys(ACCS)),
      trait: pick(TRAITS),
      sparkly: Math.random() < 0.06,
    };
  }

  // ---------- Storage ----------
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.pets)) return s;
    } catch { /* new store */ }
    return { pets: [], rewardDay: '' };
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
  }

  // ---------- Share codes ----------
  const b64 = {
    enc: (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))),
  };
  const petCode = (p) => b64.enc(JSON.stringify({ s: p.species, f: p.fur, a: p.acc, n: p.name, t: p.trait, x: p.sparkly ? 1 : 0, b: p.born }));
  function readPet(code) {
    try {
      const o = JSON.parse(b64.dec(code));
      if (!SPECIES[o.s] || !FURS[o.f] || !ACCS[o.a]) return null;
      const clip = (v, n) => String(v || '').slice(0, n);
      return { species: o.s, fur: o.f, acc: o.a, name: clip(o.n, 60), trait: clip(o.t, 80), sparkly: !!o.x, born: Number(o.b) || Date.now() };
    } catch { return null; }
  }

  // ---------- Drawing helpers ----------
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
    return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function star(ctx, cx, cy, r, fill, inner = 0.45) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * inner : r;
      ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function sparkle(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function tri(ctx, pts, fill) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // Draw a pet centred at (0,0) in a ~240 x 240 unit box. o: { t (seconds), blink (0..1), wag }
  function drawPetAt(ctx, p, o = {}) {
    const t = o.t || 0;
    const fur = FURS[p.fur]?.c || '#f7eedf';
    const dark = shade(fur, -0.16);
    const light = shade(fur, 0.5);
    const pink = '#f4b6c9';
    const sp = p.species;
    const HEAD_Y = -26;

    if (p.sparkly) {
      const g = ctx.createRadialGradient(0, -10, 20, 0, -10, 150);
      g.addColorStop(0, 'rgba(255,226,140,0.55)');
      g.addColorStop(1, 'rgba(255,226,140,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-160, -170, 320, 320);
    }

    // shadow
    ellipse(ctx, 0, 100, 70, 10, 'rgba(60,40,70,0.08)');

    // tails (behind the body)
    const wag = Math.sin(t * 6) * 0.25;
    if (sp === 'kitten') {
      ctx.save(); ctx.translate(44, 70); ctx.rotate(wag * 0.6);
      ctx.strokeStyle = dark; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(40, -6, 46, -44, 24, -56); ctx.stroke();
      ctx.restore();
    } else if (sp === 'puppy') {
      ctx.save(); ctx.translate(46, 62); ctx.rotate(-0.6 + wag * 1.6);
      ellipse(ctx, 18, 0, 20, 9, dark);
      ctx.restore();
    } else if (sp === 'bunny' || sp === 'lamb' || sp === 'bear') {
      ellipse(ctx, 50, 78, 15, 14, light);
    } else if (sp === 'duckling') {
      tri(ctx, [[40, 60], [70, 50], [52, 80]], dark);
    }

    // ears behind the head
    if (sp === 'bunny') {
      const flop = Math.sin(t * 1.6) * 0.05;
      ellipse(ctx, -26, HEAD_Y - 78, 16, 44, fur, -0.16 + flop); ellipse(ctx, -26, HEAD_Y - 74, 8, 32, pink, -0.16 + flop);
      ellipse(ctx, 26, HEAD_Y - 78, 16, 44, fur, 0.16 - flop); ellipse(ctx, 26, HEAD_Y - 74, 8, 32, pink, 0.16 - flop);
    } else if (sp === 'kitten') {
      tri(ctx, [[-56, HEAD_Y - 20], [-44, HEAD_Y - 78], [-12, HEAD_Y - 46]], fur);
      tri(ctx, [[-46, HEAD_Y - 30], [-40, HEAD_Y - 64], [-22, HEAD_Y - 44]], pink);
      tri(ctx, [[56, HEAD_Y - 20], [44, HEAD_Y - 78], [12, HEAD_Y - 46]], fur);
      tri(ctx, [[46, HEAD_Y - 30], [40, HEAD_Y - 64], [22, HEAD_Y - 44]], pink);
    } else if (sp === 'hamster' || sp === 'bear') {
      const r = sp === 'bear' ? 20 : 15;
      ellipse(ctx, -42, HEAD_Y - 42, r, r, fur); ellipse(ctx, -42, HEAD_Y - 42, r * 0.55, r * 0.55, sp === 'bear' ? dark : pink);
      ellipse(ctx, 42, HEAD_Y - 42, r, r, fur); ellipse(ctx, 42, HEAD_Y - 42, r * 0.55, r * 0.55, sp === 'bear' ? dark : pink);
    } else if (sp === 'frog') {
      ellipse(ctx, -30, HEAD_Y - 44, 24, 22, fur); ellipse(ctx, 30, HEAD_Y - 44, 24, 22, fur);
    } else if (sp === 'lamb') {
      ellipse(ctx, -66, HEAD_Y + 4, 20, 9, dark, 0.3); ellipse(ctx, 66, HEAD_Y + 4, 20, 9, dark, -0.3);
    }

    // body
    ellipse(ctx, 0, 52, 56, 48, fur);
    ellipse(ctx, 0, 60, 34, 32, light);
    // feet
    ellipse(ctx, -26, 96, 18, 9, sp === 'duckling' ? '#f2a65a' : dark);
    ellipse(ctx, 26, 96, 18, 9, sp === 'duckling' ? '#f2a65a' : dark);
    // little arms / wings
    if (sp === 'duckling') {
      ellipse(ctx, -50, 50, 12, 22, dark, 0.4); ellipse(ctx, 50, 50, 12, 22, dark, -0.4);
    } else {
      ellipse(ctx, -34, 56, 11, 14, fur, 0.3); ellipse(ctx, 34, 56, 11, 14, fur, -0.3);
    }

    // head
    if (sp === 'lamb') {
      // fluffy wool around the face
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ellipse(ctx, Math.cos(a) * 54, HEAD_Y + Math.sin(a) * 46, 22, 22, shade(fur, 0.35));
      }
      ellipse(ctx, 0, HEAD_Y + 6, 48, 42, fur);
    } else {
      ellipse(ctx, 0, HEAD_Y, 66, 56, fur);
    }
    if (sp === 'hamster') {
      ellipse(ctx, -40, HEAD_Y + 20, 26, 22, light); ellipse(ctx, 40, HEAD_Y + 20, 26, 22, light);
    }
    if (sp === 'puppy') {
      ellipse(ctx, -60, HEAD_Y + 4, 18, 36, dark, 0.25 + Math.sin(t * 2) * 0.05);
      ellipse(ctx, 60, HEAD_Y + 4, 18, 36, dark, -0.25 - Math.sin(t * 2) * 0.05);
    }
    if (sp === 'duckling') {
      tri(ctx, [[-6, HEAD_Y - 54], [-2, HEAD_Y - 76], [4, HEAD_Y - 54]], dark);
      tri(ctx, [[0, HEAD_Y - 54], [12, HEAD_Y - 72], [12, HEAD_Y - 52]], dark);
    }

    // face
    const blink = o.blink || 0;
    const eyeY = sp === 'frog' ? HEAD_Y - 44 : HEAD_Y - 2;
    const eyeX = sp === 'frog' ? 30 : 22;
    if (sp === 'frog') { ellipse(ctx, -eyeX, eyeY, 14, 14, '#fff'); ellipse(ctx, eyeX, eyeY, 14, 14, '#fff'); }
    const ery = 8 * (1 - blink * 0.9);
    ellipse(ctx, -eyeX, eyeY, 7, ery, '#2e2438'); ellipse(ctx, eyeX, eyeY, 7, ery, '#2e2438');
    if (blink < 0.5) {
      ellipse(ctx, -eyeX + 2, eyeY - 3, 2.4, 2.8, '#fff'); ellipse(ctx, eyeX + 2, eyeY - 3, 2.4, 2.8, '#fff');
    }
    ellipse(ctx, -40, HEAD_Y + 14, 11, 6, 'rgba(244,150,180,0.55)');
    ellipse(ctx, 40, HEAD_Y + 14, 11, 6, 'rgba(244,150,180,0.55)');
    ctx.strokeStyle = '#2e2438';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    if (sp === 'duckling') {
      ellipse(ctx, 0, HEAD_Y + 14, 16, 8, '#f2a65a');
      ctx.beginPath(); ctx.moveTo(-12, HEAD_Y + 14); ctx.lineTo(12, HEAD_Y + 14); ctx.strokeStyle = 'rgba(160,80,30,0.5)'; ctx.stroke();
    } else if (sp === 'frog') {
      ctx.beginPath(); ctx.arc(0, HEAD_Y + 4, 22, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    } else {
      if (sp === 'puppy' || sp === 'bear') ellipse(ctx, 0, HEAD_Y + 12, 20, 14, light);
      ellipse(ctx, 0, HEAD_Y + 9, sp === 'puppy' || sp === 'bear' ? 6 : 4, sp === 'puppy' || sp === 'bear' ? 4.5 : 3, sp === 'puppy' || sp === 'bear' ? '#2e2438' : '#c2386f');
      ctx.beginPath();
      ctx.arc(-5, HEAD_Y + 15, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.arc(5, HEAD_Y + 15, 5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      if (sp === 'kitten') {
        ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(46,36,56,0.45)';
        [[-1, 1], [1, 1]].forEach(([s]) => {
          ctx.beginPath(); ctx.moveTo(s * 30, HEAD_Y + 12); ctx.lineTo(s * 58, HEAD_Y + 6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(s * 30, HEAD_Y + 18); ctx.lineTo(s * 58, HEAD_Y + 20); ctx.stroke();
        });
      }
    }

    // accessory
    const top = sp === 'frog' ? HEAD_Y - 52 : HEAD_Y - 50;
    switch (p.acc) {
      case 'beret':
        ellipse(ctx, 10, top + 2, 44, 15, '#6f9fd8', 0.12);
        ellipse(ctx, 14, top - 12, 5, 5, '#6f9fd8');
        break;
      case 'bow': {
        const x = 34; const y = top + 8;
        tri(ctx, [[x, y], [x - 24, y - 14], [x - 24, y + 14]], '#f07fa6');
        tri(ctx, [[x, y], [x + 24, y - 14], [x + 24, y + 14]], '#f07fa6');
        ellipse(ctx, x, y, 7, 7, '#e0507f');
        break;
      }
      case 'flowers':
        [-44, -22, 0, 22, 44].forEach((x, i) => {
          const y = top + 10 + Math.abs(x) * 0.25;
          const c = ['#ffffff', '#f6a8c3', '#ffe08a', '#f6a8c3', '#ffffff'][i];
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            ellipse(ctx, x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5.5, 5.5, c);
          }
          ellipse(ctx, x, y, 4, 4, '#f2b636');
        });
        break;
      case 'strawberry': {
        const y = top - 4;
        ctx.beginPath();
        ctx.moveTo(-36, y + 14);
        ctx.bezierCurveTo(-36, y - 40, 36, y - 40, 36, y + 14);
        ctx.closePath();
        ctx.fillStyle = '#e0406e'; ctx.fill();
        [[-18, y - 2], [0, y - 12], [18, y - 2], [-8, y + 6], [10, y + 6]].forEach(([x, yy]) => ellipse(ctx, x, yy, 2, 3, '#ffd9e3'));
        tri(ctx, [[0, y - 26], [-16, y - 36], [-4, y - 30], [0, y - 44], [4, y - 30], [16, y - 36]], '#7fae74');
        break;
      }
      case 'scarf':
        ctx.beginPath(); ctx.roundRect(-46, 14, 92, 18, 9); ctx.fillStyle = '#c2386f'; ctx.fill();
        ctx.beginPath(); ctx.roundRect(18, 22, 18, 40, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        [-30, -10, 10, 30].forEach((x) => { ctx.fillRect(x, 14, 5, 18); });
        break;
      case 'star':
        star(ctx, -36, top + 12, 14, '#ffd76e');
        break;
      case 'crown':
        tri(ctx, [[-26, top + 8], [-26, top - 18], [-13, top - 4], [0, top - 24], [13, top - 4], [26, top - 18], [26, top + 8]], '#f2c14e');
        ellipse(ctx, 0, top - 4, 4, 4, '#e0406e');
        break;
      default:
        break;
    }

    if (p.sparkly) {
      [[-90, -90, 12], [92, -60, 9], [-84, 40, 8], [96, 60, 11]].forEach(([x, y, r], i) => {
        const s = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.7);
        sparkle(ctx, x, y, r * s, '#f2b636');
      });
    }
  }

  // Draw into any canvas: the pet fills it
  function drawPet(canvas, p, t = 0) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const s = canvas.width / 300;
    ctx.setTransform(s, 0, 0, s, canvas.width / 2, canvas.height * 0.56);
    drawPetAt(ctx, p, { t });
  }

  function drawEgg(ctx, wobble, crack, fur) {
    ctx.save();
    ctx.rotate(wobble);
    ellipse(ctx, 0, 100, 60, 10, 'rgba(60,40,70,0.08)');
    ctx.beginPath();
    ctx.moveTo(0, -80);
    ctx.bezierCurveTo(62, -80, 74, 40, 64, 64);
    ctx.bezierCurveTo(52, 100, -52, 100, -64, 64);
    ctx.bezierCurveTo(-74, 40, -62, -80, 0, -80);
    ctx.fillStyle = '#fff8f1'; ctx.fill();
    ctx.save(); ctx.clip();
    [[-30, -30, 14], [26, -46, 10], [34, 20, 16], [-24, 40, 12], [0, 0, 8]].forEach(([x, y, r]) => ellipse(ctx, x, y, r, r * 0.85, fur));
    ellipse(ctx, -22, -40, 10, 24, 'rgba(255,255,255,0.7)', -0.4);
    ctx.restore();
    if (crack > 0) {
      ctx.strokeStyle = '#8a6f7c'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      const pts = [[-62, 4], [-40, -10], [-24, 10], [-6, -14], [12, 8], [30, -12], [48, 6], [64, -4]];
      const n = Math.max(2, Math.ceil(pts.length * Math.min(1, crack)));
      ctx.beginPath();
      pts.slice(0, n).forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackdrop(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, SIZE);
    g.addColorStop(0, '#f8e3ea');
    g.addColorStop(1, '#fbf3ec');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
    // soft polka dots
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let y = 30; y < SIZE; y += 60) {
      for (let x = (y / 60) % 2 ? 60 : 30; x < SIZE; x += 60) {
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // cushion
    ellipse(ctx, SIZE / 2, 470, 190, 46, '#e9b7c9');
    ellipse(ctx, SIZE / 2, 458, 176, 36, '#f4cad8');
    // floating hearts
    [[90, 120, 0], [510, 180, 1.4], [120, 330, 2.8], [480, 380, 4.1]].forEach(([x, y, ph]) => {
      const yy = y + Math.sin(t * 1.2 + ph) * 8;
      ctx.fillStyle = 'rgba(194,56,111,0.16)';
      ctx.beginPath();
      ctx.moveTo(x, yy + 10);
      ctx.bezierCurveTo(x - 16, yy, x - 10, yy - 14, x, yy - 5);
      ctx.bezierCurveTo(x + 10, yy - 14, x + 16, yy, x, yy + 10);
      ctx.fill();
    });
  }

  function drawRibbon(ctx, text) {
    ctx.font = '500 30px "Playfair Display", Georgia, serif';
    const w = Math.min(SIZE - 60, ctx.measureText(text).width + 64);
    const x = (SIZE - w) / 2;
    const y = 520;
    ctx.fillStyle = '#c2386f';
    tri(ctx, [[x + 10, y + 6], [x - 22, y + 6], [x - 8, y + 24], [x - 22, y + 42], [x + 10, y + 42]], '#a82d5e');
    tri(ctx, [[x + w - 10, y + 6], [x + w + 22, y + 6], [x + w + 8, y + 24], [x + w + 22, y + 42], [x + w - 10, y + 42]], '#a82d5e');
    ctx.beginPath(); ctx.roundRect(x, y, w, 48, 10); ctx.fillStyle = '#c2386f'; ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, SIZE / 2, y + 25, w - 32);
  }

  // A 1080 x 1350 card to save and share
  function drawCard(canvas, p) {
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const g = ctx.createLinearGradient(0, 0, 0, 1350);
    g.addColorStop(0, '#f8e3ea');
    g.addColorStop(1, '#fbf3ec');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 1350);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let y = 40; y < 1350; y += 80) {
      for (let x = (y / 80) % 2 ? 80 : 40; x < W; x += 80) { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.beginPath(); ctx.roundRect(60, 60, W - 120, 1230, 48); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#6f6884';
    ctx.font = '500 32px Montserrat, system-ui, sans-serif';
    ctx.fillText('Meet my new pet', W / 2, 170);

    ellipse(ctx, W / 2, 735, 280, 56, '#f4cad8');
    ctx.save();
    ctx.translate(W / 2, 520);
    ctx.scale(2.3, 2.3);
    drawPetAt(ctx, p, { t: 0.4 });
    ctx.restore();

    ctx.fillStyle = '#221d33';
    let size = 76;
    ctx.font = `500 ${size}px "Playfair Display", Georgia, serif`;
    while (ctx.measureText(p.name).width > W - 220 && size > 40) { size -= 4; ctx.font = `500 ${size}px "Playfair Display", Georgia, serif`; }
    ctx.fillText(p.name, W / 2, 890);
    ctx.fillStyle = '#c2386f';
    ctx.font = 'italic 500 40px "Playfair Display", Georgia, serif';
    ctx.fillText(`a ${describe(p)}`, W / 2, 960);
    ctx.fillStyle = '#59526b';
    ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    ctx.fillText(p.trait, W / 2, 1040, W - 200);
    ctx.fillStyle = '#6f6884';
    ctx.font = '500 28px Montserrat, system-ui, sans-serif';
    const d = new Date(p.born || Date.now());
    ctx.fillText(`Adopted ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}`, W / 2, 1110);
    ctx.font = 'italic 500 36px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#221d33';
    ctx.fillText('pnw studio ♡', W / 2, 1220);
  }

  // ---------- Styles (kept with the game so styles.css stays untouched) ----------
  const CSS = `
    .pn-reels { display: grid; grid-template-columns: 0.8fr 1fr 1.2fr; gap: 6px; }
    .pn-reel { position: relative; height: 52px; overflow: hidden; display: grid; place-items: center; padding: 0 4px;
      border-radius: 12px; background: var(--raised); font-family: var(--serif); font-size: 17px; line-height: 1.1; text-align: center; color: var(--text); }
    .pn-reel span { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pn-reel.spinning span { animation: pn-roll 90ms linear infinite; filter: blur(0.6px); color: var(--text-2); }
    .pn-reel.landed { animation: pn-land 320ms var(--ease); box-shadow: inset 0 0 0 2px var(--accent); }
    .pn-reel.empty span { color: var(--text-3); font-family: var(--sans); font-size: 13px; }
    @keyframes pn-roll { from { transform: translateY(-40%); } to { transform: translateY(40%); } }
    @keyframes pn-land { 0% { transform: scale(0.96); } 60% { transform: scale(1.04); } 100% { transform: scale(1); } }
    .pn-info { display: flex; flex-direction: column; gap: 8px; }
    .pn-info[hidden] { display: none; }
    .pn-trait { font-family: var(--serif); font-style: italic; font-size: 18px; line-height: 1.35; color: var(--accent); }
    @media (max-width: 400px) { .pn-reel { font-size: 15px; } }
    .pn-family { display: flex; flex-wrap: wrap; gap: 6px; }
    .pn-family canvas { width: 48px; height: 48px; border-radius: 12px; background: #fbf3ec; border: 1px solid var(--line); }
    .pn-card { display: block; width: 100%; aspect-ratio: 4 / 5; border-radius: 20px; border: 1px solid var(--line); }
    .pn-stage { max-width: min(480px, calc((100vh - 260px) * 0.8)); }
    @media (prefers-reduced-motion: reduce) { .pn-reel.spinning span { animation: none; } .pn-reel.landed { animation: none; } }
  `;
  function injectCss() {
    if (document.getElementById('pn-css')) return;
    const s = document.createElement('style');
    s.id = 'pn-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';

  // ---------- Game ----------
  function mount(root, { backHref, backLabel }) {
    injectCss();
    const wallet = window.WALLET;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sharedCode = location.hash.split('/')[3];
    const shared = sharedCode ? readPet(sharedCode) : null;

    const head = (steps) => `
      <div class="game-head">
        <a class="back-link" href="${backHref}">${ARROW_LEFT}${backLabel}</a>
        <h1>Pet name generator</h1>
        ${steps ? `<ol class="steps" aria-label="Steps">
          <li data-step="ready">Spin</li>
          <li data-step="named">Meet your pet</li>
          <li data-step="adopted">Adopt</li>
        </ol>` : ''}
      </div>`;

    function family() {
      const pets = load().pets;
      if (!pets.length) return '';
      return `
        <div class="tool-group">
          <span class="tool-label">Living in your studio (${pets.length})</span>
          <div class="pn-family">${pets.slice(0, 12).map((pt, i) => `<canvas data-fam="${i}" width="96" height="96" title="${esc(pt.name)}" aria-label="${esc(pt.name)}"></canvas>`).join('')}</div>
        </div>`;
    }
    function drawFamily() {
      const pets = load().pets;
      root.querySelectorAll('canvas[data-fam]').forEach((c) => drawPet(c, pets[Number(c.dataset.fam)]));
    }

    // ----- A friend's shared pet -----
    if (shared) {
      root.innerHTML = `
        <section class="game">
          ${head(false)}
          <div class="game-body">
            <div class="stage pn-stage"><canvas class="pn-card" aria-label="${esc(shared.name)}, a ${esc(describe(shared))}"></canvas></div>
            <div class="panel">
              <span class="tool-label">A friend adopted</span>
              <p class="fortune-text">${esc(shared.name)}</p>
              <p class="pn-trait">${esc(shared.trait)}</p>
              <p class="panel-text">A ${esc(describe(shared))} with ${esc(ACCS[shared.acc])}. Spin the reels to find a pet of your own.</p>
              <a class="btn btn-primary btn-block" href="#/play/petname">Find your own pet</a>
            </div>
          </div>
        </section>`;
      const card = root.querySelector('.pn-card');
      drawCard(card, shared);
      document.fonts?.ready.then(() => { if (card.isConnected) drawCard(card, shared); });
      return;
    }

    root.innerHTML = `
      <section class="game">
        ${head(true)}
        <div class="game-body">
          <div class="stage">
            <div class="oven" data-phase="ready">
              <canvas width="${SIZE * SCALE}" height="${SIZE * SCALE}" aria-label="Your pet" data-stage></canvas>
            </div>
            <p class="stage-hint" aria-live="polite">Tap the egg or press Spin</p>
          </div>

          <div class="panel">
            <div class="tool-group">
              <span class="tool-label">Name</span>
              <div class="pn-reels" aria-live="polite">
                <div class="pn-reel empty" data-reel="title"><span>Title</span></div>
                <div class="pn-reel empty" data-reel="first"><span>Name</span></div>
                <div class="pn-reel empty" data-reel="last"><span>Family</span></div>
              </div>
            </div>

            <div class="pn-info" data-panel="ready">
              <p class="panel-text">Spin the reels for a name. The egg hatches into a little pet that's only yours: a bunny, kitten, puppy, frog, maybe a sparkly one.</p>
              <p class="panel-text muted" data-reward></p>
            </div>

            <div class="pn-info" data-panel="named" hidden>
              <p class="fortune-text" data-name></p>
              <p class="pn-trait" data-trait></p>
              <p class="panel-text" data-about></p>
            </div>

            <div class="pn-info" data-panel="adopted" hidden>
              <span class="tool-label">Moved into your studio</span>
              <p class="fortune-text" data-name2></p>
              <p class="panel-text" data-earned></p>
            </div>

            <div class="tool-group" data-actions></div>
            <div data-family>${family()}</div>
          </div>
        </div>
      </section>`;

    const $ = (sel) => root.querySelector(sel);
    const canvas = $('[data-stage]');
    const ctx = canvas.getContext('2d');
    const oven = $('.oven');
    const hint = $('.stage-hint');
    const reels = { title: $('[data-reel="title"]'), first: $('[data-reel="first"]'), last: $('[data-reel="last"]') };

    let phase = 'ready';
    let pet = null; // { species, fur, acc, trait, sparkly }
    let name = null; // { title, first, last }
    let anim = { egg: 0, wobble: 0, crack: 0, hatch: -1, pop: 0 };
    let clock = 0;
    let blinkAt = 2;
    let raf = 0;
    let last = performance.now();
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(() => { if (canvas.isConnected) fn(); }, reduced ? Math.min(ms, 150) : ms));
    let eggFur = '#f6c9d6';

    function setPhase(p) {
      phase = p;
      oven.dataset.phase = p;
      root.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== p; });
      const order = ['ready', 'named', 'adopted'];
      root.querySelectorAll('.steps li').forEach((li) => {
        const i = order.indexOf(li.dataset.step);
        li.classList.toggle('active', i === order.indexOf(p));
        li.classList.toggle('done', i < order.indexOf(p));
      });
      actions();
    }

    function actions(busy = false) {
      const box = $('[data-actions]');
      if (phase === 'ready') {
        box.innerHTML = `<button class="btn btn-primary btn-block" data-act="spin" ${busy ? 'disabled' : ''}>${busy ? 'Spinning…' : 'Spin'}</button>`;
      } else if (phase === 'named') {
        box.innerHTML = `
          <button class="btn btn-primary btn-block" data-act="adopt" ${busy ? 'disabled' : ''}>Adopt ${esc(name.first)}</button>
          <div class="tool-row">
            <button class="btn btn-secondary btn-sm" data-act="rename" ${busy ? 'disabled' : ''}>New name</button>
            <button class="btn btn-secondary btn-sm" data-act="another" ${busy ? 'disabled' : ''}>New pet</button>
          </div>`;
      } else {
        box.innerHTML = `
          <button class="btn btn-primary btn-block" data-act="save">Save card</button>
          <button class="btn btn-secondary btn-block" data-act="copy">Copy link to share</button>
          <button class="btn btn-secondary btn-block" data-act="again">Find another pet</button>
          <a class="btn btn-secondary btn-block" href="#/mystudio">Back to my studio</a>`;
      }
      box.querySelector('[data-act="spin"]')?.addEventListener('click', () => spin(true));
      box.querySelector('[data-act="rename"]')?.addEventListener('click', () => spin(false));
      box.querySelector('[data-act="another"]')?.addEventListener('click', () => { phase = 'ready'; spin(true); });
      box.querySelector('[data-act="adopt"]')?.addEventListener('click', adopt);
      box.querySelector('[data-act="again"]')?.addEventListener('click', () => { reset(); spin(true); });
      box.querySelector('[data-act="save"]')?.addEventListener('click', saveCard);
      box.querySelector('[data-act="copy"]')?.addEventListener('click', copyLink);
    }

    function rewardNote() {
      const s = load();
      $('[data-reward]').innerHTML = wallet && s.rewardDay !== today()
        ? `${wallet.ICON} Your first pet today earns ${REWARD} berries`
        : '';
    }

    function reset() {
      pet = null;
      name = null;
      anim = { egg: 0, wobble: 0, crack: 0, hatch: -1, pop: 0 };
      eggFur = pick(['#f6c9d6', '#cfe1f4', '#c9e8d2', '#ddd2f1', '#f8e08a']);
      Object.values(reels).forEach((r) => { r.className = 'pn-reel empty'; });
      reels.title.firstElementChild.textContent = 'Title';
      reels.first.firstElementChild.textContent = 'Name';
      reels.last.firstElementChild.textContent = 'Family';
      hint.textContent = 'Tap the egg or press Spin';
      setPhase('ready');
      rewardNote();
    }

    // Spin the reels. withPet: also hatch a new pet from a new egg.
    function spin(withPet) {
      const next = randomName();
      const lists = { title: TITLES, first: FIRSTS, last: LASTS };
      if (withPet) {
        reset();
        pet = randomPet();
      }
      actions(true);
      hint.textContent = withPet ? 'The egg is wobbling…' : 'Thinking of a new name…';
      const tick = setInterval(() => {
        Object.entries(reels).forEach(([k, r]) => {
          if (!r.classList.contains('spinning')) return;
          r.firstElementChild.textContent = pick(lists[k].filter(Boolean));
        });
      }, 70);
      timers.push(tick);
      Object.values(reels).forEach((r) => { r.className = 'pn-reel spinning'; });
      if (withPet) anim.egg = 1;

      const land = (k, ms) => later(() => {
        const r = reels[k];
        r.className = `pn-reel landed${next[k] ? '' : ' empty'}`;
        r.firstElementChild.textContent = next[k] || 'no title';
      }, ms);
      land('title', 800);
      land('first', 1200);
      land('last', 1600);
      later(() => {
        clearInterval(tick);
        name = next;
        if (withPet) { anim.hatch = 0; anim.egg = 0; }
        meet();
      }, 1750);
    }

    function meet() {
      const n = fullName(name);
      $('[data-name]').textContent = n;
      $('[data-trait]').textContent = pet.trait;
      $('[data-about]').textContent = `A ${describe(pet)} wearing ${ACCS[pet.acc]}.`;
      hint.textContent = pet.sparkly ? 'A sparkly one! Only a few eggs hold these' : `Say hi to ${name.first}`;
      setPhase('named');
    }

    function adopt() {
      const s = load();
      const p = { id: Date.now().toString(36), ...pet, name: fullName(name), born: Date.now() };
      s.pets.unshift(p);
      s.pets.length = Math.min(s.pets.length, MAX_PETS);
      let earned = 0;
      if (wallet && s.rewardDay !== today()) {
        s.rewardDay = today();
        earned = wallet.earn(REWARD, `Adopted ${p.name}`);
      }
      save(s);
      pet = p;
      anim.pop = 1;
      $('[data-name2]').textContent = p.name;
      $('[data-earned]').innerHTML = earned
        ? `${wallet.ICON} +${earned} berries for your wallet`
        : `${esc(name.first)} will wait for you in your studio.`;
      hint.textContent = `${name.first} moved in`;
      setPhase('adopted');
      $('[data-family]').innerHTML = family();
      drawFamily();
    }

    async function saveCard(e) {
      const btn = e.currentTarget;
      const card = document.createElement('canvas');
      await document.fonts?.ready;
      drawCard(card, pet);
      const blob = await new Promise((res) => card.toBlob(res, 'image/png'));
      const file = new File([blob], `${pet.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ files: [file], title: `Meet ${pet.name}` }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      btn.textContent = 'Saved';
      setTimeout(() => { if (btn.isConnected) btn.textContent = 'Save card'; }, 1600);
    }

    async function copyLink(e) {
      const btn = e.currentTarget;
      const link = `${location.origin}${location.pathname}#/play/petname/${petCode(pet)}`;
      try { await navigator.clipboard.writeText(link); btn.textContent = 'Link copied'; } catch { btn.textContent = link; }
      setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy link to share'; }, 1600);
    }

    // ----- Render loop -----
    function render(dt) {
      clock += dt;
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawBackdrop(ctx, clock);
      ctx.save();
      ctx.translate(SIZE / 2, 330);

      if (anim.hatch < 0 || !pet) {
        // the egg: a gentle rock while waiting, a harder wobble and cracks while spinning
        if (anim.egg) anim.crack = Math.min(1, anim.crack + dt * 0.6);
        const amp = anim.egg ? 0.12 + anim.crack * 0.1 : 0.04;
        const speed = anim.egg ? 14 : 2;
        ctx.scale(1.25, 1.25);
        drawEgg(ctx, reduced ? 0 : Math.sin(clock * speed) * amp, anim.crack, eggFur);
      } else {
        anim.hatch = Math.min(1, anim.hatch + dt * 2.2);
        const h = anim.hatch;
        // shell halves flying apart
        if (h < 1) {
          ctx.save();
          ctx.globalAlpha = 1 - h;
          ctx.save(); ctx.translate(-h * 120, -h * 60); ctx.rotate(-h * 1.2); ctx.scale(1.25, 1.25);
          ctx.beginPath(); ctx.rect(-80, -90, 160, 90); ctx.clip(); drawEgg(ctx, 0, 1, eggFur); ctx.restore();
          ctx.save(); ctx.translate(h * 120, h * 40); ctx.rotate(h * 1.2); ctx.scale(1.25, 1.25);
          ctx.beginPath(); ctx.rect(-80, 0, 160, 110); ctx.clip(); drawEgg(ctx, 0, 1, eggFur); ctx.restore();
          ctx.restore();
        }
        // pet pops in with a little bounce
        const bounce = reduced ? 1 : 1 + Math.sin(h * Math.PI) * 0.12;
        const hop = anim.pop > 0 && !reduced ? Math.abs(Math.sin(anim.pop * Math.PI * 2)) * 30 : 0;
        anim.pop = Math.max(0, anim.pop - dt * 0.9);
        const breathe = reduced ? 1 : 1 + Math.sin(clock * 2.4) * 0.012;
        ctx.translate(0, -hop);
        ctx.scale(1.3 * h * bounce, 1.3 * h * bounce * breathe);
        // blink every few seconds
        blinkAt -= dt;
        let blink = 0;
        if (blinkAt < 0) { blink = 1; if (blinkAt < -0.14) blinkAt = 2 + Math.random() * 3; }
        drawPetAt(ctx, pet, { t: reduced ? 0 : clock, blink });
        // hearts when adopted
        if (phase === 'adopted') {
          ctx.globalAlpha = 0.85;
          [[-80, -140, 0], [70, -150, 1.2], [0, -170, 2.4]].forEach(([x, y, ph]) => {
            const yy = y - ((clock * 30 + ph * 20) % 40);
            ctx.fillStyle = '#e0507f';
            ctx.beginPath();
            ctx.moveTo(x, yy + 10);
            ctx.bezierCurveTo(x - 16, yy, x - 10, yy - 14, x, yy - 5);
            ctx.bezierCurveTo(x + 10, yy - 14, x + 16, yy, x, yy + 10);
            ctx.fill();
          });
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
      if (name && phase !== 'ready') drawRibbon(ctx, fullName(name));
    }

    function loop(now) {
      if (!canvas.isConnected) return cleanup();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      render(dt);
      raf = requestAnimationFrame(loop);
    }
    function cleanup() {
      cancelAnimationFrame(raf);
      timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
    }

    // Tap the egg to spin too
    canvas.addEventListener('click', () => { if (phase === 'ready' && !anim.egg) spin(true); });

    reset();
    drawFamily();
    raf = requestAnimationFrame(loop);
  }

  window.PETS = {
    list: () => load().pets.slice(),
    draw: drawPet,
    SPECIES,
  };
  window.GAMES = Object.assign(window.GAMES || {}, {
    petname: { title: 'Pet name generator', back: { href: '#/mystudio', label: 'My studio' }, mount },
  });
})();
