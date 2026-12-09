// The 3D room you stand inside (#/room). Source file: edit this, then rebuild the bundle the site loads:
//   npx esbuild 3d/room.js --bundle --minify --format=esm --outfile=3d/room.min.js
// (run `npm i three@0.187.0 esbuild` once first). room.js (the page) decides whether to load it at all,
// and passes in your things, where they stand, and the room size.
//
// Units are metres. The room is a square `size` wide with the floor at y = 0. You stand at eye height
// and look around (drag, or tilt the phone), tap the floor to walk, and tap things to see them.
// "Arrange" lifts the camera into a dollhouse view where things can be dragged around.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, Vector2, Vector3, Quaternion, Euler, Box3, Plane, Raycaster, Color,
  BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, RingGeometry, ConeGeometry, TorusGeometry,
  MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, PointLight, CanvasTexture, RepeatWrapping,
  SRGBColorSpace, DoubleSide, MathUtils,
} from 'three';
import { makeBunny } from './hero-bunny.js';

const EYE = 1.3;
const WALL_H = 2.7;
const BODY_R = 0.28; // how close you can get to walls and furniture
const C = {
  wall: 0xfcf3f5, wallTrim: 0xeadde3, floor: '#e8cfb4', plank: '#dcbf9f', ceiling: 0xfbf7f8,
  rug: 0xf4c6d9, wood: 0xd9b99b, woodDark: 0xc29d7c, bed: 0xfffaf6, blanket: 0xc9b8e8, pillow: 0xf4c6d9,
  door: 0xe9d4c2, glass: 0xcfe6f5, tv: 0x2d2840, cushion: 0xf3d98b, cushion2: 0xb5dcc0, pot: 0xe7a98d, leaf: 0x7fae74,
  accent: 0xc2386f, box1: 0xf4a6c0, box2: 0xc9b8e8, box3: 0xa9cbe8, ribbon: 0xffffff, sky: 0xbfe0f6,
};

