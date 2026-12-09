// Bestie test: two friends answer the same eight questions and get a "bestie score" card.
// No server. Your answers and name travel in the link you send:
//   ?bestie=<code>#/play/bestie            a friend opens this and answers too
//   ?bestie=<code>&b=<code>#/play/bestie   the finished result, for both of you
// A code is 8 answer digits (0-3) followed by the name as base64url UTF-8.

(() => {
  // ---- Edit the questions here (keep exactly 4 answers each) ----
  const QUESTIONS = [
    { q: 'Your ideal Saturday', a: ['Staying in', 'Café hopping', 'A long day out', 'Shopping'] },
    { q: 'Midnight snack', a: ['Instant noodles', 'Fruit', 'Chocolate', 'Bubble tea'] },
    { q: 'How you text', a: ['Long messages', 'Mostly stickers', 'Voice notes', 'One word'] },
    { q: 'Pick a pet', a: ['Bunny', 'Cat', 'Dog', 'Hamster'] },
    { q: 'On a trip, you are', a: ['The planner', 'The photographer', 'The one who finds snacks', 'The one who naps'] },
    { q: 'Favourite weather', a: ['Sunny', 'Rainy', 'Cool and cloudy', 'A breezy spring day'] },
    { q: 'Usual bedtime', a: ['Before 11', 'After 1 am', 'It changes', 'What is a bedtime'] },
    { q: 'On a bad day, you want', a: ['A hug', 'Something sweet', 'Music, alone', 'To talk it through'] },
  ];

  // Picked by how many answers match (out of 8)
  const TIERS = [
    { min: 8, title: 'Matched on everything', line: 'Eight out of eight. That almost never happens.' },
    { min: 6, title: 'Close besties', line: 'You agree on nearly everything.' },
    { min: 4, title: 'A good match', line: 'Plenty in common, and a few things to argue about.' },
    { min: 2, title: 'Different, in a good way', line: 'You would plan very different Saturdays.' },
    { min: 0, title: 'Opposites', line: 'Almost nothing matched. Now you know what to ask each other.' },
  ];

  const REWARD = 10;
  const STORE = 'pnw.bestie.v1';
  const NAME_KEY = 'pnw.name';
  const N = QUESTIONS.length;

  // ---------- Codes ----------
  const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  const encode = (name, answers) => answers.join('') + b64(name);
  function decode(code) {
    if (!code || !new RegExp(`^[0-3]{${N}}[A-Za-z0-9_-]{1,80}$`).test(code)) return null;
    try {
      const name = unb64(code.slice(N)).trim().slice(0, 24);
      return name ? { name, answers: [...code.slice(0, N)].map(Number), code } : null;
    } catch { return null; }
  }

  function score(a, b) {
    const same = a.answers.map((x, i) => x === b.answers[i]);
    const matches = same.filter(Boolean).length;
    const pct = Math.round((100 * matches) / N);
    return { pct, matches, same, tier: TIERS.find((t) => matches >= t.min) };
  }

  function linkFor(a, b) {
    const u = new URL(location.href);
    u.search = '';
    u.searchParams.set('bestie', a);
    if (b) u.searchParams.set('b', b);
    u.hash = '#/play/bestie';
    return u.toString();
  }

  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const save = (s) => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* private mode */ } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // A link opened without its #/play/bestie part (some chat apps drop it) still lands on the game
  if (new URLSearchParams(location.search).has('bestie') && (!location.hash || location.hash === '#' || location.hash === '#/')) {
    history.replaceState(null, '', '#/play/bestie');
  }

  // ---------- Styles (scoped to .bestie) ----------
  function addStyles() {
    if (document.getElementById('bestie-css')) return;
    const css = document.createElement('style');
    css.id = 'bestie-css';
    css.textContent = `
      .bestie { max-width: 560px; margin: 0 auto; }
      .bestie .game-head h1 { margin-top: 24px; }
      .bestie-sub { margin-top: 8px; color: var(--text-2); }
      .bestie .panel { margin-top: 24px; }
      .bestie-invite { display: flex; gap: 16px; align-items: center; padding: 16px; border-radius: 16px; background: #fdeef4; }
      .bestie-invite svg { flex: none; width: 64px; height: 64px; }
      .bestie-invite p { font-size: 14px; line-height: 20px; color: var(--text-2); }
      .bestie-invite strong { color: var(--text); }
      .bestie input[type=text] { height: 44px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 10px; font: inherit; background: var(--card); color: var(--text); width: 100%; }
      .bestie-bar { height: 6px; border-radius: 3px; background: var(--raised); overflow: hidden; }
      .bestie-bar span { display: block; height: 100%; background: var(--accent); border-radius: 3px; transition: width 300ms var(--ease); }
      .bestie-q { font-family: var(--serif); font-weight: 400; font-size: 28px; line-height: 1.15; letter-spacing: -0.01em; }
      .bestie-opts { display: grid; gap: 8px; }
      .bestie-opt { display: flex; align-items: center; min-height: 52px; padding: 0 18px; border: 1px solid var(--line-strong); border-radius: 12px; background: var(--card); font-size: 15px; font-weight: 500; text-align: left; transition: transform var(--fast) var(--ease), background-color var(--fast) var(--ease), border-color var(--fast) var(--ease); }
      @media (hover: hover) { .bestie-opt:hover { background: var(--raised); } }
      .bestie-opt:active { transform: scale(0.99); }
      .bestie-opt[aria-pressed=true] { background: #fdeef4; border-color: var(--accent); }
      .bestie-count { font-size: 13px; color: var(--text-3); }
      .bestie-card { display: block; width: 100%; aspect-ratio: 4 / 5; border-radius: 16px; border: 1px solid var(--line); background: #f7f5fa; }
      .bestie-link { display: flex; gap: 8px; }
      .bestie-link input { flex: 1; min-width: 0; font-size: 13px !important; color: var(--text-2) !important; }
      .bestie-list { list-style: none; display: grid; gap: 6px; font-size: 14px; }
      .bestie-list li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 12px; border-radius: 10px; background: var(--raised); }
      .bestie-list li.same { background: #fdeef4; }
      .bestie-list b { font-weight: 500; text-align: right; }
      .bestie-list li span { color: var(--text-2); }
      .bestie-earn { font-size: 14px; color: var(--accent); font-weight: 500; text-align: center; }
      @media (max-width: 480px) { .bestie-q { font-size: 24px; } }
    `;
    document.head.appendChild(css);
  }

  // Two little bunnies, used on the invite and as the card's art
  const BUNNIES_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="#fff" stroke="#c2386f" stroke-width="1.6"><ellipse cx="19" cy="18" rx="4" ry="11"/><ellipse cx="27" cy="17" rx="4" ry="11"/><ellipse cx="38" cy="17" rx="4" ry="11"/><ellipse cx="46" cy="18" rx="4" ry="11"/><circle cx="23" cy="38" r="13"/><circle cx="42" cy="38" r="13"/></g><g fill="#221d33"><circle cx="19" cy="37" r="1.6"/><circle cx="27" cy="37" r="1.6"/><circle cx="38" cy="37" r="1.6"/><circle cx="46" cy="37" r="1.6"/></g><g fill="#f7a8c6"><circle cx="16" cy="42" r="2.4"/><circle cx="30" cy="42" r="2.4"/><circle cx="35" cy="42" r="2.4"/><circle cx="49" cy="42" r="2.4"/></g><path d="M32 58c-5-3-8-6-8-9a3 3 0 0 1 8-1 3 3 0 0 1 8 1c0 3-3 6-8 9Z" fill="#e0406e"/></svg>`;

  // ---------- Result card (1080 x 1350) ----------
  function bunny(ctx, x, y, s, flip, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -s : s, s);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#5b3b4e';
    ctx.fillStyle = '#fff';
    // ears
    [[-34, -150, -0.12], [30, -156, 0.14]].forEach(([ex, ey, r]) => {
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(r);
      ctx.beginPath(); ctx.ellipse(0, 0, 26, 78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f9c7d8'; ctx.beginPath(); ctx.ellipse(0, 6, 12, 56, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    // body
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, 100, 92, 84, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // scarf
    ctx.fillStyle = tint;
    ctx.beginPath(); ctx.roundRect(-74, 28, 148, 30, 15); ctx.fill();
    ctx.beginPath(); ctx.roundRect(30, 40, 30, 70, 12); ctx.fill();
    // head
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, -20, 104, 92, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // face
    ctx.fillStyle = '#2b2233';
    ctx.beginPath(); ctx.ellipse(-36, -22, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(36, -22, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-33, -26, 3.5, 0, Math.PI * 2); ctx.arc(39, -26, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(247, 140, 178, 0.55)';
    ctx.beginPath(); ctx.ellipse(-62, 8, 18, 11, 0, 0, Math.PI * 2); ctx.ellipse(62, 8, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2b2233'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-9, 2, 9, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(9, 2, 9, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  function heart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.95);
    ctx.bezierCurveTo(x - s * 1.25, y + s * 0.1, x - s * 0.95, y - s * 0.95, x, y - s * 0.42);
    ctx.bezierCurveTo(x + s * 0.95, y - s * 0.95, x + s * 1.25, y + s * 0.1, x, y + s * 0.95);
    ctx.closePath();
  }

  function fitText(ctx, text, max, size, weight, family) {
    let s = size;
    do { ctx.font = `${weight} ${s}px ${family}`; s -= 2; } while (ctx.measureText(text).width > max && s > 20);
  }

  function drawCard(canvas, a, b, r) {
    const ctx = canvas.getContext('2d');
    const W = 1080, H = 1350;
    const serif = '"Playfair Display", Georgia, serif';
    const sans = 'Montserrat, system-ui, sans-serif';
    ctx.fillStyle = '#f7f5fa';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';

    ctx.fillStyle = '#6f6884';
    ctx.font = `500 30px ${sans}`;
    ctx.fillText('Bestie test', W / 2, 96);

    bunny(ctx, 300, 420, 1.15, false, '#f7a8c6');
    bunny(ctx, 780, 420, 1.15, true, '#c9bdf0');

    ctx.fillStyle = '#c2386f';
    heart(ctx, W / 2, 470, 150); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `600 92px ${sans}`;
    ctx.fillText(`${r.pct}%`, W / 2, 500);

    ctx.fillStyle = '#221d33';
    fitText(ctx, `${a.name} & ${b.name}`, 920, 68, 400, serif);
    ctx.fillText(`${a.name} & ${b.name}`, W / 2, 770);
    ctx.fillStyle = '#c2386f';
    ctx.font = `600 40px ${sans}`;
    ctx.fillText(r.tier.title, W / 2, 840);
    ctx.fillStyle = '#59526b';
    ctx.font = `500 30px ${sans}`;
    wrap(ctx, r.tier.line, W / 2, 898, 820, 42);

    // The answers you share, as plain chips
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(90, 990, 900, 250, 32); ctx.fill();
    ctx.fillStyle = '#59526b';
    ctx.font = `500 28px ${sans}`;
    ctx.fillText(`Matched on ${r.matches} of ${N}`, W / 2, 1046);
    const shared = QUESTIONS.map((q, i) => (r.same[i] ? q.a[a.answers[i]] : null)).filter(Boolean);
    if (!shared.length) shared.push('Nothing yet');
    ctx.font = `500 28px ${sans}`;
    const rows = [[]];
    let rowW = 0;
    shared.forEach((t) => {
      const w = ctx.measureText(t).width + 44;
      if (rowW + w > 820 && rows[rows.length - 1].length) { rows.push([]); rowW = 0; }
      rows[rows.length - 1].push([t, w]); rowW += w + 12;
    });
    rows.slice(0, 3).forEach((row, ri) => {
      const total = row.reduce((s, [, w]) => s + w, 0) + 12 * (row.length - 1);
      let x = W / 2 - total / 2;
      const y = 1078 + ri * 58;
      row.forEach(([t, w]) => {
        ctx.fillStyle = '#eeebf4';
        ctx.beginPath(); ctx.roundRect(x, y, w, 46, 23); ctx.fill();
        ctx.fillStyle = '#221d33';
        ctx.fillText(t, x + w / 2, y + 33);
        x += w + 12;
      });
    });

    ctx.fillStyle = '#6f6884';
    ctx.font = `500 26px ${sans}`;
    ctx.fillText('pnw studio', W / 2, 1300);
  }

  function wrap(ctx, text, x, y, max, lh) {
    const words = text.split(' ');
    let line = '';
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (ctx.measureText(t).width > max && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t;
    }
    ctx.fillText(line, x, y);
  }

  async function shareOrCopy(url, text, btn) {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'Bestie test', text, url }); return; } catch { /* cancelled */ }
    }
    try { await navigator.clipboard.writeText(url); } catch {
      const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select();
      document.execCommand('copy'); t.remove();
    }
    const old = btn.textContent; btn.textContent = 'Link copied'; setTimeout(() => { btn.textContent = old; }, 1600);
  }

  // ---------- Game ----------
  function mount(root, { backHref = '#/mystudio', backLabel = 'My studio' } = {}) {
    addStyles();
    const params = new URLSearchParams(location.search);
    const store = load();
    const friend = decode(params.get('bestie'));
    const reply = decode(params.get('b'));
    let myName = '';
    try { myName = localStorage.getItem(NAME_KEY) || store.name || ''; } catch { myName = store.name || ''; }

    const head = (sub) => `
      <div class="game-head">
        <a class="back-link" href="${backHref}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>${backLabel}</a>
        <h1>Bestie test</h1>
        <p class="bestie-sub">${sub}</p>
      </div>`;
    const shell = (sub, body) => { root.innerHTML = `<section class="game bestie">${head(sub)}<div class="panel">${body}</div></section>`; };

    // A finished result link
    if (friend && reply) return showResult(friend, reply);
    // A friend's invite (unless it's my own link)
    if (friend && friend.code !== store.mine) return start(friend);
    // My own link, opened again
    if (friend && friend.code === store.mine) return showMyLink(friend);
    return start(null);

    function start(inviter) {
      shell(
        inviter ? `${esc(inviter.name)} wants to know how close you two are.` : 'Answer eight quick questions, send the link to a friend, and see your bestie score.',
        `${inviter ? `<div class="bestie-invite">${BUNNIES_SVG}<p><strong>${esc(inviter.name)}</strong> already answered. Answer the same questions about yourself to reveal your score together.</p></div>` : ''}
         <form class="tool-group" data-name>
           <label class="tool-label" for="bestie-name">Your name</label>
           <input type="text" id="bestie-name" maxlength="24" autocomplete="nickname" placeholder="What do friends call you?" value="${esc(myName)}" required />
           <button class="btn btn-primary btn-block">Start</button>
         </form>`,
      );
      const form = root.querySelector('[data-name]');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = form.querySelector('input').value.trim().slice(0, 24);
        if (!name) return;
        myName = name;
        try { if (!localStorage.getItem(NAME_KEY)) localStorage.setItem(NAME_KEY, name); } catch { /* ignore */ }
        ask(0, [], inviter);
      });
    }

    function ask(i, answers, inviter) {
      const q = QUESTIONS[i];
      shell(
        inviter ? `Answering for ${esc(myName)} · ${esc(inviter.name)} is waiting` : `Answering for ${esc(myName)}`,
        `<div class="bestie-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${N}" aria-valuenow="${i}"><span style="width:${(i / N) * 100}%"></span></div>
         <span class="bestie-count">Question ${i + 1} of ${N}</span>
         <h2 class="bestie-q">${q.q}</h2>
         <div class="bestie-opts">
           ${q.a.map((t, n) => `<button class="bestie-opt" data-n="${n}" aria-pressed="${answers[i] === n}">${t}</button>`).join('')}
         </div>
         ${i ? '<button class="btn btn-secondary btn-sm" data-act="prev">Back</button>' : ''}`,
      );
      root.querySelectorAll('.bestie-opt').forEach((btn) => btn.addEventListener('click', () => {
        btn.setAttribute('aria-pressed', 'true');
        const next = answers.slice(0, i).concat(Number(btn.dataset.n));
        setTimeout(() => (i + 1 < N ? ask(i + 1, next, inviter) : finish(next, inviter)), 140);
      }));
      root.querySelector('[data-act="prev"]')?.addEventListener('click', () => ask(i - 1, answers, inviter));
      root.querySelector('.bestie-opt').focus({ preventScroll: true });
    }

    function finish(answers, inviter) {
      const me = { name: myName, answers, code: encode(myName, answers) };
      store.name = myName;
      if (!inviter) {
        store.mine = me.code;
        save(store);
        history.replaceState(null, '', linkFor(me.code));
        return showMyLink(me, true);
      }
      save(store);
      history.replaceState(null, '', linkFor(inviter.code, me.code));
      showResult(inviter, me);
    }

    function showMyLink(me, fresh) {
      const url = linkFor(me.code);
      shell(
        fresh ? 'Done. Now send this link to a friend.' : 'This is your own link. Send it to a friend to see your score.',
        `<div class="bestie-invite">${BUNNIES_SVG}<p>When <strong>your friend</strong> answers, they see your bestie score right away and can send the result card back to you.</p></div>
         <div class="bestie-link"><input type="text" readonly value="${esc(url)}" aria-label="Your bestie link" /></div>
         <button class="btn btn-primary btn-block" data-act="share">Send to a friend</button>
         <button class="btn btn-secondary btn-block" data-act="redo">Change my answers</button>`,
      );
      root.querySelector('.bestie-link input').addEventListener('focus', (e) => e.target.select());
      root.querySelector('[data-act="share"]').addEventListener('click', (e) =>
        shareOrCopy(url, `I answered 8 questions. Answer the same ones and see how well we match`, e.currentTarget));
      root.querySelector('[data-act="redo"]').addEventListener('click', () => {
        history.replaceState(null, '', location.pathname + '#/play/bestie');
        start(null);
      });
    }

    function showResult(a, b) {
      const r = score(a, b);
      // b is the person who answered second. Reward the first time this pair is seen here.
      const key = [a.code, b.code].sort().join('|');
      let earned = 0;
      store.seen = store.seen || [];
      if (!store.seen.includes(key)) {
        store.seen.unshift(key); store.seen.length = Math.min(store.seen.length, 50);
        save(store);
        if (window.WALLET?.earn) { window.WALLET.earn(REWARD, 'Bestie test'); earned = REWARD; }
      }
      const iAmA = store.mine === a.code;
      const other = iAmA ? b : a;
      const url = linkFor(a.code, b.code);
      root.innerHTML = `
        <section class="game bestie">
          ${head(`${esc(a.name)} and ${esc(b.name)} matched on ${r.matches} of ${N}`)}
          <div class="panel">
            <canvas class="bestie-card" width="1080" height="1350" role="img" aria-label="Bestie score card: ${esc(a.name)} and ${esc(b.name)}, ${r.pct} percent, ${esc(r.tier.title)}"></canvas>
            ${earned ? `<p class="bestie-earn">+${earned} berries</p>` : ''}
            <button class="btn btn-primary btn-block" data-act="save">Save picture</button>
            <button class="btn btn-secondary btn-block" data-act="send">${iAmA ? 'Copy result link' : `Send the result to ${esc(other.name)}`}</button>
            <span class="tool-label">Answer by answer</span>
            <ul class="bestie-list">
              ${QUESTIONS.map((q, i) => `<li class="${r.same[i] ? 'same' : ''}"><span>${q.q}</span><b>${r.same[i] ? `${q.a[a.answers[i]]}, both` : `${q.a[a.answers[i]]} / ${q.a[b.answers[i]]}`}</b></li>`).join('')}
            </ul>
            <a class="btn btn-secondary btn-block" href="${location.pathname}#/play/bestie" data-act="own">Make my own bestie link</a>
          </div>
        </section>`;
      const canvas = root.querySelector('canvas');
      const paint = () => drawCard(canvas, a, b, r);
      paint();
      document.fonts?.ready.then(() => canvas.isConnected && paint());

      root.querySelector('[data-act="save"]').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
        const file = new File([blob], 'bestie-score.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
          try { await navigator.share({ files: [file], title: 'Our bestie score' }); return; } catch { /* cancelled */ }
        }
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob); link.download = file.name; link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        btn.textContent = 'Saved'; setTimeout(() => { btn.textContent = 'Save picture'; }, 1600);
      });
      root.querySelector('[data-act="send"]').addEventListener('click', (e) =>
        shareOrCopy(url, `We got ${r.pct}% on the bestie test`, e.currentTarget));
      // Leave the query string behind when starting fresh
      root.querySelector('[data-act="own"]').addEventListener('click', (e) => {
        e.preventDefault();
        history.replaceState(null, '', location.pathname + '#/play/bestie');
        if (store.mine) showMyLink(decode(store.mine)); else start(null);
        window.scrollTo(0, 0);
      });
    }
  }

  window.GAMES = Object.assign(window.GAMES || {}, {
    bestie: { title: 'Bestie test', back: { href: '#/mystudio', label: 'My studio' }, mount },
  });
})();
