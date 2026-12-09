// My studio (#/mystudio): your own corner of the site.
// Berries wallet, a way into the mini games (minigames.js), the gift shop and your gift box.

(() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAME_KEY = 'pnw.name';
  const ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>';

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
      const games = window.MINIGAMES || [];
      const daily = games.filter((g) => g.group === 'daily');
      const cheapest = Math.min(...Object.values(G).map((g) => g.price));

      root.innerHTML = `
        <section class="game studio">
          <div class="game-head">
            <h1>My studio</h1>
            <p class="shop-sub">${name ? `Hi ${esc(name)}. ` : ''}Play a game, earn berries, send someone a gift.</p>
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
          <div class="studio-row">
            <a href="#/games" class="studio-tile">
              <div class="studio-peek">${games.slice(0, 4).map((g) => `<canvas data-art="${g.art}" width="120" height="120" aria-hidden="true"></canvas>`).join('')}</div>
              <div>
                <h3>All mini games</h3>
                <p>${games.length} short games. Every one earns berries.</p>
              </div>
              ${ARROW}
            </a>
            <a href="#/games/daily" class="studio-tile">
              <div class="studio-peek">${daily.slice(0, 4).map((g) => `<canvas data-art="${g.art}" width="120" height="120" aria-hidden="true"></canvas>`).join('')}</div>
              <div>
                <h3>Once a day</h3>
                <p>${daily.map((g) => esc(g.title)).join(' and ')}. New every day.</p>
              </div>
              ${ARROW}
            </a>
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
      if (window.MINIGAMES?.draw) root.querySelectorAll('canvas[data-art]').forEach(window.MINIGAMES.draw);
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
    // Name changed from the profile menu
    const offName = window.ACCOUNT?.onChange(() => {
      if (root._view !== token || !root.querySelector('.studio')) return offName?.();
      render();
    });
    render();
  }

  window.VIEWS = Object.assign(window.VIEWS || {}, {
    mystudio: { title: 'My studio', mount },
  });
})();
