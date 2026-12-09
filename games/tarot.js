// Tarot bunny draw (#/play/tarot): pick three face-down cards for love, work and luck,
// flip them, read your little fortune, then save a result card or share a link.
// A shared reading opens at #/play/tarot/<love>-<work>-<luck> (card numbers 1 to 12).
// Twelve original bunny cards, all drawn on canvas below. Edit CARDS to change the words.
// The first reading each day gives a few berries (economy.js).

(() => {
  const REWARD = 8;
  const DAY_KEY = 'pnw.tarot.day';
  const POS = [
    { id: 'love', label: 'Love', ask: 'Pick a card for love' },
    { id: 'work', label: 'Work', ask: 'Now a card for work' },
    { id: 'luck', label: 'Luck', ask: 'And one for luck' },
  ];

  // bg: the card's backdrop. lucky: the lucky colour it gives when drawn for luck.
  const CARDS = [
    {
      name: 'The Strawberry', motto: 'Sweet things take time', bg: '#ffd9e1', lucky: ['Strawberry pink', '#ef7f9c'],
      love: 'Something sweet is ripening. Let it grow at its own pace and enjoy the waiting.',
      work: 'A small task you keep putting off is the juiciest one. Pick it first.',
      luck: 'A little treat finds you this week. Say yes to it.',
    },
    {
      name: 'The Teacup', motto: 'Slow down and sip', bg: '#e7f0e1', lucky: ['Matcha green', '#9cc28c'],
      love: 'The best talks happen over something warm. Invite someone for a slow chat.',
      work: 'Take the break. Your best idea is hiding in the pause.',
      luck: 'Calm days are lucky days. Something good comes while you rest.',
    },
    {
      name: 'The Moon Bun', motto: 'Trust your quiet feelings', bg: '#e3dcf3', lucky: ['Moon lilac', '#a996d6'],
      love: 'Your gut already knows. Listen to the soft voice, not the loud one.',
      work: 'Night-owl energy: a problem looks simpler after you sleep on it.',
      luck: 'Make a wish when you see the moon tonight. It counts double.',
    },
    {
      name: 'The Wishing Star', motto: 'Hope is a good plan', bg: '#fff0c9', lucky: ['Star yellow', '#f2c14e'],
      love: 'Someone is wishing for you too. Keep a little light on.',
      work: 'Aim a bit higher than feels safe. You will land somewhere lovely.',
      luck: 'A small wish comes true soon. Write it down so you notice.',
    },
    {
      name: 'The Cloud', motto: 'Float, don’t force', bg: '#dcecf7', lucky: ['Sky blue', '#8fbfe0'],
      love: 'Keep it light and playful. Laughing together brings you closer.',
      work: 'Let go of one thing you cannot control. The rest gets easier.',
      luck: 'Plans may drift, and that is the lucky part. Follow the detour.',
    },
    {
      name: 'The Ribbon', motto: 'Tie it together', bg: '#fde0ea', lucky: ['Ribbon rose', '#e26b8f'],
      love: 'A loose end wants tying up. One kind message is enough.',
      work: 'Finish before you start. Wrapping up one thing brings a nice surprise.',
      luck: 'A gift, a note or a small kindness is on its way to you.',
    },
    {
      name: 'The Carrot', motto: 'Keep hopping forward', bg: '#ffe3cc', lucky: ['Carrot orange', '#f39a5b'],
      love: 'Show up, again and again. Steady care wins hearts.',
      work: 'A reward is close. One more hop and you are there.',
      luck: 'Hungry luck: say yes to the snack, the invite and the plan.',
    },
    {
      name: 'The Lantern', motto: 'Be the warm light', bg: '#ffe6c2', lucky: ['Lantern gold', '#e9a73a'],
      love: 'Your warmth is noticed more than you think. Let it shine.',
      work: 'Light the way for someone. Helping a friend helps you too.',
      luck: 'A cosy evening brings good news. Keep your phone nearby.',
    },
    {
      name: 'The Cake', motto: 'Celebrate the small stuff', bg: '#f6e1f0', lucky: ['Frosting pink', '#e9a0c8'],
      love: 'Plan a little date, even a tiny one. Dessert counts.',
      work: 'You did more than you think. Mark it with a treat.',
      luck: 'A happy surprise is baking. Expect a reason to celebrate.',
    },
    {
      name: 'The Tulip', motto: 'Bloom in your own time', bg: '#e6f2da', lucky: ['Leaf green', '#88b878'],
      love: 'New feelings are sprouting. Water them with patience.',
      work: 'A fresh start is ready. Plant the first seed today.',
      luck: 'Something you began a while ago is about to bloom.',
    },
    {
      name: 'The Love Letter', motto: 'Say it out loud', bg: '#fbe4e4', lucky: ['Letter red', '#d9576b'],
      love: 'Send the message. Your words will land softly.',
      work: 'Write it down. A clear note opens a door for you.',
      luck: 'News arrives by message. It is a good one.',
    },
    {
      name: 'The Nap', motto: 'Rest is a superpower', bg: '#e6e4f5', lucky: ['Pillow periwinkle', '#9aa3e0'],
      love: 'Be gentle with yourself first. Love grows from a rested heart.',
      work: 'Sleep on the big choice. Tomorrow you will just know.',
      luck: 'Luck finds you when you stop chasing it. Take the nap.',
    },
  ];

  // ---------- Drawing (card space: 200 x 320) ----------
  const CW = 200;
  const CH = 320;
  const INK = '#4a3f5c';

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function ell(ctx, x, y, rx, ry, fill, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function star(ctx, x, y, r, fill, points = 5, inner = 0.45) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const a = (Math.PI * i) / points - Math.PI / 2;
      const rad = i % 2 ? r * inner : r;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function heart(ctx, x, y, s, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.35);
    ctx.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.4, y - s, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // A round little bunny sitting at (x, y) = centre of its head. opt: sleepy, flop
  function bunny(ctx, x, y, opt = {}) {
    const fur = '#fffdf9';
    const pink = '#f6b8c8';
    ctx.save();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = INK;
    // body
    ell(ctx, x, y + 40, 30, 26, fur);
    ctx.stroke();
    // ears
    const ear = (dx, rot) => {
      ctx.save();
      ctx.translate(x + dx, y - 22);
      ctx.rotate(rot);
      ell(ctx, 0, -20, 9, 24, fur);
      ctx.stroke();
      ell(ctx, 0, -18, 4.5, 16, pink);
      ctx.restore();
    };
    ear(-11, -0.18);
    if (opt.flop) {
      ctx.save();
      ctx.translate(x + 12, y - 22);
      ctx.rotate(1.1);
      ell(ctx, 0, -18, 9, 22, fur);
      ctx.stroke();
      ell(ctx, 0, -16, 4.5, 14, pink);
      ctx.restore();
    } else ear(11, 0.18);
    // head
    ell(ctx, x, y, 30, 26, fur);
    ctx.stroke();
    // face
    if (opt.sleepy) {
      ctx.lineWidth = 2;
      [-11, 11].forEach((dx) => { ctx.beginPath(); ctx.arc(x + dx, y - 1, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); });
    } else {
      ell(ctx, x - 11, y - 1, 3, 3.6, INK);
      ell(ctx, x + 11, y - 1, 3, 3.6, INK);
      ell(ctx, x - 10, y - 2.4, 1, 1, '#fff');
      ell(ctx, x + 12, y - 2.4, 1, 1, '#fff');
    }
    ell(ctx, x - 18, y + 8, 5.5, 3.5, 'rgba(242,140,160,0.55)');
    ell(ctx, x + 18, y + 8, 5.5, 3.5, 'rgba(242,140,160,0.55)');
    ell(ctx, x, y + 5, 2.6, 2, '#e98aa3');
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 9); ctx.quadraticCurveTo(x - 2, y + 12, x, y + 8);
    ctx.quadraticCurveTo(x + 2, y + 12, x + 4, y + 9);
    ctx.stroke();
    // paws
    ctx.lineWidth = 2.2;
    ell(ctx, x - 13, y + 52, 8, 6, fur); ctx.stroke();
    ell(ctx, x + 13, y + 52, 8, 6, fur); ctx.stroke();
    ctx.restore();
  }

  function strawberry(ctx, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.bezierCurveTo(18, -14, 20, 4, 0, 20);
    ctx.bezierCurveTo(-20, 4, -18, -14, 0, -12);
    ctx.fillStyle = '#e0406e';
    ctx.fill();
    [[-6, -3], [6, -3], [0, 3], [-4, 10], [4, 10]].forEach(([a, b]) => ell(ctx, a, b, 1.5, 2, '#ffd9e3'));
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(-9, -16); ctx.lineTo(-3, -13); ctx.lineTo(0, -20); ctx.lineTo(3, -13); ctx.lineTo(9, -16);
    ctx.closePath();
    ctx.fillStyle = '#7fae74';
    ctx.fill();
    ctx.restore();
  }

  // Each motif draws around the card's centre (100, 150).
  const MOTIFS = [
    // Strawberry: bunny hugging a big berry
    (ctx) => { bunny(ctx, 100, 128); strawberry(ctx, 100, 176, 1.5); strawberry(ctx, 52, 96, 0.6); strawberry(ctx, 150, 84, 0.5); },
    // Teacup with steam
    (ctx) => {
      bunny(ctx, 100, 120);
      ctx.save();
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK;
      ctx.beginPath(); ctx.moveTo(72, 168); ctx.lineTo(128, 168); ctx.quadraticCurveTo(126, 200, 100, 200); ctx.quadraticCurveTo(74, 200, 72, 168); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(132, 180, 8, -1.2, 1.4); ctx.stroke();
      ell(ctx, 100, 176, 9, 5, '#f6b8c8');
      ctx.strokeStyle = 'rgba(74,63,92,0.45)'; ctx.lineWidth = 2;
      [88, 100, 112].forEach((sx, i) => { ctx.beginPath(); ctx.moveTo(sx, 160); ctx.bezierCurveTo(sx - 6, 150, sx + 6, 146 - i * 2, sx, 136 - i * 2); ctx.stroke(); });
      ctx.restore();
    },
    // Moon: crescent behind the bunny
    (ctx) => {
      ell(ctx, 100, 120, 62, 62, '#fff6d8');
      ell(ctx, 124, 104, 52, 52, '#e3dcf3');
      bunny(ctx, 96, 140, { sleepy: true });
      star(ctx, 44, 76, 6, '#f2c14e'); star(ctx, 160, 186, 5, '#f2c14e'); star(ctx, 150, 66, 4, '#ffffff');
    },
    // Wishing star held up high
    (ctx) => {
      bunny(ctx, 100, 140);
      ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(120, 170); ctx.lineTo(140, 92); ctx.stroke(); ctx.restore();
      star(ctx, 142, 82, 22, '#f2c14e');
      star(ctx, 142, 82, 10, '#fff3c4');
      star(ctx, 54, 80, 6, '#f2c14e'); star(ctx, 66, 58, 4, '#f2c14e');
    },
    // Cloud seat
    (ctx) => {
      bunny(ctx, 100, 116);
      ctx.save(); ctx.strokeStyle = 'rgba(74,63,92,0.25)'; ctx.lineWidth = 2;
      [[100, 182, 52, 20], [64, 176, 24, 18], [136, 176, 24, 18], [84, 166, 22, 18], [118, 166, 22, 18]].forEach(([a, b, rx, ry]) => ell(ctx, a, b, rx, ry, '#ffffff'));
      ctx.restore();
      [[40, 80], [160, 96]].forEach(([a, b]) => { ell(ctx, a, b, 14, 7, 'rgba(255,255,255,0.9)'); ell(ctx, a + 8, b - 5, 9, 6, 'rgba(255,255,255,0.9)'); });
    },
    // Ribbon on the ear
    (ctx) => {
      bunny(ctx, 100, 140, { flop: true });
      ctx.save(); ctx.translate(88, 92); ctx.rotate(-0.2);
      ell(ctx, -12, 0, 13, 8, '#e26b8f', -0.3); ell(ctx, 12, 0, 13, 8, '#e26b8f', 0.3); ell(ctx, 0, 0, 5, 5, '#c94c74');
      ctx.restore();
      ctx.save(); ctx.strokeStyle = '#e26b8f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(40, 210); ctx.bezierCurveTo(70, 190, 130, 230, 160, 206); ctx.stroke(); ctx.restore();
    },
    // Carrot
    (ctx) => {
      bunny(ctx, 100, 128);
      ctx.save(); ctx.translate(100, 182); ctx.rotate(-0.5);
      ctx.beginPath(); ctx.moveTo(-9, -24); ctx.quadraticCurveTo(0, -28, 9, -24); ctx.lineTo(0, 26); ctx.closePath();
      ctx.fillStyle = '#f39a5b'; ctx.fill();
      ctx.strokeStyle = '#d97a3c'; ctx.lineWidth = 1.6;
      [-12, -2, 8].forEach((yy) => { ctx.beginPath(); ctx.moveTo(-5, yy); ctx.lineTo(1, yy + 2); ctx.stroke(); });
      ell(ctx, -5, -32, 4, 10, '#7fae74', -0.4); ell(ctx, 5, -32, 4, 10, '#7fae74', 0.4); ell(ctx, 0, -34, 4, 11, '#8fbf80');
      ctx.restore();
    },
    // Lantern glow
    (ctx) => {
      const g = ctx.createRadialGradient(146, 150, 4, 146, 150, 60);
      g.addColorStop(0, 'rgba(255,214,130,0.9)'); g.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.fillStyle = g; ctx.fillRect(80, 80, 140, 140);
      bunny(ctx, 84, 130);
      ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(146, 112); ctx.lineTo(146, 124); ctx.stroke();
      ctx.beginPath(); ctx.arc(146, 112, 6, Math.PI, 0); ctx.stroke();
      ell(ctx, 146, 150, 20, 26, '#ffcf7a'); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(176,110,30,0.5)';
      ctx.beginPath(); ctx.ellipse(146, 150, 9, 26, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e9a73a'; ctx.fillRect(137, 122, 18, 5); ctx.fillRect(137, 173, 18, 5);
      ctx.restore();
    },
    // Cake slice with a candle
    (ctx) => {
      bunny(ctx, 100, 124);
      ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(66, 206); ctx.lineTo(134, 206); ctx.lineTo(134, 178); ctx.lineTo(66, 170); ctx.closePath();
      ctx.fillStyle = '#fff3e4'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f2a9c4'; ctx.fillRect(67, 186, 66, 6);
      ctx.beginPath(); ctx.moveTo(66, 170); ctx.lineTo(134, 178); ctx.lineTo(134, 184); ctx.quadraticCurveTo(110, 188, 66, 178); ctx.closePath();
      ctx.fillStyle = '#f6c6da'; ctx.fill();
      ctx.fillStyle = '#a996d6'; ctx.fillRect(97, 152, 6, 22);
      ell(ctx, 100, 146, 4, 7, '#f2c14e');
      ctx.restore();
      strawberry(ctx, 120, 170, 0.45);
    },
    // Tulip
    (ctx) => {
      bunny(ctx, 92, 136);
      ctx.save(); ctx.strokeStyle = '#6f9e63'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(146, 206); ctx.quadraticCurveTo(140, 150, 146, 108); ctx.stroke();
      ell(ctx, 136, 170, 6, 16, '#88b878', 0.6);
      ctx.beginPath(); ctx.moveTo(132, 108); ctx.quadraticCurveTo(130, 82, 138, 80); ctx.lineTo(146, 92); ctx.lineTo(154, 80); ctx.quadraticCurveTo(162, 82, 160, 108); ctx.quadraticCurveTo(146, 120, 132, 108);
      ctx.fillStyle = '#ef7f9c'; ctx.fill();
      ctx.restore();
    },
    // Love letter
    (ctx) => {
      bunny(ctx, 100, 122);
      ctx.save(); ctx.translate(100, 184); ctx.rotate(-0.08); ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.rect(-34, -20, 68, 42); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-34, -20); ctx.lineTo(0, 6); ctx.lineTo(34, -20); ctx.stroke();
      heart(ctx, 0, 6, 9, '#d9576b');
      ctx.restore();
      heart(ctx, 46, 86, 7, '#ef7f9c'); heart(ctx, 158, 100, 5, '#ef7f9c');
    },
    // Nap on a pillow
    (ctx) => {
      ctx.save(); ctx.strokeStyle = 'rgba(74,63,92,0.3)'; ctx.lineWidth = 2;
      rr(ctx, 46, 164, 108, 46, 22); ctx.fillStyle = '#c8cdf2'; ctx.fill(); ctx.stroke(); ctx.restore();
      bunny(ctx, 100, 132, { sleepy: true, flop: true });
      ctx.fillStyle = '#8a80b8';
      ctx.font = 'italic 600 18px Georgia, serif';
      ctx.fillText('z', 140, 92); ctx.font = 'italic 600 14px Georgia, serif'; ctx.fillText('z', 152, 76); ctx.font = 'italic 600 11px Georgia, serif'; ctx.fillText('z', 162, 64);
    },
  ];

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  function drawFace(ctx, i) {
    const c = CARDS[i];
    ctx.save();
    rr(ctx, 0, 0, CW, CH, 16);
    ctx.fillStyle = '#fffaf3';
    ctx.fill();
    ctx.clip();
    // arch window with the scene
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(18, 248);
    ctx.lineTo(18, 110);
    ctx.arc(100, 110, 82, Math.PI, 0);
    ctx.lineTo(182, 248);
    ctx.closePath();
    ctx.fillStyle = c.bg;
    ctx.fill();
    ctx.clip();
    ctx.translate(0, 10);
    MOTIFS[i](ctx);
    ctx.restore();
    // frame
    ctx.strokeStyle = 'rgba(74,63,92,0.35)';
    ctx.lineWidth = 1.5;
    rr(ctx, 8, 8, CW - 16, CH - 16, 11);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(18, 248); ctx.lineTo(18, 110); ctx.arc(100, 110, 82, Math.PI, 0); ctx.lineTo(182, 248);
    ctx.stroke();
    star(ctx, 24, 24, 5, '#e9a0c8', 4, 0.4);
    star(ctx, CW - 24, 24, 5, '#e9a0c8', 4, 0.4);
    // number and name
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.font = '500 11px Montserrat, system-ui, sans-serif';
    ctx.fillText(ROMAN[i], 100, 23);
    ctx.font = '500 21px "Playfair Display", Georgia, serif';
    ctx.fillText(c.name, 100, 278);
    ctx.fillStyle = '#8a7f9e';
    ctx.font = 'italic 13px "Playfair Display", Georgia, serif';
    ctx.fillText(c.motto, 100, 298);
    ctx.restore();
  }

  function drawBack(ctx) {
    ctx.save();
    rr(ctx, 0, 0, CW, CH, 16);
    const g = ctx.createLinearGradient(0, 0, 0, CH);
    g.addColorStop(0, '#b7a6e0');
    g.addColorStop(1, '#e7a3c0');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;
    rr(ctx, 10, 10, CW - 20, CH - 20, 10);
    ctx.stroke();
    // tiny star field
    [[36, 44], [160, 52], [52, 270], [150, 280], [30, 160], [172, 170], [100, 36], [100, 290]].forEach(([x, y], k) =>
      star(ctx, x, y, k % 2 ? 4 : 6, 'rgba(255,255,255,0.85)', 4, 0.4));
    // moon with bunny ears
    // crescent: big circle minus an offset circle
    ctx.beginPath();
    ctx.arc(100, 168, 44, 0, Math.PI * 2);
    ctx.arc(118, 156, 38, 0, Math.PI * 2, true);
    ctx.fillStyle = '#fff6d8';
    ctx.fill('evenodd');
    ctx.save();
    ctx.translate(86, 126);
    ell(ctx, -8, -16, 7, 19, '#fffdf9', -0.2);
    ell(ctx, 8, -16, 7, 19, '#fffdf9', 0.2);
    ell(ctx, -8, -15, 3.2, 12, '#f6b8c8', -0.2);
    ell(ctx, 8, -15, 3.2, 12, '#f6b8c8', 0.2);
    ctx.restore();
    heart(ctx, 100, 236, 9, 'rgba(255,255,255,0.9)');
    ctx.restore();
  }

  function paint(canvas, which) {
    const s = canvas.width / CW;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, CW, CH);
    if (which === 'back') drawBack(ctx); else drawFace(ctx, which);
  }

  // ---------- Result card (1080 x 1350) ----------
  function wrap(ctx, text, x, y, max, lh) {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    words.forEach((w) => {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > max && line) { ctx.fillText(line, x, yy); line = w; yy += lh; } else line = t;
    });
    ctx.fillText(line, x, yy);
    return yy;
  }

  function drawResult(canvas, picks, name) {
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#e9e1f7');
    g.addColorStop(1, '#fbeef2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    [[90, 120, 10], [990, 150, 8], [70, 760, 7], [1010, 820, 10], [540, 60, 6], [980, 1180, 7], [100, 1200, 9]].forEach(([x, y, r]) =>
      star(ctx, x, y, r * 1.6, 'rgba(255,255,255,0.9)', 4, 0.4));

    ctx.textAlign = 'center';
    ctx.fillStyle = '#59526b';
    ctx.font = '500 32px Montserrat, system-ui, sans-serif';
    ctx.fillText(name ? `Today’s cards for ${name}` : 'Today’s cards', W / 2, 120);
    ctx.fillStyle = '#221d33';
    ctx.font = '400 80px "Playfair Display", Georgia, serif';
    ctx.fillText('My bunny tarot', W / 2, 210);

    const cw = 290;
    const ch = cw * (CH / CW);
    const gap = 40;
    const x0 = (W - (cw * 3 + gap * 2)) / 2;
    const y0 = 300;
    picks.forEach((p, k) => {
      const x = x0 + k * (cw + gap);
      ctx.save();
      ctx.shadowColor = 'rgba(74,63,92,0.18)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = '#fffaf3';
      rr(ctx, x, y0, cw, ch, 22);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(x, y0);
      ctx.scale(cw / CW, cw / CW);
      drawFace(ctx, p);
      ctx.restore();
      ctx.fillStyle = '#c2386f';
      ctx.font = '600 26px Montserrat, system-ui, sans-serif';
      ctx.fillText(POS[k].label.toUpperCase(), x + cw / 2, y0 - 22);
      ctx.fillStyle = '#59526b';
      ctx.font = '400 24px Montserrat, system-ui, sans-serif';
      wrap(ctx, CARDS[p][POS[k].id], x + cw / 2, y0 + ch + 50, cw - 6, 33);
    });

    // lucky colour
    const [lname, lhex] = CARDS[picks[2]].lucky;
    const ly = 1110;
    ctx.font = '500 30px Montserrat, system-ui, sans-serif';
    const label = `Lucky colour: ${lname}`;
    const tw = ctx.measureText(label).width;
    const sx = W / 2 - (tw + 64) / 2;
    ell(ctx, sx + 22, ly - 10, 22, 22, lhex);
    ctx.fillStyle = '#221d33';
    ctx.textAlign = 'left';
    ctx.fillText(label, sx + 64, ly);
    ctx.textAlign = 'center';

    ctx.fillStyle = '#6f6884';
    ctx.font = '500 26px Montserrat, system-ui, sans-serif';
    const d = new Date();
    ctx.fillText(d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 1178);
    ctx.font = 'italic 500 36px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#221d33';
    ctx.fillText('pnw studio ♡', W / 2, 1270);
  }

  // ---------- Styles (kept here so the game is one file) ----------
  const CSS = `
  .tarot .tarot-slots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; max-width: 480px; margin: 0 auto; }
  .tarot .slot { display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .tarot .slot-label { font-size: 13px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-3); transition: color var(--fast) var(--ease); }
  .tarot .slot.next .slot-label { color: var(--accent); }
  .tarot .slot-hole { width: 100%; aspect-ratio: 5 / 8; border-radius: 12px; border: 1.5px dashed var(--line-strong); transition: border-color var(--fast) var(--ease); }
  .tarot .slot.next .slot-hole { border-color: var(--accent); }
  .tarot .tc { position: relative; width: 100%; aspect-ratio: 5 / 8; perspective: 800px; }
  .tarot .tc-in { position: absolute; inset: 0; transform-style: preserve-3d; transition: transform 700ms var(--ease); }
  .tarot .tc.up .tc-in { transform: rotateY(180deg); }
  .tarot .tc canvas { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 12px; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 6px 16px rgba(74,63,92,0.14); }
  .tarot .tc .face { transform: rotateY(180deg); }
  .tarot .deck { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; max-width: 560px; margin: 28px auto 0; }
  .tarot .deck button { padding: 0; border: 0; background: none; border-radius: 10px; cursor: pointer; transition: transform 240ms var(--ease), opacity 240ms var(--ease); animation: tarot-deal 500ms var(--ease) both; animation-delay: calc(var(--k) * 40ms); }
  .tarot .deck button:hover { transform: translateY(-6px) rotate(-2deg); }
  .tarot .deck button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
  .tarot .deck button.taken { opacity: 0; transform: translateY(-16px) scale(0.9); pointer-events: none; }
  .tarot .deck canvas { display: block; width: 100%; aspect-ratio: 5 / 8; border-radius: 10px; box-shadow: 0 4px 10px rgba(74,63,92,0.12); }
  .tarot .deck.done button:not(.taken) { opacity: 0.35; pointer-events: none; }
  @keyframes tarot-deal { from { opacity: 0; transform: translateY(24px) rotate(6deg); } }
  .tarot .tarot-hint { margin-top: 20px; text-align: center; font-family: var(--serif); font-size: 22px; line-height: 1.3; min-height: 30px; }
  .tarot .tarot-actions { display: flex; justify-content: center; gap: 8px; margin-top: 20px; }
  .tarot .reading { display: flex; flex-direction: column; gap: 12px; }
  .tarot .read-row { display: grid; grid-template-columns: 72px 1fr; gap: 14px; align-items: start; }
  .tarot .read-row canvas { width: 72px; aspect-ratio: 5 / 8; border-radius: 8px; box-shadow: 0 3px 8px rgba(74,63,92,0.12); }
  .tarot .read-row h3 { font-size: 15px; line-height: 22px; font-weight: 600; }
  .tarot .read-row h3 span { color: var(--accent); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; margin-right: 6px; }
  .tarot .read-row p { margin-top: 2px; font-size: 14px; line-height: 21px; color: var(--text-2); }
  .tarot .lucky { display: flex; align-items: center; gap: 10px; font-size: 14px; color: var(--text-2); }
  .tarot .lucky i { width: 22px; height: 22px; border-radius: 50%; background: var(--c); box-shadow: inset 0 0 0 1px rgba(0,0,0,0.06); }
  .tarot .tarot-stage { max-width: min(480px, calc((100vh - 260px) * 0.8)); }
  .tarot .tarot-card-img { display: block; width: 100%; aspect-ratio: 4 / 5; border-radius: 20px; border: 1px solid var(--line); }
  @media (max-width: 760px) {
    .tarot .deck { grid-template-columns: repeat(6, 1fr); gap: 6px; margin-top: 18px; max-width: 340px; }
    .tarot .deck canvas { border-radius: 6px; }
    .tarot .tarot-slots { gap: 10px; max-width: 330px; }
    .tarot .tarot-hint { font-size: 20px; margin-top: 16px; }
  }`;
  function addStyles() {
    if (document.getElementById('tarot-css')) return;
    const s = document.createElement('style');
    s.id = 'tarot-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const canvasFor = (which, w = 200) => {
    const c = document.createElement('canvas');
    c.width = w * 2;
    c.height = Math.round(w * 2 * (CH / CW));
    c.dataset.which = which;
    paint(c, which);
    return c;
  };

  function parseShared() {
    const code = location.hash.split('/')[3] || '';
    const n = code.split('-').map((x) => Number(x) - 1);
    if (n.length !== 3 || n.some((x) => !Number.isInteger(x) || x < 0 || x >= CARDS.length) || new Set(n).size !== 3) return null;
    return n;
  }

  // ---------- View ----------
  function mount(root, { backHref, backLabel }) {
    addStyles();
    const head = (sub) => `
      <div class="game-head">
        <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
        <h1>Tarot bunny draw</h1>
        ${sub}
      </div>`;

    function pickView() {
      // Shuffle: deck position -> card number
      const order = CARDS.map((_, i) => i).sort(() => Math.random() - 0.5);
      const picks = [];
      root.innerHTML = `
        <section class="game tarot">
          ${head('<p class="shop-sub">Think of a little question. Then pick three cards: one for love, one for work, one for luck.</p>')}
          <div style="margin-top: 28px">
            <div class="tarot-slots">
              ${POS.map((p, k) => `<div class="slot ${k ? '' : 'next'}" data-slot="${k}"><span class="slot-label">${p.label}</span><div class="slot-hole"></div></div>`).join('')}
            </div>
            <p class="tarot-hint" aria-live="polite">${POS[0].ask}</p>
            <div class="deck" role="group" aria-label="Face-down cards">
              ${order.map((_, k) => `<button style="--k:${k}" data-k="${k}" aria-label="Card ${k + 1}, face down"></button>`).join('')}
            </div>
            <div class="tarot-actions" data-after hidden>
              <button class="btn btn-primary" data-act="read">Read my cards</button>
            </div>
          </div>
        </section>`;
      const deck = root.querySelector('.deck');
      const hint = root.querySelector('.tarot-hint');
      deck.querySelectorAll('button').forEach((b) => b.appendChild(canvasFor('back', 90)));

      deck.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b || picks.length >= 3 || b.classList.contains('taken')) return;
        const card = order[Number(b.dataset.k)];
        const k = picks.length;
        picks.push(card);
        b.classList.add('taken');
        const slot = root.querySelector(`[data-slot="${k}"]`);
        const hole = slot.querySelector('.slot-hole');
        const tc = document.createElement('div');
        tc.className = 'tc';
        const inner = document.createElement('div');
        inner.className = 'tc-in';
        const back = canvasFor('back', 140);
        const face = canvasFor(card, 140);
        face.classList.add('face');
        face.setAttribute('aria-label', `${POS[k].label}: ${CARDS[card].name}`);
        inner.append(back, face);
        tc.appendChild(inner);
        hole.replaceWith(tc);
        // Fly in from the deck, then flip
        const from = b.getBoundingClientRect();
        const to = tc.getBoundingClientRect();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && tc.animate) {
          tc.animate([
            { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`, transformOrigin: 'top left' },
            { transform: 'none', transformOrigin: 'top left' },
          ], { duration: 450, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
        setTimeout(() => tc.classList.add('up'), 380);
        slot.classList.remove('next');
        if (picks.length < 3) {
          root.querySelector(`[data-slot="${picks.length}"]`).classList.add('next');
          hint.textContent = POS[picks.length].ask;
        } else {
          deck.classList.add('done');
          hint.textContent = 'Your cards are ready';
          setTimeout(() => {
            if (!root.isConnected) return;
            root.querySelector('[data-after]').hidden = false;
            root.querySelector('[data-act="read"]').focus({ preventScroll: true });
          }, 900);
        }
      });
      root.querySelector('[data-act="read"]').addEventListener('click', () => {
        const code = picks.map((p) => p + 1).join('-');
        history.replaceState(null, '', `#/play/tarot/${code}`);
        reading(picks, true);
      });
    }

    function reading(picks, mine) {
      let earned = 0;
      if (mine && window.WALLET) {
        let last = '';
        try { last = localStorage.getItem(DAY_KEY) || ''; } catch { /* ignore */ }
        if (last !== today()) {
          try { localStorage.setItem(DAY_KEY, today()); } catch { /* ignore */ }
          earned = window.WALLET.earn(REWARD, 'Tarot bunny draw');
        }
      }
      let name = '';
      if (mine) { try { name = localStorage.getItem('pnw.name') || ''; } catch { /* ignore */ } }
      const code = picks.map((p) => p + 1).join('-');
      const link = `${location.origin}${location.pathname}#/play/tarot/${code}`;
      const [lname, lhex] = CARDS[picks[2]].lucky;
      root.innerHTML = `
        <section class="game tarot">
          ${head(mine ? '' : '<p class="shop-sub">A friend drew these cards. Want a reading of your own?</p>')}
          <div class="game-body">
            <div class="stage tarot-stage"><canvas class="tarot-card-img" aria-label="Result card: ${picks.map((p, k) => `${POS[k].label}, ${CARDS[p].name}`).join('; ')}"></canvas></div>
            <div class="panel">
              <span class="tool-label">${mine ? 'Your reading' : 'Their reading'}</span>
              <div class="reading">
                ${picks.map((p, k) => `
                  <div class="read-row" data-row="${k}">
                    <div></div>
                    <div><h3><span>${POS[k].label}</span>${esc(CARDS[p].name)}</h3><p>${esc(CARDS[p][POS[k].id])}</p></div>
                  </div>`).join('')}
              </div>
              <div class="lucky"><i style="--c:${lhex}"></i>Lucky colour: ${lname}</div>
              ${earned ? `<p class="panel-text">${window.WALLET.ICON} +${earned} berries for today’s reading</p>` : ''}
              ${mine ? `
                <button class="btn btn-primary btn-block" data-act="save">Save card</button>
                <button class="btn btn-secondary btn-block" data-act="copy">Copy link to share</button>
                <button class="btn btn-secondary btn-block" data-act="again">Draw again</button>
              ` : '<button class="btn btn-primary btn-block" data-act="again">Draw my cards</button>'}
            </div>
          </div>
        </section>`;
      picks.forEach((p, k) => root.querySelector(`[data-row="${k}"] > div`).replaceWith(canvasFor(p, 72)));
      const card = root.querySelector('.tarot-card-img');
      drawResult(card, picks, name);
      document.fonts?.ready.then(() => { if (card.isConnected) drawResult(card, picks, name); });

      root.querySelector('[data-act="again"]').addEventListener('click', () => {
        history.replaceState(null, '', '#/play/tarot');
        pickView();
        window.scrollTo(0, 0);
      });
      root.querySelector('[data-act="save"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const blob = await new Promise((res) => card.toBlob(res, 'image/png'));
        const file = new File([blob], `bunny-tarot-${code}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
          try { await navigator.share({ files: [file], title: 'My bunny tarot' }); return; } catch { /* cancelled */ }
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

    const shared = parseShared();
    if (shared) reading(shared, false);
    else pickView();
    // Card names use the web font: repaint once it has loaded
    document.fonts?.ready.then(() => {
      root.querySelectorAll('canvas[data-which]').forEach((c) => paint(c, c.dataset.which === 'back' ? 'back' : Number(c.dataset.which)));
    });
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    tarot: { title: 'Tarot bunny draw', back: { href: '#/mystudio', label: 'My studio' }, mount },
  });
})();
