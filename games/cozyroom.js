// Cozy room: pick a wall and floor, arrange furniture, then turn the lights off.
// Everything is drawn on one canvas in an 800 x 600 coordinate space, rendered at 2x.
// Items are positioned by their bottom-centre point.

(() => {
  const W = 800;
  const H = 600;
  const SCALE = 2;
  const FLOOR_Y = 430;
  const NIGHT_MS = 1200;

  const WALLS = [
    { id: 'cream', label: 'Cream', color: '#f6ecdc' },
    { id: 'blush', label: 'Blush', color: '#f6d9df' },
    { id: 'sage', label: 'Sage', color: '#d8e6d3' },
    { id: 'sky', label: 'Sky', color: '#d6e6f3' },
    { id: 'lavender', label: 'Lavender', color: '#e3dcf1' },
  ];
  const FLOORS = [
    { id: 'wood', label: 'Wood' },
    { id: 'tiles', label: 'Tiles' },
    { id: 'carpet', label: 'Carpet' },
  ];

  // layer: 0 = on the floor under everything, 1 = on the wall, 2 = furniture
  const ITEMS = {
    bed: { label: 'Bed', w: 260, h: 150, layer: 2, at: 'floor' },
    sofa: { label: 'Sofa', w: 240, h: 130, layer: 2, at: 'floor' },
    desk: { label: 'Desk', w: 200, h: 120, layer: 2, at: 'floor' },
    shelf: { label: 'Bookshelf', w: 120, h: 200, layer: 2, at: 'floor' },
    rug: { label: 'Rug', w: 300, h: 50, layer: 0, at: 'rug' },
    plant: { label: 'Plant', w: 90, h: 150, layer: 2, at: 'floor' },
    floorlamp: { label: 'Floor lamp', w: 70, h: 230, layer: 2, at: 'floor' },
    tablelamp: { label: 'Table lamp', w: 60, h: 80, layer: 2, at: 'table' },
    window: { label: 'Window', w: 170, h: 190, layer: 1, at: 'wall' },
    picture: { label: 'Picture', w: 90, h: 110, layer: 1, at: 'wall' },
    clock: { label: 'Clock', w: 70, h: 70, layer: 1, at: 'wall' },
    fairy: { label: 'Fairy lights', w: 300, h: 50, layer: 1, at: 'high' },
    cat: { label: 'Cat', w: 80, h: 64, layer: 2, at: 'floor' },
  };

  // ---------- Small drawing helpers ----------
  function rr(ctx, x, y, w, h, r, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function poly(ctx, pts, fill) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  // ---------- Room ----------
  function drawRoom(ctx, wall, floor) {
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, FLOOR_Y);
    // soft light from the top of the wall
    const g = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    g.addColorStop(0, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0.04)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, FLOOR_Y);

    if (floor === 'wood') {
      ctx.fillStyle = '#d6a77a';
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = 'rgba(120, 72, 36, 0.28)';
      ctx.lineWidth = 2;
      for (let y = FLOOR_Y, row = 0; y < H; y += 34, row++) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        for (let x = (row % 2) * 90 - 40; x < W; x += 180) {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, Math.min(y + 34, H)); ctx.stroke();
        }
      }
    } else if (floor === 'tiles') {
      const s = 50;
      for (let y = FLOOR_Y, r = 0; y < H; y += s, r++) {
        for (let x = 0, c = 0; x < W; x += s, c++) {
          ctx.fillStyle = (r + c) % 2 ? '#e2dccf' : '#f5f1ea';
          ctx.fillRect(x, y, s, s);
        }
      }
    } else {
      const cg = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
      cg.addColorStop(0, '#bfb0d6');
      cg.addColorStop(1, '#cfc3e2');
      ctx.fillStyle = cg;
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 260; i++) {
        const x = (i * 97) % W;
        const y = FLOOR_Y + ((i * 53) % (H - FLOOR_Y));
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // shadow where wall meets floor, then the skirting board
    const sg = ctx.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 24);
    sg.addColorStop(0, 'rgba(60, 40, 30, 0.14)');
    sg.addColorStop(1, 'rgba(60, 40, 30, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, FLOOR_Y, W, 24);
    ctx.fillStyle = '#fffaf2';
    ctx.fillRect(0, FLOOR_Y - 14, W, 14);
    ctx.fillStyle = 'rgba(60, 40, 30, 0.1)';
    ctx.fillRect(0, FLOOR_Y - 1, W, 1);
  }

  // ---------- Items (local space: origin at bottom centre, up is negative y) ----------
  const BOOKS = ['#e88aa8', '#7fa7d9', '#f2c26b', '#8cc7a0', '#b49be0', '#f09a73'];

  const DRAW = {
    bed(ctx) {
      rr(ctx, -122, -14, 12, 14, 3, '#8a5a3c');
      rr(ctx, 110, -14, 12, 14, 3, '#8a5a3c');
      rr(ctx, -130, -150, 260, 112, 26, '#c08a5f');
      rr(ctx, -116, -138, 232, 80, 18, '#cf9c70');
      rr(ctx, -130, -72, 260, 60, 14, '#fffaf3');
      rr(ctx, -112, -96, 92, 34, 14, '#ffffff');
      rr(ctx, 20, -96, 92, 34, 14, '#ffffff');
      rr(ctx, -130, -60, 260, 48, 14, '#f4a6c0');
      rr(ctx, -130, -60, 260, 10, 6, '#f8c3d5');
    },
    sofa(ctx) {
      rr(ctx, -104, -12, 10, 12, 3, '#6d4b36');
      rr(ctx, 94, -12, 10, 12, 3, '#6d4b36');
      rr(ctx, -106, -124, 212, 74, 22, '#9cc5a1');
      rr(ctx, -96, -112, 94, 56, 16, '#a9cfae');
      rr(ctx, 2, -112, 94, 56, 16, '#a9cfae');
      rr(ctx, -110, -62, 220, 50, 14, '#8bb891');
      rr(ctx, -120, -96, 36, 84, 16, '#7faa86');
      rr(ctx, 84, -96, 36, 84, 16, '#7faa86');
      rr(ctx, 30, -98, 40, 36, 10, '#f6c9d6');
    },
    desk(ctx) {
      rr(ctx, -92, -108, 10, 108, 3, '#9a6a47');
      rr(ctx, 82, -108, 10, 108, 3, '#9a6a47');
      rr(ctx, 18, -108, 66, 44, 4, '#a97650');
      rr(ctx, 44, -90, 14, 5, 2.5, '#6d4b36');
      rr(ctx, -100, -120, 200, 14, 4, '#b98258');
    },
    shelf(ctx) {
      rr(ctx, -60, -200, 120, 200, 6, '#b98258');
      rr(ctx, -50, -190, 100, 182, 3, '#e8cfb4');
      [-138, -76].forEach((y) => rr(ctx, -52, y, 104, 8, 2, '#b98258'));
      [[-190, -138], [-130, -76], [-68, -8]].forEach(([top, bottom], row) => {
        let x = -46;
        for (let i = 0; i < 6 && x < 40; i++) {
          const bw = 10 + ((i * 7 + row * 5) % 8);
          const bh = (bottom - top) - 8 - ((i * 11 + row * 3) % 14);
          rr(ctx, x, bottom - bh, bw, bh, 2, BOOKS[(i + row * 2) % BOOKS.length]);
          x += bw + 2;
        }
      });
    },
    rug(ctx) {
      ellipse(ctx, 0, -25, 150, 25, '#e9b7c9');
      ellipse(ctx, 0, -25, 128, 19, '#f3d2de');
      ctx.save();
      ctx.setLineDash([8, 7]);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -25, 110, 14, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    },
    plant(ctx) {
      const leaves = [[-26, -96, -0.7], [26, -98, 0.7], [-12, -124, -0.3], [14, -126, 0.35], [0, -104, 0], [-34, -70, -1.1], [34, -72, 1.1]];
      leaves.forEach(([x, y, r], i) => ellipse(ctx, x, y, 17, 34, i % 2 ? '#5f9e6e' : '#79b787', r));
      ctx.strokeStyle = '#4c8a5c';
      ctx.lineWidth = 3;
      leaves.forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(x * 0.8, y * 0.85); ctx.stroke(); });
      poly(ctx, [[-30, -54], [30, -54], [24, 0], [-24, 0]], '#d9825b');
      rr(ctx, -34, -60, 68, 12, 4, '#e59a74');
    },
    floorlamp(ctx) {
      ellipse(ctx, 0, -5, 30, 7, '#5b5470');
      rr(ctx, -3, -184, 6, 180, 3, '#5b5470');
      poly(ctx, [[-22, -230], [22, -230], [36, -176], [-36, -176]], '#fff1d6');
      rr(ctx, -36, -180, 72, 5, 2, '#f2dcb4');
    },
    tablelamp(ctx) {
      rr(ctx, -20, -10, 40, 10, 4, '#8f86a8');
      rr(ctx, -3, -48, 6, 40, 3, '#8f86a8');
      poly(ctx, [[-16, -80], [16, -80], [28, -46], [-28, -46]], '#f7c6d6');
    },
    window(ctx, night) {
      rr(ctx, -85, -190, 170, 184, 8, '#fffdf8');
      ctx.save();
      ctx.beginPath(); ctx.rect(-75, -180, 150, 164); ctx.clip();
      const day = ctx.createLinearGradient(0, -180, 0, -16);
      day.addColorStop(0, '#a9d8ff'); day.addColorStop(1, '#e6f4ff');
      ctx.fillStyle = day; ctx.fillRect(-75, -180, 150, 164);
      ellipse(ctx, -30, -130, 26, 10, 'rgba(255,255,255,0.95)');
      ellipse(ctx, -12, -138, 18, 12, 'rgba(255,255,255,0.95)');
      ellipse(ctx, 34, -70, 20, 8, 'rgba(255,255,255,0.85)');
      if (night > 0) {
        ctx.globalAlpha = night;
        const n = ctx.createLinearGradient(0, -180, 0, -16);
        n.addColorStop(0, '#141a42'); n.addColorStop(1, '#2d3872');
        ctx.fillStyle = n; ctx.fillRect(-75, -180, 150, 164);
        ellipse(ctx, 32, -136, 16, 16, '#fff4c8');
        ellipse(ctx, 39, -141, 14, 14, '#141a42');
        ctx.fillStyle = '#fff8dc';
        [[-50, -150], [-20, -110], [-56, -60], [10, -48], [50, -90], [-8, -160]].forEach(([x, y]) => ctx.fillRect(x, y, 2.5, 2.5));
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      rr(ctx, -4, -180, 8, 164, 2, '#fffdf8');
      rr(ctx, -75, -102, 150, 8, 2, '#fffdf8');
      rr(ctx, -96, -14, 192, 14, 4, '#f4ede2');
    },
    picture(ctx) {
      rr(ctx, -45, -110, 90, 110, 4, '#c08a5f');
      rr(ctx, -37, -102, 74, 94, 2, '#fffdf8');
      ctx.save();
      ctx.beginPath(); ctx.rect(-29, -94, 58, 78); ctx.clip();
      ctx.fillStyle = '#f9d7e2'; ctx.fillRect(-29, -94, 58, 78);
      ellipse(ctx, 12, -70, 9, 9, '#ffd36b');
      ellipse(ctx, -14, -16, 40, 26, '#8cc7a0');
      ellipse(ctx, 22, -16, 34, 20, '#79b787');
      ctx.restore();
    },
    clock(ctx) {
      ellipse(ctx, 0, -35, 35, 35, '#59526b');
      ellipse(ctx, 0, -35, 30, 30, '#fffdf8');
      ctx.strokeStyle = '#221d33';
      ctx.lineCap = 'round';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -35); ctx.lineTo(0, -54); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -35); ctx.lineTo(13, -29); ctx.stroke();
      ellipse(ctx, 0, -35, 3, 3, '#c2386f');
    },
    fairy(ctx, night) {
      ctx.strokeStyle = '#6f8a64';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-150, -46);
      ctx.quadraticCurveTo(-75, 0, 0, -30);
      ctx.quadraticCurveTo(75, 0, 150, -46);
      ctx.stroke();
      FAIRY_BULBS.forEach(([x, y], i) => {
        const c = FAIRY_COLORS[i % FAIRY_COLORS.length];
        rr(ctx, x - 2, y - 4, 4, 5, 1, '#6f8a64');
        ellipse(ctx, x, y + 6, 5, 7, c);
        if (night > 0) ellipse(ctx, x, y + 6, 5, 7, `rgba(255,255,240,${0.7 * night})`);
      });
    },
    cat(ctx) {
      ctx.strokeStyle = '#8b8496';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(20, -8); ctx.quadraticCurveTo(48, -10, 40, -36); ctx.stroke();
      ellipse(ctx, 0, -22, 26, 22, '#a39cae');
      ellipse(ctx, -14, -46, 18, 16, '#a39cae');
      poly(ctx, [[-30, -54], [-26, -72], [-16, -60]], '#a39cae');
      poly(ctx, [[-12, -60], [-2, -72], [0, -54]], '#a39cae');
      ellipse(ctx, -20, -48, 2.5, 3.5, '#221d33');
      ellipse(ctx, -8, -48, 2.5, 3.5, '#221d33');
      ellipse(ctx, -14, -42, 2.5, 2, '#f19ab5');
      ellipse(ctx, -12, -4, 8, 5, '#b7b0c2');
      ellipse(ctx, 8, -4, 8, 5, '#b7b0c2');
    },
  };
  const FAIRY_COLORS = ['#ffd36b', '#f7a8c6', '#9fe3c6', '#a9b4f5'];
  const FAIRY_BULBS = (() => {
    // points along the two curves of the string
    const pts = [];
    const q = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
    for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; pts.push([q(-150, -75, 0, t), q(-46, 0, -30, t)]); }
    for (let i = 0; i < 5; i++) { const t = (i + 0.5) / 5; pts.push([q(0, 75, 150, t), q(-30, 0, -46, t)]); }
    return pts;
  })();

  // Where each light sits (local space) and how far it reaches
  const LIGHTS = {
    floorlamp: [[0, -186, 270]],
    tablelamp: [[0, -54, 170]],
    fairy: FAIRY_BULBS.map(([x, y]) => [x, y + 6, 34]),
  };

  function withItem(ctx, it, fn) {
    ctx.save();
    ctx.translate(it.x, it.y);
    if (it.flip) ctx.scale(-1, 1);
    fn();
    ctx.restore();
  }

  function drawItem(ctx, it, night) {
    withItem(ctx, it, () => {
      if (it.kind !== 'rug' && ITEMS[it.kind].layer === 2) {
        // contact shadow on the floor
        ellipse(ctx, 0, -1, ITEMS[it.kind].w * 0.46, 6, 'rgba(60, 40, 30, 0.12)');
      }
      DRAW[it.kind](ctx, night);
    });
  }

  function drawLights(ctx, it, t) {
    const lights = LIGHTS[it.kind];
    if (!lights) return;
    withItem(ctx, it, () => {
      ctx.globalCompositeOperation = 'lighter';
      lights.forEach(([x, y, r]) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255, 196, 120, ${0.42 * t})`);
        g.addColorStop(0.5, `rgba(255, 160, 80, ${0.14 * t})`);
        g.addColorStop(1, 'rgba(255, 150, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalCompositeOperation = 'source-over';
      // the lamp shades themselves glow
      if (it.kind === 'floorlamp') poly(ctx, [[-22, -230], [22, -230], [36, -176], [-36, -176]], `rgba(255, 236, 180, ${0.85 * t})`);
      if (it.kind === 'tablelamp') poly(ctx, [[-16, -80], [16, -80], [28, -46], [-28, -46]], `rgba(255, 220, 200, ${0.8 * t})`);
      if (it.kind === 'fairy') FAIRY_BULBS.forEach(([x, y], i) => ellipse(ctx, x, y + 6, 5, 7, FAIRY_COLORS[i % FAIRY_COLORS.length].replace(/^#(..)(..)(..)$/, (_, r, g, b) => `rgba(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)}, ${t})`)));
    });
  }

  const sorted = (items) => [...items].sort((a, b) => ITEMS[a.kind].layer - ITEMS[b.kind].layer || a.z - b.z);

  function drawScene(ctx, state, night) {
    drawRoom(ctx, state.wall, state.floor);
    const list = sorted(state.items);
    list.forEach((it) => drawItem(ctx, it, night));
    if (night > 0) {
      ctx.fillStyle = `rgba(26, 22, 62, ${0.6 * night})`;
      ctx.fillRect(0, 0, W, H);
      list.forEach((it) => drawLights(ctx, it, night));
    }
  }

  function drawSignature(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = 'italic 500 20px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('Berry Burrow ♡', W - 22, H - 22);
    ctx.restore();
  }

  function hitItem(items, x, y) {
    const list = sorted(items).reverse();
    return list.find((it) => {
      const d = ITEMS[it.kind];
      return x >= it.x - d.w / 2 && x <= it.x + d.w / 2 && y >= it.y - d.h && y <= it.y;
    });
  }

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------- Game ----------
  function mount(root, { backHref = '#/relaxation', backLabel = 'Relaxation' } = {}) {
    const state = { wall: WALLS[0].color, floor: 'wood', items: [] };
    const history = [];
    let phase = 'room';
    let selected = null;
    let drag = null;
    let pending = null;
    let nextId = 1;
    let night = 0;
    let anim = null;

    root.innerHTML = `
      <section class="game">
        <div class="game-head">
          <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
          <h1>Cozy room</h1>
          <ol class="steps" aria-label="Steps">
            <li data-step="room">Wall and floor</li>
            <li data-step="decorate">Decorate</li>
            <li data-step="night">Lights off</li>
          </ol>
        </div>

        <div class="game-body">
          <div class="stage stage-wide">
            <div class="oven room-frame" data-phase="room">
              <canvas width="${W * SCALE}" height="${H * SCALE}" aria-label="Your room"></canvas>
            </div>
            <p class="stage-hint" aria-live="polite"></p>
          </div>

          <div class="panel" data-panel="room">
            <div class="tool-group">
              <span class="tool-label">Wall</span>
              <div class="swatches">
                ${WALLS.map((c, i) => `<button class="swatch" data-wall="${c.color}" style="--c:${c.color}" aria-label="${c.label} wall" aria-pressed="${i === 0}"></button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label">Floor</span>
              <div class="seg seg-3">
                ${FLOORS.map((f, i) => `<button class="seg-btn" data-floor="${f.id}" aria-pressed="${i === 0}">${f.label}</button>`).join('')}
              </div>
            </div>
            <button class="btn btn-primary btn-block" data-act="to-decorate">Next: decorate</button>
          </div>

          <div class="panel" data-panel="decorate" hidden>
            <div class="tool-group">
              <span class="tool-label">Add to the room</span>
              <div class="tray">
                ${Object.entries(ITEMS).map(([id, d]) => `<button class="tray-item" data-item="${id}"><canvas width="112" height="112"></canvas><span>${d.label}</span></button>`).join('')}
              </div>
            </div>
            <div class="tool-group">
              <span class="tool-label" data-sel-label>Tap an item in the room to edit it</span>
              <div class="seg seg-4" data-sel-tools>
                <button class="seg-btn" data-sel="flip" disabled>Flip</button>
                <button class="seg-btn" data-sel="front" disabled>Front</button>
                <button class="seg-btn" data-sel="back" disabled>Back</button>
                <button class="seg-btn" data-sel="remove" disabled>Remove</button>
              </div>
            </div>
            <div class="tool-row">
              <button class="btn btn-secondary btn-sm" data-act="undo">Undo</button>
              <button class="btn btn-secondary btn-sm" data-act="clear">Clear</button>
            </div>
            <button class="btn btn-secondary btn-block" data-act="to-room">Change wall and floor</button>
            <button class="btn btn-primary btn-block" data-act="lights-off">Lights off</button>
          </div>

          <div class="panel" data-panel="night" hidden>
            <span class="tool-label">Evening</span>
            <p class="panel-text">Your room with the lights down. Save a picture to keep it.</p>
            <button class="btn btn-primary btn-block" data-act="save">Save picture</button>
            <button class="btn btn-secondary btn-block" data-act="lights-on">Lights on</button>
            <button class="btn btn-secondary btn-block" data-act="again">Start a new room</button>
          </div>
        </div>
      </section>
    `;

    const canvas = root.querySelector('.room-frame canvas');
    const ctx = canvas.getContext('2d');
    const frame = root.querySelector('.room-frame');
    const hint = root.querySelector('.stage-hint');
    const panels = [...root.querySelectorAll('[data-panel]')];
    const selLabel = root.querySelector('[data-sel-label]');
    const selButtons = [...root.querySelectorAll('[data-sel]')];

    // Tray thumbnails use the same drawings as the room
    root.querySelectorAll('.tray-item canvas').forEach((c) => {
      const kind = c.parentElement.dataset.item;
      const d = ITEMS[kind];
      const cx = c.getContext('2d');
      const s = Math.min(48 / d.w, 48 / d.h);
      cx.scale(2, 2);
      cx.translate(28, 28 + (d.h * s) / 2);
      cx.scale(s, s);
      DRAW[kind](cx, 0);
    });

    function render() {
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawScene(ctx, state, night);
      if (selected && phase === 'decorate') {
        const d = ITEMS[selected.kind];
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = '#c2386f';
        ctx.lineWidth = 2;
        ctx.strokeRect(selected.x - d.w / 2 - 6, selected.y - d.h - 6, d.w + 12, d.h + 12);
        ctx.restore();
      }
      if (phase === 'night' && night === 1) drawSignature(ctx);
    }

    function setPhase(next) {
      phase = next;
      frame.dataset.phase = next;
      panels.forEach((p) => (p.hidden = p.dataset.panel !== next));
      const order = ['room', 'decorate', 'night'];
      root.querySelectorAll('.steps li').forEach((li) => {
        const d = order.indexOf(li.dataset.step) - order.indexOf(next);
        li.classList.toggle('active', d === 0);
        li.classList.toggle('done', d < 0);
      });
      if (next !== 'decorate') select(null);
      updateHint();
    }

    function updateHint() {
      hint.textContent = {
        room: 'Pick a wall colour and a floor',
        decorate: selected ? 'Drag to move it, or use the tools to flip, layer or remove it'
          : state.items.length ? 'Drag items to move them' : 'Tap an item to add it to the room',
        night: '',
      }[phase];
    }

    function select(it) {
      selected = it;
      selButtons.forEach((b) => (b.disabled = !it));
      selLabel.textContent = it ? `Selected: ${ITEMS[it.kind].label}` : 'Tap an item in the room to edit it';
      updateHint();
    }

    function snapshot() {
      history.push({ wall: state.wall, floor: state.floor, items: state.items.map((i) => ({ ...i })) });
      if (history.length > 60) history.shift();
    }

    const press = (attr, value) => root.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === String(value))));

    const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
    function place(it, x, y) {
      const d = ITEMS[it.kind];
      it.x = clamp(x, d.w * 0.25, W - d.w * 0.25);
      it.y = clamp(y, Math.min(d.h, 120), H - 4);
    }

    function defaultSpot(kind) {
      const n = state.items.length;
      const x = 400 + (((n * 137) % 360) - 180);
      const y = { floor: 560, rug: 572, wall: 330, high: 120, table: 470 }[ITEMS[kind].at];
      return { x, y };
    }

    function addItem(kind, x, y) {
      snapshot();
      const it = { id: nextId++, kind, x: 0, y: 0, flip: false, z: nextId };
      const spot = x == null ? defaultSpot(kind) : { x, y };
      place(it, spot.x, spot.y);
      state.items.push(it);
      select(it);
      render();
      return it;
    }

    const toLocal = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, inside: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom };
    };

    // ---- Wall and floor ----
    root.querySelectorAll('[data-wall]').forEach((b) => b.addEventListener('click', () => {
      if (state.wall === b.dataset.wall) return;
      snapshot();
      state.wall = b.dataset.wall;
      press('data-wall', state.wall);
      render();
    }));
    root.querySelectorAll('[data-floor]').forEach((b) => b.addEventListener('click', () => {
      if (state.floor === b.dataset.floor) return;
      snapshot();
      state.floor = b.dataset.floor;
      press('data-floor', state.floor);
      render();
    }));
    root.querySelector('[data-act="to-decorate"]').addEventListener('click', () => { setPhase('decorate'); render(); });
    root.querySelector('[data-act="to-room"]').addEventListener('click', () => { setPhase('room'); render(); });

    // ---- Tray: tap to add, or drag into the room with a mouse ----
    root.querySelectorAll('.tray-item').forEach((b) => {
      b.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        pending = { kind: b.dataset.item, sx: e.clientX, sy: e.clientY, moved: false };
      });
      b.addEventListener('click', () => {
        if (pending?.moved) { pending = null; return; }
        pending = null;
        addItem(b.dataset.item);
      });
    });
    window.addEventListener('pointermove', onTrayMove);
    window.addEventListener('pointerup', onTrayUp);
    function onTrayMove(e) {
      if (!canvas.isConnected) return cleanup();
      if (!pending) return;
      if (!pending.moved) {
        if (Math.hypot(e.clientX - pending.sx, e.clientY - pending.sy) < 6) return;
        pending.moved = true;
        const p = toLocal(e);
        pending.item = addItem(pending.kind, p.x, p.y);
        frame.classList.add('dragging');
      }
      const p = toLocal(e);
      place(pending.item, p.x, p.y);
      render();
    }
    function onTrayUp(e) {
      if (!pending?.moved) return;
      frame.classList.remove('dragging');
      if (!toLocal(e).inside) {
        // dropped outside the room: take it back out
        const prev = history.pop();
        if (prev) state.items = prev.items;
        select(null);
        render();
      }
      // the click that follows the drag is swallowed by the click handler
      setTimeout(() => { pending = null; }, 0);
    }
    function cleanup() {
      window.removeEventListener('pointermove', onTrayMove);
      window.removeEventListener('pointerup', onTrayUp);
      window.removeEventListener('keydown', onKey);
    }

    // ---- Moving items in the room ----
    canvas.addEventListener('pointerdown', (e) => {
      if (phase !== 'decorate') return;
      const p = toLocal(e);
      const it = hitItem(state.items, p.x, p.y);
      select(it || null);
      if (it) {
        drag = { it, dx: p.x - it.x, dy: p.y - it.y, moved: false };
        canvas.setPointerCapture(e.pointerId);
        frame.classList.add('dragging');
      }
      render();
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = toLocal(e);
      if (!drag) {
        if (phase === 'decorate') canvas.style.cursor = hitItem(state.items, p.x, p.y) ? 'grab' : 'default';
        return;
      }
      if (!drag.moved) { snapshot(); drag.moved = true; }
      place(drag.it, p.x - drag.dx, p.y - drag.dy);
      render();
    });
    const endDrag = () => { drag = null; frame.classList.remove('dragging'); };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    // ---- Selected item tools ----
    const zs = () => state.items.map((i) => i.z);
    root.querySelector('[data-sel="flip"]').addEventListener('click', () => { if (!selected) return; snapshot(); selected.flip = !selected.flip; render(); });
    root.querySelector('[data-sel="front"]').addEventListener('click', () => { if (!selected) return; snapshot(); selected.z = Math.max(...zs()) + 1; render(); });
    root.querySelector('[data-sel="back"]').addEventListener('click', () => { if (!selected) return; snapshot(); selected.z = Math.min(...zs()) - 1; render(); });
    function removeSelected() {
      if (!selected) return;
      snapshot();
      state.items = state.items.filter((i) => i !== selected);
      select(null);
      render();
    }
    root.querySelector('[data-sel="remove"]').addEventListener('click', removeSelected);
    function onKey(e) {
      if (!canvas.isConnected) return cleanup();
      if (phase === 'decorate' && selected && (e.key === 'Delete' || e.key === 'Backspace') && !/input|textarea/i.test(document.activeElement?.tagName)) {
        e.preventDefault();
        removeSelected();
      }
    }
    window.addEventListener('keydown', onKey);

    root.querySelector('[data-act="undo"]').addEventListener('click', () => {
      const prev = history.pop();
      if (!prev) return;
      Object.assign(state, prev);
      press('data-wall', state.wall);
      press('data-floor', state.floor);
      select(null);
      render();
    });
    root.querySelector('[data-act="clear"]').addEventListener('click', () => {
      if (!state.items.length) return;
      snapshot();
      state.items = [];
      select(null);
      render();
    });

    // ---- Lights ----
    function fadeTo(target, done) {
      cancelAnimationFrame(anim);
      const from = night;
      const start = performance.now();
      const ms = NIGHT_MS * Math.abs(target - from);
      const step = (now) => {
        if (!canvas.isConnected) return;
        const t = ms ? Math.min((now - start) / ms, 1) : 1;
        night = from + (target - from) * easeInOut(t);
        if (t >= 1) night = target;
        render();
        if (t < 1) anim = requestAnimationFrame(step);
        else done?.();
      };
      anim = requestAnimationFrame(step);
    }
    root.querySelector('[data-act="lights-off"]').addEventListener('click', () => { setPhase('night'); fadeTo(1); });
    root.querySelector('[data-act="lights-on"]').addEventListener('click', () => { setPhase('decorate'); fadeTo(0); });
    root.querySelector('[data-act="again"]').addEventListener('click', () => {
      cancelAnimationFrame(anim);
      night = 0;
      state.items = [];
      history.length = 0;
      setPhase('room');
      render();
    });

    root.querySelector('[data-act="save"]').addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
      const file = new File([blob], 'my-cozy-room.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share({ files: [file], title: 'My cozy room' }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      btn.textContent = 'Saved';
      setTimeout(() => { btn.textContent = 'Save picture'; }, 1600);
    });

    setPhase('room');
    render();
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    cozyroom: { title: 'Cozy room', back: { href: '#/relaxation', label: 'Relaxation' }, mount },
  });
})();
