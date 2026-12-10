// About (#/about[/<section>]): the burrow story, contact, and the privacy note and terms.
// Reached from the footer and the profile menu, not the main nav.
// The privacy note and terms are placeholders until sign-up and payments arrive (docs/TECH_STACK.md).

(() => {
  const SECTIONS = [
    { id: 'story', label: 'Our story' },
    { id: 'contact', label: 'Contact' },
    { id: 'privacy', label: 'Privacy' },
    { id: 'terms', label: 'Terms' },
  ];

  function mount(root, rest = []) {
    root.innerHTML = `
      <section class="game about">
        <div class="game-head">
          <h1>About Berry Burrow</h1>
          <p class="shop-sub">Short, cozy games for people who like cute things.</p>
        </div>

        <nav class="tabs about-tabs" aria-label="On this page">
          ${SECTIONS.map((s) => `<a href="#/about/${s.id}" class="tab" data-jump="${s.id}">${s.label}</a>`).join('')}
        </nav>

        <article class="about-body">
          <section id="about-story" aria-labelledby="about-story-h">
            <h2 id="about-story-h">Our story</h2>
            <p>Berry Burrow started as a small side project: a place to make one cute thing a day. It grew into a set of mini games you can finish on your phone in a few minutes, like a fortune cookie, a wish lantern or a cake for a friend.</p>
            <p>Every game ends with something you can keep or send. The berries you earn go towards your own 3D room, so each visit leaves a little of you behind.</p>
            <p>The bunny in the blue beret, the art and the games are all our own. Seasons matter to us, so you'll find Christmas, Loy Krathong and Songkran here as they come round.</p>
          </section>

          <section id="about-contact" aria-labelledby="about-contact-h">
            <h2 id="about-contact-h">Contact</h2>
            <p>Found a bug, have an idea for a game, or want to work together? We read everything.</p>
            <dl class="about-list">
              <div><dt>Email</dt><dd class="muted">Address coming before launch</dd></div>
              <div><dt>Instagram</dt><dd class="muted">Coming before launch</dd></div>
            </dl>
          </section>

          <section id="about-privacy" aria-labelledby="about-privacy-h">
            <h2 id="about-privacy-h">Privacy</h2>
            <p class="about-draft">Draft. This note will be reviewed before sign-up and payments open.</p>
            <h3>What we keep today</h3>
            <p>There are no accounts yet. Your name, bunny colour, berries, room and gifts are saved only in this browser. Nothing is sent to us. Clearing your browser data removes them, so use the save code in the profile menu to move to another device.</p>
            <h3>Links you share</h3>
            <p>When you send a gift, cake, postcard or bestie test, the message you wrote travels inside the link. Anyone with the link can read it, so only send it to people you trust.</p>
            <h3>When sign-up arrives</h3>
            <p>We'll keep only what an account needs: an email or Google sign-in, and your progress. We won't sell it or show you ads based on it. You'll be able to download or delete it at any time, in line with Thailand's PDPA.</p>
          </section>

          <section id="about-terms" aria-labelledby="about-terms-h">
            <h2 id="about-terms-h">Terms</h2>
            <p class="about-draft">Draft. These terms will be reviewed before sign-up and payments open.</p>
            <ul class="about-points">
              <li>Every game is free to play. Buying is only ever a shortcut.</li>
              <li>Berries are play money. They have no cash value and can't be swapped back for money.</li>
              <li>Berry packs are a mock-up for now. No payment is taken.</li>
              <li>Be kind in what you write in wishes, postcards and gifts.</li>
              <li>The characters and art belong to Berry Burrow. Saving and sharing your own cards is always fine.</li>
            </ul>
          </section>
        </article>
      </section>
    `;

    const jump = (id, smooth) => {
      const el = root.querySelector(`#about-${id}`);
      if (!el) return;
      root.querySelectorAll('[data-jump]').forEach((a) => {
        const on = a.dataset.jump === id;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
      el.scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto', block: 'start' });
    };
    if (SECTIONS.some((s) => s.id === rest[0])) requestAnimationFrame(() => jump(rest[0], false));
  }

  window.VIEWS = Object.assign(window.VIEWS || {}, {
    about: { title: 'About', mount },
  });
})();
