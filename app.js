// Berry Burrow: hash routes for the inner pages.
//   #/                  home
//   #/activities        home, scrolled to the activity categories
//   #/about[/<section>] About: story, contact, privacy, terms (about.js). Linked from the footer and profile menu.
//   #/relaxation[/tab]  #/gift[/tab]  #/festive[/tab]
//   #/play/<game>       a playable game from games/*.js
//   #/tree              Christmas wish (the shared wish tree): its own full-screen page, no header or footer (games/wishtree.js)
//   #/games[/<group>]   Mini games: every short game, filterable (minigames.js)
//   #/room              My room: stand inside your 3D room (myroom.js, 3d/room.js). Phones open here.
//   #/mystudio          My burrow: berries, gift shop, gift box (mystudio.js)
//   #/berries           Get berries: berry packs, a mock-up with no payment (berries.js)
//   #/shop, #/opengift/<code>, #/quiz[/<result>]   views from shop.js and quiz.js (window.VIEWS)

const PAGES = {
  relaxation: {
    title: 'Relaxation',
    sub: 'Short, cozy games: cooking, baking and home decor',
    back: { label: 'All activities', href: '#/activities' },
    banner: 'assets/banner-relaxation.png',
    bannerAlt: 'A bunny asleep on a blanket next to a cat',
    heading: 'Games',
    tabs: [
      { id: 'cooking', label: 'Cooking' },
      { id: 'baking', label: 'Baking' },
      { id: 'home', label: 'Home and decor' },
    ],
    items: [
      { meta: 'Cooking', tab: 'cooking', title: 'Cooking game', text: 'Pick ingredients and cook a dish', img: 'assets/game-cooking.png' },
      { meta: 'Baking', tab: 'baking', title: 'Bakery game', text: 'Bake and decorate sweet treats', img: 'assets/game-bakery.png' },
      { meta: 'Cooking', tab: 'cooking', title: 'Som tam game', text: 'Pound your own papaya salad', img: 'assets/game-somtam.png' },
      { meta: 'Home and decor', tab: 'home', title: 'Cozy room', text: 'Pick a wall and floor, arrange furniture, then turn the lights off', img: 'assets/game-homedecor.png', play: 'cozyroom' },
    ],
  },
  gift: {
    title: 'Gift',
    sub: 'Make something to send someone',
    back: { label: 'All activities', href: '#/activities' },
    banner: 'assets/banner-gift.png',
    bannerAlt: 'A bunny resting on pink gift boxes',
    heading: 'Gift activities',
    tabs: [
      { id: 'photo', label: 'Photo' },
      { id: 'video', label: 'Video' },
      { id: 'gift', label: 'Gift' },
    ],
    items: [
      { meta: 'Photo', tab: 'photo', title: 'Photo booth', text: 'Choose frames and backgrounds for your photos', img: 'assets/activity-photobooth.png' },
      { meta: 'Video', tab: 'video', title: 'Fog mirror video', text: 'Write a message on a foggy mirror and save it as a video', img: 'assets/activity-fogmirror.png' },
      { meta: 'Gift', tab: 'gift', title: 'Unwrapped gift', text: 'Open a surprise box and see what is inside', img: 'assets/activity-unwrapped.png' },
    ],
  },
  festive: {
    title: 'Festive activities',
    sub: 'Christmas, Loy Krathong and Songkran',
    back: { label: 'All activities', href: '#/activities' },
    banner: 'assets/banner-festive.png',
    bannerAlt: 'A bunny next to a decorated Christmas tree',
    heading: 'Festive activities',
    tabs: [
      { id: 'christmas', label: 'Christmas' },
      { id: 'loykrathong', label: 'Loy Krathong' },
      { id: 'songkran', label: 'Songkran' },
    ],
    items: [
      { meta: 'Christmas', tab: 'christmas', title: 'Christmas and New Year postcard', text: 'Design a postcard, write to someone you love and send it as a link. They get 50 berries when they open it', img: 'assets/festive-postcard.png', play: 'postcard' },
      { meta: 'Christmas', tab: 'christmas', title: 'Which Christmas character are you?', text: 'Fifteen questions about your December. Meet your Christmas character and send it to a friend to see if you match', img: 'assets/festive-xmasquiz.png', play: 'xmasquiz' },
      { meta: 'Christmas', tab: 'christmas', title: 'Decorate a Christmas tree', text: 'Hang ornaments, add a topper and lights, then see what your tree says about your next year', img: 'assets/festive-tree.png', play: 'xmastree' },
      { meta: 'Christmas', tab: 'christmas', title: 'Christmas wish', text: 'One tree for everyone. Hang one decoration with a wish and read what other people wished for', img: 'assets/festive-tree.png', play: 'wishtree', href: '#/tree' },
      { meta: 'Christmas', tab: 'christmas', title: 'Build a snowman', text: 'Stack, dress and name your snowman', img: 'assets/festive-snowman.png' },
      { meta: 'Christmas', tab: 'christmas', title: 'Gingerbread fortune cookie', text: 'Decorate a cookie, bake it, then break it open for your December fortune', img: 'assets/festive-gingerbread.png', play: 'gingerbread' },
      { meta: 'Loy Krathong', tab: 'loykrathong', title: 'Loy Krathong', text: 'Make a krathong and float it', img: 'assets/festive-loykrathong.png' },
      { meta: 'Loy Krathong', tab: 'loykrathong', title: 'Seasonal memory: Loy Krathong', text: 'Match krathongs, lanterns and the full moon', img: 'assets/festive-memory.png', play: 'memorymatch', href: '#/play/memorymatch/loykrathong' },
      { meta: 'Songkran', tab: 'songkran', title: 'Songkran', text: 'Pour water for a blessing and splash the characters', img: 'assets/festive-songkran.png' },
    ],
  },
};

