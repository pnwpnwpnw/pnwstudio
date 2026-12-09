// pnw studio mockup: hash routes for the inner pages.
//   #/                  home
//   #/activities        home, scrolled to the activity cards
//   #/about             home, scrolled to the footer
//   #/relaxation[/tab]  #/gift[/tab]  #/festive[/tab]

const PAGES = {
  relaxation: {
    title: 'Relaxation',
    sub: 'Relax and unwind with<br>simple, cozy games',
    back: { label: 'Back to Home', href: '#/' },
    banner: 'assets/banner-relaxation.png',
    bannerEmoji: '😴🐱',
    heading: 'Relaxation Games',
    blurb: 'Play fun and easy games to relax your mind ♡',
    tabs: [
      { id: 'cooking', label: 'Cooking' },
      { id: 'baking', label: 'Baking' },
      { id: 'home', label: 'Home &amp; Decor' },
    ],
    items: [
      { tag: 'Game', tab: 'cooking', title: 'Cooking Game', text: 'Choose ingredients and<br>cook delicious dishes!', img: 'assets/game-cooking.png', emoji: '🍳' },
      { tag: 'Game', tab: 'baking', title: 'Bakery Game', text: 'Create sweet treats<br>with your own style!', img: 'assets/game-bakery.png', emoji: '🎂' },
      { tag: 'Game', tab: 'cooking', title: 'Som Tam Game', text: 'Mix, pound, and create<br>your perfect papaya salad!', img: 'assets/game-somtam.png', emoji: '🥗' },
      { tag: 'Game', tab: 'home', title: 'Home Decor Game', text: 'Decorate and organize<br>your dream home!', img: 'assets/game-homedecor.png', emoji: '🛋️' },
    ],
  },
  gift: {
    title: 'Gift',
    sub: 'Special activities<br>create meaningful gifts',
    back: { label: 'Back to Activities', href: '#/activities' },
    banner: 'assets/banner-gift.png',
    bannerEmoji: '🐰🎁',
    heading: 'Gift Activities',
    blurb: 'Enjoy creative gift-themed activities for someone special ♡',
    tabs: [
      { id: 'photo', label: 'Photo' },
      { id: 'video', label: 'Video' },
      { id: 'gift', label: 'Gift' },
    ],
    items: [
      { tag: 'Activity', tab: 'photo', title: 'Photo Booth', text: 'Customize your photobooth,<br>frames, and backgrounds!', img: 'assets/activity-photobooth.png', emoji: '📸' },
      { tag: 'Activity', tab: 'video', title: 'Fog Mirror Video', text: 'Write a sweet message on a foggy mirror<br>and turn it into a special video!', img: 'assets/activity-fogmirror.png', emoji: '🪞' },
      { tag: 'Activity', tab: 'gift', title: 'Unwrapped Gift', text: 'Open a surprise box<br>and see what\'s inside! ♡', img: 'assets/activity-unwrapped.png', emoji: '🎁' },
    ],
  },
  festive: {
    title: 'Festive<br>Activities',
    sub: 'Seasonal fun for<br>special moments',
    back: { label: 'Back to Activities', href: '#/activities' },
    banner: 'assets/banner-festive.png',
    bannerEmoji: '🎄🐰',
    heading: 'Featured Festive Activities',
    blurb: 'Enjoy seasonal activities and create special memories ♡',
    tabs: [
      { id: 'christmas', label: 'Christmas' },
      { id: 'loykrathong', label: 'Loy Krathong' },
      { id: 'songkran', label: 'Songkran' },
    ],
    items: [
      { tag: 'Christmas', tab: 'christmas', title: 'Decorate<br>Christmas Tree', text: 'Make your perfect holiday tree!', img: 'assets/festive-tree.png', emoji: '🎄' },
      { tag: 'Christmas', tab: 'christmas', title: 'Build a Snowman', text: 'Create your own cute snowman!', img: 'assets/festive-snowman.png', emoji: '⛄' },
      { tag: 'Christmas', tab: 'christmas', title: 'Decorate<br>Gingerbread Cookies', text: 'Design and decorate your cookies!', img: 'assets/festive-gingerbread.png', emoji: '🍪' },
      { tag: 'Loy Krathong', tab: 'loykrathong', title: 'Loy Krathong', text: 'Make and float your own krathong!', img: 'assets/festive-loykrathong.png', emoji: '🪷' },
      { tag: 'Songkran', tab: 'songkran', title: 'Songkran Splash', text: 'Pour water for blessings and<br>splash your favorite characters!', img: 'assets/festive-songkran.png', emoji: '💦' },
    ],
  },
};

