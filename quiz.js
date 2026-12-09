// Cozy quiz: "Which little gift are you?"
//   #/quiz              take the quiz
//   #/quiz/<result>     a shared result, with a button to take it yourself
// Each answer adds points to one or two results; the top score wins (ties go to the earlier answer).
// Results reuse the gift drawings from economy.js, so every result is also something in the gift shop.
// Finishing the quiz the first time adds berries to the wallet.

(() => {
  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';
  const REWARD = 10;
  const DONE_KEY = 'pnw.quiz.done';

  const RESULTS = {
    cocoa: {
      name: 'Hot cocoa',
      tag: 'The comforter',
      text: 'You are the friend people text when the day was long. You remember how everyone takes their drink, and you make any room feel a little warmer.',
      traits: ['Warm', 'Patient', 'Good listener'],
      match: 'globe',
    },
    bouquet: {
      name: 'Flower bouquet',
      tag: 'The cheerleader',
      text: 'You notice the small wins and say them out loud. Your messages come with too many exclamation marks, and nobody minds.',
      traits: ['Bright', 'Generous', 'Thoughtful'],
      match: 'lamp',
    },
    lamp: {
      name: 'Star lamp',
      tag: 'The dreamer',
      text: 'Your best ideas arrive after midnight. You keep a list of places to go and things to make, and you light the way for the people beside you.',
      traits: ['Curious', 'Gentle', 'Hopeful'],
      match: 'bouquet',
    },
    cake: {
      name: 'Strawberry cake',
      tag: 'The party starter',
      text: 'Any day can be a celebration if you are there. You plan the surprise, bring the snacks, and make sure everyone gets a slice.',
      traits: ['Sweet', 'Playful', 'Bold'],
      match: 'plush',
    },
    globe: {
      name: 'Snow globe',
      tag: 'The quiet observer',
      text: 'You see the little details others miss. Calm on the outside, a whole tiny world on the inside, and worth the wait to get to know.',
      traits: ['Calm', 'Thoughtful', 'Loyal'],
      match: 'cocoa',
    },
    plush: {
      name: 'Plush bunny',
      tag: 'The hugger',
      text: 'Soft heart, strong arms. You are loyal to the end, a little shy at first, and the safest place anyone could land.',
      traits: ['Kind', 'Loyal', 'Cuddly'],
      match: 'cake',
    },
  };

  const QUESTIONS = [
    {
      q: 'It is a slow Sunday morning. What are you doing?',
      a: [
        { t: 'Still in bed with a warm drink', p: { cocoa: 2, globe: 1 } },
        { t: 'Making pancakes for everyone', p: { cake: 2, plush: 1 } },
        { t: 'A walk to the flower market', p: { bouquet: 2 } },
        { t: 'Sketching an idea from a dream', p: { lamp: 2 } },
      ],
    },
    {
      q: 'Pick a little window view.',
      a: [
        { t: 'Snow falling on rooftops', p: { globe: 2 } },
        { t: 'A garden full of tulips', p: { bouquet: 2 } },
        { t: 'A sky full of stars', p: { lamp: 2 } },
        { t: 'A busy street with a bakery', p: { cake: 2 } },
      ],
    },
    {
      q: 'A friend is having a hard day. You…',
      a: [
        { t: 'Go over with snacks and a blanket', p: { plush: 2, cocoa: 1 } },
        { t: 'Send a long voice note to cheer them up', p: { bouquet: 2 } },
        { t: 'Make tea and just listen', p: { cocoa: 2 } },
        { t: 'Plan a surprise to make them laugh', p: { cake: 2 } },
      ],
    },
    {
      q: 'Your bag always has…',
      a: [
        { t: 'Snacks to share', p: { cake: 1, plush: 1 } },
        { t: 'A tiny notebook', p: { lamp: 1, globe: 1 } },
        { t: 'Hand cream and lip balm', p: { cocoa: 1, bouquet: 1 } },
        { t: 'A charm someone gave you', p: { plush: 2 } },
      ],
    },
    {
      q: 'Choose a cozy sound.',
      a: [
        { t: 'Rain on the window', p: { globe: 2 } },
        { t: 'A kettle starting to whistle', p: { cocoa: 2 } },
        { t: 'Friends laughing in the next room', p: { cake: 1, bouquet: 1 } },
        { t: 'A soft song in the dark', p: { lamp: 1, plush: 1 } },
      ],
    },
    {
      q: 'At a party, you are usually…',
      a: [
        { t: 'The one who brought the cake', p: { cake: 2 } },
        { t: 'Hugging everyone hello', p: { plush: 2 } },
        { t: 'Deep in one good conversation', p: { globe: 1, lamp: 1 } },
        { t: 'Hyping up whoever is dancing', p: { bouquet: 2 } },
      ],
    },
    {
      q: 'Last one. What do you wish for most?',
      a: [
        { t: 'A quiet, warm home', p: { cocoa: 2 } },
        { t: 'Adventures that feel like a story', p: { lamp: 2 } },
        { t: 'Everyone I love, all together', p: { plush: 1, cake: 1 } },
        { t: 'Time to notice small, pretty things', p: { globe: 1, bouquet: 1 } },
      ],
    },
  ];

  // ---------- Result card (1080 x 1350, saved as an image) ----------
  function drawCard(canvas, id) {
    const r = RESULTS[id];
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f6d9df');
    g.addColorStop(1, '#f7f5fa');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // sprinkles
    const dots = [[120, 160], [940, 220], [180, 640], [900, 700], [80, 420], [1000, 480], [520, 90]];
    dots.forEach(([x, y], i) => {
      ctx.beginPath();
      ctx.arc(x, y, 8 + (i % 3) * 4, 0, Math.PI * 2);
      ctx.fillStyle = ['#ffffff', '#f2b8cb', '#e3dcf1'][i % 3];
      ctx.fill();
    });
    // gift art
    ctx.beginPath();
    ctx.arc(W / 2, 470, 280, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();
    ctx.save();
    ctx.translate(W / 2 - 240, 230);
    ctx.scale(4, 4);
    window.GIFTS[id].draw(ctx);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#59526b';
    ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    ctx.fillText('I am a little…', W / 2, 840);
    ctx.fillStyle = '#221d33';
    ctx.font = '400 96px "Playfair Display", Georgia, serif';
    ctx.fillText(r.name, W / 2, 950);
    ctx.fillStyle = '#c2386f';
    ctx.font = 'italic 500 44px "Playfair Display", Georgia, serif';
    ctx.fillText(r.tag, W / 2, 1020);

    // trait pills
    ctx.font = '600 30px Montserrat, system-ui, sans-serif';
    const pad = 28;
    const widths = r.traits.map((t) => ctx.measureText(t).width + pad * 2);
    const total = widths.reduce((a, b) => a + b, 0) + 16 * (widths.length - 1);
    let x = (W - total) / 2;
    r.traits.forEach((t, i) => {
      ctx.beginPath();
      ctx.roundRect(x, 1070, widths[i], 60, 30);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.fillStyle = '#221d33';
      ctx.fillText(t, x + widths[i] / 2, 1111);
      x += widths[i] + 16;
    });

    ctx.fillStyle = '#6f6884';
    ctx.font = '500 30px Montserrat, system-ui, sans-serif';
    ctx.fillText(`Best match: ${RESULTS[r.match].name.toLowerCase()}`, W / 2, 1200);
    ctx.font = 'italic 500 34px "Playfair Display", Georgia, serif';
    ctx.fillStyle = '#221d33';
    ctx.fillText('pnw studio ♡', W / 2, 1290);
  }

  // ---------- View ----------
  function mount(root, rest) {
    const shared = RESULTS[rest[0]] ? rest[0] : null;
    let n = 0;
    let score = {};
    let firstPick = {};

    function head(sub) {
      return `
        <div class="game-head">
          <a class="back-link" href="#/relaxation">${ARROW_LEFT}Relaxation</a>
          <h1>Which little gift are you?</h1>
          ${sub}
        </div>`;
    }

    function intro() {
      root.innerHTML = `
        <section class="game quiz">
          ${head('<p class="shop-sub">Seven small questions. At the end you get a card to save and share, and a few berries for your wallet.</p>')}
          <div class="quiz-intro">
            <div class="quiz-peek">${Object.keys(RESULTS).map((id) => `<canvas data-gift="${id}" width="120" height="120" aria-hidden="true"></canvas>`).join('')}</div>
            <button class="btn btn-primary" data-act="begin">Start the quiz</button>
          </div>
        </section>`;
      fill();
      root.querySelector('[data-act="begin"]').addEventListener('click', () => { n = 0; score = {}; firstPick = {}; question(); });
    }

    function question() {
      const q = QUESTIONS[n];
      root.innerHTML = `
        <section class="game quiz">
          ${head(`<div class="progress quiz-progress" aria-hidden="true"><span style="transform: scaleX(${n / QUESTIONS.length})"></span></div>`)}
          <div class="quiz-card" aria-live="polite">
            <span class="tool-label">Question ${n + 1} of ${QUESTIONS.length}</span>
            <h2 class="quiz-q">${q.q}</h2>
            <div class="quiz-answers">
              ${q.a.map((a, i) => `<button class="quiz-answer" data-i="${i}">${a.t}</button>`).join('')}
            </div>
            ${n ? '<button class="btn btn-secondary btn-sm quiz-back" data-act="prev">Back</button>' : ''}
          </div>
        </section>`;
      root.querySelectorAll('.quiz-answer').forEach((b) => b.addEventListener('click', () => {
        const a = q.a[Number(b.dataset.i)];
        score[n] = a.p;
        b.classList.add('picked');
        setTimeout(() => {
          n += 1;
          if (n < QUESTIONS.length) question();
          else result(tally(), true);
        }, 220);
      }));
      root.querySelector('[data-act="prev"]')?.addEventListener('click', () => { n -= 1; question(); });
      root.querySelector('.quiz-answer')?.focus({ preventScroll: true });
    }

    function tally() {
      const total = {};
      const first = {};
      Object.keys(score).sort((a, b) => a - b).forEach((qi) => {
        Object.entries(score[qi]).forEach(([id, p]) => {
          total[id] = (total[id] || 0) + p;
          if (!(id in first)) first[id] = Number(qi);
        });
      });
      return Object.keys(total).sort((a, b) => total[b] - total[a] || first[a] - first[b])[0];
    }

    function result(id, mine) {
      const r = RESULTS[id];
      let earned = 0;
      if (mine && window.WALLET) {
        let done = false;
        try { done = localStorage.getItem(DONE_KEY) === '1'; localStorage.setItem(DONE_KEY, '1'); } catch { /* ignore */ }
        if (!done) earned = window.WALLET.earn(REWARD, 'Cozy quiz');
      }
      const link = `${location.origin}${location.pathname}#/quiz/${id}`;
      root.innerHTML = `
        <section class="game quiz">
          ${head(mine ? '' : '<p class="shop-sub">A friend shared their result. Which one are you?</p>')}
          <div class="game-body quiz-result">
            <div class="stage quiz-stage"><canvas class="quiz-card-img" aria-label="Result card: ${r.name}, ${r.tag}"></canvas></div>
            <div class="panel">
              <span class="tool-label">${mine ? 'You are a little' : 'They are a little'}</span>
              <p class="fortune-text">${r.name}</p>
              <p class="quiz-tag">${r.tag}</p>
              <p class="panel-text">${r.text}</p>
              <p class="panel-text muted">Best match: ${RESULTS[r.match].name.toLowerCase()}</p>
              ${earned ? `<p class="panel-text">${window.WALLET.ICON} +${earned} berries for your wallet</p>` : ''}
              ${mine ? `
                <button class="btn btn-primary btn-block" data-act="save">Save card</button>
                <button class="btn btn-secondary btn-block" data-act="copy">Copy link to share</button>
                <a class="btn btn-secondary btn-block" href="#/shop">Send a ${r.name.toLowerCase()} as a gift</a>
                <button class="btn btn-secondary btn-block" data-act="again">Take it again</button>
              ` : `
                <button class="btn btn-primary btn-block" data-act="again">Take the quiz</button>
              `}
            </div>
          </div>
        </section>`;
      const card = root.querySelector('.quiz-card-img');
      drawCard(card, id);
      // Fonts may still be loading on a first visit: redraw once they are ready
      document.fonts?.ready.then(() => { if (card.isConnected) drawCard(card, id); });
      root.querySelector('[data-act="again"]').addEventListener('click', () => {
        if (location.hash !== '#/quiz') location.hash = '#/quiz';
        else intro();
      });
      root.querySelector('[data-act="save"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const blob = await new Promise((res) => card.toBlob(res, 'image/png'));
        const file = new File([blob], `little-${id}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
          try { await navigator.share({ files: [file], title: `I am a little ${r.name.toLowerCase()}` }); return; } catch { /* cancelled */ }
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        btn.textContent = 'Saved';
        setTimeout(() => { if (btn.isConnected) btn.textContent = 'Save card'; }, 1600);
      });
      root.querySelector('[data-act="copy"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        try { await navigator.clipboard.writeText(link); btn.textContent = 'Link copied'; } catch { btn.textContent = link; }
        setTimeout(() => { if (btn.isConnected) btn.textContent = 'Copy link to share'; }, 1600);
      });
    }

    function fill() {
      root.querySelectorAll('canvas[data-gift]').forEach((c) => window.WALLET.drawGift(c, c.dataset.gift));
    }

    if (shared) result(shared, false);
    else intro();
  }

  window.VIEWS = Object.assign(window.VIEWS || {}, {
    quiz: { title: 'Which little gift are you?', mount },
  });
})();