const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';

const homeView = document.getElementById('home-view');
const subView = document.getElementById('sub-view');

const slot = (img, cls, alt = '') =>
  `<div class="img-slot ${cls}" style="--img: url('${img}')"${alt ? ` role="img" aria-label="${alt}"` : ''}></div>`;

function renderPage(key, tab) {
  const p = PAGES[key];
  const active = p.tabs.some((t) => t.id === tab) ? tab : 'all';
  const items = (active === 'all' ? p.items : p.items.filter((i) => i.tab === active)).slice().sort((a, b) => !!b.play - !!a.play);
  const count = (id) => p.items.filter((i) => i.tab === id).length;

  subView.innerHTML = `
    <section class="banner">
      <div class="banner-text">
        <a class="back-link" href="${p.back.href}">${ARROW_LEFT}${p.back.label}</a>
        <h1>${p.title}</h1>
        <p>${p.sub}</p>
      </div>
      ${slot(p.banner, 'banner-img', p.bannerAlt)}
    </section>

    <nav class="tabs" aria-label="Filter ${p.heading.toLowerCase()}">
      <a href="#/${key}" class="tab ${active === 'all' ? 'active' : ''}">All<span class="count">${p.items.length}</span></a>
      ${p.tabs.map((t) => `<a href="#/${key}/${t.id}" class="tab ${active === t.id ? 'active' : ''}">${t.label}<span class="count">${count(t.id)}</span></a>`).join('')}
    </nav>

    <div class="grid">
      ${items.map((i, n) => (i.play ? `
        <article class="item">
          ${slot(i.img, 'item-img')}
          <div class="item-body">
            <span class="item-meta">${i.meta}</span>
            <h3>${i.title}</h3>
            <p>${i.text}</p>
            <button class="btn btn-secondary btn-sm play" data-n="${n}">Play</button>
          </div>
        </article>` : `
        <article class="item item-soon">
          ${slot(i.img, 'item-img')}
          <div class="item-body">
            <span class="item-meta">${i.meta}</span>
            <h3>${i.title}</h3>
            <p>${i.text}</p>
            <span class="soon-tag">Coming soon</span>
          </div>
        </article>`)).join('')}
    </div>
  `;

  subView.querySelectorAll('.play').forEach((btn) => {
    const item = items[Number(btn.dataset.n)];
    btn.addEventListener('click', () => {
      if (item.play && window.GAMES?.[item.play]) location.hash = item.href || `#/play/${item.play}`;
      else openModal(item);
    });
  });
}

function setNav(name) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === name;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