const homeView = document.getElementById('home-view');
const subView = document.getElementById('sub-view');
const footer = document.querySelector('.footer');

function slot(img, emoji, cls = '') {
  return `<div class="img-slot ${cls}" style="--img: url('${img}')"><span class="placeholder">${emoji}</span></div>`;
}

function renderPage(key, tab) {
  const p = PAGES[key];
  const active = p.tabs.some((t) => t.id === tab) ? tab : 'all';
  const items = active === 'all' ? p.items : p.items.filter((i) => i.tab === active);

  subView.innerHTML = `
    <section class="banner">
      <div class="banner-text">
        <a class="back-pill" href="${p.back.href}">← ${p.back.label}</a>
        <h1 class="banner-title"><span class="sparkle-inline" aria-hidden="true">✦</span>${p.title}</h1>
        <p class="banner-sub">${p.sub}</p>
      </div>
      ${slot(p.banner, p.bannerEmoji, 'banner-img')}
    </section>

    <nav class="tabs" aria-label="${p.heading} filters">
      <a href="#/activities" class="tab tab-white">Overview</a>
      <a href="#/${key}" class="tab ${active === 'all' ? 'active' : ''}">All Activities</a>
      ${p.tabs.map((t) => `<a href="#/${key}/${t.id}" class="tab ${active === t.id ? 'active' : ''}">${t.label}</a>`).join('')}
    </nav>

    <div class="section-head">
      <h2>${p.heading}</h2>
      <p>${p.blurb}</p>
    </div>

    <div class="grid">
      ${items.map((i, n) => `
        <article class="item">
          <div class="item-media">
            ${slot(i.img, i.emoji, 'item-img')}
            <span class="item-tag">${i.tag}</span>
          </div>
          <h3>${i.title}</h3>
          <p>${i.text}</p>
          <button class="play" data-n="${n}">Play Now →</button>
        </article>`).join('')}
    </div>
  `;

  subView.querySelectorAll('.play').forEach((btn) => {
    const item = items[Number(btn.dataset.n)];
    btn.addEventListener('click', () => openModal(item));
  });
}

function setNav(name) {
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === name));
}

function route() {
  const [, page = '', tab] = location.hash.split('/');

  if (PAGES[page]) {
    homeView.hidden = true;
    subView.hidden = false;
    renderPage(page, tab);
    setNav('activities');
    window.scrollTo(0, 0);
  } else {
    homeView.hidden = false;
    subView.hidden = true;
    setNav(page === 'activities' || page === 'about' ? page : 'home');
    const target = page === 'activities' ? document.getElementById('activities')
      : page === 'about' ? footer : null;
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else window.scrollTo(0, 0);
  }
  loadImages();
}

// Show a real image in each slot once it exists in /assets; otherwise keep the placeholder.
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

// "Play Now" is a mockup: show a friendly coming-soon popup.
const modal = document.getElementById('modal');
function openModal(item) {
  document.getElementById('modal-emoji').textContent = item.emoji;
  document.getElementById('modal-title').innerHTML = `${item.title.replace('<br>', ' ')}`;
  document.getElementById('modal-text').textContent = 'Coming soon ♡ This activity is still being made. Check back soon!';
  modal.hidden = false;
  document.getElementById('modal-close').focus();
}
function closeModal() { modal.hidden = true; }
document.getElementById('modal-close').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

window.addEventListener('hashchange', route);
route();