const mat = (color, roughness = 0.9) => new MeshStandardMaterial({ color, roughness, metalness: 0 });
function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const b = new Mesh(new BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  return b;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
}
function signTex(title, sub) {
  return canvasTex(512, 256, (ctx) => {
    roundRect(ctx, 8, 8, 496, 240, 40, '#ffffff');
    ctx.fillStyle = '#221d33';
    ctx.textAlign = 'center';
    ctx.font = '500 64px "Playfair Display", Georgia, serif';
    ctx.fillText(title, 256, sub ? 120 : 150);
    if (sub) {
      ctx.fillStyle = '#c2386f';
      ctx.font = '600 40px Montserrat, system-ui, sans-serif';
      ctx.fillText(sub, 256, 190);
    }
  });
}
function blobShadow(w, d) {
  const t = canvasTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(60,40,60,0.22)');
    g.addColorStop(1, 'rgba(60,40,60,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });
  const m = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.004;
  return m;
}

// Put a group against a wall. `along` runs left to right as you face that wall from inside the room.
function onWall(obj, wall, along, h) {
  const spots = {
    back: [along, -h, 0],
    front: [-along, h, Math.PI],
    left: [-h, -along, Math.PI / 2],
    right: [h, along, -Math.PI / 2],
  };
  const [x, z, r] = spots[wall];
  obj.position.set(x, 0, z);
  obj.rotation.y = r;
  return obj;
}

// ---------- Furniture (each built facing +z, with its back against z = 0) ----------
function makeBed() {
  const g = new Group();
  g.add(box(1.3, 0.3, 2.0, mat(C.wood), 0, 0.15, 1.0));
  g.add(box(1.24, 0.18, 1.94, mat(C.bed), 0, 0.39, 1.0));
  g.add(box(1.28, 0.08, 1.2, mat(C.blanket), 0, 0.5, 1.38));
  const pillow = new Mesh(new SphereGeometry(0.5, 20, 12), mat(C.pillow));
  pillow.scale.set(0.9, 0.22, 0.45);
  pillow.position.set(0, 0.55, 0.32);
  g.add(pillow);
  g.add(box(1.3, 0.9, 0.08, mat(C.woodDark), 0, 0.45, 0.04));
  g.add(blobShadow(1.8, 2.5));
  return g;
}
function makeWindow(w = 1.1, hgt = 1.0) {
  const g = new Group();
  const frame = mat(0xffffff, 0.6);
  const sky = canvasTex(256, 256, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#a9d2f0'); grad.addColorStop(1, '#e4f2fb');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#ffffff';
    [[70, 90, 30], [100, 80, 38], [135, 92, 28], [180, 170, 22], [205, 162, 30]].forEach(([x, y, r]) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); });
  });
  const pane = new Mesh(new PlaneGeometry(w, hgt), new MeshBasicMaterial({ map: sky }));
  pane.position.set(0, 1.55, 0.012);
  g.add(pane);
  g.add(box(w + 0.1, 0.06, 0.06, frame, 0, 1.55 + hgt / 2, 0.03), box(w + 0.1, 0.06, 0.12, frame, 0, 1.55 - hgt / 2, 0.05));
  g.add(box(0.06, hgt, 0.06, frame, -w / 2, 1.55, 0.03), box(0.06, hgt, 0.06, frame, w / 2, 1.55, 0.03), box(0.04, hgt, 0.04, frame, 0, 1.55, 0.03));
  // Curtains
  const curtain = mat(0xf9d4e0);
  [-1, 1].forEach((s) => g.add(box(0.22, hgt + 0.3, 0.04, curtain, s * (w / 2 + 0.12), 1.5, 0.08)));
  return g;
}
// A doorway to a space you don't have yet: a closed door with a "coming soon" sign
function makeDoor(label, glass) {
  const g = new Group();
  const frame = mat(0xffffff, 0.6);
  const W = glass ? 1.2 : 0.95;
  g.add(box(W + 0.14, 0.08, 0.08, frame, 0, 2.08, 0.04), box(0.07, 2.08, 0.08, frame, -W / 2 - 0.035, 1.04, 0.04), box(0.07, 2.08, 0.08, frame, W / 2 + 0.035, 1.04, 0.04));
  if (glass) {
    const view = canvasTex(256, 512, (ctx) => {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#9ccbee'); grad.addColorStop(0.7, '#e1f0fa'); grad.addColorStop(0.7, '#f1e6dc'); grad.addColorStop(1, '#e3d3c4');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, 256, 512);
      ctx.fillStyle = '#ffffff';
      for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 300, 8, 60);
      ctx.fillRect(0, 296, 256, 10);
      ctx.fillStyle = '#7fae74';
      [[40, 340], [210, 330]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fill(); });
    });
    [-1, 1].forEach((s) => {
      const p = new Mesh(new PlaneGeometry(W / 2 - 0.02, 2.0), new MeshBasicMaterial({ map: view }));
      p.position.set(s * W / 4, 1.0, 0.02);
      g.add(p, box(0.04, 2.0, 0.05, frame, s * 0.01, 1.0, 0.03));
    });
  } else {
    const d = box(W, 2.04, 0.05, mat(C.door), 0, 1.02, 0.02);
    g.add(d);
    [0.55, 1.4].forEach((y) => g.add(box(W - 0.24, y > 1 ? 0.7 : 0.6, 0.02, mat(0xf1e2d4), 0, y, 0.055)));
    const knob = new Mesh(new SphereGeometry(0.045, 12, 8), mat(0xf3d98b, 0.4));
    knob.position.set(W / 2 - 0.14, 1.0, 0.09);
    g.add(knob);
  }
  const sign = new Mesh(new PlaneGeometry(0.72, 0.36), new MeshBasicMaterial({ map: signTex(label, 'Coming soon'), transparent: true }));
  sign.position.set(0, glass ? 2.35 : 1.62, glass ? 0.03 : 0.08);
  g.add(sign);
  return g;
}
function makeTV() {
  const g = new Group();
  g.add(box(1.3, 0.5, 0.42, mat(C.wood), 0, 0.25, 0.21));
  g.add(box(0.5, 0.18, 0.02, mat(C.woodDark), -0.33, 0.25, 0.425), box(0.5, 0.18, 0.02, mat(C.woodDark), 0.33, 0.25, 0.425));
  g.add(box(1.06, 0.64, 0.06, mat(C.tv, 0.5), 0, 0.98, 0.2));
  g.add(box(0.1, 0.16, 0.05, mat(C.tv, 0.5), 0, 0.58, 0.2));
  const screen = canvasTex(512, 300, (ctx) => {
    ctx.fillStyle = '#fbe7ef'; ctx.fillRect(0, 0, 512, 300);
    // a simple game screen: berries and a heart
    [[110, 120, '#e0406e'], [190, 170, '#e0406e'], [330, 110, '#c9b8e8'], [400, 180, '#f3d98b']].forEach(([x, y, c]) => {
      ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.fillStyle = c; ctx.fill();
    });
    ctx.fillStyle = '#221d33'; ctx.textAlign = 'center';
    ctx.font = '500 52px "Playfair Display", Georgia, serif';
    ctx.fillText('Mini games', 256, 262);
  });
  const s = new Mesh(new PlaneGeometry(0.98, 0.56), new MeshBasicMaterial({ map: screen }));
  s.position.set(0, 0.98, 0.232);
  g.add(s);
  // controller on top
  const pad = box(0.22, 0.04, 0.12, mat(0xf4a6c0, 0.6), 0.4, 0.52, 0.22);
  pad.rotation.y = 0.3;
  g.add(pad, blobShadow(1.6, 0.9));
  return g;
}
function makeGiftStack() {
  const g = new Group();
  const one = (w, color, x, y, z, r) => {
    const b = new Group();
    b.add(box(w, w * 0.8, w, mat(color), 0, w * 0.4, 0));
    b.add(box(w + 0.01, w * 0.8 + 0.01, 0.06, mat(C.ribbon, 0.6), 0, w * 0.4, 0));
    b.add(box(0.06, w * 0.8 + 0.01, w + 0.01, mat(C.ribbon, 0.6), 0, w * 0.4, 0));
    b.position.set(x, y, z); b.rotation.y = r;
    g.add(b);
  };
  one(0.55, C.box1, 0, 0, 0, 0.2);
  one(0.4, C.box2, 0.42, 0, 0.18, -0.3);
  one(0.34, C.box3, 0.05, 0.44, 0.02, 0.6);
  const sign = new Mesh(new PlaneGeometry(0.56, 0.28), new MeshBasicMaterial({ map: signTex('Gift shop'), transparent: true }));
  sign.position.set(0.1, 1.02, 0.1);
  sign.name = 'face-player';
  g.add(sign, blobShadow(1.3, 1.1));
  return g;
}
function makeTable() {
  const g = new Group();
  const top = new Mesh(new CylinderGeometry(0.45, 0.45, 0.05, 32), mat(C.wood));
  top.position.y = 0.36;
  const leg = new Mesh(new CylinderGeometry(0.06, 0.08, 0.34, 12), mat(C.woodDark));
  leg.position.y = 0.17;
  const cup = new Mesh(new CylinderGeometry(0.05, 0.045, 0.09, 16), mat(0xffffff, 0.5));
  cup.position.set(0.12, 0.43, 0.05);
  g.add(top, leg, cup, blobShadow(1.2, 1.2));
  [[-0.75, 0.1, C.cushion], [0.7, -0.25, C.cushion2]].forEach(([x, z, c]) => {
    const cu = new Mesh(new CylinderGeometry(0.28, 0.3, 0.12, 24), mat(c));
    cu.position.set(x, 0.06, z);
    g.add(cu);
  });
  return g;
}
function makeRug(r) {
  const t = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#f4c6d9'; ctx.beginPath(); ctx.arc(128, 128, 128, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fbe3ec'; ctx.lineWidth = 10;
    [100, 70].forEach((rr) => { ctx.beginPath(); ctx.arc(128, 128, rr, 0, 7); ctx.stroke(); });
  });
  const m = new Mesh(new CircleGeometry(r, 48), new MeshStandardMaterial({ map: t, roughness: 1, transparent: true }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  return m;
}
function makePlant() {
  const g = new Group();
  const pot = new Mesh(new CylinderGeometry(0.2, 0.15, 0.34, 20), mat(C.pot));
  pot.position.y = 0.17;
  g.add(pot);
  const leaf = mat(C.leaf);
  for (let i = 0; i < 7; i++) {
    const l = new Mesh(new SphereGeometry(0.16, 12, 8), leaf);
    const a = i * 0.9;
    l.scale.set(0.6, 1.6, 0.35);
    l.position.set(Math.cos(a) * 0.12, 0.55 + (i % 3) * 0.12, Math.sin(a) * 0.12);
    l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5);
    g.add(l);
  }
  g.add(blobShadow(0.7, 0.7));
  return g;
}
function makeLamp() {
  const g = new Group();
  const cord = new Mesh(new CylinderGeometry(0.008, 0.008, 0.6, 6), mat(0xffffff));
  cord.position.y = WALL_H - 0.15;
  cord.scale.y = 0.5;
  const shade = new Mesh(new ConeGeometry(0.2, 0.18, 24, 1, true), new MeshStandardMaterial({ color: 0xf3d98b, roughness: 0.8, side: DoubleSide }));
  shade.position.y = WALL_H - 0.36;
  const bulb = new Mesh(new SphereGeometry(0.06, 12, 8), new MeshBasicMaterial({ color: 0xfff4d6 }));
  bulb.position.y = WALL_H - 0.44;
  g.add(cord, shade, bulb);
  return g;
}
function makeShelf(n) {
  const g = new Group();
  const w = 0.42 * n + 0.1;
  [1.05, 1.55].forEach((y) => g.add(box(w, 0.04, 0.26, mat(C.wood), 0, y, 0.13)));
  [-1, 1].forEach((s) => [1.05, 1.55].forEach((y) => g.add(box(0.03, 0.14, 0.18, mat(C.woodDark), s * (w / 2 - 0.1), y - 0.09, 0.09))));
  return g;
}
function makePoster() {
  const t = canvasTex(256, 340, (ctx) => {
    roundRect(ctx, 0, 0, 256, 340, 8, '#ffffff');
    roundRect(ctx, 16, 16, 224, 308, 4, '#fbe7ef');
    ctx.fillStyle = '#ec5a6f';
    ctx.beginPath(); ctx.moveTo(128, 250); ctx.bezierCurveTo(60, 200, 66, 110, 128, 110); ctx.bezierCurveTo(190, 110, 196, 200, 128, 250); ctx.fill();
    ctx.fillStyle = '#7cc48a';
    [[-26, 0], [0, -10], [26, 0]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.ellipse(128 + dx, 104 + dy, 18, 9, dx / 40, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#ffe9a8';
    [[110, 150], [146, 160], [124, 190], [150, 205], [106, 205]].forEach(([x, y]) => { ctx.beginPath(); ctx.ellipse(x, y, 4, 6, 0, 0, 7); ctx.fill(); });
  });
  const m = new Mesh(new PlaneGeometry(0.6, 0.8), new MeshBasicMaterial({ map: t }));
  m.position.set(0, 1.6, 0.012);
  const g = new Group();
  g.add(m);
  return g;
}

// ---------- Your things: little acrylic-stand style cut-outs that always face you ----------
function makeStandee(item) {
  const g = new Group();
  const isPet = item.kind === 'pet';
  const size = item.kind === 'gift' ? 0.42 : isPet ? 0.6 : 0.62;
  const tex = new CanvasTexture(item.canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const card = new Group();
  const pic = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: DoubleSide }));
  pic.position.y = size / 2 + 0.03;
  card.add(pic);
  // An invisible box that is easier to tap than the picture's outline
  const hit = new Mesh(new BoxGeometry(size * 0.8, size, 0.1), new MeshBasicMaterial({ visible: false }));
  hit.position.y = size / 2 + 0.03;
  hit.userData.pick = { type: 'item', key: item.key };
  card.add(hit);
  g.add(card);
  const base = new Mesh(new CylinderGeometry(size * 0.32, size * 0.34, 0.03, 28), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.85 }));
  base.position.y = 0.015;
  g.add(base, blobShadow(size * 0.9, size * 0.6));
  g.userData = { key: item.key, card, base, hit, isPet, phase: Math.random() * 6 };
  return g;
}