// Bottom tab bar on phones
function setTab(page) {
  const tab = page === 'room' ? 'room'
    : ['games', 'quiz', 'play'].includes(page) ? 'games'
    : page === 'decor' ? 'room'
    : page === 'shop' || page === 'opengift' ? 'shop'
    : page === 'mystudio' || page === 'berries' ? 'mystudio'
    : page === 'about' ? ''
    : PAGES[page] ? '' : 'home';
  document.querySelectorAll('[data-tab]').forEach((a) => {
    const on = a.dataset.tab === tab;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

function route() {
  closeMenu();
  // The wish tree moved out of the mini games to its own page (pnw, Dec 14); old shared links still work
  if (location.hash.startsWith('#/play/wishtree')) history.replaceState(null, '', `${location.pathname}${location.search}#/tree`);
  const [, page = '', tab, ...rest] = location.hash.split('/');
  setTab(page);

  const game = page === 'play' && window.GAMES?.[tab];
  const view = window.VIEWS?.[page];
  if (view) {
    homeView.hidden = true;
    subView.hidden = false;
    view.mount(subView, [tab, ...rest].filter(Boolean));
    setNav(page === 'games' || page === 'quiz' ? 'games' : page === 'mystudio' || page === 'shop' || page === 'berries' ? 'mystudio' : page === 'room' || page === 'decor' ? 'room' : '');
    document.title = `${view.title} · Berry Burrow`;
    window.scrollTo(0, 0);
  } else if (game) {
    homeView.hidden = true;
    subView.hidden = false;
    game.mount(subView, { backHref: game.back.href, backLabel: game.back.label });
    setNav(game.back.href === '#/games' ? 'games' : 'activities');
    document.title = `${game.title} · Berry Burrow`;
    window.scrollTo(0, 0);
  } else if (PAGES[page]) {
    homeView.hidden = true;
    subView.hidden = false;
    renderPage(page, tab);
    setNav('activities');
    document.title = `${PAGES[page].title} · Berry Burrow`;
    window.scrollTo(0, 0);
  } else {
    homeView.hidden = false;
    subView.hidden = true;
    setNav(page === 'activities' ? page : 'home');
    document.title = 'Berry Burrow · Cozy games, gifts and festival crafts';
    const target = page === 'activities' ? document.getElementById('activities') : null;
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo(0, 0);
  }
  document.body.classList.toggle('play-mode', !!game);
  loadImages();
  if (!homeView.hidden) loadHero3D();
}

// 3D bunny in the hero (3d/hero-bunny.min.js, about 140 KB gzipped). Loaded only on the home page and only
// where it will run smoothly; everyone else keeps the still hero picture.
function loadHero3D() {
  const slot = document.querySelector('.hero-img');
  if (!slot || slot.dataset.three) return;
  slot.dataset.three = 'skip';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const weakDevice = navigator.deviceMemory < 2 || navigator.hardwareConcurrency < 4 || navigator.connection?.saveData;
  const test = document.createElement('canvas');
  const webgl = !!(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
  if (reduceMotion || weakDevice || !webgl) return;
  slot.dataset.three = 'loading';
  const start = () => import('./3d/hero-bunny.min.js?v=1')
    .then((m) => { m.mount(slot); slot.dataset.three = 'on'; })
    .catch(() => { slot.dataset.three = 'failed'; });
  // Let the page paint first
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 }); else setTimeout(start, 200);
}

// Show the real image in each slot once it exists in /assets; until then the slot stays a plain surface.
function loadImages() {
  document.querySelectorAll('.img-slot:not([data-checked])').forEach((el) => {
    el.dataset.checked = '1';
    const m = el.style.getPropertyValue('--img').match(/url\(['"]?(.*?)['"]?\)/);
    if (!m) return;
    const img = new Image();
    img.onload = () => el.classList.add('has-img');
    img.src = m[1];
  });
}

// "Play" is a mockup: a small coming-soon dialog.
const modal = document.getElementById('modal');
function openModal(item) {
  document.getElementById('modal-title').textContent = `${item.title}: coming soon`;
  modal.hidden = false;
  document.getElementById('modal-close').focus();
}
function closeModal() { modal.hidden = true; }
document.getElementById('modal-close').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); closeMenu(); } });

// Mobile menu
const menuBtn = document.getElementById('menu-btn');
const navLinks = document.getElementById('nav-links');
function closeMenu() { navLinks.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
menuBtn.addEventListener('click', () => {
  window.ACCOUNT?.closeMenu?.();
  const open = navLinks.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(open));
});

// Berry count in the top bar
const walletCount = document.getElementById('wallet-count');
if (window.WALLET && walletCount) {
  const show = () => { walletCount.textContent = window.WALLET.balance(); };
  window.WALLET.onChange(show);
  show();
}

window.addEventListener('hashchange', route);
// On a phone, or when opened from the home screen, the app starts in your room. Shared links keep their own page.
const phoneApp = matchMedia('(max-width: 760px)').matches || matchMedia('(display-mode: standalone)').matches;
if (!location.hash && phoneApp && window.VIEWS?.room) history.replaceState(null, '', '#/room');
document.querySelectorAll('#home-view canvas[data-art]').forEach((c) => window.MINIGAMES?.draw(c));
route();
