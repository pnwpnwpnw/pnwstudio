// Get berries (#/berries): a MOCK-UP of berry packs for sale. No payment is taken and nothing is added.
// Reached from the berry chip in the top bar, the profile menu, My studio, the gift shop and the decor shop.
//
// Pricing, against what playing gives (games 5 to 20, daily visit 20, opening a gift 10, so about
// 40 berries on a normal day) and what things cost (decor 20 to 150, gifts 25 to 150):
//   - a pack is a shortcut of a few days of playing, never something you can't earn for free
//   - packs stop at 99 THB, a monthly limit of 300 THB, no timers, no "only today", no random rewards
//   - the first-pack and festive packs add one named thing, so you see exactly what you get
// The real checkout is planned as Stripe (PromptPay QR and cards) at launch; see docs/TECH_STACK.md.

(() => {
  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';
  const FREE_PER_DAY = 40;
  const MONTHLY_LIMIT = 300;

  // ---------- Packs ----------
  // berries + bonus is what you'd get. extra: a decor item id (decor.js) added with the pack.
  const PACKS = [
    { id: 'handful', label: 'A handful', berries: 100, bonus: 0, thb: 19, art: 3, text: 'Enough for a cushion and a pot of tulips.' },
    { id: 'basket', label: 'A basket', berries: 250, bonus: 30, thb: 49, art: 6, text: 'A record player and a cloud lamp, with some left over.' },
    { id: 'crate', label: 'A crate', berries: 500, bonus: 100, thb: 99, art: 10, text: 'Most of a room: an armchair, a teddy and a tree.' },
  ];
  const SPECIAL = [
    { id: 'first', label: 'First pack', berries: 150, bonus: 0, thb: 19, extra: 'cushion', once: true,
      tag: 'Once per person', text: '150 berries and a heart cushion for your room.' },
    { id: 'christmas', label: 'Christmas pack', berries: 200, bonus: 0, thb: 59, extra: 'lighttree', month: 11,
      tag: 'In December', text: '200 berries and a fairy-light tree for your room.' },
  ];
  const ALL = [...PACKS, ...SPECIAL];
  const days = (n) => Math.max(1, Math.round(n / FREE_PER_DAY));

  // ---------- Drawings: a pile of strawberries, bigger for bigger packs ----------
  function berry(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(12, -10, 13, 2, 0, 13); ctx.bezierCurveTo(-13, 2, -12, -10, 0, -10);
    ctx.fillStyle = '#e0406e'; ctx.fill();
    ctx.fillStyle = '#7fae74';
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(-7, -13); ctx.lineTo(-3, -9); ctx.lineTo(0, -15); ctx.lineTo(3, -9); ctx.lineTo(7, -13); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd9e3';
    [[-4, -3], [4, -3], [0, 2], [-3, 7], [3, 7]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(a, b, 1, 0, 7); ctx.fill(); });
    ctx.restore();
  }
  // Fixed spots so the piles grow from the bottom up
  const SPOTS = [[60, 84], [42, 86], [78, 86], [51, 70], [69, 70], [33, 72], [87, 72], [60, 56], [42, 58], [78, 58]];
  function drawPack(canvas, n) {
    const ctx = canvas.getContext('2d');
    const s = canvas.width / 120;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, 120, 120);
    ctx.beginPath(); ctx.ellipse(60, 100, 40, 6, 0, 0, 7); ctx.fillStyle = 'rgba(60,40,30,0.07)'; ctx.fill();
    if (n >= 10) { // crate
      ctx.fillStyle = '#d9b99b'; ctx.beginPath(); ctx.roundRect(22, 72, 76, 28, 4); ctx.fill();
      ctx.fillStyle = '#c9a585'; ctx.fillRect(22, 84, 76, 3);
    } else if (n >= 6) { // basket
      ctx.strokeStyle = '#c9a585'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(60, 78, 34, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#e8cfb4'; ctx.beginPath(); ctx.moveTo(24, 78); ctx.lineTo(96, 78); ctx.lineTo(88, 100); ctx.lineTo(32, 100); ctx.closePath(); ctx.fill();
    }
    const spots = SPOTS.slice(0, n).map(([x, y]) => (n >= 6 ? [x, y - 10] : [x, y + 4]));
    spots.slice().reverse().forEach(([x, y]) => berry(ctx, x, y, n >= 6 ? 1.05 : 1.3));
    if (n >= 10) { ctx.fillStyle = '#d9b99b'; ctx.beginPath(); ctx.roundRect(22, 86, 76, 14, 4); ctx.fill(); }
    if (n >= 6 && n < 10) { ctx.fillStyle = '#e8cfb4'; ctx.beginPath(); ctx.moveTo(26, 84); ctx.lineTo(94, 84); ctx.lineTo(88, 100); ctx.lineTo(32, 100); ctx.closePath(); ctx.fill(); }
  }

  // ---------- Page ----------
  function mount(root) {
    const W = window.WALLET;
    const D = window.DECOR;
    let picked = null;     // pack id in the checkout sheet
    let method = 'promptpay';

    const art = (p) => (p.extra && D?.ITEMS[p.extra]
      ? `<canvas data-decor="${p.extra}" width="240" height="240" aria-hidden="true"></canvas>`
      : `<canvas data-pack="${p.art}" width="240" height="240" aria-hidden="true"></canvas>`);
    const total = (p) => p.berries + p.bonus;
    const thb = (n) => `${n} THB`;

    const card = (p) => `
      <article class="gift-card pack-card">
        <div class="gift-art">${art(p)}</div>
        <div class="gift-body">
          ${p.tag ? `<span class="pack-tag">${p.tag}</span>` : ''}
          <h3>${p.label}</h3>
          <p class="pack-amount">${W.ICON}<strong>${total(p)}</strong> berries${p.bonus ? ` <span class="pack-bonus">${p.berries} + ${p.bonus} bonus</span>` : ''}</p>
          <p>${p.text} About ${days(total(p))} ${days(total(p)) === 1 ? 'day' : 'days'} of playing.</p>
          <div class="gift-foot">
            <span class="price">${thb(p.thb)}</span>
            <button class="btn btn-sm btn-primary" data-pick="${p.id}">Choose</button>
          </div>
        </div>
      </article>`;

    function sheet(p) {
      return `
        <div class="modal pay-sheet" data-close>
          <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="pay-title">
            <p class="pay-soon"><strong>Coming soon.</strong> Buying berries isn't open yet. No payment is taken and no berries are added.</p>
            <h3 id="pay-title">${p.label}</h3>
            <dl class="pay-lines">
              <div><dt>Berries</dt><dd>${total(p)}</dd></div>
              ${p.extra && D?.ITEMS[p.extra] ? `<div><dt>For your room</dt><dd>${D.ITEMS[p.extra].label}</dd></div>` : ''}
              <div class="pay-total"><dt>Total</dt><dd>${thb(p.thb)}</dd></div>
            </dl>
            <div class="tabs pay-methods" role="radiogroup" aria-label="Pay with">
              <button type="button" class="tab ${method === 'promptpay' ? 'active' : ''}" role="radio" aria-checked="${method === 'promptpay'}" data-method="promptpay">PromptPay</button>
              <button type="button" class="tab ${method === 'card' ? 'active' : ''}" role="radio" aria-checked="${method === 'card'}" data-method="card">Card</button>
            </div>
            ${method === 'promptpay' ? `
              <div class="pay-slot">
                <div class="pay-qr" aria-hidden="true"></div>
                <p>Scan the QR code with any Thai banking app. It will appear here once payments open.</p>
              </div>` : `
              <div class="pay-slot pay-card">
                <label>Card number<input disabled placeholder="1234 5678 9012 3456" /></label>
                <div class="pay-row">
                  <label>Expiry<input disabled placeholder="MM / YY" /></label>
                  <label>CVC<input disabled placeholder="123" /></label>
                </div>
                <p>Visa, Mastercard and JCB, through Stripe.</p>
              </div>`}
            <button class="btn btn-primary pay-btn" disabled>Pay ${thb(p.thb)}</button>
            <button class="btn btn-secondary btn-sm" data-close>Close</button>
          </div>
        </div>`;
    }

    function render() {
      const bal = W.balance();
      const month = new Date().getMonth();
      const specials = SPECIAL.filter((p) => p.month === undefined || p.month === month);
      root.innerHTML = `
        <section class="game shop berries-page">
          <div class="game-head">
            <a class="back-link" href="#/mystudio">${ARROW_LEFT}My studio</a>
            <h1>Get berries</h1>
            <p class="shop-sub">Every berry can be earned by playing. A pack is a shortcut if you want something for your room sooner.</p>
          </div>

          <div class="wallet-bar">
            <div class="wallet-total">${W.ICON}<span><strong>${bal}</strong> ${bal === 1 ? 'berry' : 'berries'}</span></div>
            <div class="wallet-actions">
              ${W.canClaimDaily()
                ? `<button class="btn btn-primary btn-sm" data-act="daily">Collect daily ${W.DAILY}</button>`
                : '<span class="muted wallet-note">Daily berries collected</span>'}
              <a class="btn btn-secondary btn-sm" href="#/decor">Decor shop</a>
            </div>
          </div>

          <h2 class="shop-title">Free, every day</h2>
          <ul class="free-ways">
            <li><strong>${W.DAILY}</strong><span>Daily visit</span></li>
            <li><strong>5 to 20</strong><span>Each mini game</span></li>
            <li><strong>${W.OPEN_BERRIES}</strong><span>Opening a gift from a friend</span></li>
            <li><a class="text-link" href="#/games">Play a game</a></li>
          </ul>

          <h2 class="shop-title">Berry packs</h2>
          <div class="gift-grid pack-grid">${PACKS.map(card).join('')}</div>

          ${specials.length ? `
            <h2 class="shop-title">With something for your room</h2>
            <div class="gift-grid pack-grid">${specials.map(card).join('')}</div>` : ''}

          <div class="panel pack-rules">
            <h3>Good to know</h3>
            <ul>
              <li>Everything in the shops can also be bought with berries you earn by playing.</li>
              <li>You can spend up to ${MONTHLY_LIMIT} THB a month. Packs have no timers and no surprise rewards.</li>
              <li>Berries don't expire. They're saved on this device, so use a save code to move them.</li>
              <li>Under 13? Ask a grown-up before you buy.</li>
            </ul>
          </div>
        </section>
        ${picked ? sheet(ALL.find((p) => p.id === picked)) : ''}`;

      root.querySelectorAll('canvas[data-pack]').forEach((c) => drawPack(c, +c.dataset.pack));
      root.querySelectorAll('canvas[data-decor]').forEach((c) => D?.paint(c, c.dataset.decor));
      root.querySelector('[data-act="daily"]')?.addEventListener('click', () => { W.claimDaily(); render(); });
      root.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { picked = b.dataset.pick; render(); root.querySelector('.pay-sheet [data-method].active')?.focus(); }));
      root.querySelectorAll('[data-method]').forEach((b) => b.addEventListener('click', () => { method = b.dataset.method; render(); root.querySelector(`[data-method="${method}"]`)?.focus(); }));
      root.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', (e) => {
        if (e.target !== el) return;
        const id = picked; picked = null; render();
        root.querySelector(`[data-pick="${id}"]`)?.focus();
      }));
    }

    const onKey = (e) => { if (e.key === 'Escape' && picked) { picked = null; render(); } };
    document.addEventListener('keydown', onKey);
    const off = W.onChange(() => { if (location.hash.startsWith('#/berries')) render(); });
    window.addEventListener('hashchange', function leave() {
      if (location.hash.startsWith('#/berries')) return;
      document.removeEventListener('keydown', onKey); off(); window.removeEventListener('hashchange', leave);
    });
    render();
  }

  window.BERRY_PACKS = ALL;
  window.VIEWS = Object.assign(window.VIEWS || {}, {
    berries: { title: 'Get berries', mount },
  });
})();
