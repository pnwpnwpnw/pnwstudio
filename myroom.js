// My room (#/room): stand inside your own 3D room on a phone or a computer.
// The 3D part is 3d/room.min.js (built from 3d/room.js), loaded only on this page.
// This file gathers your things (room quiz items, gifts friends sent, adopted pets), remembers where each
// one stands, and draws the buttons and cards on top of the 3D view.
//
// Saved in localStorage (all under pnw.*, so the profile save code carries them):
//   pnw.home.v1         { size: 'small', spaces: ['bedroom'] }   window.HOME reads and changes it
//   pnw.room.layout.v1  { '<key>': { x, z } | { away: true } }
// Keys: 'd:<decor uid>' (decor.js), 'q:<quiz item id>', 'g:<received gift id>', 'p:<pet born time>'.
// A new room is empty apart from the TV and the doors; everything else is something you own.

(() => {
  const HOME_KEY = 'pnw.home.v1';
  const LAYOUT_KEY = 'pnw.room.layout.v1';
  const SEEN_KEY = 'pnw.room.seen';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

  // ---------- Home: room size and which spaces you have. Upgrades will change these later. ----------
  const SIZES = {
    small: { label: 'Small', metres: 5 },
    medium: { label: 'Medium', metres: 6.5 },
    large: { label: 'Large', metres: 8 },
  };
  const SPACES = [
    { id: 'bedroom', label: 'Bedroom' },
    { id: 'living', label: 'Living room' },
    { id: 'kitchen', label: 'Kitchen' },
    { id: 'balcony', label: 'Balcony' },
  ];
  const HOME = {
    SIZES,
    SPACES,
    get() {
      const h = read(HOME_KEY, {});
      return {
        size: SIZES[h.size] ? h.size : 'small',
        spaces: Array.isArray(h.spaces) ? ['bedroom', ...h.spaces.filter((s) => s !== 'bedroom' && SPACES.some((x) => x.id === s))] : ['bedroom'],
      };
    },
    set(patch) { write(HOME_KEY, { ...HOME.get(), ...patch }); },
  };

  // ---------- Your things ----------
  function collect() {
    const out = [];
    const D = window.DECOR;
    (D?.owned() || []).forEach((x) => {
      const it = D.ITEMS[x.id];
      out.push({
        key: `d:${x.uid}`, kind: 'decor', label: it.label, sub: 'From the decor shop', size: it.size,
        link: ['#/decor', 'Decor shop'],
        paint(c) { D.paint(c, x.id); },
      });
    });
    const items = window.ROOM_ITEMS || {};
    (window.ROOM_UNLOCKED?.() || []).forEach((id) => {
      const it = items[id];
      if (!it) return;
      out.push({
        key: `q:${id}`, kind: 'quiz', label: it.label, sub: 'From Which room are you?',
        link: ['#/play/roomquiz', 'Take the quiz again'],
        paint(c) { const ctx = c.getContext('2d'); ctx.setTransform(c.width / 200, 0, 0, c.height / 200, c.width / 2, c.height); it.draw(ctx); },
      });
    });
    const G = window.GIFTS || {};
    (window.WALLET?.received() || []).filter((x) => G[x.gift]).forEach((x) => {
      out.push({
        key: `g:${x.id}`, kind: 'gift', label: G[x.gift].label, sub: `Gift from ${x.from || 'a friend'}`, note: x.note,
        link: ['#/mystudio/shelf', 'See your gift shelf'],
        paint(c) { window.WALLET.drawGift(c, x.gift); },
      });
    });
    (window.PETS?.list() || []).forEach((p, i) => {
      const species = window.PETS.SPECIES?.[p.species]?.label || 'pet';
      out.push({
        key: `p:${p.born || i}`, kind: 'pet', label: p.name, sub: `Your ${species}${p.trait ? `. ${p.trait}` : ''}`,
        link: ['#/play/petname', 'Adopt another pet'],
        paint(c) { window.PETS.draw(c, p, 0.4); },
      });
    });
    out.forEach((it) => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      try { it.paint(c); } catch { /* leave blank */ }
      it.canvas = c;
    });
    return out;
  }

  const BUNNY_LINES = [
    'Hi. This is your room. It is empty for now.',
    'The decor shop sells things for the room.',
    'Things you win in games show up in here.',
    'Tap Arrange to move things around.',
    'The TV has all the mini games.',
    'Gifts from friends show up in here too.',
  ];
  const ICON = {
    tilt: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 9c-1 2-1 4 0 6M21 9c1 2 1 4 0 6"/></svg>',
    move: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>',
    bag: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    close: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };

  function canWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch { return false; }
  }

  let current = null; // the 3D room while this page is open

  function mount(root) {
    current?.destroy?.();
    current = null;
    document.body.classList.add('room-mode');

    const home = HOME.get();
    const items = collect();
    const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
    const layout = read(LAYOUT_KEY, {});
    const doors = SPACES.filter((s) => s.id !== 'bedroom' && !home.spaces.includes(s.id));
    const hasTilt = 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;
    let bunnyLine = 0;

    root.innerHTML = `
      <section class="room" data-mode="walk">
        <div class="room-stage"></div>
        <div class="room-loader" role="status" aria-live="polite">
          <svg class="room-loader-art" viewBox="0 0 160 120" aria-hidden="true">
            <path d="M10 76 80 44v-40L10 36Z" fill="#f6e4ea"/>
            <path d="M80 44l70 32V36L80 4Z" fill="#efd9e1"/>
            <path d="M10 76 80 44l70 32-70 32Z" fill="#e8cfb4"/>
            <path d="M108 57l18 8V38l-18-8Z" fill="#e9d4c2"/>
            <path d="M28 52l20-9V27l-20 9Z" fill="#cfe6f5"/>
            <g class="room-loader-bunny" transform="translate(0 -2)">
              <rect x="70" y="56" width="7" height="18" rx="3.5" fill="#fffaf6"/>
              <rect x="83" y="56" width="7" height="18" rx="3.5" fill="#fffaf6"/>
              <rect x="72" y="59" width="3.5" height="12" rx="1.75" fill="#f4c6d9"/>
              <rect x="84.5" y="59" width="3.5" height="12" rx="1.75" fill="#f4c6d9"/>
              <ellipse cx="80" cy="82" rx="13" ry="11" fill="#fffaf6"/>
              <ellipse cx="78" cy="68" rx="11" ry="3.5" fill="#8f96e0"/>
              <circle cx="75.5" cy="81" r="1.5" fill="#221d33"/>
              <circle cx="84.5" cy="81" r="1.5" fill="#221d33"/>
              <ellipse cx="80" cy="84.5" rx="1.6" ry="1.1" fill="#e98aa9"/>
            </g>
          </svg>
          <p class="room-loader-title">Building your room</p>
          <div class="room-progress" role="progressbar" aria-label="Loading your room" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
          <p class="room-loader-step">Getting the room ready</p>
        </div>
        <div class="room-top">
          <span class="room-chip">Bedroom</span>
          <div class="room-tools">
            ${hasTilt ? `<button class="room-btn" data-act="tilt" aria-pressed="false">${ICON.tilt}<span>Tilt</span></button>` : ''}
            <a class="room-btn" href="#/decor">${ICON.bag}<span>Shop</span></a>
            <button class="room-btn" data-act="arrange">${ICON.move}<span>Arrange</span></button>
          </div>
        </div>
        <p class="room-hint" ${read(SEEN_KEY, false) ? 'hidden' : ''}>Drag to look around. Tap the floor to walk.</p>
        <div class="room-sheet" hidden></div>
        <div class="room-tray" hidden></div>
      </section>`;

    const section = root.querySelector('.room');
    const stage = root.querySelector('.room-stage');
    const sheet = root.querySelector('.room-sheet');
    const tray = root.querySelector('.room-tray');
    const hint = root.querySelector('.room-hint');
    const tiltBtn = root.querySelector('[data-act="tilt"]');
    const arrangeBtn = root.querySelector('[data-act="arrange"]');

    const hideHint = () => { if (!hint.hidden) { hint.hidden = true; write(SEEN_KEY, true); } };

    function card({ art, title, sub, note, actions = '' }) {
      sheet.innerHTML = `
        <div class="room-card">
          ${art ? '<div class="room-card-art"></div>' : ''}
          <div class="room-card-body">
            <h2>${esc(title)}</h2>
            ${sub ? `<p>${esc(sub)}</p>` : ''}
            ${note ? `<p class="room-note">“${esc(note)}”</p>` : ''}
            ${actions ? `<div class="room-card-actions">${actions}</div>` : ''}
          </div>
          <button class="room-x" data-act="close" aria-label="Close">${ICON.close}</button>
        </div>`;
      if (art) {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        c.getContext('2d').drawImage(art, 0, 0);
        sheet.querySelector('.room-card-art').appendChild(c);
      }
      sheet.hidden = false;
    }
    const closeCard = () => { sheet.hidden = true; sheet.innerHTML = ''; };

    function showPick(pick) {
      hideHint();
      if (!pick) { if (current?.mode === 'walk') closeCard(); else { closeCard(); renderTray(); } return; }
      const arranging = current?.mode === 'arrange';
      if (pick.type === 'item') {
        const it = byKey[pick.key];
        if (!it) return;
        if (arranging) {
          tray.hidden = true;
          card({
            art: it.canvas, title: it.label, sub: pick.moved ? 'Moved.' : 'Drag it to move it.',
            actions: `<button class="btn btn-secondary btn-sm" data-act="away" data-key="${esc(it.key)}">Put away</button>
              <button class="btn btn-primary btn-sm" data-act="done-item">Done</button>`,
          });
        } else {
          card({ art: it.canvas, title: it.label, sub: it.sub, note: it.note, actions: `<a class="btn btn-secondary btn-sm" href="${it.link[0]}">${esc(it.link[1])}</a>` });
        }
      } else if (pick.type === 'spot' && pick.id === 'games') {
        card({ title: 'Mini games', sub: 'Short games, one to three minutes. Each one earns berries.', actions: '<a class="btn btn-primary btn-sm" href="#/games">Play a game</a>' });
      } else if (pick.type === 'door') {
        const s = SPACES.find((x) => x.id === pick.id);
        card({ title: `${s ? s.label : 'This room'}: coming soon`, sub: 'Later you can make your home bigger and add a living room, a kitchen and a balcony.' });
      } else if (pick.type === 'bunny') {
        card({ title: 'Burrow bunny', sub: BUNNY_LINES[bunnyLine++ % BUNNY_LINES.length] });
      }
    }

    function renderTray() {
      const away = items.filter((i) => layout[i.key]?.away);
      tray.innerHTML = `
        <div class="room-card room-tray-card">
          <div class="room-card-body">
            <h2>Arrange</h2>
            <p>${items.length ? 'Drag a thing to move it. Drag the floor to turn the room, pinch to zoom.' : 'Your room is empty. Buy your first thing in the decor shop.'}</p>
            ${away.length ? `
              <p class="room-tray-label">Put away (${away.length}). Tap to bring one back.</p>
              <div class="room-box">${away.map((i) => `<button class="room-box-item" data-act="place" data-key="${esc(i.key)}" aria-label="Bring back ${esc(i.label)}"></button>`).join('')}</div>` : ''}
            <div class="room-card-actions"><a class="btn btn-${items.length ? 'secondary' : 'primary'} btn-sm" href="#/decor">Decor shop</a></div>
          </div>
        </div>`;
      tray.querySelectorAll('.room-box-item').forEach((b) => {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        c.getContext('2d').drawImage(byKey[b.dataset.key].canvas, 0, 0, 128, 128);
        b.appendChild(c);
      });
      tray.hidden = false;
    }

    function setArrange(on) {
      if (!current) return;
      current.setMode(on ? 'arrange' : 'walk');
    }

    section.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'close') closeCard();
      else if (act === 'arrange') setArrange(current?.mode !== 'arrange');
      else if (act === 'done') setArrange(false);
      else if (act === 'done-item') { current?.select(null); closeCard(); renderTray(); }
      else if (act === 'away') { current?.putAway(b.dataset.key); closeCard(); renderTray(); }
      else if (act === 'place') { const it = byKey[b.dataset.key]; if (it) { current?.place(it); renderTray(); } }
      else if (act === 'tilt' && current) {
        if (current.tilting) { current.disableTilt(); b.setAttribute('aria-pressed', 'false'); }
        else {
          const ok = await current.enableTilt();
          b.setAttribute('aria-pressed', String(ok));
          if (!ok) card({ title: 'Tilt is off', sub: 'Your phone did not allow motion. You can still drag to look around.' });
          else { hint.textContent = 'Move your phone to look. Touch and hold to walk forward.'; hint.hidden = false; setTimeout(() => { hint.hidden = true; }, 4000); }
        }
      }
    });

    // ---------- Loading screen with real progress ----------
    const loader = root.querySelector('.room-loader');
    const bar = loader.querySelector('.room-progress');
    const stepText = loader.querySelector('.room-loader-step');
    const setProgress = (f, text) => {
      const pct = Math.round(Math.max(0, Math.min(1, f)) * 100);
      bar.firstElementChild.style.width = `${pct}%`;
      bar.setAttribute('aria-valuenow', String(pct));
      if (text) stepText.textContent = text;
    };
    const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
    let slowTimer = 0;

    // 2D list of your things: for devices without WebGL, or as a way out when loading fails
    function flatList(message) {
      clearTimeout(slowTimer);
      loader.hidden = true;
      section.classList.add('room-flat');
      stage.innerHTML = `
        <div class="room-flat-body">
          <h1>My room</h1>
          <p>${message}</p>
          ${items.length ? '<div class="room-box room-flat-list"></div>' : '<p><a class="btn btn-primary btn-sm" href="#/decor">Buy your first thing in the decor shop</a></p>'}
        </div>`;
      const list = stage.querySelector('.room-flat-list');
      items.forEach((it) => {
        const fig = document.createElement('figure');
        fig.className = 'room-flat-item';
        fig.appendChild(it.canvas);
        fig.insertAdjacentHTML('beforeend', `<figcaption>${esc(it.label)}<span>${esc(it.sub)}</span></figcaption>`);
        list?.appendChild(fig);
      });
      root.querySelector('.room-tools').hidden = true;
      hint.hidden = true;
    }

    function failed() {
      clearTimeout(slowTimer);
      if (!document.body.contains(loader)) return;
      loader.classList.add('is-error');
      loader.querySelector('.room-loader-title').textContent = "Your room didn't load";
      stepText.textContent = 'Check your connection and try again.';
      bar.hidden = true;
      if (!loader.querySelector('.room-loader-actions')) {
        loader.insertAdjacentHTML('beforeend', `
          <div class="room-loader-actions">
            <button class="btn btn-primary" data-load="retry">Try again</button>
            <button class="btn btn-secondary" data-load="list">See my things as a list</button>
          </div>`);
        loader.querySelector('[data-load="retry"]').addEventListener('click', () => {
          loader.classList.remove('is-error');
          loader.querySelector('.room-loader-actions').remove();
          loader.querySelector('.room-loader-title').textContent = 'Building your room';
          bar.hidden = false;
          load();
        });
        loader.querySelector('[data-load="list"]').addEventListener('click', () => flatList('Here are your things.'));
      }
    }

    // The 3D file is fetched by hand so the bar shows real download progress (it counts unzipped bytes,
    // so ROOM_BYTES, the file's size on disk, is the total). Then it is run, the room is built, and the
    // first frame is drawn.
    const ROOM_URL = './3d/room.min.js?v=5';
    const ROOM_BYTES = 571354;
    async function fetchModule() {
      const res = await fetch(ROOM_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      if (!res.body || !window.ReadableStream) return import(ROOM_URL);
      const reader = res.body.getReader();
      const chunks = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        setProgress(0.05 + 0.7 * Math.min(1, got / ROOM_BYTES));
      }
      const url = URL.createObjectURL(new Blob(chunks, { type: 'text/javascript' }));
      try { return await import(url); } catch { return import(ROOM_URL); } finally { URL.revokeObjectURL(url); }
    }

    async function load() {
      setProgress(0.02, 'Getting the room ready');
      clearTimeout(slowTimer);
      slowTimer = setTimeout(() => { if (!loader.hidden && !loader.classList.contains('is-error')) stepText.textContent = 'This can take a moment on a slow connection.'; }, 8000);
      try {
        const m = await fetchModule();
        if (!document.body.contains(stage)) return;
        setProgress(0.8, items.length ? 'Putting your things in place' : 'Opening the doors');
        await nextFrame(); await nextFrame();
        current = m.mount(stage, {
          items,
          layout,
          size: SIZES[home.size].metres,
          doors,
          reduceMotion,
          onLayout: (l) => write(LAYOUT_KEY, l),
          onPick: showPick,
          onMode: (mode) => {
            section.dataset.mode = mode;
            if (tiltBtn) tiltBtn.hidden = mode === 'arrange';
            arrangeBtn.setAttribute('aria-pressed', String(mode === 'arrange'));
            arrangeBtn.querySelector('span').textContent = mode === 'arrange' ? 'Done' : 'Arrange';
            closeCard();
            hideHint();
            if (mode === 'arrange') renderTray(); else tray.hidden = true;
          },
        });
        setProgress(1, 'Ready');
        await nextFrame();
        clearTimeout(slowTimer);
        loader.classList.add('is-done');
        setTimeout(() => { loader.hidden = true; }, reduceMotion ? 0 : 300);
      } catch {
        failed();
      }
    }

    if (!canWebGL()) { flatList("This device can't show the 3D room, so here are your things."); return; }
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    load();
  }

  // Leaving the page: stop the 3D room
  window.addEventListener('hashchange', () => {
    if (location.hash.split('/')[1] === 'room') return;
    current?.destroy?.();
    current = null;
    document.body.classList.remove('room-mode');
  });

  window.HOME = HOME;
  window.VIEWS = Object.assign(window.VIEWS || {}, {
    room: { title: 'My room', mount },
  });
})();
