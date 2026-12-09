// Decor shop (#/decor): spend berries on things for your 3D room (My room, myroom.js).
// Separate from the gift shop (shop.js), which is for sending gifts to friends; the two link to each other.
// What you bought is kept in localStorage under pnw.room.decor.v1 as [{ uid, id, at }], so you can own
// two of the same thing. Each item draws itself in a 200 x 200 space with the origin at the bottom centre
// (the same as the room quiz items), and `size` makes big things stand taller in the room.

(() => {
  const KEY = 'pnw.room.decor.v1';
  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';

  // ---------- Drawing helpers ----------
  function ellipse(ctx, x, y, rx, ry, fill, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
  function rr(ctx, x, y, w, h, r, fill) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); }
  function poly(ctx, pts, fill) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  function face(ctx, x, y, s = 1) {
    ctx.fillStyle = '#3b2f3f';
    [-1, 1].forEach((d) => { ctx.beginPath(); ctx.arc(x + d * 9 * s, y, 2.6 * s, 0, 7); ctx.fill(); });
    ctx.strokeStyle = '#3b2f3f'; ctx.lineWidth = 1.8 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y + 3 * s, 3.2 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ellipse(ctx, x - 15 * s, y + 5 * s, 4 * s, 2.6 * s, 'rgba(242,167,195,0.8)');
    ellipse(ctx, x + 15 * s, y + 5 * s, 4 * s, 2.6 * s, 'rgba(242,167,195,0.8)');
  }
  const shadow = (ctx, w = 70) => ellipse(ctx, 0, -3, w, 7, 'rgba(60,40,30,0.1)');
  function heart(ctx, x, y, s, fill) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    ctx.fillStyle = fill; ctx.fill();
  }

  // ---------- Catalogue: cheap first. About 30 to 60 berries a day if you play a few games. ----------
  const ITEMS = {
    cushion: {
      label: 'Heart cushion', price: 20, text: 'A squishy pink heart to sit on',
      draw(ctx) { shadow(ctx, 60); heart(ctx, 0, -50, 52, '#f4a6c0'); heart(ctx, 0, -54, 38, '#f8c4d6'); },
    },
    tulips: {
      label: 'Potted tulips', price: 25, text: 'Three tulips in a little pot',
      draw(ctx) {
        shadow(ctx, 40);
        ctx.strokeStyle = '#7fae74'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        [[-22, -120], [0, -140], [22, -118]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(0, -50); ctx.quadraticCurveTo(x * 0.3, -80, x, y); ctx.stroke(); });
        [[-22, -120, '#f4a6c0'], [0, -140, '#ffffff'], [22, -118, '#f3d98b']].forEach(([x, y, c]) => {
          ctx.beginPath(); ctx.moveTo(x - 13, y - 8); ctx.lineTo(x - 7, y - 20); ctx.lineTo(x, y - 11); ctx.lineTo(x + 7, y - 20); ctx.lineTo(x + 13, y - 8);
          ctx.quadraticCurveTo(x + 13, y + 12, x, y + 12); ctx.quadraticCurveTo(x - 13, y + 12, x - 13, y - 8); ctx.fillStyle = c; ctx.fill();
        });
        poly(ctx, [[-32, -56], [32, -56], [24, -4], [-24, -4]], '#e7a98d');
        rr(ctx, -36, -62, 72, 12, 4, '#f0bca5');
      },
    },
    nightlight: {
      label: 'Bunny night light', price: 35, text: 'A soft glow for sleepy nights',
      draw(ctx) {
        const g = ctx.createRadialGradient(0, -70, 8, 0, -70, 90);
        g.addColorStop(0, 'rgba(255,236,170,0.6)'); g.addColorStop(1, 'rgba(255,236,170,0)');
        ctx.fillStyle = g; ctx.fillRect(-100, -170, 200, 170);
        shadow(ctx, 40);
        rr(ctx, -18, -128, 14, 44, 7, '#fff3d6'); rr(ctx, 4, -128, 14, 44, 7, '#fff3d6');
        ellipse(ctx, 0, -56, 44, 42, '#fff3d6');
        face(ctx, 0, -60, 1);
        rr(ctx, -40, -18, 80, 16, 6, '#c9b8e8');
      },
    },
    stool: {
      label: 'Strawberry stool', price: 40, text: 'A round red stool with seeds',
      draw(ctx) {
        shadow(ctx, 50);
        ctx.strokeStyle = '#c29d7c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        [[-30, -6], [30, -6], [-12, -4], [12, -4]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x * 0.6, -60); ctx.lineTo(x, y); ctx.stroke(); });
        ellipse(ctx, 0, -70, 54, 26, '#ec5a6f');
        ellipse(ctx, 0, -78, 50, 16, '#f07686');
        ctx.fillStyle = '#ffe9a8';
        [[-30, -66], [-10, -60], [12, -64], [32, -68], [-18, -74], [20, -76]].forEach(([x, y]) => { ellipse(ctx, x, y, 2.5, 3.5, '#ffe9a8'); });
        [[-16, -94], [0, -98], [16, -94]].forEach(([x, y], i) => ellipse(ctx, x, y, 12, 5, '#7cc48a', (i - 1) * 0.5));
      },
    },
    books: {
      label: 'Book stack', price: 45, text: 'Picture books with a teacup on top',
      draw(ctx) {
        shadow(ctx, 56);
        [['#c9b8e8', -48, 0], ['#a9cbe8', -44, 6], ['#f4a6c0', -50, -4], ['#f3d98b', -42, 4]].forEach(([c, x, dx], i) => {
          rr(ctx, x + dx, -26 - i * 24, 96 - i * 4, 22, 4, c);
          rr(ctx, x + dx + 6, -22 - i * 24, 6, 14, 2, 'rgba(255,255,255,0.6)');
        });
        rr(ctx, -16, -128, 32, 26, 8, '#ffffff');
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(18, -116, 8, -1.4, 1.4); ctx.stroke();
        ellipse(ctx, 0, -128, 16, 4, '#b9805a');
      },
    },
    cloudlamp: {
      label: 'Cloud lamp', price: 55, text: 'A fluffy cloud that lights up',
      draw(ctx) {
        const g = ctx.createRadialGradient(0, -120, 10, 0, -120, 95);
        g.addColorStop(0, 'rgba(200,225,255,0.55)'); g.addColorStop(1, 'rgba(200,225,255,0)');
        ctx.fillStyle = g; ctx.fillRect(-100, -200, 200, 200);
        shadow(ctx, 36);
        rr(ctx, -4, -80, 8, 76, 3, '#d8cfe6');
        rr(ctx, -30, -12, 60, 10, 5, '#c9b8e8');
        [[-36, -112, 26], [-8, -132, 32], [26, -116, 28], [2, -104, 30]].forEach(([x, y, r]) => ellipse(ctx, x, y, r, r * 0.9, '#ffffff'));
        face(ctx, -2, -114, 0.9);
      },
    },
    fishbowl: {
      label: 'Fish bowl', price: 60, text: 'A round bowl with a little orange fish',
      draw(ctx) {
        shadow(ctx, 50);
        ellipse(ctx, 0, -62, 56, 54, 'rgba(200,230,250,0.75)');
        ctx.save(); ctx.beginPath(); ctx.ellipse(0, -62, 56, 54, 0, 0, 7); ctx.clip();
        ctx.fillStyle = 'rgba(150,200,235,0.6)'; ctx.fillRect(-60, -82, 120, 80);
        ellipse(ctx, 0, -14, 50, 12, '#f3d98b');
        ctx.restore();
        ellipse(ctx, 0, -112, 34, 7, 'rgba(255,255,255,0.9)');
        ellipse(ctx, 6, -58, 16, 10, '#f5a35c');
        poly(ctx, [[-8, -58], [-22, -68], [-22, -48]], '#f5a35c');
        ellipse(ctx, 14, -60, 2, 2, '#3b2f3f');
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
        [[30, -84, 4], [36, -96, 3]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); });
        ctx.strokeStyle = '#7fae74'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-26, -14); ctx.quadraticCurveTo(-36, -40, -24, -60); ctx.stroke();
      },
    },
    record: {
      label: 'Record player', price: 75, text: 'Plays slow songs on rainy days',
      draw(ctx) {
        shadow(ctx, 70);
        rr(ctx, -66, -62, 132, 58, 10, '#d9b99b');
        rr(ctx, -66, -66, 132, 12, 6, '#e8cfb4');
        ellipse(ctx, -10, -66, 42, 10, '#3b2f3f');
        ellipse(ctx, -10, -66, 14, 4, '#f4a6c0');
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(48, -70); ctx.lineTo(40, -92); ctx.lineTo(14, -72); ctx.stroke();
        rr(ctx, 40, -46, 14, 14, 7, '#f3d98b');
        ctx.fillStyle = '#c2386f';
        [[-56, -120], [-30, -138]].forEach(([x, y]) => { ellipse(ctx, x, y, 7, 5, '#c2386f', -0.4); ctx.fillRect(x + 5, y - 28, 3, 28); });
      },
    },
    teddy: {
      label: 'Big teddy bear', price: 90, text: 'Almost as tall as you, very huggable',
      size: 1.3,
      draw(ctx) {
        shadow(ctx, 60);
        ellipse(ctx, -34, -18, 24, 16, '#d6a77c'); ellipse(ctx, 34, -18, 24, 16, '#d6a77c');
        ellipse(ctx, 0, -60, 52, 50, '#d6a77c');
        ellipse(ctx, 0, -52, 30, 32, '#f1d9bf');
        ellipse(ctx, -54, -70, 16, 24, '#d6a77c', 0.4); ellipse(ctx, 54, -70, 16, 24, '#d6a77c', -0.4);
        ellipse(ctx, -36, -170, 18, 18, '#d6a77c'); ellipse(ctx, 36, -170, 18, 18, '#d6a77c');
        ellipse(ctx, -36, -170, 9, 9, '#f1d9bf'); ellipse(ctx, 36, -170, 9, 9, '#f1d9bf');
        ellipse(ctx, 0, -136, 46, 42, '#d6a77c');
        ellipse(ctx, 0, -124, 18, 14, '#f1d9bf');
        ellipse(ctx, 0, -130, 6, 4, '#3b2f3f');
        face(ctx, 0, -138, 1.1);
        poly(ctx, [[-20, -98], [0, -92], [-20, -84]], '#f4a6c0'); poly(ctx, [[20, -98], [0, -92], [20, -84]], '#f4a6c0');
      },
    },
    armchair: {
      label: 'Bunny armchair', price: 110, text: 'A puffy chair with bunny ears',
      size: 1.3,
      draw(ctx) {
        shadow(ctx, 80);
        rr(ctx, -26, -178, 18, 60, 9, '#c9b8e8'); rr(ctx, 8, -178, 18, 60, 9, '#c9b8e8');
        rr(ctx, -21, -170, 8, 44, 4, '#f4c6d9'); rr(ctx, 13, -170, 8, 44, 4, '#f4c6d9');
        rr(ctx, -62, -140, 124, 100, 40, '#c9b8e8');
        rr(ctx, -82, -82, 38, 74, 18, '#b9a6dc'); rr(ctx, 44, -82, 38, 74, 18, '#b9a6dc');
        rr(ctx, -50, -62, 100, 40, 16, '#ddd0f1');
        rr(ctx, -70, -14, 10, 12, 3, '#c29d7c'); rr(ctx, 60, -14, 10, 12, 3, '#c29d7c');
        heart(ctx, 0, -104, 16, '#f4a6c0');
      },
    },
    lighttree: {
      label: 'Fairy-light tree', price: 130, text: 'A little pine with warm lights, for every season',
      size: 1.4,
      draw(ctx) {
        shadow(ctx, 50);
        rr(ctx, -30, -38, 60, 34, 6, '#e7a98d');
        rr(ctx, -6, -56, 12, 20, 3, '#b9805a');
        poly(ctx, [[0, -196], [-46, -126], [46, -126]], '#7fae74');
        poly(ctx, [[0, -164], [-60, -92], [60, -92]], '#88b97c');
        poly(ctx, [[0, -130], [-72, -52], [72, -52]], '#7fae74');
        ctx.fillStyle = '#ffe9a8';
        [[-20, -150], [14, -140], [-34, -110], [30, -104], [0, -112], [-50, -66], [-14, -76], [22, -70], [54, -62]].forEach(([x, y]) => {
          ellipse(ctx, x, y, 7, 7, 'rgba(255,233,168,0.45)'); ellipse(ctx, x, y, 3.5, 3.5, '#fff3c4');
        });
        poly(ctx, [[0, -210], [5, -199], [17, -199], [7, -192], [11, -180], [0, -187], [-11, -180], [-7, -192], [-17, -199], [-5, -199]], '#f3d98b');
      },
    },
    sakura: {
      label: 'Cherry blossom tree', price: 150, text: 'A small indoor tree in full bloom',
      size: 1.5,
      draw(ctx) {
        shadow(ctx, 50);
        rr(ctx, -34, -40, 68, 36, 8, '#ffffff');
        rr(ctx, -34, -40, 68, 8, 4, '#eadde3');
        ctx.strokeStyle = '#9b6b52'; ctx.lineWidth = 12; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -40); ctx.quadraticCurveTo(-8, -90, 4, -120); ctx.stroke();
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(2, -100); ctx.lineTo(-38, -130); ctx.moveTo(4, -110); ctx.lineTo(40, -138); ctx.stroke();
        [[-40, -146, 34], [0, -168, 40], [42, -150, 34], [-14, -132, 30], [22, -130, 30]].forEach(([x, y, r]) => ellipse(ctx, x, y, r, r * 0.85, '#f9d4e0'));
        ctx.fillStyle = '#f4a6c0';
        [[-50, -150], [-20, -176], [14, -182], [40, -160], [-8, -140], [28, -134], [56, -144], [-36, -128]].forEach(([x, y]) => ellipse(ctx, x, y, 5, 5, '#f4a6c0'));
        ellipse(ctx, -60, -20, 5, 3, '#f9d4e0', 0.5); ellipse(ctx, 58, -14, 5, 3, '#f9d4e0', -0.4);
      },
    },
  };

  // ---------- What you own ----------
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter((x) => ITEMS[x.id]) : []; } catch { return []; } };
  const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } };
  function buy(id) {
    const it = ITEMS[id];
    if (!it || !window.WALLET?.spend(it.price, `Bought ${it.label.toLowerCase()} for your room`)) return null;
    const entry = { uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), id, at: Date.now() };
    write([...read(), entry]);
    return entry;
  }
  function paint(canvas, id) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(canvas.width / 200, 0, 0, canvas.height / 200, canvas.width / 2, canvas.height);
    ITEMS[id]?.draw(ctx);
  }

  // ---------- Shop page ----------
  function mount(root) {
    const W = window.WALLET;
    let justBought = null;

    function render() {
      const bal = W.balance();
      const mine = read();
      const count = (id) => mine.filter((x) => x.id === id).length;
      root.innerHTML = `
        <section class="game shop decor-shop">
          <div class="game-head">
            <a class="back-link" href="#/room">${ARROW_LEFT}My room</a>
            <h1>Decor shop</h1>
            <p class="shop-sub">Spend berries on things for your room. They show up in your room right away, and you can move them in Arrange.</p>
          </div>

          <div class="wallet-bar">
            <div class="wallet-total">${W.ICON}<span><strong>${bal}</strong> ${bal === 1 ? 'berry' : 'berries'}</span></div>
            <div class="wallet-actions">
              ${W.canClaimDaily()
                ? `<button class="btn btn-primary btn-sm" data-act="daily">Collect daily ${W.DAILY}</button>`
                : '<a class="btn btn-secondary btn-sm" href="#/games">Play for more berries</a>'}
              <a class="btn btn-secondary btn-sm" href="#/berries">Get berries</a>
              <a class="btn btn-secondary btn-sm" href="#/shop">Gift shop</a>
            </div>
          </div>

          ${justBought ? `
            <div class="panel back-note decor-done">
              <p><strong>${ITEMS[justBought].label} is in your room.</strong> Open Arrange to put it where you like.</p>
              <a class="btn btn-primary btn-sm" href="#/room">Go to my room</a>
            </div>` : ''}

          <div class="gift-grid">
            ${Object.entries(ITEMS).map(([id, it]) => `
              <article class="gift-card">
                <div class="gift-art"><canvas data-decor="${id}" width="240" height="240" aria-hidden="true"></canvas></div>
                <div class="gift-body">
                  <h3>${it.label}</h3>
                  <p>${it.text}${count(id) ? ` <span class="decor-owned">You have ${count(id)}</span>` : ''}</p>
                  <div class="gift-foot">
                    <span class="price">${W.ICON}${it.price}</span>
                    <button class="btn btn-sm ${bal >= it.price ? 'btn-primary' : 'btn-secondary'}" data-buy="${id}" ${bal >= it.price ? '' : 'disabled'}>
                      ${bal >= it.price ? 'Buy' : `Need ${it.price - bal} more`}
                    </button>
                  </div>
                </div>
              </article>`).join('')}
          </div>
        </section>`;
      root.querySelectorAll('canvas[data-decor]').forEach((c) => paint(c, c.dataset.decor));
      root.querySelector('[data-act="daily"]')?.addEventListener('click', () => { W.claimDaily(); render(); });
      root.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        if (buy(b.dataset.buy)) { justBought = b.dataset.buy; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      }));
    }
    render();
  }

  window.DECOR = { ITEMS, owned: read, buy, paint };
  window.VIEWS = Object.assign(window.VIEWS || {}, {
    decor: { title: 'Decor shop', mount },
  });
})();
