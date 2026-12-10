// Gift shop and gift links.
//   #/shop               buy gifts with berries, see your gift box, send a gift as a link
//   #/shop/to/<name>     the same, sending one back to a friend: their name is filled in
//   #/opengift/<code>    what the friend sees: a wrapped box to open
// Views register in window.VIEWS; app.js mounts them into #sub-view.

(() => {
  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAME_KEY = 'pnw.name';

  function giftCanvas(id, px = 240) {
    const c = document.createElement('canvas');
    c.width = px;
    c.height = px;
    window.WALLET.drawGift(c, id);
    return c;
  }
  function fillCanvases(root) {
    root.querySelectorAll('canvas[data-gift]').forEach((c) => window.WALLET.drawGift(c, c.dataset.gift));
  }

  // ---------- Shop ----------
  function mountShop(root, backTo = '') {
    const W = window.WALLET;
    const G = window.GIFTS;
    let sending = null; // gift id being sent
    let link = '';

    function render() {
      const bal = W.balance();
      const box = W.box();
      const owned = Object.keys(box);

      root.innerHTML = `
        <section class="game shop">
          <div class="game-head">
            <a class="back-link" href="#/mystudio">${ARROW_LEFT}My burrow</a>
            <h1>Gift shop</h1>
            <p class="shop-sub">Buy a gift with berries, then send it to someone as a link. Things for your own room are in the <a class="text-link" href="#/decor">decor shop</a>.</p>
          </div>

          ${backTo && !link ? `
            <div class="panel back-note">
              <p><strong>Sending one back to ${esc(backTo)}.</strong> ${owned.length
                ? 'Pick a gift from your box below, or buy a new one.'
                : 'Buy a gift, then send it from your gift box.'}</p>
            </div>` : ''}

          <div class="wallet-bar">
            <div class="wallet-total">${W.ICON}<span><strong>${bal}</strong> ${bal === 1 ? 'berry' : 'berries'}</span></div>
            <div class="wallet-actions">
              ${W.canClaimDaily()
                ? `<button class="btn btn-primary btn-sm" data-act="daily">Collect daily ${W.DAILY}</button>`
                : '<span class="muted wallet-note">Daily berries collected. Come back tomorrow</span>'}
              <a class="btn btn-secondary btn-sm" href="#/play/berrybasket">Play Berry basket</a>
              <a class="btn btn-secondary btn-sm" href="#/berries">Get berries</a>
            </div>
          </div>

          <h2 class="shop-title">Gifts</h2>
          <div class="gift-grid">
            ${Object.entries(G).map(([id, g]) => `
              <article class="gift-card">
                <div class="gift-art"><canvas data-gift="${id}" width="240" height="240" aria-hidden="true"></canvas></div>
                <div class="gift-body">
                  <h3>${g.label}</h3>
                  <p>${g.text}</p>
                  <div class="gift-foot">
                    <span class="price">${W.ICON}${g.price}</span>
                    <button class="btn btn-sm ${bal >= g.price ? 'btn-primary' : 'btn-secondary'}" data-buy="${id}" ${bal >= g.price ? '' : 'disabled'}>
                      ${bal >= g.price ? 'Buy' : `Need ${g.price - bal} more`}
                    </button>
                  </div>
                </div>
              </article>`).join('')}
          </div>

          <h2 class="shop-title">Your gift box</h2>
          ${owned.length ? `
            <div class="box-list">
              ${owned.map((id) => `
                <div class="box-item ${sending === id ? 'active' : ''}">
                  <canvas data-gift="${id}" width="120" height="120" aria-hidden="true"></canvas>
                  <div class="box-text"><strong>${G[id].label}</strong><span class="muted">× ${box[id]}</span></div>
                  <button class="btn btn-secondary btn-sm" data-send="${id}">Send</button>
                </div>`).join('')}
            </div>` : '<p class="muted empty-box">Nothing here yet. Gifts you buy show up here, ready to send.</p>'}

          ${sending ? `
            <form class="send-form panel" data-form>
              <h3>Send ${esc(G[sending].label.toLowerCase())}</h3>
              <label>To<input name="to" maxlength="40" required placeholder="Their name" value="${esc(backTo)}" /></label>
              <label>From<input name="from" maxlength="40" required placeholder="Your name" value="${esc(localStorage.getItem(NAME_KEY) || '')}" /></label>
              <label>Note<textarea name="note" maxlength="280" rows="3" placeholder="A few kind words"></textarea></label>
              <div class="tool-row">
                <button type="button" class="btn btn-secondary btn-sm" data-act="cancel">Cancel</button>
                <button type="submit" class="btn btn-primary btn-sm">Wrap it</button>
              </div>
            </form>` : ''}

          ${link ? `
            <div class="send-form panel link-ready">
              <h3>Your gift is wrapped</h3>
              <p class="panel-text">Send this link. They open the box when they visit it.</p>
              <input class="link-box" readonly value="${esc(link)}" aria-label="Gift link" />
              <div class="tool-row">
                <button class="btn btn-primary btn-sm" data-act="copy">Copy link</button>
                <a class="btn btn-secondary btn-sm" href="${esc(link)}" target="_blank" rel="noopener">Preview</a>
              </div>
            </div>` : ''}

        </section>
      `;
      fillCanvases(root);
      bind();
    }

    function bind() {
      root.querySelector('[data-act="daily"]')?.addEventListener('click', () => { W.claimDaily(); render(); });
      root.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        if (W.buy(b.dataset.buy)) { link = ''; render(); }
      }));
      root.querySelectorAll('[data-send]').forEach((b) => b.addEventListener('click', () => {
        sending = b.dataset.send;
        link = '';
        render();
        const to = root.querySelector('[data-form] input[name="to"]');
        (to?.value ? root.querySelector('[data-form] textarea') : to)?.focus();
      }));
      root.querySelector('[data-act="cancel"]')?.addEventListener('click', () => { sending = null; render(); });
      root.querySelector('[data-form]')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const from = String(f.get('from')).trim();
        try { localStorage.setItem(NAME_KEY, from); } catch { /* ignore */ }
        if (!W.takeFromBox(sending)) return;
        const code = W.giftCode({ gift: sending, to: String(f.get('to')).trim(), from, note: String(f.get('note')).trim(), color: window.ACCOUNT?.profile().color });
        link = `${location.origin}${location.pathname}#/opengift/${code}`;
        sending = null;
        backTo = '';
        render();
        root.querySelector('.link-ready')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      root.querySelector('[data-act="copy"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const input = root.querySelector('.link-box');
        try { await navigator.clipboard.writeText(link); } catch { input.select(); document.execCommand('copy'); }
        btn.textContent = 'Copied';
        setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy link'; }, 1600);
      });
    }

    // Re-render when berries change (another tab, the daily bonus). Stop once this page is left.
    const token = {};
    root._view = token;
    const off = W.onChange(() => {
      if (root._view !== token || !root.querySelector('.shop')) return off();
      if (!sending) render();
    });
    render();
  }

  // ---------- Opening a gift ----------
  function mountOpen(root, code) {
    root._view = null;
    const W = window.WALLET;
    const gift = W.readGift(code || '');
    if (!gift) {
      root.innerHTML = `
        <section class="game open-gift">
          <div class="game-head"><a class="back-link" href="#/">${ARROW_LEFT}Home</a><h1>This gift link is broken</h1></div>
          <p class="panel-text">Part of the link may be missing. Ask the sender to copy it again.</p>
        </section>`;
      return;
    }
    const g = window.GIFTS[gift.gift];
    root.innerHTML = `
      <section class="game open-gift">
        <div class="game-head">
          <a class="back-link" href="#/">${ARROW_LEFT}Home</a>
          <h1>${gift.to ? `${esc(gift.to)}, a` : 'A'} gift for you</h1>
          <p class="shop-sub">From ${esc(gift.from || 'a friend')}</p>
        </div>
        <div class="present" data-state="wrapped">
          <button class="present-box" aria-label="Open the gift">
            <span class="lid"></span>
            <span class="box"></span>
          </button>
          <div class="present-inside" aria-live="polite"></div>
        </div>
        <p class="stage-hint present-hint">Tap the box to open it</p>
      </section>
    `;
    const wrap = root.querySelector('.present');
    root.querySelector('.present-box').addEventListener('click', () => {
      if (wrap.dataset.state !== 'wrapped') return;
      wrap.dataset.state = 'open';
      const kept = W.keepGift(gift);
      const from = gift.from || 'a friend';
      const backHref = gift.from ? `#/shop/to/${encodeURIComponent(gift.from)}` : '#/shop';
      const inside = root.querySelector('.present-inside');
      inside.appendChild(giftCanvas(gift.gift, 360));
      let after;
      if (kept.mine) {
        after = `
          <p class="panel-text">This is the gift you sent. ${esc(gift.to || 'Your friend')} sees it like this, and it goes on their gift shelf when they open it.</p>
          <div class="tool-row"><a class="btn btn-secondary btn-sm" href="#/shop">Gift shop</a></div>`;
      } else {
        after = `
          <div class="kept-note">
            ${kept.isNew
              ? `<p>It's on your gift shelf now, tagged from ${esc(from)}.</p><p class="kept-berries">${W.ICON}<span>+${kept.berries} berries for opening it</span></p>`
              : `<p>This gift is already on your gift shelf.</p>`}
          </div>
          <div class="tool-row">
            <a class="btn btn-primary btn-sm" href="${backHref}">Send one back${gift.from ? ` to ${esc(gift.from)}` : ''}</a>
            <a class="btn btn-secondary btn-sm" href="#/mystudio/shelf">See your shelf</a>
          </div>`;
      }
      inside.insertAdjacentHTML('beforeend', `
        <h2 class="gift-name">${esc(g.label)}</h2>
        ${gift.note ? `<p class="gift-note">“${esc(gift.note)}”</p>` : ''}
        ${after}`);
      root.querySelector('.present-hint').textContent = '';
    });
  }

  window.VIEWS = Object.assign(window.VIEWS || {}, {
    shop: {
      title: 'Gift shop',
      mount: (root, rest) => {
        let to = '';
        if (rest[0] === 'to' && rest[1]) { try { to = decodeURIComponent(rest[1]).slice(0, 40); } catch { /* bad link */ } }
        mountShop(root, to);
      },
    },
    opengift: { title: 'A gift for you', mount: (root, rest) => mountOpen(root, rest[0]) },
  });
})();
