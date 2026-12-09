// Tarot bunny: Bunny shuffles 12 original cozy cards. Pick three face down (love, work, luck),
// flip them, and get a reading card to save and share.
//   #/play/tarotbunny              play
//   #/play/tarotbunny/<a-b-c-k>    a shared reading (card numbers and lucky colour), with a button to draw your own
// The first reading each day earns berries (economy.js). Styles live in this file too.
// Cards are drawn on canvas in a 200 x 320 space; the result card is 1080 x 1350.

(() => {
  const REWARD = 8;
  const DAY_KEY = 'pnw.tarot.day';
  const CW = 200;
  const CH = 320;
  const PAPER = '#fffaf6';
  const POSITIONS = ['Love', 'Work', 'Luck'];

  // ---------- The deck: edit names and readings here ----------
  const CARDS = [
    { name: 'The Sleepy Moon', bg: '#dcd5f3', icon: 'moon',
      love: 'Slow and soft is still a love story.',
      work: 'Rest first. Your best idea comes after a nap.',
      luck: 'Luck finds you late in the evening.' },
    { name: 'The Strawberry', bg: '#f7cad6', icon: 'strawberry',
      love: 'Someone thinks you are the sweetest.',
      work: 'Small, sweet wins add up this week.',
      luck: 'Say yes to dessert. Trust the bunny.' },
    { name: 'The Teacup', bg: '#f3e0c8', icon: 'teacup',
      love: 'A long chat over tea warms a heart.',
      work: 'Pause, sip, then start the big task.',
      luck: 'A cozy surprise is waiting at home.' },
    { name: 'The Little Star', bg: '#fbe8a8', icon: 'star',
      love: 'You shine brightest just being you.',
      work: 'Your hard work gets noticed soon.',
      luck: 'Make a wish tonight. It is listening.' },
    { name: 'The Carrot', bg: '#fbd5b5', icon: 'carrot',
      love: 'Show up little by little. It counts.',
      work: 'Keep going. The harvest is close.',
      luck: 'Something you lost turns up again.' },
    { name: 'The Cloud', bg: '#d7e8f5', icon: 'cloud',
      love: 'Let a worry float away. Love stays.',
      work: 'A foggy plan clears by the weekend.',
      luck: 'Rain today, a rainbow tomorrow.' },
    { name: 'The Love Letter', bg: '#f8d0e1', icon: 'letter',
      love: 'A message you are hoping for is coming.',
      work: 'Send the email you keep putting off.',
      luck: 'Good news arrives in a message.' },
    { name: 'The Clover', bg: '#d0e9cd', icon: 'clover',
      love: 'A friend might be more than a friend.',
      work: 'A lucky break opens a new door.',
      luck: 'Four leaves today. Take the small chance.' },
    { name: 'The Mushroom House', bg: '#f3d2c6', icon: 'mushroom',
      love: 'Home is wherever your person is.',
      work: 'Build it slowly and it will be sturdy.',
      luck: 'Cozy days bring cozy luck.' },
    { name: 'The Rainbow', bg: '#e9d9f1', icon: 'rainbow',
      love: 'After a mix-up, the colours come back.',
      work: 'Try something new. It suits you.',
      luck: 'Look up today. Something pretty waits.' },
    { name: 'The Snail', bg: '#e3e8ca', icon: 'snail',
      love: 'No rush. The right one waits for you.',
      work: 'Slow and steady wins this one.',
      luck: 'Luck is a little late, but it is coming.' },
    { name: 'The Candle', bg: '#f9e3ca', icon: 'candle',
      love: 'A small kind act lights someone up.',
      work: 'Your focus is your superpower now.',
      luck: 'A warm glow follows you all week.' },
  ];

  const COLOURS = [
    { name: 'Strawberry pink', hex: '#f29bb5' },
    { name: 'Lavender', hex: '#b9a6e0' },
    { name: 'Butter yellow', hex: '#f6d77a' },
    { name: 'Mint', hex: '#9fd8bf' },
    { name: 'Sky blue', hex: '#9cc8ec' },
    { name: 'Peach', hex: '#f7b994' },
    { name: 'Cocoa', hex: '#b08a74' },
    { name: 'Cloud white', hex: '#f4f1f7' },
  ];

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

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
  // Two dot eyes, a smile and blush: makes anything cute
  function face(ctx, x, y, s = 1) {
    ellipse(ctx, x - 9 * s, y, 2.6 * s, 3.2 * s, '#3a2d3f');
    ellipse(ctx, x + 9 * s, y, 2.6 * s, 3.2 * s, '#3a2d3f');
    ctx.strokeStyle = '#3a2d3f';
    ctx.lineWidth = 2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y + 3 * s, 4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ellipse(ctx, x - 15 * s, y + 6 * s, 5 * s, 3 * s, 'rgba(240,120,150,0.45)');
    ellipse(ctx, x + 15 * s, y + 6 * s, 5 * s, 3 * s, 'rgba(240,120,150,0.45)');
  }
  function starPath(ctx, x, y, r, inner = 0.45) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * inner : r;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
  }
  function heart(ctx, x, y, s, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y, x - s * 0.7, y - s * 0.9, x, y - s * 0.3);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 0.9, x + s * 1.4, y, x, y + s * 0.9);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // Icons, centred on (100, 140) inside the card's paper panel
  const ICONS = {
    moon(ctx) {
      ellipse(ctx, 100, 140, 52, 52, '#f6d77a');
      ellipse(ctx, 126, 122, 46, 46, PAPER);
      // nightcap
      ctx.beginPath(); ctx.moveTo(62, 104); ctx.quadraticCurveTo(70, 70, 40, 62); ctx.quadraticCurveTo(80, 72, 92, 92); ctx.closePath();
      ctx.fillStyle = '#9d8ad6'; ctx.fill();
      ellipse(ctx, 38, 62, 7, 7, '#fff');
      ctx.strokeStyle = '#3a2d3f'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      [[64, 140], [80, 150]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); });
      ellipse(ctx, 66, 160, 5, 3, 'rgba(240,120,150,0.45)');
      ctx.fillStyle = '#9d8ad6'; ctx.font = '600 18px Montserrat, sans-serif'; ctx.fillText('z', 130, 176); ctx.fillText('z', 144, 162);
    },
    strawberry(ctx) {
      ctx.beginPath();
      ctx.moveTo(100, 200);
      ctx.bezierCurveTo(50, 170, 46, 110, 100, 102);
      ctx.bezierCurveTo(154, 110, 150, 170, 100, 200);
      ctx.fillStyle = '#e0406e'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(100, 108); ctx.lineTo(74, 92); ctx.lineTo(90, 96); ctx.lineTo(100, 80); ctx.lineTo(110, 96); ctx.lineTo(126, 92); ctx.closePath();
      ctx.fillStyle = '#7fae74'; ctx.fill();
      [[80, 128], [120, 128], [100, 176], [76, 158], [124, 158]].forEach(([x, y]) => ellipse(ctx, x, y, 2.5, 3.5, '#ffd9e3'));
      face(ctx, 100, 142, 1.1);
    },
    teacup(ctx) {
      ellipse(ctx, 100, 190, 62, 12, '#e7a9bf');
      ctx.strokeStyle = '#f2b8cb'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(146, 150, 16, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(52, 124); ctx.lineTo(148, 124); ctx.quadraticCurveTo(146, 186, 100, 186); ctx.quadraticCurveTo(54, 186, 52, 124);
      ctx.fillStyle = '#f2b8cb'; ctx.fill();
      ellipse(ctx, 100, 125, 48, 9, '#b98466');
      face(ctx, 100, 152, 1);
      ctx.strokeStyle = 'rgba(160,150,170,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      [84, 116].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 110); ctx.bezierCurveTo(x - 8, 98, x + 8, 92, x, 76); ctx.stroke(); });
    },
    star(ctx) {
      starPath(ctx, 100, 142, 62, 0.5);
      ctx.fillStyle = '#f6c54a'; ctx.fill();
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#f6c54a'; ctx.lineWidth = 8; ctx.stroke();
      face(ctx, 100, 148, 1);
      [[40, 86, 8], [160, 92, 6], [150, 196, 7], [48, 190, 5]].forEach(([x, y, r]) => { starPath(ctx, x, y, r); ctx.fillStyle = '#f6d77a'; ctx.fill(); });
    },
    carrot(ctx) {
      ctx.fillStyle = '#7fae74';
      [[-0.5, 0], [0, -6], [0.5, 0]].forEach(([a, dy]) => {
        ctx.save(); ctx.translate(100, 96 + dy); ctx.rotate(a); ellipse(ctx, 0, -18, 8, 22, '#7fae74'); ctx.restore();
      });
      ctx.beginPath();
      ctx.moveTo(66, 104); ctx.quadraticCurveTo(100, 92, 134, 104); ctx.quadraticCurveTo(124, 170, 100, 206); ctx.quadraticCurveTo(76, 170, 66, 104);
      ctx.fillStyle = '#f39a5a'; ctx.fill();
      ctx.strokeStyle = 'rgba(180,90,40,0.35)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[80, 160, 92], [112, 172, 122], [92, 186, 104]].forEach(([x1, y, x2]) => { ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y - 3); ctx.stroke(); });
      face(ctx, 100, 128, 0.95);
    },
    cloud(ctx) {
      ['#ffffff'].forEach((c) => {
        ellipse(ctx, 100, 150, 64, 34, c);
        ellipse(ctx, 74, 130, 30, 28, c);
        ellipse(ctx, 116, 120, 36, 34, c);
      });
      ctx.strokeStyle = '#c9dcec'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(100, 150, 64, 34, 0, 0.05 * Math.PI, 0.95 * Math.PI); ctx.stroke();
      face(ctx, 100, 148, 1);
      ctx.fillStyle = '#9cc8ec';
      [[72, 202], [100, 212], [128, 202]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.quadraticCurveTo(x + 6, y, x, y + 4); ctx.quadraticCurveTo(x - 6, y, x, y - 10); ctx.fill(); });
    },
    letter(ctx) {
      rr(ctx, 42, 100, 116, 80, 8, '#ffffff');
      ctx.strokeStyle = '#e7a9bf'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.roundRect(42, 100, 116, 80, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(44, 104); ctx.lineTo(100, 146); ctx.lineTo(156, 104); ctx.stroke();
      heart(ctx, 100, 146, 16, '#e0406e');
      heart(ctx, 150, 84, 9, '#f29bb5');
      heart(ctx, 54, 78, 7, '#f29bb5');
    },
    clover(ctx) {
      ctx.strokeStyle = '#5f9a5a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(100, 150); ctx.quadraticCurveTo(108, 186, 128, 204); ctx.stroke();
      [0, 1, 2, 3].forEach((i) => {
        ctx.save(); ctx.translate(100, 138); ctx.rotate(i * Math.PI / 2 + Math.PI / 4);
        heart(ctx, 0, -28, 26, '#7fbf74');
        ctx.restore();
      });
      ellipse(ctx, 100, 138, 10, 10, '#6fae66');
      face(ctx, 100, 136, 0.55);
    },
    mushroom(ctx) {
      rr(ctx, 76, 140, 48, 62, 14, '#fbf1e4');
      rr(ctx, 92, 168, 16, 26, 8, '#b98466');
      ellipse(ctx, 104, 182, 1.8, 1.8, '#f6d77a');
      ctx.beginPath(); ctx.moveTo(40, 146); ctx.quadraticCurveTo(44, 84, 100, 82); ctx.quadraticCurveTo(156, 84, 160, 146); ctx.closePath();
      ctx.fillStyle = '#e8576f'; ctx.fill();
      [[70, 116, 10], [104, 102, 12], [136, 124, 9], [92, 132, 6]].forEach(([x, y, r]) => ellipse(ctx, x, y, r, r * 0.85, '#ffffff'));
      rr(ctx, 80, 150, 12, 12, 2, '#f6d77a'); rr(ctx, 110, 150, 12, 12, 2, '#f6d77a');
      ellipse(ctx, 100, 204, 46, 5, 'rgba(0,0,0,0.06)');
    },
    rainbow(ctx) {
      ['#f29bb5', '#f7b994', '#f6d77a', '#9fd8bf', '#9cc8ec', '#b9a6e0'].forEach((c, i) => {
        ctx.strokeStyle = c; ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(100, 168, 66 - i * 9, Math.PI, 2 * Math.PI); ctx.stroke();
      });
      [[40, 168], [160, 168]].forEach(([x, y]) => { ellipse(ctx, x, y, 22, 13, '#fff'); ellipse(ctx, x - 10, y - 6, 12, 10, '#fff'); ellipse(ctx, x + 9, y - 8, 13, 11, '#fff'); });
      face(ctx, 160, 166, 0.5);
      face(ctx, 40, 166, 0.5);
    },
    snail(ctx) {
      ctx.beginPath(); ctx.moveTo(36, 190); ctx.quadraticCurveTo(36, 170, 60, 168); ctx.lineTo(150, 168); ctx.quadraticCurveTo(170, 168, 168, 150);
      ctx.quadraticCurveTo(176, 186, 140, 192); ctx.closePath();
      ctx.fillStyle = '#f3dcb4'; ctx.fill();
      ellipse(ctx, 156, 146, 18, 20, '#f3dcb4');
      ctx.strokeStyle = '#d9bf91'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      [[148, 128, 140, 104], [162, 128, 168, 104]].forEach(([x1, y1, x2, y2]) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ellipse(ctx, x2, y2, 4, 4, '#d9bf91'); });
      ellipse(ctx, 92, 136, 44, 42, '#c99ad6');
      ctx.strokeStyle = '#a77bbf'; ctx.lineWidth = 5;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.1) {
        const r = 36 - a * 2.2;
        ctx.lineTo(92 + Math.cos(a) * r, 136 + Math.sin(a) * r);
      }
      ctx.stroke();
      ellipse(ctx, 151, 144, 2.4, 3, '#3a2d3f'); ellipse(ctx, 163, 144, 2.4, 3, '#3a2d3f');
      ellipse(ctx, 145, 154, 4, 2.6, 'rgba(240,120,150,0.45)');
    },
    candle(ctx) {
      const g = ctx.createRadialGradient(100, 92, 4, 100, 92, 70);
      g.addColorStop(0, 'rgba(255,214,120,0.55)'); g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g; ctx.fillRect(30, 22, 140, 140);
      ctx.beginPath(); ctx.moveTo(100, 62); ctx.quadraticCurveTo(122, 96, 100, 112); ctx.quadraticCurveTo(78, 96, 100, 62);
      ctx.fillStyle = '#f7a34a'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(100, 82); ctx.quadraticCurveTo(110, 100, 100, 108); ctx.quadraticCurveTo(90, 100, 100, 82);
      ctx.fillStyle = '#fde4a0'; ctx.fill();
      rr(ctx, 98, 108, 4, 10, 2, '#3a2d3f');
      rr(ctx, 70, 118, 60, 82, 10, '#f7d0dc');
      ellipse(ctx, 86, 120, 6, 10, '#fbe6ec');
      face(ctx, 100, 156, 0.95);
      ellipse(ctx, 100, 204, 46, 8, '#e7a9bf');
    },
  };

  function drawFace(ctx, id) {
    const c = CARDS[id];
    rr(ctx, 0, 0, CW, CH, 16, c.bg);
    rr(ctx, 12, 12, CW - 24, CH - 24, 10, PAPER);
    ctx.strokeStyle = c.bg; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(18, 18, CW - 36, CH - 36, 7); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.rect(20, 34, 160, 196); ctx.clip();
    ICONS[c.icon](ctx);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6f6884';
    ctx.font = '600 13px Montserrat, system-ui, sans-serif';
    ctx.fillText(ROMAN[id], CW / 2, 40);
    ctx.fillStyle = '#221d33';
    ctx.font = `500 ${c.name.length > 15 ? 17 : 20}px "Playfair Display", Georgia, serif`;
    ctx.fillText(c.name, CW / 2, 262);
    starPath(ctx, CW / 2, 285, 6); ctx.fillStyle = c.bg; ctx.fill();
  }

  function drawBack(ctx) {
    rr(ctx, 0, 0, CW, CH, 16, '#b9a6e0');
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(12, 12, CW - 24, CH - 24, 10); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(18, 18, CW - 36, CH - 36, 7); ctx.setLineDash([3, 5]); ctx.stroke(); ctx.setLineDash([]);
    [[44, 52, 6], [156, 64, 5], [50, 262, 5], [150, 270, 7], [36, 160, 4], [166, 176, 4]].forEach(([x, y, r]) => {
      starPath(ctx, x, y, r); ctx.fillStyle = '#fff6d0'; ctx.fill();
    });
    ellipse(ctx, 100, 160, 54, 54, 'rgba(255,255,255,0.18)');
    // bunny silhouette
    ellipse(ctx, 84, 126, 11, 30, '#ffffff', -0.15);
    ellipse(ctx, 116, 126, 11, 30, '#ffffff', 0.15);
    ellipse(ctx, 84, 128, 5, 20, '#f7cad6', -0.15);
    ellipse(ctx, 116, 128, 5, 20, '#f7cad6', 0.15);
    ellipse(ctx, 100, 172, 34, 28, '#ffffff');
    ellipse(ctx, 89, 170, 2.6, 3.2, '#3a2d3f'); ellipse(ctx, 111, 170, 2.6, 3.2, '#3a2d3f');
    ellipse(ctx, 100, 177, 3, 2, '#e8869f');
    ellipse(ctx, 80, 180, 5, 3, 'rgba(240,120,150,0.45)'); ellipse(ctx, 120, 180, 5, 3, 'rgba(240,120,150,0.45)');
    // crescent above
    ellipse(ctx, 100, 84, 12, 12, '#fff6d0');
    ellipse(ctx, 106, 80, 10, 10, '#b9a6e0');
  }

  // Bunny the fortune teller (for the intro and the result card), centred on (x, y), about 200s tall
  function drawBunny(ctx, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ellipse(ctx, -26, -64, 17, 50, '#ffffff', -0.18);
    ellipse(ctx, 26, -64, 17, 50, '#ffffff', 0.18);
    ellipse(ctx, -26, -60, 8, 34, '#f7cad6', -0.18);
    ellipse(ctx, 26, -60, 8, 34, '#f7cad6', 0.18);
    ellipse(ctx, 0, 30, 58, 48, '#ffffff');
    ellipse(ctx, -20, 26, 4.5, 5.5, '#3a2d3f'); ellipse(ctx, 20, 26, 4.5, 5.5, '#3a2d3f');
    ellipse(ctx, -18.5, 24, 1.4, 1.6, '#ffffff'); ellipse(ctx, 21.5, 24, 1.4, 1.6, '#ffffff');
    ellipse(ctx, 0, 38, 5, 3.5, '#e8869f');
    ellipse(ctx, -36, 42, 9, 5.5, 'rgba(240,120,150,0.45)'); ellipse(ctx, 36, 42, 9, 5.5, 'rgba(240,120,150,0.45)');
    // star clip on the left ear
    starPath(ctx, -30, -28, 12); ctx.fillStyle = '#f6c54a'; ctx.fill();
    ctx.restore();
  }

  // ---------- Result card (1080 x 1350) ----------
  function wrap(ctx, text, maxW) {
    const words = text.split(' ');
    const lines = [''];
    words.forEach((w) => {
      const t = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${w}` : w;
      if (ctx.measureText(t).width > maxW && lines[lines.length - 1]) lines.push(w);
      else lines[lines.length - 1] = t;
    });
    return lines;
  }

  function drawResult(canvas, picks, colour) {
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#e9e1f7');
    g.addColorStop(1, '#fbeff2');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    [[90, 120, 14], [990, 160, 10], [60, 700, 9], [1020, 640, 12], [540, 60, 8], [200, 1260, 8], [900, 1250, 10]].forEach(([x, y, r]) => {
      starPath(ctx, x, y, r); ctx.fillStyle = '#ffffff'; ctx.fill();
    });

    drawBunny(ctx, 180, 190, 0.85);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#59526b';
    ctx.font = '500 32px Montserrat, system-ui, sans-serif';
    ctx.fillText('Bunny drew three cards for me', 300, 170);
    ctx.fillStyle = '#221d33';
    ctx.font = '400 78px "Playfair Display", Georgia, serif';
    ctx.fillText('My bunny tarot', 300, 252);

    // three cards
    const cw = 280;
    const gap = 40;
    const x0 = (W - cw * 3 - gap * 2) / 2;
    picks.forEach((id, i) => {
      const x = x0 + i * (cw + gap);
      ctx.save();
      ctx.translate(x + cw / 2, 330 + 224);
      ctx.rotate((i - 1) * 0.04);
      ctx.translate(-cw / 2, -224);
      ctx.shadowColor = 'rgba(60,40,80,0.18)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
      rr(ctx, 0, 0, cw, 448, 22, CARDS[id].bg);
      ctx.shadowColor = 'transparent';
      ctx.scale(cw / CW, cw / CW);
      drawFace(ctx, id);
      ctx.restore();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c2386f';
      ctx.font = '600 28px Montserrat, system-ui, sans-serif';
      ctx.fillText(POSITIONS[i].toUpperCase(), x + cw / 2, 830);
    });

    // readings
    ctx.textAlign = 'left';
    let y = 910;
    picks.forEach((id, i) => {
      const text = CARDS[id][POSITIONS[i].toLowerCase()];
      ctx.fillStyle = '#c2386f';
      ctx.font = '600 30px Montserrat, system-ui, sans-serif';
      ctx.fillText(POSITIONS[i], 110, y);
      ctx.fillStyle = '#221d33';
      ctx.font = 'italic 500 36px "Playfair Display", Georgia, serif';
      wrap(ctx, text, 760).forEach((line, n) => ctx.fillText(line, 230, y + n * 44));
      y += 44 * wrap(ctx, text, 760).length + 30;
    });

    // lucky colour
    const c = COLOURS[colour];
    ctx.font = '500 30px Montserrat, system-ui, sans-serif';
    const label = `Lucky colour: ${c.name}`;
    const tw = ctx.measureText(label).width;
    const px = (W - tw - 64) / 2;
    rr(ctx, px - 20, 1160, tw + 104, 64, 32, '#ffffff');
    ellipse(ctx, px + 20, 1192, 18, 18, c.hex);
    ctx.strokeStyle = 'rgba(34,29,51,0.12)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px + 20, 1192, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#221d33';
    ctx.fillText(label, px + 52, 1203);

    ctx.textAlign = 'center';
    ctx.font = 'italic 500 34px "Playfair Display", Georgia, serif';
    ctx.fillText('pnw studio ♡', W / 2, 1300);
  }

  // ---------- Styles (scoped to this game) ----------
  const CSS = `
  .tarot-table { padding: 20px; border-radius: 24px; background: linear-gradient(180deg, #ece5f8, #f8eef3); }
  .tarot-slots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; max-width: 420px; margin: 0 auto; }
  .tarot-slot { display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .tarot-slot-box { position: relative; width: 100%; aspect-ratio: 5 / 8; border-radius: 12px; border: 2px dashed rgba(157, 138, 214, 0.5); background: rgba(255, 255, 255, 0.4); }
  .tarot-slot-box .tarot-card { position: absolute; inset: 0; animation: tarot-in 380ms var(--ease) both; }
  .tarot-slot-label { font-size: 13px; line-height: 18px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); }
  .tarot-slot.next .tarot-slot-box { border-color: var(--accent); background: rgba(255, 255, 255, 0.75); }
  .tarot-spread { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; margin-top: 24px; }
  .tarot-card { display: block; width: 100%; aspect-ratio: 5 / 8; padding: 0; border: 0; background: none; perspective: 800px; cursor: pointer; transition: transform var(--fast) var(--ease), opacity 260ms var(--ease); }
  .tarot-card:disabled { cursor: default; }
  .tarot-spread .tarot-card:not(:disabled):hover { transform: translateY(-6px) rotate(-2deg); }
  .tarot-spread .tarot-card:not(:disabled):active { transform: scale(0.96); }
  .tarot-card.taken { opacity: 0; transform: translateY(-20px) scale(0.85); pointer-events: none; }
  .tarot-inner { position: relative; display: block; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform 700ms var(--ease); }
  .tarot-card.flipped .tarot-inner { transform: rotateY(180deg); }
  .tarot-inner canvas { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 10px; backface-visibility: hidden; -webkit-backface-visibility: hidden; box-shadow: 0 4px 12px rgba(60, 40, 80, 0.14); }
  .tarot-inner .tarot-front { transform: rotateY(180deg); }
  .tarot-spread.shuffling .tarot-card { animation: tarot-shuffle 900ms var(--ease) both; animation-delay: calc(var(--i) * 30ms); }
  @keyframes tarot-shuffle {
    0% { transform: none; }
    35% { transform: translate(calc(var(--dx) * 1px), calc(var(--dy) * 1px)) rotate(calc(var(--dr) * 1deg)); }
    70% { transform: translate(calc(var(--dx) * -0.4px), 0) rotate(calc(var(--dr) * -0.5deg)); }
    100% { transform: none; }
  }
  @keyframes tarot-in { from { opacity: 0; transform: translateY(24px) scale(0.9); } }
  .tarot-bunny { display: block; width: 120px; height: 120px; margin: 0 auto; border-radius: 50%; background: linear-gradient(180deg, #e3d9f5, #f7dbe4); }
  .tarot-reading { display: flex; flex-direction: column; gap: 14px; }
  .tarot-reading dt { font-size: 13px; line-height: 18px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); }
  .tarot-reading dd { margin: 2px 0 0; font-family: var(--serif); font-size: 18px; line-height: 1.35; color: var(--text); }
  .tarot-reading dd span { display: block; margin-top: 2px; font-family: var(--sans); font-size: 13px; color: var(--text-3); }
  .tarot-colour { display: inline-flex; align-items: center; gap: 10px; font-size: 15px; color: var(--text-2); }
  .tarot-colour i { width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--line-strong); background: var(--c); }
  @media (max-width: 760px) {
    .tarot-table { padding: 14px; }
    .tarot-slots { gap: 10px; max-width: 320px; }
      .tarot-spread { grid-template-columns: repeat(6, 1fr); gap: 6px; margin-top: 16px; }
    .tarot-inner canvas { border-radius: 6px; }
  }`;
  function addStyles() {
    if (document.getElementById('tarot-style')) return;
    const s = document.createElement('style');
    s.id = 'tarot-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ---------- Game ----------
  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function parseShared() {
    const code = location.hash.split('/')[3] || '';
    const n = code.split('-').map(Number);
    if (n.length !== 4 || n.some((x) => !Number.isInteger(x))) return null;
    const [a, b, c, k] = n;
    if ([a, b, c].some((x) => x < 0 || x >= CARDS.length) || new Set([a, b, c]).size !== 3) return null;
    if (k < 0 || k >= COLOURS.length) return null;
    return { picks: [a, b, c], colour: k };
  }

  function cardEl(id, flipped) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tarot-card${flipped ? ' flipped' : ''}`;
    b.innerHTML = '<span class="tarot-inner"><canvas class="tarot-back" width="200" height="320"></canvas><canvas class="tarot-front" width="200" height="320"></canvas></span>';
    drawBack(b.querySelector('.tarot-back').getContext('2d'));
    if (id != null) drawFace(b.querySelector('.tarot-front').getContext('2d'), id);
    return b;
  }

  function mount(root, { backHref, backLabel }) {
    addStyles();
    const shared = parseShared();
    let deck = [];
    let picks = [];
    let colour = 0;

    function head(step) {
      const steps = ['shuffle', 'pick', 'read'];
      const labels = ['Shuffle', 'Pick 3 cards', 'Your reading'];
      const at = steps.indexOf(step);
      return `
        <div class="game-head">
          <a class="back-link" href="${backHref}">${ARROW_LEFT}${backLabel}</a>
          <h1>Tarot bunny</h1>
          <ol class="steps" aria-label="Steps">
            ${labels.map((l, i) => `<li class="${i === at ? 'active' : i < at ? 'done' : ''}">${l}</li>`).join('')}
          </ol>
        </div>`;
    }

    function table() {
      root.innerHTML = `
        <section class="game tarot">
          ${head('shuffle')}
          <div class="game-body">
            <div class="stage stage-wide">
              <div class="tarot-table">
                <div class="tarot-slots">
                  ${POSITIONS.map((p, i) => `
                    <div class="tarot-slot" data-slot="${i}">
                      <span class="tarot-slot-label">${p}</span>
                      <div class="tarot-slot-box"></div>
                    </div>`).join('')}
                </div>
                <div class="tarot-spread" aria-label="Face-down cards"></div>
              </div>
              <p class="stage-hint" aria-live="polite">Bunny is ready to shuffle</p>
            </div>
            <div class="panel" data-panel></div>
          </div>
        </section>`;

      const spread = root.querySelector('.tarot-spread');
      const hint = root.querySelector('.stage-hint');
      const panel = root.querySelector('[data-panel]');
      for (let i = 0; i < CARDS.length; i++) {
        const b = cardEl(null, false);
        b.disabled = true;
        b.setAttribute('aria-label', `Face-down card ${i + 1}`);
        b.style.setProperty('--i', i);
        b.dataset.n = i;
        spread.appendChild(b);
      }

      panel.innerHTML = `
        <canvas class="tarot-bunny" width="240" height="240" aria-hidden="true"></canvas>
        <p class="panel-text">Bunny shuffles twelve little cards. Pick three without peeking: one for love, one for work, one for luck.</p>
        <p class="panel-text muted">${drewToday() ? 'You already got berries for today\'s reading. Come back tomorrow for more.' : `Your first reading each day gives ${REWARD} berries.`}</p>
        <button class="btn btn-primary btn-block" data-act="shuffle">Shuffle the deck</button>`;
      const bc = panel.querySelector('.tarot-bunny').getContext('2d');
      drawBunny(bc, 120, 130, 1);

      panel.querySelector('[data-act="shuffle"]').addEventListener('click', () => {
        deck = shuffle([...CARDS.keys()]);
        picks = [];
        colour = Math.floor(Math.random() * COLOURS.length);
        spread.querySelectorAll('.tarot-card').forEach((b) => {
          b.style.setProperty('--dx', Math.round(Math.random() * 60 - 30));
          b.style.setProperty('--dy', Math.round(Math.random() * 40 - 20));
          b.style.setProperty('--dr', Math.round(Math.random() * 30 - 15));
        });
        spread.classList.remove('shuffling');
        void spread.offsetWidth;
        spread.classList.add('shuffling');
        root.querySelector('.game-head').outerHTML = head('pick');
        hint.textContent = 'Shuffling…';
        panel.innerHTML = '<p class="panel-text">Breathe in, think of a question, and tap the card that feels right.</p><dl class="tarot-reading" data-picked></dl>';
        const wait = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1000;
        setTimeout(() => {
          if (!spread.isConnected) return;
          spread.classList.remove('shuffling');
          spread.querySelectorAll('.tarot-card').forEach((b) => { b.disabled = false; });
          nextSlot();
        }, wait);
      });

      function nextSlot() {
        root.querySelectorAll('.tarot-slot').forEach((s, i) => s.classList.toggle('next', i === picks.length));
        if (picks.length < 3) hint.textContent = `Tap a card for ${POSITIONS[picks.length].toLowerCase()}`;
      }

      spread.addEventListener('click', (e) => {
        const b = e.target.closest('.tarot-card');
        if (!b || b.disabled || picks.length >= 3) return;
        const id = deck[Number(b.dataset.n)];
        const i = picks.length;
        picks.push(id);
        b.classList.add('taken');
        b.disabled = true;
        const slot = root.querySelector(`[data-slot="${i}"]`);
        const card = cardEl(id, false);
        card.tabIndex = -1;
        card.setAttribute('aria-label', CARDS[id].name);
        slot.querySelector('.tarot-slot-box').appendChild(card);
        requestAnimationFrame(() => setTimeout(() => card.classList.add('flipped'), 200));
        root.querySelector('[data-picked]').insertAdjacentHTML('beforeend',
          `<div><dt>${POSITIONS[i]}</dt><dd>${CARDS[id].name}</dd></div>`);
        nextSlot();
        if (picks.length === 3) {
          spread.querySelectorAll('.tarot-card').forEach((c) => { c.disabled = true; });
          hint.textContent = 'All three cards are on the table';
          const btn = document.createElement('button');
          btn.className = 'btn btn-primary btn-block';
          btn.textContent = 'Read my cards';
          btn.addEventListener('click', () => {
            const code = `${picks.join('-')}-${colour}`;
            reveal(picks, colour, true);
            history.replaceState(null, '', `#/play/tarotbunny/${code}`);
          });
          panel.appendChild(btn);
          setTimeout(() => btn.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 900);
        }
      });
    }

    function drewToday() {
      try { return localStorage.getItem(DAY_KEY) === today(); } catch { return false; }
    }

    function reveal(p, k, mine) {
      let earned = 0;
      if (mine && window.WALLET && !drewToday()) {
        try { localStorage.setItem(DAY_KEY, today()); } catch { /* ignore */ }
        earned = window.WALLET.earn(REWARD, 'Tarot bunny');
      }
      const c = COLOURS[k];
      const link = `${location.origin}${location.pathname}#/play/tarotbunny/${p.join('-')}-${k}`;
      root.innerHTML = `
        <section class="game tarot">
          ${head('read')}
          ${mine ? '' : '<p class="shop-sub">A friend shared their reading. Want Bunny to draw for you?</p>'}
          <div class="game-body quiz-result">
            <div class="stage quiz-stage"><canvas class="quiz-card-img" aria-label="Reading card: ${p.map((id, i) => `${POSITIONS[i]}, ${CARDS[id].name}`).join('; ')}"></canvas></div>
            <div class="panel">
              <span class="tool-label">${mine ? 'Bunny says' : 'Their reading'}</span>
              <dl class="tarot-reading">
                ${p.map((id, i) => `<div><dt>${POSITIONS[i]}</dt><dd>${CARDS[id][POSITIONS[i].toLowerCase()]}<span>${CARDS[id].name}</span></dd></div>`).join('')}
              </dl>
              <span class="tarot-colour" style="--c: ${c.hex}"><i></i>Lucky colour: ${c.name}</span>
              ${earned ? `<p class="panel-text">${window.WALLET.ICON} +${earned} berries for your wallet</p>` : ''}
              ${mine ? `
                <button class="btn btn-primary btn-block" data-act="save">Save card</button>
                <button class="btn btn-secondary btn-block" data-act="copy">Copy link to share</button>
                <button class="btn btn-secondary btn-block" data-act="again">Draw again</button>
              ` : `
                <button class="btn btn-primary btn-block" data-act="again">Draw my cards</button>
              `}
            </div>
          </div>
        </section>`;
      const card = root.querySelector('.quiz-card-img');
      drawResult(card, p, k);
      document.fonts?.ready.then(() => { if (card.isConnected) drawResult(card, p, k); });
      root.querySelector('[data-act="again"]').addEventListener('click', () => {
        history.replaceState(null, '', '#/play/tarotbunny');
        table();
        window.scrollTo(0, 0);
      });
      root.querySelector('[data-act="save"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const blob = await new Promise((res) => card.toBlob(res, 'image/png'));
        const file = new File([blob], 'bunny-tarot.png', { type: 'image/png' });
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

    if (shared) reveal(shared.picks, shared.colour, false);
    else table();
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    tarotbunny: { title: 'Tarot bunny', back: { href: '#/mystudio', label: 'My studio' }, mount },
  });
})();
