// Gingerbread fortune cookie: decorate a cookie, bake it, break it open for a December fortune.
// Everything is drawn on one canvas in a 600 x 600 coordinate space, rendered at 2x.

(() => {
  // ---- Edit the fortunes here ----
  const FORTUNES = [
    'A message you have been waiting for arrives before the year ends',
    'Someone is planning a small surprise for you',
    'Your next cozy night in will be the best one this month',
    'A new friend shows up in December',
    'Say yes to the next invitation you get',
    'Good news comes with a cup of something warm',
    'You will find something you thought you lost',
    'A small gift you give will mean more than you think',
    'Your December wish is closer than it looks',
    'Someone will think of you this week and smile',
    'Take an afternoon off. You have earned it',
    'A plan you put off finally works out',
    'Something you finish this month makes January easier',
    'You will laugh until you cry at least once this December',
    'A photo you take this month becomes a favorite',
    'Someone close to you has good news to share',
    'Bake something for a friend. It comes back twice',
    'A kind thing you do this week starts a chain',
    'Rest now. January brings a fresh start',
    'A small adventure is waiting this weekend',
  ];

  const BAKE_SECONDS = 10;
  const SIZE = 600;
  const SCALE = 2;

  const ICING = [
    { id: 'white', label: 'White', color: '#ffffff' },
    { id: 'pink', label: 'Pink', color: '#f7a8c6' },
    { id: 'mint', label: 'Mint', color: '#9fe3c6' },
    { id: 'yellow', label: 'Yellow', color: '#ffe08a' },
    { id: 'blue', label: 'Blue', color: '#a9b4f5' },
  ];
  const WIDTHS = [{ id: 'thin', label: 'Thin', w: 8 }, { id: 'thick', label: 'Thick', w: 16 }];
  const SHAPES = [
    { id: 'person', label: 'Person' },
    { id: 'star', label: 'Star' },
    { id: 'heart', label: 'Heart' },
    { id: 'tree', label: 'Tree' },
  ];
  const SWEETS = [
    { id: 'candy', label: 'Red candy' },
    { id: 'gumdrop', label: 'Green gumdrop' },
    { id: 'heart', label: 'Pink heart' },
    { id: 'star', label: 'Yellow star' },
    { id: 'button', label: 'Chocolate button' },
  ];

  const DOUGH_RAW = { fill: [233, 195, 152], edge: [210, 162, 115] };
  const DOUGH_BAKED = { fill: [196, 121, 61], edge: [149, 85, 42] };
  const PAPER_BG = '#fbf7f0';

  // ---------- Shapes ----------
  function cookiePath(shape) {
    const p = new Path2D();
    if (shape === 'person') {
      p.arc(300, 142, 80, 0, Math.PI * 2);
      p.roundRect(210, 192, 180, 240, 72);
      p.roundRect(104, 226, 392, 78, 39);
      p.roundRect(212, 380, 82, 172, 41);
      p.roundRect(306, 380, 82, 172, 41);
    } else if (shape === 'star') {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 112 : 246;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const x = 300 + r * Math.cos(a);
        const y = 318 + r * Math.sin(a);
        i ? p.lineTo(x, y) : p.moveTo(x, y);
      }
      p.closePath();
    } else if (shape === 'heart') {
      p.moveTo(300, 536);
      p.bezierCurveTo(118, 414, 58, 292, 108, 190);
      p.bezierCurveTo(160, 96, 272, 100, 300, 192);
      p.bezierCurveTo(328, 100, 440, 96, 492, 190);
      p.bezierCurveTo(542, 292, 482, 414, 300, 536);
      p.closePath();
    } else {
      const pts = [[300, 56], [424, 210], [372, 210], [474, 350], [404, 350], [504, 482], [96, 482], [196, 350], [126, 350], [228, 210], [176, 210]];
      pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
      p.closePath();
      p.roundRect(258, 470, 84, 84, 14);
    }
    return p;
  }

  const hitCtx = document.createElement('canvas').getContext('2d');
  function insideCookie(shape, x, y) {
    const path = cookiePath(shape);
    hitCtx.lineWidth = 28;
    return hitCtx.isPointInPath(path, x, y) || hitCtx.isPointInStroke(path, x, y);
  }

  // ---------- Drawing ----------
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;

  function drawCookie(ctx, shape, bake) {
    const path = cookiePath(shape);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(80, 50, 20, 0.18)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    ctx.lineWidth = 30;
    ctx.strokeStyle = mix(DOUGH_RAW.edge, DOUGH_BAKED.edge, bake);
    ctx.stroke(path);
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 16;
    ctx.strokeStyle = mix(DOUGH_RAW.fill, DOUGH_BAKED.fill, bake);
    ctx.stroke(path);
    ctx.fillStyle = mix(DOUGH_RAW.fill, DOUGH_BAKED.fill, bake);
    ctx.fill(path);
    ctx.restore();
  }

  function strokePoints(ctx, pts) {
    ctx.beginPath();
    if (pts.length === 1) {
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[0].x + 0.1, pts[0].y);
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
  }

  function drawIcing(ctx, shape, stroke) {
    ctx.save();
    ctx.clip(cookiePath(shape));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke.width;
    ctx.strokeStyle = 'rgba(90, 45, 15, 0.2)';
    ctx.translate(0, 2.5);
    strokePoints(ctx, stroke.points);
    ctx.translate(0, -2.5);
    ctx.strokeStyle = stroke.color;
    strokePoints(ctx, stroke.points);
    ctx.restore();
  }

  function drawSweet(ctx, kind, x, y, rot = 0, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.shadowColor = 'rgba(60, 30, 10, 0.25)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    if (kind === 'candy') {
      const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
      g.addColorStop(0, '#ff9aae');
      g.addColorStop(1, '#d4334f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'gumdrop') {
      const g = ctx.createLinearGradient(0, -14, 0, 10);
      g.addColorStop(0, '#9ce8b2');
      g.addColorStop(1, '#2f9e5b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-15, 10);
      ctx.bezierCurveTo(-15, -16, 15, -16, 15, 10);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'heart') {
      ctx.fillStyle = '#f27aa8';
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.bezierCurveTo(-16, 1, -13, -13, 0, -5);
      ctx.bezierCurveTo(13, -13, 16, 1, 0, 12);
      ctx.fill();
    } else if (kind === 'star') {
      ctx.fillStyle = '#ffd45c';
      ctx.strokeStyle = '#e0a93a';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 6.5 : 15;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        i ? ctx.lineTo(r * Math.cos(a), r * Math.sin(a)) : ctx.moveTo(r * Math.cos(a), r * Math.sin(a));
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();
    } else {
      ctx.fillStyle = '#6b3f24';
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#8a5634';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.shadowColor = 'transparent';
    if (kind === 'candy' || kind === 'gumdrop') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(-5, -5, 4, 2.5, -0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawDecoratedCookie(ctx, state, bake) {
    drawCookie(ctx, state.shape, bake);
    for (const a of state.actions) {
      if (a.type === 'icing') drawIcing(ctx, state.shape, a);
      else drawSweet(ctx, a.kind, a.x, a.y, a.rot);
    }
  }

  function wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Jagged crack down the middle of the cookie
  const CRACK = [[300, 0], [284, 92], [316, 172], [290, 252], [318, 332], [287, 412], [313, 492], [296, 600]];
  function halfPath(side) {
    const p = new Path2D();
    const edge = side === 'left' ? 0 : SIZE;
    p.moveTo(edge, 0);
    CRACK.forEach(([x, y]) => p.lineTo(x, y));
    p.lineTo(edge, SIZE);
    p.closePath();
    return p;
  }

  const easeOut = (t) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);

  // ---------- Game ----------
  function mount(root, { backHref = '#/festive', backLabel = 'Festive activities' } = {}) {
    const state = { shape: 'person', actions: [] };
    const history = [];
    let color = ICING[0].color;
    let width = WIDTHS[0].w;
    let tool = 'icing';
    let sweet = SWEETS[0].id;
    let phase = 'decorate';
    let fortune = '';
    let drawing = null;
    let breakAnim = null;

    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>Gingerbread fortune cookie</h1>
          <ol class="steps" aria-label="Steps">
            <li data-step="decorate">Decorate</li>
            <li data-step="bake">Bake</li>
            <li data-step="break">Break it open</li>
          </ol>
        </div>

        <div class="game-body">
          <div class="stage">
            <div class="oven" data-phase="decorate">
              <canvas width="${SIZE * SCALE}" height="${SIZE * SCALE}" aria-label="Your gingerbread cookie"></canvas>
            </div>
            <p class="stage-hint" aria-live="polite">Draw icing on the cookie</p>
          </div>

          <div class="panel" data-panel="decorate">
            <div class="tool-group">
              <span class="tool-label">Cookie</span>
              <div class="seg" data-group="shape">
                ${SHAPES.map((s, i) => `<button class="seg-btn" data-shape="${s.id}" aria-pressed="${i === 0}">${s.label}</button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label">Icing</span>
              <div class="swatches">
                ${ICING.map((c, i) => `<button class="swatch" data-color="${c.color}" style="--c:${c.color}" aria-label="${c.label} icing" aria-pressed="${i === 0}"></button>`).join('')}
              </div>
              <div class="seg seg-small" data-group="width">
                ${WIDTHS.map((w, i) => `<button class="seg-btn" data-width="${w.w}" aria-pressed="${i === 0}">${w.label}</button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label">Sweets</span>
              <div class="sweets">
                ${SWEETS.map((s) => `<button class="sweet" data-sweet="${s.id}" aria-label="${s.label}" aria-pressed="false"><canvas width="72" height="72"></canvas></button>`).join('')}
              </div>
            </div>
            <div class="tool-row">
              <button class="btn btn-secondary btn-sm" data-act="undo">Undo</button>
              <button class="btn btn-secondary btn-sm" data-act="clear">Clear</button>
            </div>
            <button class="btn btn-primary btn-block" data-act="bake">Bake</button>
          </div>

          <div class="panel" data-panel="bake" hidden>
            <span class="tool-label">In the oven</span>
            <p class="timer" aria-live="polite">0:${String(BAKE_SECONDS).padStart(2, '0')}</p>
            <div class="progress"><span></span></div>
          </div>

          <div class="panel" data-panel="baked" hidden>
            <span class="tool-label">Done baking</span>
            <p class="panel-text">Tap the cookie to break it open</p>
            <button class="btn btn-primary btn-block" data-act="break">Break it open</button>
          </div>

          <div class="panel" data-panel="fortune" hidden>
            <span class="tool-label">Your December fortune</span>
            <p class="fortune-text"></p>
            <button class="btn btn-primary btn-block" data-act="save">Save picture</button>
            <button class="btn btn-secondary btn-block" data-act="send">Send a friend a cookie</button>
            <button class="btn btn-secondary btn-block" data-act="again">Bake another</button>
          </div>
        </div>
      </section>
    `;

    const canvas = root.querySelector('.oven canvas');
    const ctx = canvas.getContext('2d');
    const oven = root.querySelector('.oven');
    const hint = root.querySelector('.stage-hint');
    const panels = [...root.querySelectorAll('[data-panel]')];

    // Sweet buttons get the same drawing as on the cookie
    root.querySelectorAll('.sweet canvas').forEach((c, i) => {
      const cx = c.getContext('2d');
      cx.scale(2, 2);
      drawSweet(cx, SWEETS[i].id, 18, 19, 0, 0.95);
    });

    function setPhase(next) {
      phase = next;
      oven.dataset.phase = next;
      const panelFor = { decorate: 'decorate', baking: 'bake', baked: 'baked', broken: 'fortune' }[next];
      panels.forEach((p) => (p.hidden = p.dataset.panel !== panelFor));
      const step = { decorate: 'decorate', baking: 'bake', baked: 'break', broken: 'break' }[next];
      const order = ['decorate', 'bake', 'break'];
      root.querySelectorAll('.steps li').forEach((li) => {
        const d = order.indexOf(li.dataset.step) - order.indexOf(step);
        li.classList.toggle('active', d === 0);
        li.classList.toggle('done', d < 0 || next === 'broken');
      });
      hint.textContent = {
        decorate: tool === 'icing' ? 'Draw icing on the cookie' : 'Tap the cookie to add sweets',
        baking: 'Baking…',
        baked: 'Tap the cookie to break it open',
        broken: '',
      }[next];
    }

    function render(bake = phase === 'decorate' ? 0 : 1) {
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.fillStyle = PAPER_BG;
      ctx.fillRect(0, 0, SIZE, SIZE);
      drawDecoratedCookie(ctx, state, bake);
    }

    function snapshot() {
      history.push({ shape: state.shape, actions: state.actions.map((a) => ({ ...a, points: a.points && [...a.points] })) });
      if (history.length > 60) history.shift();
    }

    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
    };

    function press(group, attr, value) {
      root.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === String(value))));
    }

    // ---- Decorate controls ----
    root.querySelectorAll('[data-shape]').forEach((b) => b.addEventListener('click', () => {
      if (state.shape === b.dataset.shape) return;
      snapshot();
      state.shape = b.dataset.shape;
      press('shape', 'data-shape', state.shape);
      render();
    }));
    root.querySelectorAll('[data-color]').forEach((b) => b.addEventListener('click', () => {
      color = b.dataset.color;
      tool = 'icing';
      press('color', 'data-color', color);
      root.querySelectorAll('[data-sweet]').forEach((s) => s.setAttribute('aria-pressed', 'false'));
      setPhase('decorate');
    }));
    root.querySelectorAll('[data-width]').forEach((b) => b.addEventListener('click', () => {
      width = Number(b.dataset.width);
      press('width', 'data-width', width);
    }));
    root.querySelectorAll('[data-sweet]').forEach((b) => b.addEventListener('click', () => {
      sweet = b.dataset.sweet;
      tool = 'sweet';
      press('sweet', 'data-sweet', sweet);
      root.querySelectorAll('[data-color]').forEach((s) => s.setAttribute('aria-pressed', 'false'));
      setPhase('decorate');
    }));
    root.querySelector('[data-act="undo"]').addEventListener('click', () => {
      const prev = history.pop();
      if (!prev) return;
      state.shape = prev.shape;
      state.actions = prev.actions;
      press('shape', 'data-shape', state.shape);
      render();
    });
    root.querySelector('[data-act="clear"]').addEventListener('click', () => {
      if (!state.actions.length) return;
      snapshot();
      state.actions = [];
      render();
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (phase === 'baked') { breakOpen(); return; }
      if (phase !== 'decorate') return;
      const p = toLocal(e);
      if (tool === 'sweet') {
        if (!insideCookie(state.shape, p.x, p.y)) return;
        snapshot();
        state.actions.push({ type: 'sweet', kind: sweet, x: p.x, y: p.y, rot: (Math.random() - 0.5) * 0.8 });
        render();
        return;
      }
      snapshot();
      drawing = { type: 'icing', color, width, points: [p] };
      state.actions.push(drawing);
      canvas.setPointerCapture(e.pointerId);
      render();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = toLocal(e);
      const last = drawing.points[drawing.points.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) < 2) return;
      drawing.points.push(p);
      render();
    });
    const endStroke = () => { drawing = null; };
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    // ---- Bake ----
    root.querySelector('[data-act="bake"]').addEventListener('click', () => {
      setPhase('baking');
      const timer = root.querySelector('.timer');
      const bar = root.querySelector('.progress span');
      const start = performance.now();
      const total = BAKE_SECONDS * 1000;
      const tick = (now) => {
        if (!canvas.isConnected) return;
        const t = Math.min((now - start) / total, 1);
        render(t);
        // warm oven light over the cookie
        ctx.fillStyle = `rgba(255, 150, 60, ${0.08 + 0.05 * Math.sin(now / 300)})`;
        ctx.fillRect(0, 0, SIZE, SIZE);
        const left = Math.ceil((total - (now - start)) / 1000);
        timer.textContent = `0:${String(Math.max(left, 0)).padStart(2, '0')}`;
        bar.style.transform = `scaleX(${t})`;
        if (t < 1) requestAnimationFrame(tick);
        else { render(1); setPhase('baked'); }
      };
      requestAnimationFrame(tick);
    });

    // ---- Break ----
    root.querySelector('[data-act="break"]').addEventListener('click', () => breakOpen());

    function pickFortune() {
      let next;
      do next = FORTUNES[Math.floor(Math.random() * FORTUNES.length)]; while (FORTUNES.length > 1 && next === fortune);
      return next;
    }

    function drawPaper(ctx2, text, rise, alpha) {
      ctx2.save();
      ctx2.globalAlpha = alpha;
      ctx2.font = '500 22px Montserrat, system-ui, sans-serif';
      const lines = wrapText(ctx2, text, 300);
      const h = 72 + lines.length * 30;
      const y = 300 - h / 2 + (1 - rise) * 90;
      ctx2.translate(300, y + h / 2);
      ctx2.rotate(-0.035);
      ctx2.translate(-300, -(y + h / 2));
      ctx2.shadowColor = 'rgba(60, 40, 20, 0.16)';
      ctx2.shadowBlur = 18;
      ctx2.shadowOffsetY = 6;
      ctx2.fillStyle = '#fffdf8';
      ctx2.beginPath();
      ctx2.roundRect(130, y, 340, h, 6);
      ctx2.fill();
      ctx2.shadowColor = 'transparent';
      ctx2.fillStyle = '#6f6884';
      ctx2.font = '400 14px Montserrat, system-ui, sans-serif';
      ctx2.textAlign = 'center';
      ctx2.fillText('Your December fortune', 300, y + 32);
      ctx2.fillStyle = '#221d33';
      ctx2.font = '500 22px Montserrat, system-ui, sans-serif';
      lines.forEach((l, i) => ctx2.fillText(l, 300, y + 68 + i * 30));
      ctx2.restore();
    }

    function drawSignature(ctx2) {
      ctx2.save();
      ctx2.fillStyle = '#6f6884';
      ctx2.font = 'italic 500 18px "Playfair Display", Georgia, serif';
      ctx2.textAlign = 'right';
      ctx2.fillText('Berry Burrow ♡', SIZE - 20, SIZE - 20);
      ctx2.restore();
    }

    function breakOpen() {
      if (phase !== 'baked' || breakAnim) return;
      fortune = pickFortune();
      hint.textContent = '';
      // Render the finished cookie once, then move its two halves
      const off = document.createElement('canvas');
      off.width = off.height = SIZE * SCALE;
      const octx = off.getContext('2d');
      octx.scale(SCALE, SCALE);
      drawDecoratedCookie(octx, state, 1);

      const start = performance.now();
      const frame = (now) => {
        if (!canvas.isConnected) return;
        const ms = now - start;
        ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
        ctx.fillStyle = PAPER_BG;
        ctx.fillRect(0, 0, SIZE, SIZE);
        const shake = ms < 260 ? Math.sin(ms / 18) * 5 : 0;
        const split = easeOut((ms - 260) / 600);
        const rise = easeOut((ms - 560) / 700);

        ['left', 'right'].forEach((side) => {
          const dir = side === 'left' ? -1 : 1;
          ctx.save();
          ctx.translate(300 + shake + dir * 78 * split, 300 + 14 * split);
          ctx.rotate(dir * 0.14 * split);
          ctx.translate(-300, -300);
          ctx.clip(halfPath(side));
          ctx.drawImage(off, 0, 0, SIZE, SIZE);
          ctx.restore();
        });
        if (ms > 560) drawPaper(ctx, fortune, rise, Math.min(rise * 2, 1));

        if (ms < 1300) requestAnimationFrame(frame);
        else {
          drawSignature(ctx);
          breakAnim = null;
          root.querySelector('.fortune-text').textContent = fortune;
          setPhase('broken');
          window.FUNNEL?.offer('christmas', { game: 'gingerbread', share: shareInfo() });
        }
      };
      breakAnim = requestAnimationFrame(frame);
    }

    // ---- Ending ----
    root.querySelector('[data-act="save"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
      const file = new File([blob], 'my-december-fortune.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ files: [file], title: 'My December fortune' }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      btn.textContent = 'Saved';
      setTimeout(() => { btn.textContent = 'Save picture'; }, 1600);
    });
    function shareInfo() {
      const url = window.FUNNEL ? window.FUNNEL.shareUrl('#/play/gingerbread', 'christmas') : `${location.href.split('#')[0]}#/play/gingerbread`;
      return { url, title: 'Gingerbread fortune cookie', text: `My December fortune: ${fortune}. Bake yours.` };
    }
    root.querySelector('[data-act="send"]').addEventListener('click', (e) => {
      if (window.FUNNEL) window.FUNNEL.share('christmas', shareInfo(), e.currentTarget, 'gingerbread');
    });
    root.querySelector('[data-act="again"]').addEventListener('click', () => {
      state.actions = [];
      history.length = 0;
      setPhase('decorate');
      render();
    });

    setPhase('decorate');
    render();
    window.FUNNEL?.track('start', 'christmas', { game: 'gingerbread' });
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    gingerbread: { title: 'Gingerbread fortune cookie', back: { href: '#/festive', label: 'Festive activities' }, mount },
  });
})();
