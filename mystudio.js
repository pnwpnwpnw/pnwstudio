// My studio (#/mystudio): your own corner of the site.
// Berries wallet, a way into the mini games (minigames.js), the gift shop, your gift box,
// and the gift shelf: gifts friends sent you (WALLET.received()), each tagged with who it's from.
// #/mystudio/shelf scrolls to the shelf.

(() => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAME_KEY = 'pnw.name';
  const ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>';

  function mount(root, rest = []) {
    const W = window.WALLET;
    const G = window.GIFTS;
    let picked = null; // received gift id shown in detail
    const avatar = (c) => window.ACCOUNT?.avatar(c || 'pink', 20) || '';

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
      const got = W.received().filter((x) => G[x.gift]);
      const pick = got.find((x) => x.id === picked);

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
              <a class="btn btn-secondary btn-sm" href="#/berries">Get berries</a>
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

          <h2 class="shop-title">Your room</h2>
          <div class="studio-row">
            <a href="#/room" class="studio-tile">
              <div class="studio-peek">${(window.DECOR?.owned() || []).slice(-4).map((x) => `<canvas data-decor="${x.id}" width="120" height="120" aria-hidden="true"></canvas>`).join('') || 'Empty for now'}</div>
              <div>
                <h3>My room</h3>
                <p>Stand inside your own 3D room.</p>
              </div>
              ${ARROW}
            </a>
            <a href="#/decor" class="studio-tile">
              <div class="studio-peek">${['cloudlamp', 'teddy', 'sakura'].map((id) => `<canvas data-decor="${id}" width="120" height="120" aria-hidden="true"></canvas>`).join('')}</div>
              <div>
                <h3>Decor shop</h3>
                <p>Things for your room, from 20 berries.</p>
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

          <h2 class="shop-title" id="shelf">Your gift shelf</h2>
          ${got.length ? `
            <p class="shelf-sub">${got.length} ${got.length === 1 ? 'gift' : 'gifts'} from friends. They move into your room when it opens.</p>
            <div class="shelf">
              ${got.map((x, i) => `
                <button class="shelf-item ${picked === x.id ? 'active' : ''}" data-pick="${esc(x.id)}" aria-label="${esc(G[x.gift]?.label || 'Gift')} from ${esc(x.from || 'a friend')}">
                  <canvas data-gift="${esc(x.gift)}" width="240" height="240" aria-hidden="true"></canvas>
                  <span class="shelf-tag">${avatar(x.color)}<span>from ${esc(x.from || 'a friend')}</span></span>
                </button>`).join('')}
            </div>
            ${pick ? `
              <div class="panel shelf-detail">
                <div>
                  <h3>${esc(G[pick.gift]?.label || 'Gift')} from ${esc(pick.from || 'a friend')}</h3>
                  <p class="muted">${new Date(pick.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  ${pick.note ? `<p class="shelf-note">“${esc(pick.note)}”</p>` : ''}
                </div>
                ${pick.from ? `<a class="btn btn-primary btn-sm" href="#/shop/to/${encodeURIComponent(pick.from)}">Send one back</a>` : ''}
              </div>` : ''}` : `
            <div class="shelf shelf-empty">
              <p class="muted">Gifts friends send you sit here, each with a tag saying who it's from. Opening one also gives you ${W.OPEN_BERRIES} berries.</p>
            </div>`}

          <h2 class="shop-title">Your room</h2>
          <div class="studio-tile soon">
            <div class="studio-peek"><canvas data-gift="plush" width="120" height="120" aria-hidden="true"></canvas></div>
            <div>
              <h3>A 3D room of your own</h3>
              <p>Coming soon: spend berries on furniture, and the gifts on your shelf move in with you.</p>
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
      if (window.DECOR) root.querySelectorAll('canvas[data-decor]').forEach((c) => window.DECOR.paint(c, c.dataset.decor));
      root.querySelector('[data-act="daily"]')?.addEventListener('click', () => W.claimDaily());
      root.querySelector('[data-name]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const v = String(new FormData(e.currentTarget).get('name')).trim();
        if (!v) return;
        try { localStorage.setItem(NAME_KEY, v); } catch { /* ignore */ }
        render();
      });
      root.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
        picked = picked === b.dataset.pick ? null : b.dataset.pick;
        render();
        root.querySelector(`[data-pick="${CSS.escape(b.dataset.pick)}"]`)?.focus({ preventScroll: true });
      }));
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
    if (rest[0] === 'shelf') root.querySelector('#shelf')?.scrollIntoView({ block: 'start' });
  }

  window.VIEWS = Object.assign(window.VIEWS || {}, {
    mystudio: { title: 'My studio', mount },
  });
})();
