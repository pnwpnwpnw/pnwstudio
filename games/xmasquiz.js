// Christmas quiz: "Which Christmas character are you?"
//   #/play/xmasquiz                    take the quiz
//   #/play/xmasquiz/<id>[/<name>]      a shared result ("Mai is Jingle the reindeer"), with a button to take it yourself
// Fifteen questions; each answer adds points to one or two characters and the top score wins
// (ties go to the character that scored first). Eight original characters, each with a best match,
// so the result is something to send to a friend.
// Festival funnel: finishing offers the Christmas 50 berries once per device (funnel.js). If this
// device already claimed them, the first finish here gives REWARD berries instead.
// Your own latest result is saved in localStorage under MINE_KEY so a friend's link can compare.

(() => {
  const ARROW_LEFT = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 18l-6-6 6-6" /></svg>';
  const REWARD = 10;
  const DONE_KEY = 'pnw.xmasquiz.done';
  const MINE_KEY = 'pnw.xmasquiz.mine';
  const FESTIVAL = 'christmas';
  const GAME = 'xmasquiz';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Drawing helpers ----------
  const INK = '#3b2f3f';
  const BLUSH = 'rgba(240, 120, 150, 0.45)';
  function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); }
  function rr(c, x, y, w, h, r, fill) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); }
  function poly(c, pts, fill) { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fillStyle = fill; c.fill(); }
  function line(c, pts, color, w) {
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function star(c, x, y, r, fill) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? r * 0.45 : r;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(x + rad * Math.cos(a), y + rad * Math.sin(a));
    }
    c.closePath(); c.fillStyle = fill; c.fill();
  }
  function heart(c, x, y, s, fill) {
    c.beginPath(); c.moveTo(x, y + s * 0.35);
    c.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.45, y - s, x, y - s * 0.45);
    c.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
    c.fillStyle = fill; c.fill();
  }
  function eyes(c, x, y, gap = 17, r = 5) {
    ell(c, x - gap, y, r, r * 1.2, INK); ell(c, x + gap, y, r, r * 1.2, INK);
    ell(c, x - gap + 1.6, y - 2, r * 0.35, r * 0.35, '#fff'); ell(c, x + gap + 1.6, y - 2, r * 0.35, r * 0.35, '#fff');
  }
  function smile(c, x, y, w = 6) {
    c.beginPath(); c.arc(x, y, w, 0.15 * Math.PI, 0.85 * Math.PI);
    c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
  }
  function cheeks(c, x, y, gap = 28) { ell(c, x - gap, y, 9, 5.5, BLUSH); ell(c, x + gap, y, 9, 5.5, BLUSH); }
  const shadow = (c, w = 70) => ell(c, 0, 0, w, 10, 'rgba(60, 40, 50, 0.12)');

  // ---------- The eight characters (local space: origin at the feet, about 200 wide and 220 tall) ----------
  const CHARACTERS = {
    mochi: {
      name: 'Mochi the polar bear',
      short: 'Mochi',
      tag: 'The warm hug',
      bg: '#f8e1e8',
      text: 'You are the friend people go to when the day was long. You remember how everyone takes their tea, you always have a spare blanket, and any room feels warmer once you are in it.',
      traits: ['Warm', 'Patient', 'Good listener'],
      match: 'puddle',
      matchWhy: 'Puddle keeps the group together and you keep it warm.',
      draw(c) {
        shadow(c);
        const W = '#fbfaf7', S = '#e9e4dc';
        ell(c, -26, -8, 20, 12, S); ell(c, 26, -8, 20, 12, S);
        ell(c, 0, -52, 56, 50, W);
        ell(c, 0, -44, 34, 32, '#fff');
        ell(c, -50, -132, 16, 16, W); ell(c, 50, -132, 16, 16, W);
        ell(c, -50, -132, 8, 8, '#f3c6d3'); ell(c, 50, -132, 8, 8, '#f3c6d3');
        ell(c, 0, -110, 58, 50, W);
        ell(c, 0, -94, 22, 15, '#fff');
        ell(c, 0, -100, 8, 5.5, INK);
        eyes(c, 0, -116, 22, 4.5);
        smile(c, 0, -94, 5);
        cheeks(c, 0, -98, 34);
        // knitted pink scarf with a tail
        rr(c, -50, -74, 100, 18, 9, '#e26d97');
        rr(c, 18, -66, 20, 52, 8, '#e26d97');
        [-36, -20, -4, 12, 28].forEach((x) => line(c, [[x, -71], [x + 4, -59]], '#c94e7c', 2.5));
        [[20, -16], [28, -16], [36, -16]].forEach(([x, y]) => line(c, [[x, y], [x, y + 8]], '#c94e7c', 3));
        // paws
        ell(c, -44, -48, 13, 15, W); ell(c, 44, -48, 13, 15, W);
      },
    },
    jingle: {
      name: 'Jingle the reindeer',
      short: 'Jingle',
      tag: 'The party starter',
      bg: '#f5e6d3',
      text: 'Any night can be a party if you are there. You pick the music, start the games, and the group chat lights up the moment you join. You make everyone feel invited.',
      traits: ['Bright', 'Playful', 'Bold'],
      match: 'clove',
      matchWhy: 'Clove brings the jokes and you bring the music.',
      draw(c) {
        shadow(c);
        const B = '#b9825a', L = '#f1dcc4', A = '#8a5a3c';
        // antlers
        line(c, [[-26, -150], [-40, -186], [-58, -200]], A, 8);
        line(c, [[-40, -186], [-30, -204]], A, 7);
        line(c, [[-34, -170], [-56, -172]], A, 7);
        line(c, [[26, -150], [40, -186], [58, -200]], A, 8);
        line(c, [[40, -186], [30, -204]], A, 7);
        line(c, [[34, -170], [56, -172]], A, 7);
        ell(c, -22, -8, 16, 10, '#6f4a33'); ell(c, 22, -8, 16, 10, '#6f4a33');
        ell(c, 0, -48, 48, 44, B);
        ell(c, 0, -40, 28, 28, L);
        ell(c, -54, -128, 18, 9, B, -0.5); ell(c, 54, -128, 18, 9, B, 0.5);
        ell(c, 0, -110, 50, 48, B);
        ell(c, 0, -90, 30, 22, L);
        eyes(c, 0, -118, 20, 4.5);
        ell(c, 0, -98, 11, 9, '#d8344f');
        ell(c, -3, -101, 3.5, 2.5, 'rgba(255,255,255,0.6)');
        smile(c, 0, -84, 5);
        cheeks(c, 0, -96, 34);
        // bell collar
        rr(c, -40, -72, 80, 10, 5, '#d8344f');
        ell(c, 0, -58, 11, 11, '#f2c14e');
        line(c, [[-6, -56], [6, -56]], '#b8892a', 2.5);
        ell(c, 0, -51, 2.5, 2.5, '#b8892a');
      },
    },
    olive: {
      name: 'Olive the snowy owl',
      short: 'Olive',
      tag: 'The old soul',
      bg: '#e5e3f2',
      text: 'You love old songs, handwritten cards and staying up late with a good story. You keep every ticket stub, and the people you love know you will always remember.',
      traits: ['Gentle', 'Thoughtful', 'Loyal'],
      match: 'flurry',
      matchWhy: 'Flurry makes the plan, and you make it mean something.',
      draw(c) {
        shadow(c, 60);
        const W = '#fbfaf8', G = '#cfcadb';
        poly(c, [[-46, -156], [-30, -184], [-16, -150]], W);
        poly(c, [[46, -156], [30, -184], [16, -150]], W);
        c.beginPath(); c.ellipse(0, -84, 62, 84, 0, 0, Math.PI * 2); c.fillStyle = W; c.fill();
        // wings
        ell(c, -58, -72, 16, 38, '#ece8f2', 0.2); ell(c, 58, -72, 16, 38, '#ece8f2', -0.2);
        // speckles
        [[-20, -60], [0, -48], [20, -60], [-10, -34], [10, -34], [-28, -40], [28, -40]].forEach(([x, y]) => {
          c.beginPath(); c.arc(x, y, 5, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = G; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
        });
        // round glasses around big eyes
        c.lineWidth = 3.5; c.strokeStyle = '#9b7a54';
        c.beginPath(); c.arc(-22, -124, 17, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(22, -124, 17, 0, Math.PI * 2); c.stroke();
        line(c, [[-6, -126], [6, -126]], '#9b7a54', 3);
        eyes(c, 0, -124, 22, 6);
        poly(c, [[-7, -108], [7, -108], [0, -96]], '#f2b04e');
        cheeks(c, 0, -100, 40);
        // feet
        ell(c, -18, -2, 10, 5, '#f2b04e'); ell(c, 18, -2, 10, 5, '#f2b04e');
        // a little song sheet
        c.save(); c.translate(48, -44); c.rotate(0.2);
        rr(c, -14, -18, 28, 34, 3, '#fff');
        [-10, -2, 6].forEach((y) => line(c, [[-9, y], [9, y]], '#d7d2e2', 2));
        ell(c, -3, 3, 3.5, 2.8, INK); line(c, [[0.5, 3], [0.5, -9]], INK, 1.8);
        c.restore();
      },
    },
    ginny: {
      name: 'Ginny the gingerbread bunny',
      short: 'Ginny',
      tag: 'The maker',
      bg: '#f4e8d6',
      text: 'You would rather make a gift than buy one. Your kitchen is a little messy and smells amazing, and somewhere in your room there is a half-finished craft waiting for you.',
      traits: ['Creative', 'Caring', 'Hands-on'],
      match: 'pip',
      matchWhy: 'Pip plans the surprise and you make it by hand.',
      draw(c) {
        shadow(c);
        const T = '#c98a4f', I = '#fff';
        const body = new Path2D();
        body.ellipse(-30, -150, 14, 40, -0.12, 0, Math.PI * 2);
        body.ellipse(30, -150, 14, 40, 0.12, 0, Math.PI * 2);
        body.ellipse(0, -100, 46, 40, 0, 0, Math.PI * 2);
        body.roundRect(-36, -74, 72, 62, 26);
        body.roundRect(-70, -70, 140, 24, 12);
        body.roundRect(-38, -30, 30, 30, 14);
        body.roundRect(8, -30, 30, 30, 14);
        c.fillStyle = T; c.fill(body);
        c.save(); c.lineWidth = 6; c.strokeStyle = '#b3763f'; c.stroke(body); c.restore();
        c.fillStyle = T; c.fill(body);
        // icing
        const ic = (pts) => line(c, pts, I, 4);
        ic([[-31, -178], [-30, -150]]); ic([[31, -178], [30, -150]]);
        line(c, [[-64, -66], [-58, -58], [-64, -50]], I, 3.5); line(c, [[64, -66], [58, -58], [64, -50]], I, 3.5);
        line(c, [[-34, -12], [-28, -6], [-22, -12], [-16, -6]], I, 3.5); line(c, [[16, -6], [22, -12], [28, -6], [34, -12]], I, 3.5);
        eyes(c, 0, -106, 18, 5);
        smile(c, 0, -94, 6);
        cheeks(c, 0, -90, 30);
        // buttons
        [-56, -40, -24].forEach((y, i) => ell(c, 0, y, 6, 6, ['#e26d97', '#7fae74', '#f2c14e'][i]));
        // a little bow between the ears
        ell(c, -9, -138, 9, 6, '#e26d97', 0.4); ell(c, 9, -138, 9, 6, '#e26d97', -0.4); ell(c, 0, -138, 4, 4, '#c94e7c');
      },
    },
    pip: {
      name: 'Pip the workshop elf',
      short: 'Pip',
      tag: 'The surprise planner',
      bg: '#dcebdc',
      text: 'You start planning in November. You have a secret side chat, a hiding spot no one has found, and a face that gives nothing away until the box is open.',
      traits: ['Clever', 'Secretive', 'Generous'],
      match: 'ginny',
      matchWhy: 'Ginny makes the gift and you plan when to give it.',
      draw(c) {
        shadow(c);
        const F = '#f6f0ea', G = '#4f8a5b';
        // bunny ears poking out of the hat
        ell(c, -26, -168, 11, 30, F, -0.35); ell(c, 26, -168, 11, 30, F, 0.35);
        ell(c, -26, -168, 5, 20, '#f3c6d3', -0.35); ell(c, 26, -168, 5, 20, '#f3c6d3', 0.35);
        ell(c, -20, -8, 15, 10, '#8a5a3c'); ell(c, 20, -8, 15, 10, '#8a5a3c');
        // green tunic
        c.beginPath(); c.moveTo(-40, -76); c.lineTo(40, -76); c.lineTo(52, -14); c.lineTo(-52, -14); c.closePath(); c.fillStyle = G; c.fill();
        [-40, -16, 8, 32].forEach((x) => poly(c, [[x, -14], [x + 12, -2], [x + 24, -14]], G));
        rr(c, -42, -48, 84, 9, 4, '#3e6e48');
        rr(c, -7, -50, 14, 13, 3, '#f2c14e');
        ell(c, 0, -110, 46, 42, F);
        // pointed hat with a bell
        c.beginPath(); c.moveTo(-48, -130); c.quadraticCurveTo(-4, -200, 64, -176); c.lineTo(42, -132); c.closePath(); c.fillStyle = '#d8344f'; c.fill();
        rr(c, -50, -138, 98, 14, 7, '#fff');
        ell(c, 66, -176, 8, 8, '#f2c14e');
        eyes(c, 0, -108, 17, 4.5);
        // a sly little smile
        c.beginPath(); c.arc(4, -96, 6, 0.1 * Math.PI, 0.8 * Math.PI); c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
        cheeks(c, 0, -94, 30);
        // gift held behind the back, peeking out
        rr(c, 40, -64, 34, 30, 4, '#e26d97');
        rr(c, 53, -64, 8, 30, 0, '#fff');
        ell(c, 51, -68, 7, 4, '#fff', 0.5); ell(c, 63, -68, 7, 4, '#fff', -0.5);
        ell(c, 40, -50, 9, 9, F);
      },
    },
    puddle: {
      name: 'Puddle the penguin',
      short: 'Puddle',
      tag: 'The best friend',
      bg: '#dbe7f3',
      text: 'You never leave anyone out in the cold. You save a seat, you check that everyone got home, and you are the reason the group photo has everyone in it.',
      traits: ['Loyal', 'Kind', 'Steady'],
      match: 'mochi',
      matchWhy: 'Mochi brings the blankets and you bring everyone together.',
      draw(c) {
        shadow(c, 60);
        const N = '#33405e';
        ell(c, -18, -4, 14, 7, '#f2a04e'); ell(c, 18, -4, 14, 7, '#f2a04e');
        c.beginPath(); c.ellipse(0, -84, 58, 82, 0, 0, Math.PI * 2); c.fillStyle = N; c.fill();
        ell(c, -56, -66, 12, 34, N, 0.35); ell(c, 56, -66, 12, 34, N, -0.35);
        c.beginPath(); c.ellipse(0, -64, 40, 58, 0, 0, Math.PI * 2); c.fillStyle = '#fbfaf7'; c.fill();
        // face patch
        ell(c, -18, -118, 22, 24, '#fbfaf7'); ell(c, 18, -118, 22, 24, '#fbfaf7');
        eyes(c, 0, -120, 17, 4.5);
        poly(c, [[-9, -106], [9, -106], [0, -94]], '#f2a04e');
        cheeks(c, 0, -104, 30);
        // red earmuffs
        c.beginPath(); c.arc(0, -126, 58, Math.PI * 1.08, Math.PI * 1.92); c.strokeStyle = '#d8344f'; c.lineWidth = 7; c.stroke();
        ell(c, -54, -122, 13, 16, '#d8344f'); ell(c, 54, -122, 13, 16, '#d8344f');
        ell(c, -54, -122, 7, 9, '#e8637c'); ell(c, 54, -122, 7, 9, '#e8637c');
        heart(c, 0, -52, 12, '#f3c6d3');
      },
    },
    clove: {
      name: 'Clove the red fox',
      short: 'Clove',
      tag: 'The sweet tease',
      bg: '#f6e2d6',
      text: 'You give the funniest gifts and the best nicknames. You are a little cheeky and a lot of fun, and under the jokes you are the softest one in the room.',
      traits: ['Funny', 'Sweet', 'Quick'],
      match: 'jingle',
      matchWhy: 'Jingle starts the party and you keep everyone laughing.',
      draw(c) {
        shadow(c);
        const O = '#e2814a', W = '#fbf3ea';
        // fluffy tail
        c.beginPath(); c.moveTo(30, -30); c.quadraticCurveTo(110, -40, 86, -120); c.quadraticCurveTo(70, -60, 24, -54); c.closePath(); c.fillStyle = O; c.fill();
        c.beginPath(); c.moveTo(86, -120); c.quadraticCurveTo(98, -100, 96, -86); c.quadraticCurveTo(84, -96, 78, -104); c.closePath(); c.fillStyle = W; c.fill();
        ell(c, -20, -8, 14, 9, '#5a3a2c'); ell(c, 20, -8, 14, 9, '#5a3a2c');
        ell(c, 0, -48, 42, 42, O);
        ell(c, 0, -42, 24, 30, W);
        // ears
        poly(c, [[-50, -126], [-38, -184], [-10, -146]], O); poly(c, [[50, -126], [38, -184], [10, -146]], O);
        poly(c, [[-40, -136], [-36, -168], [-20, -146]], '#5a3a2c'); poly(c, [[40, -136], [36, -168], [20, -146]], '#5a3a2c');
        ell(c, 0, -110, 52, 44, O);
        // white cheeks
        c.beginPath(); c.moveTo(-52, -108); c.quadraticCurveTo(-30, -70, 0, -80); c.quadraticCurveTo(30, -70, 52, -108); c.quadraticCurveTo(26, -96, 0, -100); c.quadraticCurveTo(-26, -96, -52, -108); c.fillStyle = W; c.fill();
        // one eye winking
        ell(c, -20, -118, 4.5, 5.4, INK); ell(c, -18.4, -120, 1.6, 1.6, '#fff');
        c.beginPath(); c.arc(20, -116, 6, 1.1 * Math.PI, 1.9 * Math.PI); c.strokeStyle = INK; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
        ell(c, 0, -98, 6, 4.5, INK);
        smile(c, 0, -90, 5);
        cheeks(c, 0, -100, 34);
        // candy cane
        c.save(); c.translate(-46, -50); c.rotate(-0.25);
        c.beginPath(); c.moveTo(0, 40); c.lineTo(0, -16); c.arc(10, -16, 10, Math.PI, 0); c.strokeStyle = '#fff'; c.lineWidth = 8; c.lineCap = 'round'; c.stroke();
        c.setLineDash([6, 7]); c.strokeStyle = '#d8344f'; c.stroke(); c.setLineDash([]);
        c.restore();
        ell(c, -40, -46, 11, 11, O);
      },
    },
    flurry: {
      name: 'Flurry the snow bunny',
      short: 'Flurry',
      tag: 'The leader',
      bg: '#e2ecf5',
      text: 'You are the one who says "let\'s do it" and then makes it happen. You hold the group together, you remember the plan, and people feel safe when you are in charge.',
      traits: ['Steady', 'Brave', 'Dependable'],
      match: 'olive',
      matchWhy: 'Olive remembers why it matters and you make it happen.',
      draw(c) {
        shadow(c);
        const S = '#fdfdfd', E = '#e4e9f0';
        // two snowballs
        ell(c, 0, -46, 56, 46, S);
        c.beginPath(); c.arc(0, -46, 56, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = E; c.lineWidth = 4; c.stroke();
        ell(c, -26, -168, 13, 36, S, -0.2); ell(c, 26, -168, 13, 36, S, 0.2);
        ell(c, -26, -168, 6, 24, '#f3c6d3', -0.2); ell(c, 26, -168, 6, 24, '#f3c6d3', 0.2);
        ell(c, 0, -114, 46, 40, S);
        // twig arms, one holding a star up high
        line(c, [[-50, -62], [-84, -86]], '#8a5a3c', 5); line(c, [[-72, -78], [-80, -96]], '#8a5a3c', 4);
        line(c, [[50, -62], [78, -110]], '#8a5a3c', 5); line(c, [[78, -110], [80, -124]], '#8a5a3c', 4);
        star(c, 82, -140, 20, '#f2c14e');
        eyes(c, 0, -120, 17, 4.5);
        poly(c, [[-4, -110], [4, -110], [20, -104], [-4, -100]], '#f2913d');
        smile(c, -2, -98, 5);
        cheeks(c, 0, -104, 30);
        // scarf
        rr(c, -42, -84, 84, 14, 7, '#4f8a5b');
        rr(c, -34, -78, 16, 34, 6, '#4f8a5b');
        // coal buttons
        [-56, -36, -16].forEach((y) => ell(c, 0, y, 5, 5, '#55505e'));
      },
    },
  };
  const IDS = Object.keys(CHARACTERS);

  // ---------- Questions (each answer: points for one or two characters) ----------
  // Written from common Christmas personality quizzes and "would you rather" questions:
  // weather and place, presents and wrapping, secret gift swaps, outfits, films, after-dinner habits,
  // the group chat, snacks, decorations and New Year wishes.
  const QUESTIONS = [
    { q: 'It is the first of December. What do you do first?', a: [
      { t: 'Put up every decoration that same day', p: { flurry: 2, jingle: 1 } },
      { t: 'Start a list of everyone I am buying for', p: { pip: 2, flurry: 1 } },
      { t: 'Play the same Christmas songs I love every year', p: { olive: 2, mochi: 1 } },
      { t: 'Nothing yet. Christmas starts when it starts', p: { clove: 2, puddle: 1 } },
    ] },
    { q: 'Pick your perfect Christmas weather.', a: [
      { t: 'Snow falling all day', p: { olive: 2, mochi: 1 } },
      { t: 'Cool and crisp, good for a long walk', p: { puddle: 2, flurry: 1 } },
      { t: 'Warm and sunny, at the beach', p: { jingle: 2, pip: 1 } },
      { t: 'Rainy, so I have a reason to stay in', p: { mochi: 2, ginny: 1 } },
    ] },
    { q: 'Where would you spend Christmas Eve?', a: [
      { t: 'A cabin in the woods with a fire', p: { mochi: 2, olive: 1 } },
      { t: 'A big party with all my friends', p: { jingle: 2, puddle: 1 } },
      { t: 'At home, cooking with family', p: { ginny: 2, puddle: 1 } },
      { t: 'A city full of lights and markets', p: { flurry: 2, pip: 1 } },
    ] },
    { q: 'Lots of small presents or one big one?', a: [
      { t: 'Lots of small ones to open', p: { clove: 2, jingle: 1 } },
      { t: 'One that really means something', p: { olive: 2, mochi: 1 } },
      { t: 'Something made by hand', p: { ginny: 2 } },
      { t: 'A surprise I never saw coming', p: { pip: 2 } },
    ] },
    { q: 'You are wrapping presents. How does it go?', a: [
      { t: 'Neat corners, matching ribbon, labels done', p: { flurry: 2 } },
      { t: 'Tape everywhere, but full of love', p: { ginny: 2, clove: 1 } },
      { t: 'I hide them so well I forget where', p: { pip: 2, clove: 1 } },
      { t: 'With a friend, a playlist and snacks', p: { puddle: 2, jingle: 1 } },
    ] },
    { q: 'There is a secret gift swap with friends. You...', a: [
      { t: 'Offer to run it and set the rules', p: { flurry: 2, pip: 1 } },
      { t: 'Find the funniest gift possible', p: { clove: 2, jingle: 1 } },
      { t: 'Quietly find out exactly what they want', p: { pip: 2, olive: 1 } },
      { t: 'Make something cozy for them', p: { mochi: 2, ginny: 1 } },
    ] },
    { q: 'What are you wearing on Christmas Day?', a: [
      { t: 'Pyjamas, all day', p: { mochi: 2, puddle: 1 } },
      { t: 'The loudest sweater in the room', p: { jingle: 2, clove: 1 } },
      { t: 'Something vintage from a market', p: { olive: 2, ginny: 1 } },
      { t: 'Matching outfits with my best friend', p: { puddle: 2 } },
    ] },
    { q: 'Christmas film night. What is on?', a: [
      { t: 'An old classic I have seen ten times', p: { olive: 2, mochi: 1 } },
      { t: 'A silly comedy so everyone laughs', p: { clove: 2, jingle: 1 } },
      { t: 'A love story that makes me cry', p: { puddle: 2, olive: 1 } },
      { t: 'Whatever they pick. I am making snacks', p: { ginny: 2, mochi: 1 } },
    ] },
    { q: 'The big dinner is over. Now you...', a: [
      { t: 'Get under a blanket. I am done', p: { mochi: 2 } },
      { t: 'Start the games and the music', p: { jingle: 2, flurry: 1 } },
      { t: 'Wash up so the host can rest', p: { puddle: 2, flurry: 1 } },
      { t: 'Sneak the last piece of dessert', p: { clove: 2, ginny: 1 } },
    ] },
    { q: 'Who are you in the group chat?', a: [
      { t: 'The one who makes the plan', p: { flurry: 2 } },
      { t: 'The one sending memes at 2 a.m.', p: { clove: 2, jingle: 1 } },
      { t: 'The one checking everyone got home', p: { mochi: 2, puddle: 1 } },
      { t: 'The one with a secret side chat', p: { pip: 2 } },
    ] },
    { q: 'Pick a holiday snack.', a: [
      { t: 'Cookies I baked myself', p: { ginny: 2 } },
      { t: 'Anything peppermint', p: { clove: 2, pip: 1 } },
      { t: 'Hot chocolate with marshmallows', p: { mochi: 2, puddle: 1 } },
      { t: 'Whatever is on the party table', p: { jingle: 2 } },
    ] },
    { q: 'What is the best part of giving a present?', a: [
      { t: 'Watching their face when they open it', p: { pip: 2, ginny: 1 } },
      { t: 'The card I write to go with it', p: { olive: 2, puddle: 1 } },
      { t: 'Choosing the paper and the bow', p: { flurry: 2, ginny: 1 } },
      { t: 'Giving it in person, with a hug', p: { puddle: 2, mochi: 1 } },
    ] },
    { q: 'Pick one decoration for your room.', a: [
      { t: 'A big star on top of the tree', p: { flurry: 2, olive: 1 } },
      { t: 'Fairy lights everywhere', p: { jingle: 2, clove: 1 } },
      { t: 'A little music box that plays a tune', p: { olive: 2, pip: 1 } },
      { t: 'Paper snowflakes I cut myself', p: { ginny: 2, puddle: 1 } },
    ] },
    { q: 'A friend gives you a present and you have nothing for them. You...', a: [
      { t: 'Make them something that same night', p: { ginny: 2, mochi: 1 } },
      { t: 'Say thank you, then plan a bigger surprise', p: { pip: 2, flurry: 1 } },
      { t: 'Write them a long, honest message', p: { olive: 2, puddle: 1 } },
      { t: 'Laugh, hug them and buy them dessert', p: { clove: 2, jingle: 1 } },
    ] },
    { q: 'What do you wish for in the new year?', a: [
      { t: 'More time with the people I love', p: { puddle: 2, mochi: 1 } },
      { t: 'Big trips and new places', p: { jingle: 2, pip: 1 } },
      { t: 'To finish something I started', p: { flurry: 2, ginny: 1 } },
      { t: 'Small moments I will remember', p: { olive: 2, ginny: 1 } },
    ] },
  ];

  // ---------- Saved state ----------
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const mine = () => (CHARACTERS[get(MINE_KEY)] ? get(MINE_KEY) : null);

  // ---------- The result card (1080 x 1350, saved as an image) ----------
  function wrap(ctx, text, max) {
    const lines = [];
    let ln = '';
    text.split(' ').forEach((w) => {
      const t = ln ? `${ln} ${w}` : w;
      if (ctx.measureText(t).width > max && ln) { lines.push(ln); ln = w; } else ln = t;
    });
    lines.push(ln);
    return lines;
  }

  function drawCard(canvas, id, who) {
    const r = CHARACTERS[id];
    const m = CHARACTERS[r.match];
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;
    ctx.fillStyle = '#fdf9f5';
    ctx.fillRect(0, 0, W, H);
    rr(ctx, 60, 60, 960, 640, 40, r.bg);
    // falling snow dots, fixed positions so the card is the same every time
    [[140, 140], [260, 250], [880, 130], [940, 300], [180, 420], [820, 470], [520, 120], [700, 200], [380, 170], [960, 600], [120, 610]].forEach(([x, y], i) => ell(ctx, x, y, 7 + (i % 3) * 2, 7 + (i % 3) * 2, 'rgba(255,255,255,0.85)'));
    ctx.save();
    ctx.translate(W / 2, 668);
    ctx.scale(2.6, 2.6);
    r.draw(ctx);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#59526b';
    ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    ctx.fillText(who ? `${who} is` : 'My Christmas character is', W / 2, 780);
    ctx.fillStyle = '#221d33';
    ctx.font = `400 ${r.name.length > 24 ? 70 : 78}px "Playfair Display", Georgia, serif`;
    ctx.fillText(r.name, W / 2, 870);
    ctx.fillStyle = '#c2386f';
    ctx.font = '600 32px Montserrat, system-ui, sans-serif';
    ctx.fillText(r.tag, W / 2, 925);

    ctx.fillStyle = '#59526b';
    ctx.font = '400 30px Montserrat, system-ui, sans-serif';
    wrap(ctx, r.text, 860).slice(0, 4).forEach((l, i) => ctx.fillText(l, W / 2, 990 + i * 44));

    // best match, small
    ctx.save();
    ctx.translate(W / 2 - 196, 1262);
    ctx.scale(0.5, 0.5);
    m.draw(ctx);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#221d33';
    ctx.font = '600 28px Montserrat, system-ui, sans-serif';
    ctx.fillText(`Best match: ${m.short}`, W / 2 - 130, 1218);
    ctx.fillStyle = '#6f6884';
    ctx.font = '500 24px Montserrat, system-ui, sans-serif';
    ctx.fillText('Berry Burrow · pnwpnwpnw.github.io/pnwstudio', W / 2 - 130, 1258);
  }

  function drawSmall(canvas, id) {
    const c = canvas.getContext('2d');
    const k = canvas.width / 240;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, 240, 240);
    c.translate(120, 226);
    CHARACTERS[id].draw(c);
  }

  // ---------- Screens ----------
  function mount(root, { backHref, backLabel }) {
    const parts = location.hash.split('/');
    const sharedId = CHARACTERS[parts[3]] ? parts[3] : null;
    let sharedName = '';
    try { sharedName = decodeURIComponent(parts[4] || '').trim().slice(0, 30); } catch { /* bad link */ }
    let n = 0;
    let score = {};

    function head(sub) {
      return `
        <div class="game-head">
          <a class="back-link" href="${backHref}">${ARROW_LEFT}${backLabel}</a>
          <h1>Which Christmas character are you?</h1>
          ${sub}
        </div>`;
    }

    function intro() {
      const had = mine();
      root.innerHTML = `
        <section class="game quiz xq">
          ${head('<p class="shop-sub">Fifteen questions about how you spend December. Meet one of eight Christmas friends, then send it to someone and see if you match.</p>')}
          <div class="quiz-intro">
            <div class="xq-peek">${IDS.map((id) => `<figure><canvas data-char="${id}" width="192" height="192" aria-hidden="true"></canvas><figcaption>${CHARACTERS[id].short}</figcaption></figure>`).join('')}</div>
            ${had ? `<p class="panel-text">Last time you were ${esc(CHARACTERS[had].name)}.</p>` : ''}
            <button class="btn btn-primary" data-act="begin">Start the quiz</button>
            <p class="panel-text xq-time">About 2 minutes</p>
          </div>
        </section>`;
      root.querySelectorAll('canvas[data-char]').forEach((c) => drawSmall(c, c.dataset.char));
      root.querySelector('[data-act="begin"]').addEventListener('click', () => {
        n = 0; score = {};
        window.FUNNEL?.track('start', FESTIVAL, { game: GAME });
        question();
      });
    }

    function question() {
      const q = QUESTIONS[n];
      root.innerHTML = `
        <section class="game quiz xq">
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
        score[n] = q.a[Number(b.dataset.i)].p;
        b.classList.add('picked');
        root.querySelectorAll('.quiz-answer').forEach((x) => { x.disabled = true; });
        setTimeout(() => {
          n += 1;
          if (n < QUESTIONS.length) question();
          else finish();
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

    function finish() {
      const id = tally();
      set(MINE_KEY, id);
      const r = CHARACTERS[id];
      const myName = window.ACCOUNT?.profile().name || '';
      const shareOpts = shareFor(id, myName);
      let earned = 0;
      const offered = window.FUNNEL ? window.FUNNEL.offer(FESTIVAL, {
        game: GAME,
        share: shareOpts,
        headline: `You are ${r.short}. You earned 50 berries`,
        body: 'A Christmas gift for finishing the quiz.',
      }) : false;
      if (!offered && window.WALLET && get(DONE_KEY) !== '1') earned = window.WALLET.earn(REWARD, 'Christmas quiz');
      set(DONE_KEY, '1');
      result(id, true, earned);
    }

    function shareFor(id, who) {
      const path = `#/play/xmasquiz/${id}${who ? `/${encodeURIComponent(who)}` : ''}`;
      const url = window.FUNNEL ? window.FUNNEL.shareUrl(path, FESTIVAL) : `${location.origin}${location.pathname}${path}`;
      return { url, title: 'Which Christmas character are you?', text: `I'm ${CHARACTERS[id].name}. Which Christmas character are you?` };
    }

    function result(id, own, earned = 0) {
      const r = CHARACTERS[id];
      const m = CHARACTERS[r.match];
      const me = mine();
      const who = own ? '' : (sharedName || 'Your friend');
      // On a friend's link, compare with your own saved result if you have one.
      let compare = '';
      if (!own && me) {
        const myC = CHARACTERS[me];
        compare = me === r.match
          ? `You are ${myC.name}, ${esc(who)}'s best match.`
          : me === id ? `You are ${myC.short} too. Same December energy.`
          : `You are ${myC.name}. ${esc(who)}'s best match is ${m.short}.`;
      }
      root.innerHTML = `
        <section class="game quiz xq">
          ${head(own ? '' : `<p class="shop-sub">${esc(who)} took the quiz. ${me ? 'Here is how you compare.' : 'Take it to find yours and see if you match.'}</p>`)}
          <div class="game-body quiz-result">
            <div class="stage quiz-stage"><canvas class="quiz-card-img" role="img" aria-label="Result card: ${esc(r.name)}, ${esc(r.tag.toLowerCase())}. ${esc(r.text)} Best match: ${esc(m.name)}."></canvas></div>
            <div class="panel">
              <span class="tool-label">${own ? 'You are' : `${esc(who)} is`}</span>
              <p class="fortune-text">${r.name}</p>
              <p class="quiz-tag">${r.tag}</p>
              <p class="panel-text">${r.text}</p>
              <div class="xq-match">
                <canvas data-char="${r.match}" width="128" height="128" aria-hidden="true"></canvas>
                <p class="panel-text"><strong>Best match: ${m.name}.</strong> ${r.matchWhy}</p>
              </div>
              ${compare ? `<p class="panel-text xq-compare">${compare}</p>` : ''}
              ${earned ? `<p class="panel-text">${window.WALLET.ICON} +${earned} berries for your wallet</p>` : ''}
              ${own ? `
                <button class="btn btn-primary btn-block" data-act="send">Send to a friend</button>
                <button class="btn btn-secondary btn-block" data-act="save">Save card</button>
                <button class="btn btn-secondary btn-block" data-act="again">Take it again</button>
              ` : `
                <button class="btn btn-primary btn-block" data-act="again">${me ? 'Take it again' : 'Find your character'}</button>
              `}
            </div>
          </div>
        </section>`;
      const card = root.querySelector('.quiz-card-img');
      const paint = () => drawCard(card, id, own ? '' : who);
      paint();
      document.fonts?.ready.then(() => { if (card.isConnected) paint(); });
      root.querySelectorAll('canvas[data-char]').forEach((c) => drawSmall(c, c.dataset.char));

      root.querySelector('[data-act="again"]').addEventListener('click', () => {
        if (location.hash !== '#/play/xmasquiz') location.hash = '#/play/xmasquiz';
        else intro();
      });
      root.querySelector('[data-act="send"]')?.addEventListener('click', (e) => {
        const myName = window.ACCOUNT?.profile().name || '';
        const s = shareFor(id, myName);
        if (window.FUNNEL) window.FUNNEL.share(FESTIVAL, s, e.currentTarget, GAME);
        else navigator.clipboard?.writeText(`${s.text} ${s.url}`);
      });
      root.querySelector('[data-act="save"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const blob = await new Promise((res) => card.toBlob(res, 'image/png'));
        const file = new File([blob], `christmas-${id}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
          try { await navigator.share({ files: [file], title: `I'm ${r.name}` }); return; } catch { /* cancelled */ }
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        btn.textContent = 'Saved';
        setTimeout(() => { if (btn.isConnected) btn.textContent = 'Save card'; }, 1600);
      });
    }

    if (sharedId) result(sharedId, false);
    else intro();
  }

  window.XMAS_CHARACTERS = CHARACTERS;
  window.GAMES = Object.assign(window.GAMES || {}, {
    xmasquiz: { title: 'Which Christmas character are you?', back: { href: '#/festive/christmas', label: 'Festive activities' }, mount },
  });
})();
