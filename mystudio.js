// My studio (#/mystudio): your own corner of the site.
// Berries wallet, mini games that earn berries, the quiz, the gift shop and your gift box.

(() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAME_KEY = 'pnw.name';
  const ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>';

  // Mini games on this page. art: a gift drawing from economy.js used as the card picture.
  const GAMES = [
    { title: 'Berry basket', text: 'Catch falling strawberries for 45 seconds. Every berry goes to your wallet.', href: '#/play/berrybasket', art: 'cake', earn: 'Up to ~60 berries a round', cta: 'Play' },
    { title: 'Bunny fortune cookie', text: 'Crack one cookie a day for a cute fortune, a lucky colour and a lucky number.', href: '#/play/bunnycookie', art: 'cocoa', earn: '+5 berries a day, more on a streak', cta: 'Crack today\'s cookie' },
    { title: 'Which little gift are you?', text: 'Seven cozy questions and a result card to save and share.', href: '#/quiz', art: 'globe', earn: '+10 berries the first time', cta: 'Take the quiz' },
    { title: 'Which room are you?', text: 'Six questions about home. Your answer unlocks a decoration for your room.', href: '#/play/roomquiz', art: 'plush', earn: '+10 berries and a room item', cta: 'Take the quiz' },
    { title: 'Bestie test', text: 'Answer eight questions, send the link to a friend, and get your bestie score card.', href: '#/play/bestie', art: 'bouquet', earn: '+10 berries per friend', cta: 'Play' },
    { title: 'Cake for a friend', text: 'Stack and frost a tiny cake, then send it as a birthday link.', href: '#/play/cake', art: 'cake', earn: '+15 berries for your first cake each day', cta: 'Bake' },
    { title: 'Wish lantern', text: 'Decorate a paper lantern, write a wish, and watch it float up with the other wishes.', href: '#/play/wishlantern', art: 'lamp', earn: '+10 berries the first time', cta: 'Make a wish' },
    { title: 'Pet name generator', text: 'Spin the reels for a name, hatch a little pet, and let it move into your studio.', href: '#/play/petname', art: 'cocoa', earn: '+10 berries for your first pet each day', cta: 'Spin' },
    { title: 'Tarot bunny draw', text: 'Pick three face-down cards for love, work and luck. Save the card or send the link.', href: '#/play/tarot', art: 'globe', earn: '+8 berries a day', cta: 'Draw cards' },
    { title: 'Seasonal memory', text: 'Find 8 pairs in Christmas, Loy Krathong or Songkran tiles, then send a friend your score to beat.', href: '#/play/memorymatch', art: 'globe', earn: '10 to 20 berries a round', cta: 'Play' },
  ];

  function mount(root) {
    const W = window.WALLET;
    const G = window.GIFTS;

    function render() {
      let name = '';
      try { name = localStorage.getItem(NAME_KEY) || ''; } catch { /* ignore */ }
      const bal = W.balance();
      const box = W.box();
      const boxIds = Object.keys(box);
      const boxCount = boxIds.reduce((a, id) => a + box[id], 0);
      const history = W.history().slice(0, 5);
      const cheapest = Math.min(...Object.values(G).map((g) => g.price));

      root.innerHTML = `
        <section class="game studio">
          <div class="game-head">
            <h1>My studio</h1>
            <p class="shop-sub">${name ? `Hi ${esc(name)}. ` : ''}Play mini games, earn berries, and spend them on little gifts for the people you love.</p>
          </div>

          <div class="wallet-bar">
            <div class="wallet-total">${W.ICON}<span><strong>${bal}</strong> ${bal === 1 ? 'berry' : 'berries'}</span></div>
            <div class="wallet-actions">
              ${W.canClaimDaily()
                ? `<button class="btn btn-primary btn-sm" data-act="daily">Collect daily ${W.DAILY}</button>`
                : '<span class="muted wallet-note">Daily berries collected. Come back tomorrow</span>'}
              ${name ? '' : `
                <form class="name-form" data-name>
                  <input name="name" maxlength="40" placeholder="Your name" aria-label="Your name" />
                  <button class="btn btn-secondary btn-sm">Save</button>
                </form>`}
            </div>
          </div>

          <h2 class="shop-title">Mini games</h2>
          <div class="studio-grid">
            ${GAMES.map((g) => `
              <${g.soon ? 'div' : `a href="${g.href}"`} class="studio-card ${g.soon ? 'soon' : ''}">
                <div class="gift-art"><canvas data-gift="${g.art}" width="240" height="240" aria-hidden="true"></canvas></div>
                <div class="gift-body">
                  <span class="item-meta">${g.soon ? 'Coming soon' : g.earn}</span>
                  <h3>${g.title}</h3>
                  <p>${g.text}</p>
                  ${g.soon ? '' : `<span class="studio-cta">${g.cta}${ARROW}</span>`}
                </div>
              </${g.soon ? 'div' : 'a'}>`).join('')}
          </div>

          <h2 class="shop-title">Gifts</h2>
          <div class="studio-row">
            <a href="#/shop" class="studio-tile">
              <div class="studio-peek">${Object.keys(G).slice(0, 4).map((id) => `<canvas data-gift="${id}" width="120" height="120" aria-hidden="true"></canvas>`).join('')}</div>
              <div>
                <h3>Gift shop</h3>
                <p>${bal >= cheapest ? 'You have enough berries for a gift.' : `Gifts start at ${cheapest} berries.`}</p>
              </div>
              ${ARROW}
            </a>
            <a href="#/shop" class="studio-tile">
              <div class="studio-peek">${boxIds.length
                ? boxIds.slice(0, 4).map((id) => `<canvas data-gift="${id}" width="120" height="120" aria-hidden="true"></canvas>`).join('')
                : '<span class="muted">Empty</span>'}</div>
              <div>
                <h3>Your gift box</h3>
                <p>${boxCount ? `${boxCount} ${boxCount === 1 ? 'gift' : 'gifts'} ready to send` : 'Gifts you buy wait here until you send them.'}</p>
              </div>
              ${ARROW}
            </a>
          </div>

          <h2 class="shop-title">Your room</h2>
          <div class="studio-tile soon">
            <div class="studio-peek"><canvas data-gift="plush" width="120" height="120" aria-hidden="true"></canvas></div>
            <div>
              <h3>A 3D room of your own</h3>
              <p>Coming soon: spend berries on furniture and decorations for your own little room.</p>
            </div>
          </div>

          ${history.length ? `
            <h2 class="shop-title">Recent berries</h2>
            <ul class="ledger">
              ${history.map((h) => `<li><span>${esc(h.why)}</span><span class="${h.n > 0 ? 'plus' : 'minus'}">${h.n > 0 ? '+' : '−'}${Math.abs(h.n)}</span></li>`).join('')}
            </ul>` : ''}
        </section>
      `;
      root.querySelectorAll('canvas[data-gift]').forEach((c) => W.drawGift(c, c.dataset.gift));
      root.querySelector('[data-act="daily"]')?.addEventListener('click', () => W.claimDaily());
      root.querySelector('[data-name]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get('name')).trim();
        if (!v) return;
        try { localStorage.setItem(NAME_KEY, v); } catch { /* ignore */ }
        render();
      });
    }

    const token = {};
    root._view = token;
    const off = W.onChange(() => {
      if (root._view !== token || !root.querySelector('.studio')) return off();
      render();
    });
    render();
  }

  window.VIEWS = Object.assign(window.VIEWS || {}, {
    mystudio: { title: 'My studio', mount },
  });
})();
