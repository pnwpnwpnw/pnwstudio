// Berry basket: move the bunny's basket to catch falling strawberries for 45 seconds.
// Berries are +1, golden berries +5. Burnt cookies cost a heart; three and the round ends.
// Every berry caught goes into your wallet (economy.js).
// Drawn on one canvas in an 800 x 600 coordinate space, rendered at 2x.

(() => {
  const W = 800;
  const H = 600;
  const SCALE = 2;
  const ROUND_S = 45;
  const HEARTS = 3;
  const GROUND = 560;
  const BASKET_Y = 470; // top rim of the basket
  const BASKET_HALF = 58;

  const KINDS = {
    berry: { points: 1, r: 18 },
    gold: { points: 5, r: 18 },
    cookie: { points: 0, r: 20 },
  };

  function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // ---------- Drawing ----------
  function drawSky(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f6d9df');
    g.addColorStop(1, '#fbf1ea');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // drifting clouds
    [[120, 90, 0.6], [520, 60, 0.4], [700, 150, 0.5]].forEach(([x, y, sp]) => {
      const cx = ((x + t * 12 * sp) % (W + 200)) - 100;
      ellipse(ctx, cx, y, 50, 18, 'rgba(255,255,255,0.75)');
      ellipse(ctx, cx + 30, y - 10, 34, 16, 'rgba(255,255,255,0.75)');
      ellipse(ctx, cx - 28, y - 4, 28, 13, 'rgba(255,255,255,0.75)');
    });
    // grass
    ctx.fillStyle = '#cfe3c6';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#bcd8b1';
    for (let x = 0; x < W; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x + 6, GROUND - 8); ctx.lineTo(x + 12, GROUND); ctx.fill();
    }
  }

  function drawItem(ctx, it) {
    ctx.save();
    ctx.translate(it.x, it.y);
    ctx.rotate(it.spin);
    if (it.kind === 'cookie') {
      ellipse(ctx, 0, 0, 20, 18, '#5a3a2a');
      ellipse(ctx, -6, -4, 3, 3, '#2e1d15');
      ellipse(ctx, 7, 2, 3.5, 3, '#2e1d15');
      ellipse(ctx, -2, 8, 2.5, 2.5, '#2e1d15');
      // a puff of smoke
      ellipse(ctx, 4, -24, 6, 5, 'rgba(120,110,120,0.35)');
      ellipse(ctx, -2, -32, 5, 4, 'rgba(120,110,120,0.25)');
    } else {
      const gold = it.kind === 'gold';
      if (gold) {
        const g = ctx.createRadialGradient(0, 2, 4, 0, 2, 34);
        g.addColorStop(0, 'rgba(255,220,120,0.6)');
        g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g;
        ctx.fillRect(-36, -36, 72, 72);
      }
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.bezierCurveTo(18, -14, 20, 4, 0, 20);
      ctx.bezierCurveTo(-20, 4, -18, -14, 0, -12);
      ctx.fillStyle = gold ? '#f2b636' : '#e0406e';
      ctx.fill();
      const seed = gold ? '#fff3c4' : '#ffd9e3';
      [[-6, -3], [6, -3], [0, 3], [-4, 10], [4, 10]].forEach(([x, y]) => ellipse(ctx, x, y, 1.6, 2.2, seed));
      ctx.beginPath();
      ctx.moveTo(0, -12); ctx.lineTo(-10, -18); ctx.lineTo(-4, -14); ctx.lineTo(0, -22); ctx.lineTo(4, -14); ctx.lineTo(10, -18);
      ctx.closePath();
      ctx.fillStyle = '#7fae74';
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBunny(ctx, x, tilt, hop) {
    ctx.save();
    ctx.translate(x, GROUND - hop);
    ctx.rotate(tilt);
    ellipse(ctx, 0, 4 + hop, 60, 8, 'rgba(0,0,0,0.08)');
    // ears
    ellipse(ctx, -18, -150, 11, 30, '#f6ecdc', -0.12); ellipse(ctx, -18, -148, 5, 21, '#f4c1d2', -0.12);
    ellipse(ctx, 18, -150, 11, 30, '#f6ecdc', 0.12); ellipse(ctx, 18, -148, 5, 21, '#f4c1d2', 0.12);
    // body and head
    ellipse(ctx, 0, -36, 40, 38, '#f6ecdc');
    ellipse(ctx, 0, -104, 36, 32, '#fbf4ea');
    // beret
    ellipse(ctx, 4, -132, 30, 11, '#6f9fd8', 0.08);
    ellipse(ctx, 6, -142, 4, 4, '#6f9fd8');
    // face
    ellipse(ctx, -12, -104, 4, 5, '#2e2438'); ellipse(ctx, 12, -104, 4, 5, '#2e2438');
    ellipse(ctx, -12, -106, 1.4, 1.6, '#fff'); ellipse(ctx, 12, -106, 1.4, 1.6, '#fff');
    ellipse(ctx, -22, -94, 7, 4, 'rgba(244,166,192,0.7)'); ellipse(ctx, 22, -94, 7, 4, 'rgba(244,166,192,0.7)');
    ellipse(ctx, 0, -96, 3, 2.4, '#c2386f');
    // basket held in front
    ctx.beginPath();
    ctx.moveTo(-BASKET_HALF, BASKET_Y - GROUND);
    ctx.lineTo(BASKET_HALF, BASKET_Y - GROUND);
    ctx.lineTo(BASKET_HALF - 10, -8);
    ctx.lineTo(-BASKET_HALF + 10, -8);
    ctx.closePath();
    ctx.fillStyle = '#d6a77a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,72,36,0.35)';
    ctx.lineWidth = 2;
    for (let y = BASKET_Y - GROUND + 14; y < -8; y += 14) {
      ctx.beginPath(); ctx.moveTo(-BASKET_HALF + 4, y); ctx.lineTo(BASKET_HALF - 4, y); ctx.stroke();
    }
    ctx.fillStyle = '#b98558';
    ctx.beginPath(); ctx.roundRect(-BASKET_HALF - 4, BASKET_Y - GROUND - 6, BASKET_HALF * 2 + 8, 10, 5); ctx.fill();
    // paws on the rim
    ellipse(ctx, -36, BASKET_Y - GROUND, 10, 7, '#fbf4ea');
    ellipse(ctx, 36, BASKET_Y - GROUND, 10, 7, '#fbf4ea');
    ctx.restore();
  }

  function drawHud(ctx, s) {
    ctx.font = '600 22px Montserrat, system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#221d33';
    ctx.textAlign = 'left';
    ctx.fillText(`${s.score}`, 56, 22);
    drawItem(ctx, { x: 34, y: 34, spin: 0, kind: 'berry' });
    ctx.textAlign = 'right';
    for (let i = 0; i < HEARTS; i++) {
      const x = W - 32 - i * 34;
      ctx.fillStyle = i < s.hearts ? '#c2386f' : 'rgba(34,29,51,0.15)';
      ctx.beginPath();
      ctx.moveTo(x, 44);
      ctx.bezierCurveTo(x - 18, 32, x - 12, 16, x, 26);
      ctx.bezierCurveTo(x + 12, 16, x + 18, 32, x, 44);
      ctx.fill();
    }
    // time bar
    const left = Math.max(0, s.timeLeft / ROUND_S);
    ctx.fillStyle = 'rgba(34,29,51,0.08)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 120, 28, 240, 8, 4); ctx.fill();
    ctx.fillStyle = '#c2386f';
    ctx.beginPath(); ctx.roundRect(W / 2 - 120, 28, 240 * left, 8, 4); ctx.fill();
  }

  function drawPops(ctx, pops) {
    ctx.font = '600 24px Montserrat, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    pops.forEach((p) => {
      ctx.globalAlpha = Math.max(0, 1 - p.age / 0.8);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - p.age * 50);
    });
    ctx.globalAlpha = 1;
  }

  // ---------- Game ----------
  function mount(root, { backHref, backLabel }) {
    const wallet = window.WALLET;
    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>Berry basket</h1>
          <ol class="steps" aria-label="Steps">
            <li data-step="ready">Get ready</li>
            <li data-step="play">Catch berries</li>
            <li data-step="done">Collect</li>
          </ol>
        </div>

        <div class="game-body">
          <div class="stage stage-wide">
            <div class="oven" data-phase="ready">
              <canvas width="${W * SCALE}" height="${H * SCALE}" aria-label="Berry basket game" tabindex="0"></canvas>
            </div>
            <p class="stage-hint" aria-live="polite">Move with your mouse, finger, or the arrow keys</p>
          </div>

          <div class="panel" data-panel="ready">
            <p class="panel-text">Catch strawberries in the basket. Golden ones are worth 5. Skip the burnt cookies: three and the round is over.</p>
            <p class="panel-text">Every berry you catch goes to your wallet, to spend in the <a class="link" href="#/shop">gift shop</a>.</p>
            <p class="panel-text muted" data-best></p>
            <button class="btn btn-primary btn-block" data-act="start">Start</button>
          </div>

          <div class="panel" data-panel="play" hidden>
            <span class="tool-label">Time</span>
            <div class="timer" data-timer>${ROUND_S}</div>
            <span class="tool-label">Caught</span>
            <div class="timer" data-score>0</div>
          </div>

          <div class="panel" data-panel="done" hidden>
            <span class="tool-label" data-end-reason>Time's up</span>
            <p class="fortune-text" data-earned></p>
            <p class="panel-text" data-wallet></p>
            <button class="btn btn-primary btn-block" data-act="again">Play again</button>
            <a class="btn btn-secondary btn-block" href="#/shop">Go to the gift shop</a>
          </div>
        </div>
      </section>
    `;

    const canvas = root.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const oven = root.querySelector('.oven');
    const hint = root.querySelector('.stage-hint');
    const $ = (sel) => root.querySelector(sel);

    let s;
    let phase = 'ready';
    let raf = 0;
    let last = 0;
    const keys = { left: false, right: false };

    function reset() {
      s = { x: W / 2, target: W / 2, vx: 0, items: [], pops: [], score: 0, hearts: HEARTS, timeLeft: ROUND_S, spawn: 0.4, clock: 0, hop: 0 };
    }

    function setPhase(p) {
      phase = p;
      oven.dataset.phase = p;
      root.querySelectorAll('[data-panel]').forEach((el) => { el.hidden = el.dataset.panel !== p; });
      const order = ['ready', 'play', 'done'];
      root.querySelectorAll('.steps li').forEach((li) => {
        const i = order.indexOf(li.dataset.step);
        li.classList.toggle('active', i === order.indexOf(p));
        li.classList.toggle('done', i < order.indexOf(p));
      });
      const best = wallet?.best('berrybasket') || 0;
      $('[data-best]').textContent = best ? `Your best: ${best}` : '';
    }

    function spawn() {
      const level = 1 - s.timeLeft / ROUND_S; // 0 → 1 over the round
      const r = Math.random();
      const kind = r < 0.07 ? 'gold' : r < 0.07 + 0.14 + level * 0.1 ? 'cookie' : 'berry';
      s.items.push({
        kind,
        x: 40 + Math.random() * (W - 80),
        y: -30,
        vy: 170 + Math.random() * 60 + level * 170 + (kind === 'gold' ? 60 : 0),
        spin: Math.random() * 0.6 - 0.3,
        vs: Math.random() * 2 - 1,
      });
    }

    function step(dt) {
      s.clock += dt;
      s.timeLeft -= dt;

      // move the bunny toward the target (pointer) or by keys
      if (keys.left || keys.right) s.target = Math.max(60, Math.min(W - 60, s.x + (keys.right - keys.left) * 600 * dt * 1.2));
      const prev = s.x;
      s.x += (s.target - s.x) * Math.min(1, dt * 14);
      s.x = Math.max(60, Math.min(W - 60, s.x));
      s.vx = (s.x - prev) / Math.max(dt, 0.001);
      s.hop = Math.max(0, s.hop - dt * 60);

      s.spawn -= dt;
      if (s.spawn <= 0) {
        spawn();
        const level = 1 - s.timeLeft / ROUND_S;
        s.spawn = 0.75 - level * 0.4 + Math.random() * 0.25;
      }

      s.items.forEach((it) => {
        it.y += it.vy * dt;
        it.spin += it.vs * dt;
        const r = KINDS[it.kind].r;
        if (!it.done && it.y + r >= BASKET_Y && it.y - r < BASKET_Y + 10 && Math.abs(it.x - s.x) < BASKET_HALF) {
          it.done = true;
          if (it.kind === 'cookie') {
            s.hearts -= 1;
            s.pops.push({ x: it.x, y: BASKET_Y - 30, text: 'Ouch', color: '#59526b', age: 0 });
          } else {
            const p = KINDS[it.kind].points;
            s.score += p;
            s.hop = it.kind === 'gold' ? 14 : 8;
            s.pops.push({ x: it.x, y: BASKET_Y - 30, text: `+${p}`, color: it.kind === 'gold' ? '#c98a00' : '#c2386f', age: 0 });
          }
        }
        if (it.y > GROUND + 30) it.done = true;
      });
      s.items = s.items.filter((it) => !it.done);
      s.pops.forEach((p) => { p.age += dt; });
      s.pops = s.pops.filter((p) => p.age < 0.8);

      $('[data-timer]').textContent = Math.max(0, Math.ceil(s.timeLeft));
      $('[data-score]').textContent = s.score;

      if (s.timeLeft <= 0 || s.hearts <= 0) finish();
    }

    function render() {
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawSky(ctx, s.clock);
      s.items.forEach((it) => drawItem(ctx, it));
      drawBunny(ctx, s.x, Math.max(-0.12, Math.min(0.12, s.vx / 4000)), s.hop);
      drawPops(ctx, s.pops);
      if (phase === 'play') drawHud(ctx, s);
    }

    function loop(now) {
      if (!canvas.isConnected) return cleanup();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (phase === 'play') step(dt);
      else s.clock += dt;
      render();
      raf = requestAnimationFrame(loop);
    }

    function start() {
      reset();
      setPhase('play');
      hint.textContent = 'Catch the berries, dodge the burnt cookies';
      canvas.focus({ preventScroll: true });
    }

    function finish() {
      const reason = s.hearts <= 0 ? 'Out of hearts' : "Time's up";
      setPhase('done');
      s.items = [];
      const earned = wallet ? wallet.earn(s.score, 'Berry basket') : s.score;
      const newBest = wallet?.setBest('berrybasket', s.score);
      $('[data-end-reason]').textContent = newBest && s.score ? `${reason} · new best` : reason;
      $('[data-earned]').textContent = earned ? `You caught ${earned} ${earned === 1 ? 'berry' : 'berries'}` : 'No berries this time';
      $('[data-wallet]').innerHTML = wallet ? `${wallet.ICON} ${wallet.balance()} in your wallet` : '';
      hint.textContent = earned ? 'Added to your wallet' : 'Try again?';
    }

    // ---- Controls ----
    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return ((e.clientX - r.left) / r.width) * W;
    };
    canvas.addEventListener('pointermove', (e) => { if (phase === 'play') s.target = toLocal(e); });
    canvas.addEventListener('pointerdown', (e) => {
      if (phase !== 'play') return;
      canvas.setPointerCapture(e.pointerId);
      s.target = toLocal(e);
    });
    function onKey(e) {
      if (!canvas.isConnected) return cleanup();
      const down = e.type === 'keydown';
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) keys.left = down;
      else if (['ArrowRight', 'd', 'D'].includes(e.key)) keys.right = down;
      else return;
      if (phase === 'play') e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    function cleanup() {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    }

    $('[data-act="start"]').addEventListener('click', start);
    $('[data-act="again"]').addEventListener('click', start);

    reset();
    setPhase('ready');
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    berrybasket: { title: 'Berry basket', back: { href: '#/relaxation', label: 'Relaxation' }, mount },
  });
})();
