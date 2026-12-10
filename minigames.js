// Mini games (#/games[/<group>]): every short game on the site in one place.
// window.MINIGAMES is the one list of games; My burrow reads it too.
// art: a key into ART below, a small flat drawing for the card picture.

(() => {
  const ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>';

  const GROUPS = [
    { id: 'daily', label: 'Once a day' },
    { id: 'quiz', label: 'Quizzes' },
    { id: 'send', label: 'Make and send' },
    { id: 'play', label: 'Quick play' },
  ];


  // Small flat drawings, one per game, in a 120 x 120 space.
  const PINK = '#f2b8cb', ACCENT = '#c2386f', CREAM = '#f6e7cf', TAN = '#e2b77f', GREEN = '#7fae74', BLUE = '#d6e4f0', SHADOW = 'rgba(0,0,0,0.06)';
  const ell = (c, x, y, rx, ry, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fillStyle = f; c.fill(); };
  const box = (c, x, y, w, h, r, f) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
  const heart = (c, x, y, r, f) => {
    c.beginPath(); c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
    c.fillStyle = f; c.fill();
  };
  const berry = (c, x, y, r) => {
    c.beginPath(); c.moveTo(x, y + r * 1.1); c.bezierCurveTo(x - r * 1.3, y + r * 0.2, x - r, y - r, x, y - r * 0.8);
    c.bezierCurveTo(x + r, y - r, x + r * 1.3, y + r * 0.2, x, y + r * 1.1); c.fillStyle = '#e0406e'; c.fill();
    ell(c, x, y - r * 0.85, r * 0.6, r * 0.25, GREEN);
  };
  const ART = {
    cookie(c) {
      ell(c, 60, 96, 40, 5, SHADOW);
      ell(c, 42, 64, 26, 20, TAN, 0.45); ell(c, 78, 64, 26, 20, TAN, -0.45);
      ell(c, 60, 74, 10, 16, '#cf9d62');
      c.save(); c.translate(60, 80); c.rotate(0.15); box(c, -4, 0, 40, 11, 2, '#fff'); box(c, 22, 4, 10, 3, 1.5, PINK); c.restore();
    },
    tarot(c) {
      ell(c, 60, 104, 42, 5, SHADOW);
      [[-0.3, 38], [0, 60], [0.3, 82]].forEach(([a, x], i) => {
        c.save(); c.translate(x, 64); c.rotate(a);
        box(c, -16, -26, 32, 52, 5, i === 1 ? ACCENT : PINK); box(c, -11, -21, 22, 42, 3, i === 1 ? '#d9628f' : '#f7d0dc');
        heart(c, 0, 0, 5, '#fff'); c.restore();
      });
    },
    giftquiz(c) {
      ell(c, 60, 102, 38, 5, SHADOW);
      box(c, 28, 52, 64, 46, 6, PINK); box(c, 24, 42, 72, 16, 5, '#f7c9d7');
      box(c, 54, 42, 12, 56, 2, ACCENT);
      ell(c, 50, 36, 11, 7, ACCENT, 0.5); ell(c, 70, 36, 11, 7, ACCENT, -0.5); ell(c, 60, 40, 5, 5, '#a82d5e');
    },
    room(c) {
      box(c, 18, 22, 84, 76, 8, '#fbe9ef'); box(c, 18, 82, 84, 16, 0, TAN);
      box(c, 30, 32, 26, 22, 3, BLUE); box(c, 42, 32, 2, 22, 0, '#fff'); box(c, 30, 42, 26, 2, 0, '#fff');
      box(c, 64, 62, 30, 20, 6, ACCENT); box(c, 60, 56, 8, 26, 4, '#a82d5e'); box(c, 90, 56, 8, 26, 4, '#a82d5e');
      box(c, 72, 38, 2, 22, 1, '#b58a5e'); c.beginPath(); c.moveTo(64, 40); c.lineTo(82, 40); c.lineTo(78, 30); c.lineTo(68, 30); c.fillStyle = CREAM; c.fill();
    },
    bestie(c) {
      ell(c, 60, 100, 38, 5, SHADOW);
      heart(c, 48, 60, 22, PINK); heart(c, 72, 64, 22, ACCENT);
    },
    cake(c) {
      ell(c, 60, 98, 44, 6, '#e6e0f0');
      box(c, 22, 58, 76, 36, 6, '#fff8f1'); box(c, 22, 72, 76, 6, 0, PINK); box(c, 30, 40, 60, 22, 6, '#fff8f1');
      [44, 60, 76].forEach((x) => berry(c, x, 36, 7));
    },
    lantern(c) {
      ell(c, 60, 58, 40, 40, '#fdf1dc');
      box(c, 52, 14, 16, 8, 2, '#b58a5e');
      c.beginPath(); c.moveTo(40, 22); c.lineTo(80, 22); c.quadraticCurveTo(96, 60, 76, 94); c.lineTo(44, 94); c.quadraticCurveTo(24, 60, 40, 22); c.fillStyle = PINK; c.fill();
      box(c, 46, 90, 28, 8, 2, '#b58a5e'); ell(c, 60, 66, 9, 12, '#ffe39a');
    },
    egg(c) {
      ell(c, 60, 100, 30, 5, SHADOW);
      c.beginPath(); c.moveTo(60, 20); c.bezierCurveTo(88, 20, 94, 72, 88, 82); c.bezierCurveTo(80, 100, 40, 100, 32, 82); c.bezierCurveTo(26, 72, 32, 20, 60, 20); c.fillStyle = CREAM; c.fill();
      ell(c, 48, 50, 6, 5, PINK); ell(c, 72, 42, 4, 4, PINK); ell(c, 68, 72, 7, 6, PINK);
      c.strokeStyle = '#c9a87a'; c.lineWidth = 2.5; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(34, 60); c.lineTo(44, 54); c.lineTo(52, 62); c.lineTo(60, 54); c.lineTo(68, 62); c.lineTo(76, 54); c.lineTo(86, 60); c.stroke();
    },
    basket(c) {
      ell(c, 60, 102, 42, 5, SHADOW);
      c.strokeStyle = '#b58a5e'; c.lineWidth = 5; c.beginPath(); c.arc(60, 58, 30, Math.PI, 0); c.stroke();
      [44, 60, 76, 52, 68].forEach((x, i) => berry(c, x, i < 3 ? 58 : 50, 9));
      c.beginPath(); c.moveTo(22, 62); c.lineTo(98, 62); c.lineTo(88, 98); c.lineTo(32, 98); c.fillStyle = TAN; c.fill();
      box(c, 26, 74, 68, 4, 2, '#cf9d62'); box(c, 30, 86, 60, 4, 2, '#cf9d62');
    },
    postcard(c) {
      c.save(); c.translate(60, 62); c.rotate(-0.08);
      box(c, -44, -32, 88, 60, 4, '#fbf7f0');
      c.fillStyle = '#ead9df'; c.fillRect(-2, -24, 2, 44);
      box(c, 16, -26, 20, 24, 2, ACCENT); heart(c, 26, -15, 5, '#fff');
      [-14, -4, 6].forEach((y) => box(c, -36, y, 28, 3, 1.5, '#d8cfe0'));
      [6, 14].forEach((y) => box(c, 8, y, 28, 3, 1.5, '#d8cfe0'));
      c.restore();
    },
    tree(c) {
      ell(c, 60, 104, 34, 5, SHADOW);
      box(c, 54, 88, 12, 12, 2, '#8a5a3a'); box(c, 44, 94, 32, 12, 3, '#c74a5a');
      [[22, 50, 90], [30, 38, 74], [38, 26, 58]].forEach(([h, top, base]) => { c.beginPath(); c.moveTo(60, top - 10); c.lineTo(60 + h + 6, base); c.lineTo(60 - h - 6, base); c.closePath(); c.fillStyle = '#2f5d50'; c.fill(); });
      [[50, 52, ACCENT], [70, 60, '#e8b94a'], [44, 78, '#e8b94a'], [62, 80, PINK], [78, 84, ACCENT], [58, 40, PINK]].forEach(([x, y, f]) => ell(c, x, y, 4.5, 4.5, f));
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 4 : 9; c.lineTo(60 + Math.cos(a) * r, 18 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#e8b94a'; c.fill();
    },
    bigtree(c) {
      ell(c, 60, 106, 44, 5, SHADOW);
      box(c, 54, 92, 12, 12, 2, '#8a5a3a');
      [[30, 58, 96], [36, 42, 78], [42, 28, 60]].forEach(([h, top, base], i) => { const w = 18 + i * 8; c.beginPath(); c.moveTo(60, top - 14); c.lineTo(60 + w + 14, base); c.lineTo(60 - w - 14, base); c.closePath(); c.fillStyle = '#2f5d50'; c.fill(); });
      [[46, 40], [72, 46], [56, 58], [38, 70], [80, 70], [62, 76], [30, 90], [48, 88], [74, 90], [90, 88], [52, 30], [66, 34]].forEach(([x, y], i) => ell(c, x, y, 3.5, 3.5, [ACCENT, '#e8b94a', PINK, '#fff'][i % 4]));
      box(c, 64, 62, 10, 8, 1.5, '#fbf7f0'); box(c, 36, 78, 10, 8, 1.5, '#fbf7f0');
      c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 4 : 9; c.lineTo(60 + Math.cos(a) * r, 14 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#e8b94a'; c.fill();
    },
    memory(c) {
      [[26, 26, ACCENT], [62, 26, '#fff'], [26, 62, '#fff'], [62, 62, PINK]].forEach(([x, y, f]) => box(c, x, y, 32, 32, 6, f));
      c.strokeStyle = '#ead9df'; c.lineWidth = 2; [[62, 26], [26, 62]].forEach(([x, y]) => { c.beginPath(); c.roundRect(x + 1, y + 1, 30, 30, 5); c.stroke(); });
      heart(c, 78, 44, 9, PINK); heart(c, 42, 80, 9, PINK);
    },
    xmasquiz(c) {
      const C = window.XMAS_CHARACTERS;
      if (!C) return;
      c.save(); c.translate(60, 110); c.scale(0.48, 0.48); C.jingle.draw(c); c.restore();
    },
  };
  const draw = (canvas) => {
    const c = canvas.getContext('2d'); const k = canvas.width / 120;
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 120, 120);
    ART[canvas.dataset.art]?.(c);
  };

  const MINIGAMES = [
    { group: 'daily', title: 'Bunny fortune cookie', text: 'Crack one cookie a day for a cute fortune, a lucky colour and a lucky number.', href: '#/play/bunnycookie', art: 'cookie', earn: '+5 berries a day, more on a streak', cta: 'Crack today\'s cookie' },
    { group: 'daily', title: 'Tarot bunny draw', text: 'Pick three face-down cards for love, work and luck. Save the card or send the link.', href: '#/play/tarot', art: 'tarot', earn: '+8 berries a day', cta: 'Draw cards' },
    { group: 'quiz', title: 'Which little gift are you?', text: 'Seven cozy questions and a result card to save and share.', href: '#/quiz', art: 'giftquiz', earn: '+10 berries the first time', cta: 'Take the quiz' },
    { group: 'quiz', title: 'Which Christmas character are you?', text: 'Fifteen December questions, eight Christmas friends. Send yours and see if you match.', href: '#/play/xmasquiz', art: 'xmasquiz', earn: '+50 berries the first time', cta: 'Take the quiz' },
    { group: 'quiz', title: 'Which room are you?', text: 'Six questions about home. Your answer unlocks a decoration for your room.', href: '#/play/roomquiz', art: 'room', earn: '+10 berries and a room item', cta: 'Take the quiz' },
    { group: 'quiz', title: 'Bestie test', text: 'Answer eight questions, send the link to a friend, and get your bestie score card.', href: '#/play/bestie', art: 'bestie', earn: '+10 berries per friend', cta: 'Play' },
    { group: 'send', title: 'Christmas postcard', text: 'Pick a front, write to someone you love, add a stamp and send the link. Opening it gives them 50 berries.', href: '#/play/postcard', art: 'postcard', earn: '+50 berries the first time', cta: 'Write a postcard' },
    { group: 'send', title: 'Christmas tree fortune', text: 'Hang ornaments, add a topper and lights, then read what your tree says about your next year. Send it to a friend.', href: '#/play/xmastree', art: 'tree', earn: '+10 berries for your first tree', cta: 'Decorate' },
    { group: 'send', title: 'The big wish tree', text: 'One tree for everyone. Hang one decoration with a wish, then tap the others to read their wishes.', href: '#/play/wishtree', art: 'bigtree', earn: 'One decoration per person', cta: 'Hang a wish' },
    { group: 'send', title: 'Cake for a friend', text: 'Stack and frost a tiny cake, then send it as a birthday link.', href: '#/play/cake', art: 'cake', earn: '+15 berries for your first cake each day', cta: 'Bake' },
    { group: 'send', title: 'Wish lantern', text: 'Decorate a paper lantern, write a wish, and watch it float up with the other wishes.', href: '#/play/wishlantern', art: 'lantern', earn: '+10 berries the first time', cta: 'Make a wish' },
    { group: 'send', title: 'Pet name generator', text: 'Spin the reels for a name, hatch a little pet, and let it move into your burrow.', href: '#/play/petname', art: 'egg', earn: '+10 berries for your first pet each day', cta: 'Spin' },
    { group: 'play', title: 'Berry basket', text: 'Catch falling strawberries for 45 seconds. Every berry goes to your wallet.', href: '#/play/berrybasket', art: 'basket', earn: '1 berry per catch', cta: 'Play' },
    { group: 'play', title: 'Seasonal memory', text: 'Find 8 pairs in Christmas, Loy Krathong or Songkran tiles, then send a friend your score to beat.', href: '#/play/memorymatch', art: 'memory', earn: '10 to 20 berries a round', cta: 'Play' },
  ];

  const card = (g) => `
    <a href="${g.href}" class="studio-card">
      <div class="gift-art"><canvas data-art="${g.art}" width="240" height="240" aria-hidden="true"></canvas></div>
      <div class="gift-body">
        <span class="item-meta">${g.earn}</span>
        <h3>${g.title}</h3>
        <p>${g.text}</p>
        <span class="studio-cta">${g.cta}${ARROW}</span>
      </div>
    </a>`;

  function mount(root, rest) {
    const active = GROUPS.some((t) => t.id === rest[0]) ? rest[0] : 'all';
    const list = active === 'all' ? MINIGAMES : MINIGAMES.filter((g) => g.group === active);
    const count = (id) => MINIGAMES.filter((g) => g.group === id).length;

    root.innerHTML = `
      <section class="game minigames">
        <div class="game-head">
          <h1>Mini games</h1>
          <p class="shop-sub">Short games, one to three minutes each. Every one earns berries for your burrow.</p>
        </div>

        <nav class="tabs" aria-label="Filter mini games">
          <a href="#/games" class="tab ${active === 'all' ? 'active' : ''}"${active === 'all' ? ' aria-current="page"' : ''}>All<span class="count">${MINIGAMES.length}</span></a>
          ${GROUPS.map((t) => `<a href="#/games/${t.id}" class="tab ${active === t.id ? 'active' : ''}"${active === t.id ? ' aria-current="page"' : ''}>${t.label}<span class="count">${count(t.id)}</span></a>`).join('')}
        </nav>

        <div class="studio-grid">${list.map(card).join('')}</div>
      </section>
    `;
    root.querySelectorAll('canvas[data-art]').forEach(draw);
  }

  window.MINIGAMES = MINIGAMES;
  window.MINIGAMES.draw = draw;
  window.VIEWS = Object.assign(window.VIEWS || {}, {
    games: { title: 'Mini games', mount },
  });
})();
