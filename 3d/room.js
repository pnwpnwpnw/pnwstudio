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
  BoxGeometry, PlaneGeometry, CylinderGeometry, SphereGeometry, RingGeometry,
  MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, PointLight, CanvasTexture, RepeatWrapping,
  SRGBColorSpace, DoubleSide, MathUtils, PCFShadowMap, AdditiveBlending,
} from 'three';
import { makeBunny } from './hero-bunny.js';

const EYE = 1.3;
const WALL_H = 2.7;
const BODY_R = 0.28; // how close you can get to walls and furniture
const C = {
  wall: 0xfcf3f5, wallTrim: 0xeadde3, floor: '#e8cfb4', plank: '#dcbf9f', ceiling: 0xfbf7f8,
  wood: 0xd9b99b, woodDark: 0xc29d7c, door: 0xe9d4c2, tv: 0x2d2840, accent: 0xc2386f,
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

// ---------- Shading painted into textures (cheap "ambient occlusion") ----------
// Corners and the line where walls meet the floor get a soft darker band, like light that can't quite reach.
// It costs nothing per frame, so even the low-power mode keeps it.
function aoTex(edge, bottom, top) {
  return canvasTex(256, 256, (ctx, w, hgt) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, hgt);
    const band = (x0, y0, x1, y1, a) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(150,100,120,${a})`);
      g.addColorStop(1, 'rgba(150,100,120,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, hgt);
    };
    if (bottom) band(0, hgt, 0, hgt * (1 - bottom[0]), bottom[1]);
    if (top) band(0, 0, 0, hgt * top[0], top[1]);
    if (edge) { band(0, 0, w * edge[0], 0, edge[1]); band(w, 0, w * (1 - edge[0]), 0, edge[1]); }
  });
}
// A see-through square laid on the floor that darkens towards the walls
function floorAO(size) {
  const t = canvasTex(256, 256, (ctx, w) => {
    const sides = [[0, 0, 0, 1], [0, w, 0, -1], [0, 0, 1, 0], [w, 0, -1, 0]];
    for (const [x0, y0, dx, dy] of sides) {
      const g = ctx.createLinearGradient(x0, y0, x0 + dx * w * 0.16, y0 + dy * w * 0.16);
      g.addColorStop(0, 'rgba(90,60,60,0.30)');
      g.addColorStop(0.45, 'rgba(90,60,60,0.10)');
      g.addColorStop(1, 'rgba(90,60,60,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
    }
  });
  const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.receiveShadow = false;
  return m;
}
// The warm patch of sunshine that falls on the floor in front of the balcony glass
function sunPatch(w, d) {
  const t = canvasTex(128, 256, (ctx, cw, ch) => {
    const g = ctx.createLinearGradient(0, 0, 0, ch);
    g.addColorStop(0, 'rgba(255,206,176,0.6)');
    g.addColorStop(1, 'rgba(255,206,176,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(cw - 10, 0); ctx.lineTo(cw, ch); ctx.lineTo(20, ch); ctx.closePath(); ctx.fill();
    // Soften the sides (ctx.filter blur isn't on every phone browser)
    const side = ctx.createLinearGradient(0, 0, cw, 0);
    side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(0.22, '#000'); side.addColorStop(0.78, '#000'); side.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = side; ctx.fillRect(0, 0, cw, ch);
  });
  const m = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0.55 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.003;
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

// ---------- Your things: little acrylic-stand style cut-outs that always face you ----------
function makeStandee(item) {
  const g = new Group();
  const isPet = item.kind === 'pet';
  const size = (item.kind === 'gift' ? 0.42 : isPet ? 0.6 : 0.62) * (item.size || 1);
  const tex = new CanvasTexture(item.canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const card = new Group();
  const pic = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: DoubleSide }));
  pic.position.y = size / 2 + 0.03;
  card.add(pic);
  // The cut-out casts a shadow in its own shape (alphaTest keeps the see-through parts out of it)
  // An invisible box that is easier to tap than the picture's outline
  const hit = new Mesh(new BoxGeometry(size * 0.8, size, 0.1), new MeshBasicMaterial({ visible: false }));
  hit.position.y = size / 2 + 0.03;
  hit.userData.pick = { type: 'item', key: item.key };
  card.add(hit);
  g.add(card);
  const base = new Mesh(new CylinderGeometry(size * 0.32, size * 0.34, 0.03, 28), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.85 }));
  base.position.y = 0.015;
  g.add(base, blobShadow(size * 0.9, size * 0.6));
  g.userData = { key: item.key, card, base, hit, pic, isPet, phase: Math.random() * 6 };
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
  // Soft real-time shadows on most phones. Weak devices (low memory, few cores, data saver) skip them and
  // keep the painted shading; any device that runs slowly in the first few seconds drops them too.
  const conn = navigator.connection;
  let shadows = opts.quality !== 'low' && !(navigator.deviceMemory < 4 || navigator.hardwareConcurrency < 4 || conn?.saveData);
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'room-canvas';
  canvas.setAttribute('aria-label', 'Your room in 3D. Drag to look around, tap the floor to walk.');
  canvas.setAttribute('role', 'img');

  // Light: afternoon sun coming in through the balcony glass (back wall, right), a soft sky fill from
  // above that fades to a warm bounce from the floor, and a small warm ceiling glow. The sun casts soft
  // shadows; blob shadows stay painted under things as contact shadows.
  scene.add(new HemisphereLight(0xfffafc, 0xf0d8cc, 2.0));
  const sun = new DirectionalLight(0xffe9d2, 2.0);
  sun.position.set(1.4, 6, -h - 1.6);
  sun.target.position.set(0, 0, 0.6);
  scene.add(sun, sun.target);
  sun.castShadow = shadows;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.blurSamples = 12;
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -h - 1, right: h + 1, top: h + 1, bottom: -h - 1, near: 0.5, far: 14 });
  // A soft fill from behind you so the window wall and the faces of things don't go grey
  const fill = new DirectionalLight(0xfff0f4, 0.7);
  fill.position.set(-1, 2.5, h + 2);
  scene.add(fill);
  const warm = new PointLight(0xffd8b0, 1.2, 6, 1.6);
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
  floor.receiveShadow = true;
  shell.add(floor, floorAO(size));
  const patch = sunPatch(1.25, 2.3);
  patch.position.set(h - 0.8, 0.003, -h + 1.15);
  shell.add(patch);
  const wallAO = aoTex([0.12, 0.2], [0.16, 0.26], [0.08, 0.16]);

  const walls = {};
  for (const w of ['back', 'front', 'left', 'right']) {
    const g = new Group();
    const wall = new Mesh(new PlaneGeometry(size, WALL_H), new MeshStandardMaterial({ color: C.wall, map: wallAO, roughness: 1, metalness: 0 }));
    wall.position.y = WALL_H / 2;
    wall.receiveShadow = true;
    const skirting = box(size, 0.1, 0.03, mat(C.wallTrim), 0, 0.05, 0.015);
    g.add(wall, skirting);
    onWall(g, w, 0, h);
    shell.add(g);
    walls[w] = g;
  }
  const ceilAO = aoTex([0.1, 0.16], [0.1, 0.16], [0.1, 0.16]);
  const ceiling = new Mesh(new PlaneGeometry(size, size), new MeshStandardMaterial({ color: C.ceiling, map: ceilAO, roughness: 1, metalness: 0 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = WALL_H;
  shell.add(ceiling);

  // ---------- A new room starts empty: just the TV (Mini games) and the doors. Everything else is yours. ----------
  const blockers = [];
  const solid = (obj) => { obj.updateMatrixWorld(true); blockers.push(new Box3().setFromObject(obj)); return obj; };
  const tagged = (obj, pick) => { obj.traverse((o) => { if (o.isMesh) o.userData.pick = pick; }); return obj; };
  const wallStuff = { back: [walls.back], front: [walls.front], left: [walls.left], right: [walls.right] };
  const flat = (obj, wall) => { wallStuff[wall].push(obj); return obj; };
  shell.add(solid(tagged(onWall(makeTV(), 'right', -h + 1.25, h), { type: 'spot', id: 'games' })));

  // Doors to the spaces you can add later. Each goes on its own wall.
  const doorSpots = { living: ['left', -h + 0.9], kitchen: ['right', h - 2.15], balcony: ['back', h - 0.9] };
  for (const d of doors) {
    const [wall, along] = doorSpots[d.id] || ['front', 0.9];
    const door = flat(tagged(onWall(makeDoor(d.label, d.id === 'balcony'), wall, along, h), { type: 'door', id: d.id }), wall);
    shell.add(door);
  }

  // Things hidden in the dollhouse view so you can see in. Walls (and what hangs on them) hide when the
  // camera is on their side of the room, so you can turn the room all the way round.
  const dollhouseHide = [ceiling];
  const OUT = { back: [0, -1], front: [0, 1], left: [-1, 0], right: [1, 0] };
  function cutaway() {
    for (const [wall, list] of Object.entries(wallStuff)) {
      const [ox, oz] = OUT[wall];
      const hide = mode === 'arrange' && camera.position.x * ox + camera.position.z * oz > h * 0.9;
      list.forEach((o) => { o.visible = !hide; });
    }
  }


  // Solid furniture casts and catches shadows. Walls, doors, the ceiling and see-through things don't
  // cast, so the sun can reach in through the balcony glass.
  const castFrom = (root) => root.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.material.depthWrite === false || o.userData.pick?.type === 'door') return;
    o.castShadow = true; o.receiveShadow = true;
  });
  for (const o of shell.children) if (o !== floor && o !== ceiling && !Object.values(walls).includes(o)) castFrom(o);

  // ---------- Burrow bunny who lives here ----------
  const pal = makeBunny();
  const bunny = pal.bunny;
  bunny.scale.setScalar(0.3);
  bunny.position.set(-0.7, 0, -0.9);
  tagged(bunny, { type: 'bunny' });
  castFrom(bunny);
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
    g.position.set(clampX(spot.x), 0, clampX(spot.z));
  }
  function addItem(item, spot) {
    const g = makeStandee(item);
    g.userData.pic.castShadow = true;
    items3d.set(item.key, g);
    placeAt(g, spot);
    scene.add(g);
  }
  let changed = false;
  items.forEach((item, i) => {
    let spot = layout[item.key];
    if (spot && spot.away) return;
    if (!spot || spot.x == null) {
      // New things (and things that sat on the old wall shelf) get a free spot on the floor
      spot = freeFloorSpot(i * 3);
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
    const bob = (me.target || gesture?.walking) && !reduceMotion ? Math.sin(me.walkT * 9) * 0.015 : 0;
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
    gesture = { kind: 'tap', moved: 0, at: performance.now() };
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
    if (gesture.walking) return;
    if (gesture.kind === 'drag') {
      const fp = floorPoint(e.clientX, e.clientY);
      const g = items3d.get(gesture.key);
      if (fp && g && gesture.moved > 4) {
        g.position.set(clampX(fp.x), 0, clampX(fp.z));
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
    if (g.walking || g.kind !== 'tap' || g.moved > 8) return;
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
  // While looking by tilting: touch and hold the screen to walk forward, let go to stop
  function holdWalk(dt, now) {
    const g = gesture;
    if (!g || g.kind !== 'tap' || mode !== 'walk' || !(tilt && tilt.ready) || pointers.size !== 1) return;
    if (!g.walking && (now - g.at < 280 || g.moved > 12)) return;
    g.walking = true;
    const dir = new Vector3(0, 0, -1).applyQuaternion(eyeQuat());
    dir.y = 0;
    if (dir.lengthSq() < 0.01) return;
    dir.normalize();
    const next = me.pos.clone().addScaledVector(dir, dt * 1.3);
    next.x = MathUtils.clamp(next.x, -h + BODY_R, h - BODY_R);
    next.z = MathUtils.clamp(next.z, -h + BODY_R, h - BODY_R);
    if (!insideBlocker(next.x, next.z, BODY_R)) { me.pos.copy(next); me.walkT += dt; }
    me.target = null; marker.visible = false;
  }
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
  const perf = { frames: 0, slow: 0, start: 0 };
  const tick = (now) => {
    const raw = now - last;
    const dt = Math.min(0.05, raw / 1000);
    last = now;
    // Watch the first few seconds: if most frames take longer than ~30 ms, turn the shadows off
    if (shadows && perf.frames < 150 && raw > 0 && raw < 500) {
      perf.frames++;
      if (raw > 33) perf.slow++;
      if (perf.frames === 150 && perf.slow > 90) {
        shadows = false;
        sun.castShadow = false;
        renderer.shadowMap.enabled = false;
        scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
      }
    }
    const t = now / 1000;
    step(dt);
    keyWalk(dt);
    holdWalk(dt, now);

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