// ---------- Phone tilt → camera rotation (same maths as three.js's old DeviceOrientationControls) ----------
const zee = new Vector3(0, 0, 1);
const tiltEuler = new Euler();
const q0 = new Quaternion();
const q1 = new Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
function deviceQuat(q, alpha, beta, gamma, orient) {
  tiltEuler.set(beta, alpha, -gamma, 'YXZ');
  q.setFromEuler(tiltEuler);
  q.multiply(q1);
  q.multiply(q0.setFromAxisAngle(zee, -orient));
  return q;
}

export function mount(stage, opts) {
  const { items, layout, size = 5, doors = [], reduceMotion = false, onLayout, onPick, onMode } = opts;
  const h = size / 2;
  const items3d = new Map();
  let mode = 'walk';

  const scene = new Scene();
  scene.background = new Color(0xfbf7f8);
  const camera = new PerspectiveCamera(70, 1, 0.05, 60);
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const canvas = renderer.domElement;
  canvas.className = 'room-canvas';
  canvas.setAttribute('aria-label', 'Your room in 3D. Drag to look around, tap the floor to walk.');
  canvas.setAttribute('role', 'img');

  // Light: soft and warm, no real-time shadows (blob shadows are painted under things instead)
  scene.add(new HemisphereLight(0xffffff, 0xf6e4ea, 2.1));
  const sun = new DirectionalLight(0xfff1e4, 1.3);
  sun.position.set(-2, 5, 3);
  scene.add(sun);
  const warm = new PointLight(0xffe2b8, 1.6, 6, 1.6);
  warm.position.set(0, WALL_H - 0.9, 0);
  scene.add(warm);

  // ---------- The room shell ----------
  const shell = new Group();
  scene.add(shell);
  const floorTex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = C.floor; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = C.plank;
    for (let y = 0; y < 256; y += 64) ctx.fillRect(0, y, 256, 3);
    [[60, 0], [190, 64], [100, 128], [30, 192]].forEach(([x, y]) => ctx.fillRect(x, y, 3, 64));
  });
  floorTex.wrapS = floorTex.wrapT = RepeatWrapping;
  floorTex.repeat.set(size / 1.2, size / 1.2);
  const floor = new Mesh(new PlaneGeometry(size, size), new MeshStandardMaterial({ map: floorTex, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.userData.pick = { type: 'floor' };
  shell.add(floor);

  const walls = {};
  for (const w of ['back', 'front', 'left', 'right']) {
    const g = new Group();
    const wall = new Mesh(new PlaneGeometry(size, WALL_H), mat(C.wall, 1));
    wall.position.y = WALL_H / 2;
    const skirting = box(size, 0.1, 0.03, mat(C.wallTrim), 0, 0.05, 0.015);
    g.add(wall, skirting);
    onWall(g, w, 0, h);
    shell.add(g);
    walls[w] = g;
  }
  const ceiling = new Mesh(new PlaneGeometry(size, size), mat(C.ceiling, 1));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_H;
  shell.add(ceiling);
  const lamp = makeLamp();
  shell.add(lamp);
  shell.add(makeRug(Math.min(1.3, h * 0.55)));

  // ---------- Furniture, placed from the corners so it works at any room size ----------
  const blockers = [];
  const solid = (obj) => { obj.updateMatrixWorld(true); blockers.push(new Box3().setFromObject(obj)); return obj; };
  const tagged = (obj, pick) => { obj.traverse((o) => { if (o.isMesh) o.userData.pick = pick; }); return obj; };

  shell.add(solid(onWall(makeBed(), 'back', -h + 0.8, h)));
  const wallStuff = { back: [walls.back], front: [walls.front], left: [walls.left], right: [walls.right] };
  const flat = (obj, wall) => { wallStuff[wall].push(obj); return obj; };
  shell.add(flat(onWall(makeWindow(1.0, 0.95), 'back', -h + 2.05, h), 'back'));
  const shelfN = 3;
  const shelf = onWall(makeShelf(shelfN), 'left', h - 0.95 - (shelfN * 0.42) / 2, h);
  shell.add(shelf);
  shell.add(solid(tagged(onWall(makeTV(), 'right', -h + 1.25, h), { type: 'spot', id: 'games' })));
  const giftStack = tagged(makeGiftStack(), { type: 'spot', id: 'shop' });
  giftStack.position.set(h - 0.6, 0, h - 0.6);
  giftStack.rotation.y = -Math.PI * 0.75;
  shell.add(solid(giftStack));
  const plant = makePlant();
  plant.position.set(-h + 0.4, 0, h - 0.4);
  shell.add(solid(plant));
  const table = makeTable();
  table.position.set(0, 0, 0.1);
  shell.add(table);
  blockers.push(new Box3(new Vector3(-0.45, 0, -0.35), new Vector3(0.45, 0.5, 0.55)));
  const poster = flat(onWall(makePoster(), 'front', -0.2, h), 'front');
  shell.add(poster);

  // Doors to the spaces you can add later. Each goes on its own wall.
  const doorSpots = { living: ['left', -h + 0.9], kitchen: ['right', h - 2.15], balcony: ['back', h - 0.9] };
  for (const d of doors) {
    const [wall, along] = doorSpots[d.id] || ['front', 0.9];
    const door = flat(tagged(onWall(makeDoor(d.label, d.id === 'balcony'), wall, along, h), { type: 'door', id: d.id }), wall);
    shell.add(door);
  }

  // Things hidden in the dollhouse view so you can see in
  // Things hidden in the dollhouse view so you can see in. Walls (and what hangs on them) hide when the
  // camera is on their side of the room, so you can turn the room all the way round.
  const dollhouseHide = [ceiling, lamp];
  const OUT = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };
  function cutaway() {
    for (const [wall, list] of Object.entries(wallStuff)) {
      const [ox, oz] = OUT[wall];
      const hide = mode === 'arrange' && camera.position.x * ox + camera.position.z * oz > h * 0.9;
      list.forEach((o) => { o.visible = !hide; });
    }
  }

  // Shelf slots: 2 planks × shelfN spots, in world space
  const shelfSlots = [];
  shelf.updateMatrixWorld(true);
  [1.07, 1.57].forEach((y) => {
    for (let i = 0; i < shelfN; i++) {
      const local = new Vector3((i - (shelfN - 1) / 2) * 0.42, y, 0.15);
      shelfSlots.push(shelf.localToWorld(local));
    }
  });

  // ---------- Studio bunny who lives here ----------
  const pal = makeBunny();
  const bunny = pal.bunny;
  bunny.scale.setScalar(0.3);
  bunny.position.set(-0.7, 0, -0.9);
  tagged(bunny, { type: 'bunny' });
  scene.add(bunny);
  const bun = { target: null, hop: 0, next: 3000, from: new Vector3(), to: new Vector3(), hopStart: -1, wave: -1 };

  // ---------- Your things ----------
  const clampX = (v) => MathUtils.clamp(v, -h + 0.3, h - 0.3);
  const insideBlocker = (x, z, pad) => blockers.some((b) => x > b.min.x - pad && x < b.max.x + pad && z > b.min.z - pad && z < b.max.z + pad);
  function freeFloorSpot(i) {
    // Walk a ring around the middle until a free spot turns up
    for (let k = i; k < i + 60; k++) {
      const a = k * 2.399;
      const r = 0.9 + (k % 5) * 0.32;
      const x = clampX(Math.cos(a) * r);
      const z = clampX(Math.sin(a) * r);
      if (!insideBlocker(x, z, 0.3) && ![...items3d.values()].some((g) => g.position.distanceTo(new Vector3(x, g.position.y, z)) < 0.5)) return { x, z };
    }
    return { x: 0.6, z: 1 };
  }
  function placeAt(g, spot) {
    if (spot.s != null && shelfSlots[spot.s]) {
      g.position.copy(shelfSlots[spot.s]);
      g.scale.setScalar(0.8);
      g.userData.base.visible = true;
    } else {
      g.position.set(clampX(spot.x), 0, clampX(spot.z));
      g.scale.setScalar(1);
    }
  }
  function usedShelf() { return new Set(Object.values(layout).filter((s) => s && s.s != null).map((s) => s.s)); }
  function addItem(item, spot) {
    const g = makeStandee(item);
    items3d.set(item.key, g);
    placeAt(g, spot);
    scene.add(g);
  }
  let changed = false;
  items.forEach((item, i) => {
    let spot = layout[item.key];
    if (spot && spot.away) return;
    if (!spot) {
      const used = usedShelf();
      const free = shelfSlots.findIndex((_, n) => !used.has(n));
      spot = item.kind === 'gift' && free >= 0 ? { s: free } : freeFloorSpot(i * 3);
      layout[item.key] = spot;
      changed = true;
    }
    addItem(item, spot);
  });
  if (changed) onLayout?.(layout);

  // ---------- You: position, where you look, walking ----------
  const me = { pos: new Vector3(0.2, 0, h - 0.7), yaw: 0, pitch: -0.2, target: null, walkT: 0 };
  let tilt = null; // { q: Quaternion, yawOffset, ready }
  const camTween = { t: 1, from: null, to: null };

  const marker = new Mesh(new RingGeometry(0.12, 0.17, 32), new MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0.8, depthWrite: false }));
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.01;
  marker.visible = false;
  scene.add(marker);

  function walkTo(x, z) {
    const tx = MathUtils.clamp(x, -h + BODY_R, h - BODY_R);
    const tz = MathUtils.clamp(z, -h + BODY_R, h - BODY_R);
    me.target = new Vector3(tx, 0, tz);
    marker.position.x = tx; marker.position.z = tz;
    marker.visible = true;
    if (reduceMotion) step(10);
  }
  function step(dt) {
    if (!me.target) return;
    const d = me.target.clone().sub(me.pos);
    const dist = d.length();
    if (dist < 0.02) { me.target = null; marker.visible = false; return; }
    const move = Math.min(dist, 1.5 * dt);
    const next = me.pos.clone().addScaledVector(d.normalize(), move);
    if (insideBlocker(next.x, next.z, BODY_R)) { me.target = null; marker.visible = false; return; }
    me.pos.copy(next);
    me.walkT += dt;
  }

  function eyeQuat() {
    if (tilt && tilt.ready) {
      const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), tilt.yawOffset);
      return q.multiply(tilt.q);
    }
    return new Quaternion().setFromEuler(new Euler(me.pitch, me.yaw, 0, 'YXZ'));
  }
  function walkCamera() {
    const bob = me.target && !reduceMotion ? Math.sin(me.walkT * 9) * 0.015 : 0;
    return { pos: new Vector3(me.pos.x, EYE + bob, me.pos.z), quat: eyeQuat() };
  }
  const orbit = { az: 0, el: 0.87, zoom: 1 }; // Arrange camera: turn with a drag, zoom with a pinch
  function dollhouseCamera() {
    const aspect = camera.aspect || 1;
    const fit = Math.max(1, 0.8 / aspect);
    const dist = size * 1.63 * fit * orbit.zoom * (1 + 0.25 * Math.abs(Math.sin(2 * orbit.az)));
    const pos = new Vector3(Math.sin(orbit.az) * Math.cos(orbit.el), Math.sin(orbit.el), Math.cos(orbit.az) * Math.cos(orbit.el)).multiplyScalar(dist);
    const m = new PerspectiveCamera();
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    return { pos, quat: m.quaternion.clone() };
  }
  function setMode(next) {
    if (next === mode) return;
    const from = { pos: camera.position.clone(), quat: camera.quaternion.clone() };
    mode = next;
    dollhouseHide.forEach((o) => { o.visible = mode === 'walk'; });
    camera.fov = mode === 'walk' ? 70 : 45;
    camera.updateProjectionMatrix();
    camTween.from = from;
    camTween.t = reduceMotion ? 1 : 0;
    me.target = null; marker.visible = false;
    select(null);
    onMode?.(mode);
  }

  // ---------- Picking ----------
  const ray = new Raycaster();
  const ndc = new Vector2();
  function hitAt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(scene.children, true);
    for (const hit of hits) {
      let o = hit.object;
      if (!o.visible) continue;
      let hidden = false;
      for (let p = o; p; p = p.parent) if (!p.visible) hidden = true;
      if (hidden) continue;
      while (o && !o.userData.pick) o = o.parent;
      if (o) return { pick: o.userData.pick, point: hit.point };
    }
    return null;
  }
  let selected = null;
  function select(key) {
    if (selected) items3d.get(selected)?.userData.base.material.color.set(0xffffff);
    selected = key;
    if (key) items3d.get(key)?.userData.base.material.color.set(C.accent);
  }
  const floorPlane = new Plane(new Vector3(0, 1, 0), 0);
  function floorPoint(cx, cy) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const p = new Vector3();
    return ray.ray.intersectPlane(floorPlane, p) ? p : null;
  }

  // ---------- Touch and mouse ----------
  const pointers = new Map();
  let gesture = null; // { kind: 'look'|'drag'|'pinch', ... }
  canvas.style.touchAction = 'none';
  const onDown = (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      gesture = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), fov: camera.fov, zoom: orbit.zoom };
      return;
    }
    gesture = { kind: 'tap', moved: 0 };
    if (mode === 'arrange') {
      const hit = hitAt(e.clientX, e.clientY);
      if (hit && hit.pick.type === 'item') gesture = { kind: 'drag', key: hit.pick.key, moved: 0 };
    }
  };
  const onMove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x; const dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (!gesture) return;
    if (gesture.kind === 'pinch' && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (mode === 'walk') { camera.fov = MathUtils.clamp(gesture.fov * (gesture.d / d), 40, 85); camera.updateProjectionMatrix(); }
      else orbit.zoom = MathUtils.clamp(gesture.zoom * (gesture.d / d), 0.55, 1.4);
      return;
    }
    gesture.moved += Math.abs(dx) + Math.abs(dy);
    if (gesture.kind === 'drag') {
      const fp = floorPoint(e.clientX, e.clientY);
      const g = items3d.get(gesture.key);
      if (fp && g && gesture.moved > 4) {
        g.position.set(clampX(fp.x), 0, clampX(fp.z));
        g.scale.setScalar(1);
        layout[gesture.key] = { x: +g.position.x.toFixed(2), z: +g.position.z.toFixed(2) };
        select(gesture.key);
      }
      return;
    }
    if (gesture.moved > 8 && mode === 'arrange') {
      gesture.kind = 'orbit';
      orbit.az -= dx * 0.008;
      orbit.el = MathUtils.clamp(orbit.el + dy * 0.006, 0.4, 1.45);
      return;
    }
    if (gesture.moved > 8 && mode === 'walk') {
      gesture.kind = 'look';
      const k = 0.0055 * (camera.fov / 70);
      if (tilt && tilt.ready) tilt.yawOffset += dx * k;
      else {
        me.yaw += dx * k;
        me.pitch = MathUtils.clamp(me.pitch + dy * k, -1.2, 1.2);
      }
    }
  };
  const onUp = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!p || !gesture) return;
    if (gesture.kind === 'pinch') { if (!pointers.size) gesture = null; return; }
    const g = gesture;
    gesture = null;
    if (g.kind === 'drag') {
      if (g.moved > 4) { onLayout?.(layout); onPick?.({ type: 'item', key: g.key, moved: true }); } else { select(g.key); onPick?.({ type: 'item', key: g.key }); }
      return;
    }
    if (g.kind !== 'tap' || g.moved > 8) return;
    const hit = hitAt(e.clientX, e.clientY);
    if (mode === 'arrange') { select(null); onPick?.(null); return; }
    if (!hit) return;
    const { pick, point } = hit;
    if (pick.type === 'floor') { walkTo(point.x, point.z); onPick?.(null); return; }
    if (pick.type === 'bunny') { bun.hopStart = performance.now(); bun.wave = performance.now(); }
    if (pick.type === 'item') select(pick.key);
    onPick?.(pick);
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  const onWheel = (e) => {
    e.preventDefault();
    if (mode !== 'walk') { orbit.zoom = MathUtils.clamp(orbit.zoom + e.deltaY * 0.001, 0.55, 1.4); return; }
    camera.fov = MathUtils.clamp(camera.fov + e.deltaY * 0.03, 40, 85);
    camera.updateProjectionMatrix();
  };
  canvas.addEventListener('wheel', onWheel, { passive: false });

  // Keyboard: arrows or WASD to walk and turn (desktop)
  const keys = new Set();
  const onKey = (e) => {
    if (e.target.closest?.('input, textarea')) return;
    const k = e.key.toLowerCase();
    if (!['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) return;
    if (e.type === 'keydown') { keys.add(k); e.preventDefault(); } else keys.delete(k);
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  function keyWalk(dt) {
    if (!keys.size || mode !== 'walk') return;
    const turn = (keys.has('arrowleft') || keys.has('a') ? 1 : 0) - (keys.has('arrowright') || keys.has('d') ? 1 : 0);
    const fwd = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0);
    if (tilt && tilt.ready) tilt.yawOffset += turn * dt * 1.8; else me.yaw += turn * dt * 1.8;
    if (fwd) {
      const dir = new Vector3(0, 0, -1).applyQuaternion(eyeQuat());
      dir.y = 0; dir.normalize();
      const next = me.pos.clone().addScaledVector(dir, fwd * dt * 1.5);
      next.x = MathUtils.clamp(next.x, -h + BODY_R, h - BODY_R);
      next.z = MathUtils.clamp(next.z, -h + BODY_R, h - BODY_R);
      if (!insideBlocker(next.x, next.z, BODY_R)) { me.pos.copy(next); me.walkT += dt; }
      me.target = null; marker.visible = false;
    }
  }

  // ---------- Tilt to look (phones). iOS asks for permission, which has to come from a tap. ----------
  const orient = () => (screen.orientation?.angle ?? window.orientation ?? 0) * (Math.PI / 180);
  const onOrient = (e) => {
    if (!tilt || e.alpha == null) return;
    deviceQuat(tilt.q, MathUtils.degToRad(e.alpha), MathUtils.degToRad(e.beta), MathUtils.degToRad(e.gamma), orient());
    if (!tilt.ready) {
      // Keep looking the same way you were when tilt was turned on
      const yawNow = new Euler().setFromQuaternion(tilt.q, 'YXZ').y;
      tilt.yawOffset = me.yaw - yawNow;
      tilt.ready = true;
    }
  };
  async function enableTilt() {
    try {
      const DOE = window.DeviceOrientationEvent;
      if (!DOE) return false;
      if (typeof DOE.requestPermission === 'function' && (await DOE.requestPermission()) !== 'granted') return false;
      tilt = { q: new Quaternion(), yawOffset: 0, ready: false };
      window.addEventListener('deviceorientation', onOrient);
      return true;
    } catch { return false; }
  }
  function disableTilt() {
    if (tilt && tilt.ready) {
      const e = new Euler().setFromQuaternion(eyeQuat(), 'YXZ');
      me.yaw = e.y; me.pitch = MathUtils.clamp(e.x, -1.2, 1.2);
    }
    tilt = null;
    window.removeEventListener('deviceorientation', onOrient);
  }

  // ---------- Frame loop ----------
  const resize = () => {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  let last = performance.now();
  const tmpQ = new Quaternion();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    step(dt);
    keyWalk(dt);

    // Camera
    const goal = mode === 'walk' ? walkCamera() : dollhouseCamera();
    if (camTween.t < 1) {
      camTween.t = Math.min(1, camTween.t + dt / 0.7);
      const e = 1 - Math.pow(1 - camTween.t, 3);
      camera.position.lerpVectors(camTween.from.pos, goal.pos, e);
      tmpQ.slerpQuaternions(camTween.from.quat, goal.quat, e);
      camera.quaternion.copy(tmpQ);
    } else {
      camera.position.copy(goal.pos);
      camera.quaternion.copy(goal.quat);
    }

    // Things turn to face you, pets bob a little
    for (const g of items3d.values()) {
      const u = g.userData;
      u.card.rotation.y = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z);
      if (u.isPet && !reduceMotion) u.card.position.y = Math.abs(Math.sin(t * 2.2 + u.phase)) * 0.05;
    }
    scene.traverse((o) => { if (o.name === 'face-player') o.parent && (o.rotation.y = Math.atan2(camera.position.x - o.parent.position.x, camera.position.z - o.parent.position.z) - o.parent.rotation.y); });

    // The bunny: hops over to keep you company, then looks up at you
    const toMe = new Vector3(me.pos.x - bunny.position.x, 0, me.pos.z - bunny.position.z);
    const far = toMe.length();
    if (!reduceMotion && mode === 'walk' && bun.hopStart < 0 && now > bun.next && far > 1.6) {
      const goalPos = bunny.position.clone().addScaledVector(toMe.normalize(), Math.min(0.45, far - 1.1));
      if (!insideBlocker(goalPos.x, goalPos.z, 0.2)) {
        bun.from.copy(bunny.position); bun.to.copy(goalPos);
        bun.hopStart = now; bun.moving = true;
      }
      bun.next = now + 450;
    }
    const face = Math.atan2(me.pos.x - bunny.position.x, me.pos.z - bunny.position.z);
    bunny.rotation.y += (Math.atan2(Math.sin(face - bunny.rotation.y), Math.cos(face - bunny.rotation.y))) * 0.1;
    if (bun.hopStart >= 0) {
      const p = (now - bun.hopStart) / 420;
      if (p >= 1) { bun.hopStart = -1; bunny.position.y = 0; if (bun.moving) bunny.position.copy(bun.to); bun.moving = false; bun.next = now + 250 + Math.random() * 500; }
      else {
        bunny.position.y = Math.sin(p * Math.PI) * 0.14;
        if (bun.moving) { bunny.position.x = MathUtils.lerp(bun.from.x, bun.to.x, p); bunny.position.z = MathUtils.lerp(bun.from.z, bun.to.z, p); }
      }
    }
    if (!reduceMotion) pal.body.position.y = Math.sin(t * 2) * 0.025;
    const wave = bun.wave >= 0 ? (now - bun.wave) / 900 : 1;
    pal.ears[0].rotation.z = 0.28 + (wave < 1 ? Math.sin(wave * Math.PI * 4) * 0.25 : 0);
    pal.head.rotation.x = MathUtils.lerp(pal.head.rotation.x, mode === 'walk' ? -0.25 : 0, 0.05);

    cutaway();
    if (marker.visible) marker.material.opacity = 0.5 + Math.sin(t * 6) * 0.3;
    renderer.render(scene, camera);
  };

  let visible = true;
  const sync = () => renderer.setAnimationLoop(visible && !document.hidden ? tick : null);
  document.addEventListener('visibilitychange', sync);
  camera.position.copy(walkCamera().pos);
  camera.quaternion.copy(walkCamera().quat);
  stage.appendChild(canvas);
  tick(performance.now());
  sync();

  return {
    get mode() { return mode; },
    setMode,
    enableTilt,
    disableTilt,
    get tilting() { return !!tilt; },
    select,
    // Put an item from your box back into the room, near where you are looking
    place(item) {
      const spot = mode === 'arrange' ? freeFloorSpot(Math.floor(Math.random() * 20)) : (() => {
        const dir = new Vector3(0, 0, -1).applyQuaternion(camera.quaternion); dir.y = 0; dir.normalize();
        const p = me.pos.clone().addScaledVector(dir, 1.1);
        return insideBlocker(p.x, p.z, 0.2) ? freeFloorSpot(3) : { x: +clampX(p.x).toFixed(2), z: +clampX(p.z).toFixed(2) };
      })();
      layout[item.key] = spot;
      addItem(item, spot);
      select(item.key);
      onLayout?.(layout);
    },
    putAway(key) {
      const g = items3d.get(key);
      if (!g) return;
      scene.remove(g);
      items3d.delete(key);
      if (selected === key) selected = null;
      layout[key] = { away: true };
      onLayout?.(layout);
    },
    toShelf(key) {
      const used = usedShelf();
      const free = shelfSlots.findIndex((_, n) => !used.has(n));
      const g = items3d.get(key);
      if (free < 0 || !g) return false;
      layout[key] = { s: free };
      placeAt(g, layout[key]);
      onLayout?.(layout);
      return true;
    },
    destroy() {
      visible = false;
      renderer.setAnimationLoop(null);
      ro.disconnect();
      disableTilt();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      renderer.dispose();
      canvas.remove();
    },
  };
}
