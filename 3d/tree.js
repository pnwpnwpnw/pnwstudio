// 3D Christmas tree for the tree fortune game (#/play/xmastree). Source file: edit this, then rebuild the
// bundle the site loads:
//   npx esbuild 3d/tree.js --bundle --minify --format=esm --outfile=3d/tree.min.js
// (run `npm i three@0.187.0 esbuild` once first). games/xmastree.js decides whether to load it at all and
// keeps the flat drawing for phones that cannot run it.
//
// Units are metres. The tree stands in snow at the origin under a starry night. Ornaments are stored by
// the page as { k, a, h }: kind index, angle around the trunk (radians) and height. Drag turns the tree;
// a tap on a branch calls onTapTree(a, h), a tap on an ornament calls onTapOrn(index).
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, Points, Sprite, Vector2, Vector3, Raycaster, Color, Shape,
  BufferGeometry, Float32BufferAttribute, ConeGeometry, CylinderGeometry, SphereGeometry, CircleGeometry, BoxGeometry,
  LatheGeometry, TubeGeometry, ExtrudeGeometry, CatmullRomCurve3, CapsuleGeometry,
  MeshStandardMaterial, MeshBasicMaterial, PointsMaterial, SpriteMaterial, HemisphereLight, DirectionalLight, PointLight,
  CanvasTexture, SRGBColorSpace, PCFShadowMap, TorusGeometry, PlaneGeometry, DoubleSide, RepeatWrapping, AdditiveBlending, MathUtils, InstancedMesh, InstancedBufferAttribute, Matrix4, Quaternion, Euler,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeBunny } from './hero-bunny.js';

export const H_MIN = 0.5;
export const H_MAX = 2.1;

// The tree's outline: how far the branch tips reach at each height. A fir, widest at the bottom, with
// slightly uneven tiers and a pointed top.
const TREE_BASE = 0.42;
const TREE_TOP = 2.22;
export function radiusAt(h) {
  if (h < TREE_BASE || h > TREE_TOP) return 0;
  const t = (h - TREE_BASE) / (TREE_TOP - TREE_BASE);
  return 0.84 * Math.pow(1 - t, 0.92) * (1 + 0.07 * Math.sin(t * 23));
}

const mat = (color, roughness = 0.8, extra = {}) => new MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
const glowTex = canvasTex(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
});
const dotTex = canvasTex(32, 32, (ctx) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(16, 16, 14, 0, Math.PI * 2); ctx.fill(); });
function glow(color, size, opacity = 1) {
  const s = new Sprite(new SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}
// A fixed "random" so the night sky is the same every time
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// ---------- Ornaments, each built facing +z (outward) ----------
function shapeStar(r, inner = 0.45) {
  const s = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * inner : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  s.closePath();
  return s;
}
function shapeHeart(r) {
  const s = new Shape();
  s.moveTo(0, -r * 0.9);
  s.bezierCurveTo(-r * 1.4, r * 0.1, -r * 0.7, r * 1.2, 0, r * 0.45);
  s.bezierCurveTo(r * 0.7, r * 1.2, r * 1.4, r * 0.1, 0, -r * 0.9);
  return s;
}
const extrude = (shape, depth, m) => {
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.4, bevelSegments: 2 });
  g.center();
  return new Mesh(g, m);
};

function bauble(color) {
  const g = new Group();
  const ball = new Mesh(new SphereGeometry(0.065, 16, 12), mat(color, 0.22, { metalness: 0.15 }));
  ball.position.y = -0.03;
  const cap = new Mesh(new CylinderGeometry(0.016, 0.016, 0.02, 12), mat(0xd9b36a, 0.35, { metalness: 0.6 }));
  cap.position.y = 0.04;
  g.add(ball, cap);
  return g;
}
function bow(color = 0xc2386f, s = 1) {
  const g = new Group();
  const m = mat(color, 0.6);
  [-1, 1].forEach((d) => {
    const loop = new Mesh(new SphereGeometry(0.04, 16, 12), m);
    loop.scale.set(1.2, 0.75, 0.45);
    loop.position.set(d * 0.042, 0, 0);
    loop.rotation.z = d * 0.35;
    const tail = new Mesh(new BoxGeometry(0.022, 0.07, 0.01), m);
    tail.position.set(d * 0.02, -0.05, 0);
    tail.rotation.z = d * 0.35;
    g.add(loop, tail);
  });
  const knot = new Mesh(new SphereGeometry(0.018, 12, 10), mat(0xa82d5e, 0.6));
  knot.position.z = 0.01;
  g.add(knot);
  g.scale.setScalar(s);
  return g;
}
function bell() {
  const pts = [[0, 0.05], [0.012, 0.05], [0.03, 0.035], [0.036, 0.0], [0.045, -0.03], [0.058, -0.045], [0.05, -0.05], [0, -0.05]].map(([x, y]) => new Vector2(x, y));
  const g = new Group();
  const m = mat(0xe8b94a, 0.3, { metalness: 0.45 });
  g.add(new Mesh(new LatheGeometry(pts, 20), m));
  const clap = new Mesh(new SphereGeometry(0.014, 10, 8), mat(0xa87c2a, 0.5));
  clap.position.y = -0.055;
  g.add(clap);
  return g;
}
const stripeTex = canvasTex(64, 8, (ctx) => {
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 64, 8);
  ctx.fillStyle = '#c74a5a'; for (let x = 0; x < 64; x += 16) ctx.fillRect(x, 0, 8, 8);
});
stripeTex.wrapS = RepeatWrapping; stripeTex.repeat.set(5, 1);
function cane() {
  const curve = new CatmullRomCurve3([
    new Vector3(0.012, -0.075, 0), new Vector3(0.012, 0.02, 0), new Vector3(0.0, 0.05, 0), new Vector3(-0.028, 0.045, 0), new Vector3(-0.036, 0.02, 0),
  ]);
  return new Mesh(new TubeGeometry(curve, 24, 0.011, 8, false), mat(0xffffff, 0.35, { map: stripeTex }));
}
function berry() {
  const g = new Group();
  const b = new Mesh(new SphereGeometry(0.05, 12, 9), mat(0xe0406e, 0.45));
  b.scale.set(1, 1.2, 1);
  const pos = b.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < 0) { pos.setX(i, pos.getX(i) * (1 + y * 6)); pos.setZ(i, pos.getZ(i) * (1 + y * 6)); } }
  b.geometry.computeVertexNormals();
  const leaf = new Mesh(new ConeGeometry(0.04, 0.02, 6), mat(0x7fae74, 0.7));
  leaf.position.y = 0.06;
  leaf.rotation.x = Math.PI;
  g.add(b, leaf);
  const seed = mat(0xffe9a8, 0.6);
  [[0, 0.01], [1.3, -0.01], [2.6, 0.015], [3.9, -0.02], [5.2, 0.0], [0.6, -0.03]].forEach(([a, y]) => {
    const s = new Mesh(new SphereGeometry(0.006, 6, 4), seed);
    s.position.set(Math.sin(a) * 0.045 * (1 + y * 4), y, Math.cos(a) * 0.045 * (1 + y * 4));
    g.add(s);
  });
  return g;
}
function snowflake() {
  const g = new Group();
  const m = mat(0xffffff, 0.4, { emissive: 0x8fa6d6, emissiveIntensity: 0.25 });
  for (let i = 0; i < 3; i++) {
    const arm = new Mesh(new BoxGeometry(0.13, 0.012, 0.008), m);
    arm.rotation.z = (i * Math.PI) / 3;
    g.add(arm);
    [-1, 1].forEach((d) => [-1, 1].forEach((e) => {
      const tw = new Mesh(new BoxGeometry(0.03, 0.008, 0.006), m);
      const a = (i * Math.PI) / 3;
      tw.position.set(Math.cos(a) * 0.04 * d, Math.sin(a) * 0.04 * d, 0);
      tw.rotation.z = a + e * 0.8;
      g.add(tw);
    }));
  }
  return g;
}
function gingerBunny() {
  const g = new Group();
  const m = mat(0xc98b55, 0.85);
  const head = new Mesh(new CylinderGeometry(0.055, 0.055, 0.018, 24), m);
  head.rotation.x = Math.PI / 2;
  g.add(head);
  [-1, 1].forEach((d) => {
    const ear = new Mesh(new CapsuleGeometry(0.016, 0.05, 4, 8), m);
    ear.position.set(d * 0.024, 0.075, 0);
    ear.rotation.z = -d * 0.15;
    ear.scale.z = 0.5;
    g.add(ear);
    const eye = new Mesh(new SphereGeometry(0.007, 8, 6), mat(0xffffff, 0.4));
    eye.position.set(d * 0.02, 0.008, 0.011);
    g.add(eye);
  });
  const smile = new Mesh(new BoxGeometry(0.03, 0.005, 0.004), mat(0xffffff, 0.4));
  smile.position.set(0, -0.018, 0.011);
  g.add(smile);
  return g;
}
function wishTag() {
  const g = new Group();
  const card = new Mesh(new BoxGeometry(0.075, 0.1, 0.006), mat(0xfbf3e4, 0.8));
  card.position.y = -0.04;
  const top = new Mesh(new BoxGeometry(0.05, 0.02, 0.0062), mat(0xfbf3e4, 0.8));
  top.position.y = 0.012;
  const hole = new Mesh(new CylinderGeometry(0.008, 0.008, 0.008, 10), mat(0xc2386f, 0.6));
  hole.rotation.x = Math.PI / 2;
  hole.position.y = 0.005;
  const string = new Mesh(new BoxGeometry(0.004, 0.04, 0.004), mat(0xc2386f, 0.6));
  string.position.y = 0.03;
  g.add(card, top, hole, string);
  [-0.018, -0.036, -0.054].forEach((y, i) => {
    const line = new Mesh(new BoxGeometry(i === 2 ? 0.03 : 0.05, 0.004, 0.002), mat(0xd7a3b8, 0.8));
    line.position.set(i === 2 ? -0.01 : 0, y, 0.0035);
    g.add(line);
  });
  g.rotation.z = 0.08;
  return g;
}
const BUILD = {
  wish: wishTag,
  red: () => bauble(0xc74a5a),
  pink: () => bauble(0xf2a3bd),
  gold: () => bauble(0xe8b94a),
  bow: () => bow(),
  bell,
  cane,
  berry,
  snow: snowflake,
  bunny: gingerBunny,
};

// One geometry per ornament kind with its colours baked in, for drawing hundreds of them at once on the
// shared tree (one draw call per kind).
const baked = {};
function bakeKind(id) {
  if (baked[id]) return baked[id];
  const g = BUILD[id]();
  g.updateMatrixWorld(true);
  const parts = [];
  g.traverse((m) => {
    if (!m.isMesh) return;
    let geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
    if (geo.index) geo = geo.toNonIndexed();
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const col = new Float32Array(pos.count * 3);
    const base = m.material.color;
    const red = new Color(0xc74a5a);
    for (let i = 0; i < pos.count; i++) {
      // the candy cane's stripes come from its texture, so paint them in from the uv
      const c = m.material.map && uv && Math.floor(uv.getX(i) * 40) % 2 === 0 ? red : base;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const out = new BufferGeometry();
    out.setAttribute('position', pos);
    out.setAttribute('normal', geo.attributes.normal);
    out.setAttribute('color', new Float32BufferAttribute(col, 3));
    parts.push(out);
  });
  baked[id] = mergeGeometries(parts);
  return baked[id];
}
const bakedMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.05 });

function topperMesh(id) {
  const g = new Group();
  if (id === 'star') {
    const star = extrude(shapeStar(0.16), 0.03, mat(0xffd76a, 0.35, { emissive: 0xffc23a, emissiveIntensity: 1.4 }));
    g.add(star);
    const halo = glow(0xffd27a, 0.95, 0.9);
    halo.position.z = -0.02;
    g.add(halo, glow(0xfff1c4, 0.4, 0.9));
    const light = new PointLight(0xffcf7a, 1.6, 1.6, 1.5);
    g.add(light);
    g.userData.spin = true;
  } else if (id === 'heart') {
    g.add(extrude(shapeHeart(0.12), 0.04, mat(0xe0406e, 0.4, { emissive: 0xe0406e, emissiveIntensity: 0.25 })));
  } else if (id === 'bunny') {
    const pal = makeBunny();
    pal.bunny.scale.setScalar(0.12);
    pal.bunny.position.y = -0.1;
    g.add(pal.bunny);
  } else {
    g.add(bow(0xc2386f, 2.3));
  }
  return g;
}

// ---------- Scene ----------
// shared: the big tree everyone decorates. It is bigger, can be zoomed and panned, and draws the other
// people's decorations with setShared() instead of update().
// A hand-drawn looking pattern for decorations without a drawing (the preview's sample wishes).
const DOODLE_BASES = ['#c8323f', '#f2a9bf', '#e8b94a', '#2f5d45', '#36457a', '#fbf3e4', '#8fc1d9', '#b06ab3'];
const DOODLE_INKS = ['#ffffff', '#fbe7a1', '#2b2b38', '#ffd1df', '#c8323f', '#2f5d45'];
export function doodle(c, x, y, size, seed) {
  const r = rng(Math.floor(seed * 7919) % 2147483646 + 1);
  r(); r();
  const cx = x + size / 2, cy = y + size / 2, R = size / 2 - 1;
  const base = DOODLE_BASES[Math.floor(r() * DOODLE_BASES.length)];
  let ink = DOODLE_INKS[Math.floor(r() * DOODLE_INKS.length)];
  if (ink === base) ink = '#ffffff';
  c.save();
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip();
  c.fillStyle = base; c.fillRect(x, y, size, size);
  c.strokeStyle = ink; c.fillStyle = ink; c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = size * (0.05 + r() * 0.04);
  const k = size / 64;
  const style = Math.floor(r() * 6);
  if (style === 0) { for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x, cy + i * 13 * k); for (let t = 0; t <= 8; t++) c.lineTo(x + t * 8 * k, cy + i * 13 * k + (t % 2 ? -4 : 4) * k); c.stroke(); } }
  else if (style === 1) { for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x + (8 + r() * 48) * k, y + (8 + r() * 48) * k, (2.5 + r() * 3) * k, 0, Math.PI * 2); c.fill(); } }
  else if (style === 2) { c.beginPath(); c.moveTo(cx, cy + 14 * k); c.bezierCurveTo(cx - 22 * k, cy, cx - 12 * k, cy - 16 * k, cx, cy - 6 * k); c.bezierCurveTo(cx + 12 * k, cy - 16 * k, cx + 22 * k, cy, cx, cy + 14 * k); c.fill(); }
  else if (style === 3) { for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; c.beginPath(); c.moveTo(cx - Math.cos(a) * 20 * k, cy - Math.sin(a) * 20 * k); c.lineTo(cx + Math.cos(a) * 20 * k, cy + Math.sin(a) * 20 * k); c.stroke(); } }
  else if (style === 4) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = (i % 2 ? 8 : 19) * k; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); c.fill(); }
  else { for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x, y + (32 + i * 10) * k - 20 * k); c.lineTo(x + size, y + (32 + i * 10) * k + 20 * k); c.stroke(); } }
  // a soft shine, as on a painted glass bauble
  c.fillStyle = 'rgba(255,255,255,0.28)';
  c.beginPath(); c.ellipse(cx - R * 0.35, cy - R * 0.4, R * 0.28, R * 0.16, -0.6, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function mount(host, { kinds, onTapTree, onTapOrn, reduce = false, shared = false, cozy = false, fill = false } = {}) {
  // cozy: Christmas wish's own look (pnw, Dec 14): a warm night (deep indigo sky, moon and stars, cream snow,
  // dark pines, the tree's lights glowing gold) with bunnies hopping round the foot of the tree.
  // fill: the canvas fills its host (a full-screen page) instead of keeping a 600:680 shape.
  const S = shared ? 2.2 : 1;
  const C = cozy
    ? { sky: 0x1e1f38, hemiSky: 0x9a93c8, hemiGround: 0x3a2e2a, key: 0xeae4ff, snow: 0xf4ece0, hill: 0xd8d2e4, pine: 0x2c4a3b, pineSnow: 0xf1ebe2, flake: 0xffffff, mineGlow: 0xffd27a }
    : { sky: 0x18204a, hemiSky: 0x8e9be0, hemiGround: 0x232a44, key: 0xdfe6ff, snow: 0xeef2fb, hill: 0xdfe6f5, pine: 0x22365a, pineSnow: 0xe3e9f6, flake: 0xffffff, mineGlow: 0xffb8d0 };
  const scene = new Scene();
  scene.background = new Color(C.sky);
  const camera = new PerspectiveCamera(34, 600 / 680, 0.1, 80);
  camera.position.set(0, 1.42, 4.7);
  camera.lookAt(0, 1.18, 0);

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // redrawn only when something moves
  const canvas = renderer.domElement;
  canvas.className = 'xt-3d';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A Christmas tree in the snow under a starry night. Drag to turn it.');
  host.appendChild(canvas);

  scene.add(new HemisphereLight(C.hemiSky, C.hemiGround, cozy ? 0.6 : 0.55));
  // Moonlight from the front left: the tree throws a long soft shadow across the snow behind it
  const moonLight = new DirectionalLight(C.key, 1.75);
  moonLight.position.set(-3.2 * S, 5 * S, 3.2 * S);
  moonLight.castShadow = true;
  const sh = moonLight.shadow;
  const big = (navigator.hardwareConcurrency || 4) > 4;
  sh.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024);
  sh.radius = 4;
  sh.bias = -0.0008;
  sh.normalBias = 0.02;
  Object.assign(sh.camera, { left: -2.2 * S, right: 2.2 * S, top: 3 * S, bottom: -1.2 * S, near: 0.5, far: 14 * S });
  sh.camera.updateProjectionMatrix();
  scene.add(moonLight);
  const warm = new PointLight(0xffc98a, 0, 3.2 * S, 1.6);
  warm.position.set(0, 1.25 * S, 1.2 * S);
  scene.add(warm);

  // Sky: stars and a moon
  const r = rng(11);
  const starPos = [];
  for (let i = 0; i < 520; i++) starPos.push((r() - 0.5) * 60, 1 + r() * 26, -28 - r() * 4);
  const sg = new BufferGeometry();
  sg.setAttribute('position', new Float32BufferAttribute(starPos, 3));
  scene.add(new Points(sg, new PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, map: dotTex, transparent: true, alphaTest: 0.3 })));
  const bright = new Group();
  for (let i = 0; i < 14; i++) { const s = glow(0xfff6d8, 0.5 + r() * 0.5, 0.8); s.position.set((r() - 0.5) * 40, 4 + r() * 16, -27); bright.add(s); }
  scene.add(bright);
  const moon = new Mesh(new CircleGeometry(1.1, 40), new MeshBasicMaterial({ color: 0xfff4d6 }));
  moon.position.set(-9, 11, -27);
  const moonGlow = glow(0xfff0c8, 6, 0.35); moonGlow.position.copy(moon.position);
  scene.add(moon, moonGlow);

  // Snowy ground, hills and far pines
  const snow = mat(C.snow, 1);
  const ground = new Mesh(new CircleGeometry(40, 48), snow);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  [[-7, -14, 7, 0.24], [6, -16, 9, 0.18], [0, -22, 12, 0.14]].forEach(([x, z, s, k]) => {
    const hill = new Mesh(new SphereGeometry(1, 32, 16), mat(C.hill, 1));
    hill.scale.set(s, s * k * 3, s * 0.6);
    hill.position.set(x, 0, z);
    scene.add(hill);
  });
  const pineMat = mat(C.pine, 1, { flatShading: true });
  const pineSnow = mat(C.pineSnow, 1, { flatShading: true });
  [[-4.2, -5, 1.3], [-3.1, -7, 1.7], [3.6, -5.5, 1.5], [4.8, -8, 2], [-6, -9, 2.1], [2.3, -10, 1.6], [6.6, -6.5, 1.2]].forEach(([x, z, s]) => {
    const p = new Group();
    [0, 1, 2].forEach((i) => {
      const c = new Mesh(new ConeGeometry(0.55 - i * 0.14, 0.8, 7), pineMat);
      c.position.y = 0.6 + i * 0.42;
      const cap = new Mesh(new ConeGeometry(0.2 - i * 0.04, 0.22, 7), pineSnow);
      cap.position.y = c.position.y + 0.3;
      p.add(c, cap);
    });
    p.scale.setScalar(s);
    p.position.set(x, 0, z);
    scene.add(p);
  });
  [[-1.6, 0.9, 0.5], [1.7, 0.4, 0.6], [1.2, 1.6, 0.35], [-2.4, -0.6, 0.7]].forEach(([x, z, s]) => {
    const m = new Mesh(new SphereGeometry(1, 20, 10), snow);
    m.scale.set(s, s * 0.28, s * 0.8);
    m.position.set(x, 0, z);
    scene.add(m);
  });

  // The tree
  const tree = new Group();
  tree.scale.setScalar(S);
  scene.add(tree);
  // Wicker basket and trunk
  const basket = new Group();
  const weave = canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = '#5e3f22'; c.fillRect(0, 0, w, h);
    // over-and-under strands round upright stakes
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 8; col++) {
        const x = col * 32 + (row % 2 ? 16 : 0) - 14, y = row * 10.67 + 1;
        c.fillStyle = ['#c29257', '#b5844b', '#cc9d63'][(row * 3 + col) % 3];
        c.beginPath(); c.roundRect(x, y, 28, 8.6, 4.3); c.fill();
        c.fillStyle = 'rgba(255,236,200,0.3)'; c.fillRect(x + 5, y + 1.5, 18, 1.6);
        c.fillStyle = 'rgba(60,35,15,0.35)'; c.fillRect(x + 4, y + 6.5, 20, 1.4);
      }
    }
  });
  weave.wrapS = weave.wrapT = RepeatWrapping;
  weave.repeat.set(6, 1.4);
  const wicker = new MeshStandardMaterial({ map: weave, roughness: 0.95 });
  const pot = new Mesh(new CylinderGeometry(0.34, 0.28, 0.32, 36, 1, true), wicker);
  pot.position.y = 0.16;
  const potBase = new Mesh(new CircleGeometry(0.28, 36), mat(0x8a6038, 1));
  potBase.rotation.x = -Math.PI / 2; potBase.position.y = 0.005;
  const rimMat = mat(0xa87a46, 0.9);
  const rim = new Mesh(new TorusGeometry(0.34, 0.024, 8, 48), rimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.32;
  const rim2 = new Mesh(new TorusGeometry(0.285, 0.016, 6, 40), rimMat);
  rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.02;
  const soil = new Mesh(new CircleGeometry(0.33, 36), mat(0x2b2118, 1));
  soil.rotation.x = -Math.PI / 2; soil.position.y = 0.3;
  basket.add(pot, potBase, rim, rim2, soil);
  tree.add(basket);
  const trunk = new Mesh(new CylinderGeometry(0.02, 0.06, TREE_TOP - 0.62, 10), mat(0x5a3b26, 0.95));
  trunk.position.y = 0.3 + (TREE_TOP - 0.62) / 2;
  tree.add(trunk);

  const CORE = 0.6;
  // Dark inner body: fills the gaps between branches and is what taps and ornaments find
  const prof = [];
  for (let i = 0; i <= 40; i++) {
    const h = TREE_BASE + 0.02 + (i / 40) * (TREE_TOP - TREE_BASE - 0.06);
    prof.push(new Vector2(Math.max(0.001, radiusAt(h) * CORE), h));
  }
  prof.unshift(new Vector2(0.001, TREE_BASE + 0.02));
  const coreGeo = new LatheGeometry(prof, 28);
  const cp = coreGeo.attributes.position;
  for (let v = 0; v < cp.count; v++) {
    const x = cp.getX(v), y = cp.getY(v), z = cp.getZ(v);
    const k = 1 + 0.06 * Math.sin(Math.atan2(x, z) * 5 + y * 9) + 0.04 * Math.sin(Math.atan2(x, z) * 11 - y * 17);
    cp.setX(v, x * k); cp.setZ(v, z * k);
  }
  coreGeo.computeVertexNormals();
  const core = new Mesh(coreGeo, mat(0x0c1c12, 1));
  core.userData.branch = true;
  tree.add(core);
  const branches = [core];

  // Needle sprays: a drawn fir frond on two crossed cards, instanced a few thousand times along
  // drooping branches. Darker inside, fresh blue-green at the tips.
  const frond = canvasTex(256, 128, (c, w, h) => {
    const R = rng(3);
    const mix = (t) => {
      const a = [20, 44, 30], b = [78, 122, 96];
      const j = (R() - 0.5) * 0.25;
      const k = Math.min(1, Math.max(0, t + j));
      return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
    };
    const needles = (x0, y0, x1, y1, len, t0, t1) => {
      const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / 2.2);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      for (let i = 0; i < n; i++) {
        const f = i / n;
        const x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f;
        const l = len * (1 - f * 0.45) * (0.8 + R() * 0.4);
        for (const side of [-1, 1]) {
          const a = ang + side * (0.75 + R() * 0.35);
          c.strokeStyle = mix(t0 + (t1 - t0) * f);
          c.lineWidth = 1.6 + R() * 0.8;
          c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
        }
      }
    };
    c.lineCap = 'round';
    // side twigs first, then the main stem over them
    for (let i = 0; i < 6; i++) {
      const x = 30 + i * 34 + R() * 8;
      const span = (1 - i / 7) * 46;
      for (const side of [-1, 1]) {
        const x1 = x + span * 0.8, y1 = 64 + side * span * 0.75;
        c.strokeStyle = '#4a3a26'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x, 64); c.lineTo(x1, y1); c.stroke();
        needles(x, 64, x1, y1, 13, 0.15 + i * 0.08, 0.75 + i * 0.05);
      }
    }
    c.strokeStyle = '#5a4530'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(4, 64); c.lineTo(250, 64); c.stroke();
    needles(4, 64, 250, 64, 15, 0.1, 0.95);
  });
  const frondMat = new MeshStandardMaterial({ map: frond, alphaTest: 0.45, side: DoubleSide, roughness: 0.9, emissive: 0xffffff, emissiveMap: frond, emissiveIntensity: 0.04 });
  const flat = new PlaneGeometry(1, 0.5); flat.translate(0.5, 0, 0); flat.rotateX(-Math.PI / 2);
  const tilt = new PlaneGeometry(1, 0.42); tilt.translate(0.5, 0, 0); tilt.rotateX(Math.PI / 3);
  const tilt2 = new PlaneGeometry(1, 0.42); tilt2.translate(0.5, 0, 0); tilt2.rotateX(-Math.PI / 3);
  const sprayGeo = mergeGeometries([flat, tilt, tilt2]);
  const sprays = [];
  const fr0 = rng(21);
  const pushSpray = (x, y, z, yaw, pitch, roll, size, shade) => sprays.push({ x, y, z, yaw, pitch, roll, size, shade });
  for (let h = TREE_BASE + 0.02, w = 0; h < TREE_TOP - 0.08; h += 0.036, w++) {
    const R = radiusAt(h);
    const n = Math.max(8, Math.round(R * 40));
    const tier = 1 + 0.1 * Math.sin(w * 0.55) + 0.05 * Math.sin(w * 1.9);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + w * 0.9 + (fr0() - 0.5) * 0.4;
      const L = R * tier * (0.86 + fr0() * 0.26) + 0.05;
      const k = Math.max(1, Math.ceil((L * 0.75) / 0.12));
      for (let i = 0; i < k; i++) {
        const size = Math.min(L, 0.13 + fr0() * 0.12 + (h < 1.2 ? 0.05 : 0));
        const r = Math.max(0.02, L - size - i * 0.11);
        const f = r / Math.max(L, 0.01);
        const droop = -0.16 * f * f * L - 0.02;
        const yaw = a + (fr0() - 0.5) * 0.5;
        pushSpray(Math.sin(a) * r, h + droop, Math.cos(a) * r, yaw, -0.18 * f + (fr0() - 0.4) * 0.35, (fr0() - 0.5) * 0.9, size, 0.3 + 0.62 * (1 - i / k) * (0.75 + fr0() * 0.25));
      }
      // an inner spray that fills the gap towards the trunk
      const ri = L * (0.25 + fr0() * 0.2);
      pushSpray(Math.sin(a) * ri, h + 0.02, Math.cos(a) * ri, a + (fr0() - 0.5) * 0.8, 0.05 + fr0() * 0.35, fr0() * 3, L * 0.5, 0.26 + fr0() * 0.12);
    }
  }
  // the leader at the very top
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    pushSpray(Math.sin(a) * 0.01, TREE_TOP - 0.26 + i * 0.012, Math.cos(a) * 0.01, a, 1.15 + fr0() * 0.25, fr0(), 0.24, 1);
  }
  const sprayMesh = new InstancedMesh(sprayGeo, frondMat, sprays.length);
  const sm = new Matrix4(), sq = new Quaternion(), se = new Euler(0, 0, 0, 'YZX'), ss = new Vector3(), sv = new Vector3(), sc = new Color();
  sprays.forEach((p, i) => {
    se.set(p.roll, p.yaw - Math.PI / 2, p.pitch);
    sq.setFromEuler(se);
    ss.setScalar(p.size);
    sm.compose(sv.set(p.x, p.y, p.z), sq, ss);
    sprayMesh.setMatrixAt(i, sm);
    sprayMesh.setColorAt(i, sc.setRGB(p.shade * 0.95, p.shade, p.shade * (0.97 + fr0() * 0.08)));
  });
  tree.add(sprayMesh);

  const ornGroup = new Group();
  const lightGroup = new Group();
  const giftGroup = new Group();
  let topper = null;
  tree.add(ornGroup, lightGroup);
  scene.add(giftGroup);

  // Studio bunny keeping the tree company
  const pal = makeBunny();
  pal.bunny.scale.setScalar(0.3);
  if (shared) pal.bunny.position.set(-2.3, 0, 1.2); else pal.bunny.position.set(-0.8, 0, 1.0);
  pal.bunny.rotation.y = 0.5;
  scene.add(pal.bunny);

  // More bunnies hopping round the foot of the tree, in Christmas-coloured berets (pnw, Dec 14)
  const hoppers = [];
  if (shared && cozy) {
    const beretCol = new Color(0x8f96e0);
    const hats = [0x8e1f2b, 0x2f5d45, 0xc9a24a, 0xf4f1ea, 0xb8323f];
    [[-0.62, 0.25], [-0.3, 0.21], [0.02, 0.26], [0.32, 0.2], [0.62, 0.24]].forEach(([a0, sc], i) => {
      const b = makeBunny();
      b.bunny.scale.setScalar(sc);
      b.bunny.traverse((o) => {
        const c = o.isMesh && o.material?.color;
        if (c && Math.abs(c.r - beretCol.r) + Math.abs(c.g - beretCol.g) + Math.abs(c.b - beretCol.b) < 0.03) {
          o.material = o.material.clone();
          o.material.color.setHex(hats[i]);
        }
      });
      scene.add(b.bunny);
      hoppers.push({ g: b.bunny, a0, r: 2.55 + (i % 2) * 0.45, ph: i * 1.9, sp: 3 + (i % 3) * 0.5, sw: 0.18 + (i % 2) * 0.08 });
    });
  }
  function placeHoppers(now) {
    const t = now / 1000;
    hoppers.forEach((h) => {
      if (h.busy) return;
      const k = t * h.sw + h.ph;
      const a = h.a0 + Math.sin(k) * 0.16;
      const hop = reduce ? 0 : Math.abs(Math.sin(t * h.sp + h.ph));
      h.g.position.set(Math.sin(a) * h.r, hop * 0.26, Math.cos(a) * h.r);
      h.g.rotation.y = a + (Math.cos(k) >= 0 ? Math.PI / 2 : -Math.PI / 2);
      h.g.rotation.x = reduce ? 0 : -0.15 * Math.cos(t * h.sp * 2 + h.ph * 2) * Math.min(1, hop * 2);
    });
  }
  placeHoppers(0);

  // Bunny delivery (pnw, Dec 15): one of the bunnies carries your bauble up the tree in a few hops and
  // hangs it, then hops back down. The bauble rides on its back. art is a canvas with the drawing; done() runs as the bauble goes on.
  let delivery = null;
  function deliver(a, h, art, done) {
    const b = hoppers[2] || hoppers[0];
    if (reduce || !b || delivery) { done?.(); return; }
    const tex = art ? new CanvasTexture(art) : null;
    if (tex) tex.colorSpace = SRGBColorSpace;
    const sc = b.g.scale.x;
    const ball = new Mesh(new SphereGeometry(0.11 / sc, 24, 16), new MeshStandardMaterial({ map: tex, color: tex ? 0xffffff : 0xc8323f, roughness: 0.32, metalness: 0.08 }));
    ball.position.set(0, 0.9, -0.7); // on its back, so you can see it from behind as it climbs
    b.g.add(ball);
    b.busy = true;
    let to = -a;
    while (to - tree.rotation.y > Math.PI) to -= Math.PI * 2;
    while (to - tree.rotation.y < -Math.PI) to += Math.PI * 2;
    focusAnim = null;
    spinVel = 0;
    delivery = { b, ball, a, h, done, start: 0, from: { r: tree.rotation.y, d: cam.d, y: cam.y }, to: { r: to, d: FAR, y: 2.55 }, ground: b.g.position.clone() };
    dirty = true;
  }
  const hopTo = (g, from, to, t, hops, lift) => {
    const k = Math.min(1, t);
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    g.position.lerpVectors(from, to, e);
    g.position.y += Math.abs(Math.sin(k * Math.PI * hops)) * lift;
    const dx = to.x - from.x, dz = to.z - from.z;
    if (Math.hypot(dx, dz) > 0.01) g.rotation.y = Math.atan2(dx, dz);
    g.rotation.x = 0;
  };
  function stepDelivery(now) {
    const d = delivery;
    if (!d.start) d.start = now; // the first frame starts the clock, so it matches the frame times
    const t = now - d.start;
    // 1. turn the tree so the spot faces you, and step back to see the whole tree
    if (t < 700) {
      const e = 1 - (1 - t / 700) ** 3;
      tree.rotation.y = d.from.r + (d.to.r - d.from.r) * e;
      cam.d = d.from.d + (d.to.d - d.from.d) * e;
      cam.y = d.from.y + (d.to.y - d.from.y) * e;
      applyCam();
      return;
    }
    if (!d.spot) {
      tree.rotation.y = d.to.r;
      tree.updateMatrixWorld(true);
      const rr = surface(d.a, d.h) * 0.9 + 0.05;
      const spot = tree.localToWorld(new Vector3(Math.sin(d.a) * rr, d.h, Math.cos(d.a) * rr));
      const sc = d.b.g.scale.x;
      // the bunny stands just in front of the spot, holding the bauble at its height
      d.spot = new Vector3(spot.x, Math.max(0, spot.y - 1.05 * sc), spot.z + 0.95 * sc + 0.08);
      d.ground = d.b.g.position.clone();
      d.ground.y = 0;
    }
    // 2. hop up to it
    if (t < 2700) { hopTo(d.b.g, d.ground, d.spot, (t - 700) / 2000, 4, 0.3); d.b.g.rotation.y = t > 2500 ? Math.PI : d.b.g.rotation.y; return; }
    // 3. hang it
    if (!d.hung) { d.hung = true; d.b.g.remove(d.ball); d.ball.geometry.dispose(); d.ball.material.map?.dispose(); d.ball.material.dispose(); d.done?.(); }
    if (t < 3200) { d.b.g.rotation.y = Math.PI; return; }
    // 4. hop back down
    if (t < 4600) { hopTo(d.b.g, d.spot, d.ground, (t - 3200) / 1400, 3, 0.25); return; }
    d.b.busy = false;
    delivery = null;
  }

  // Gifts under the tree, shown when it is finished
  [[0.55, 0.45, 0.26, 0xf2a3bd, 0xffffff], [-0.6, 0.38, 0.2, 0xe8b94a, 0xc74a5a], [0.25, 0.78, 0.18, 0x36457a, 0xf3d98b], [0.95, -0.1, 0.2, 0xc74a5a, 0xffffff]].forEach(([x, z, s, c, rib]) => {
    const g = new Group();
    g.add(new Mesh(new BoxGeometry(s, s * 0.8, s), mat(c, 0.7)));
    const rm = mat(rib, 0.6);
    g.add(new Mesh(new BoxGeometry(s * 1.02, s * 0.82, s * 0.18), rm), new Mesh(new BoxGeometry(s * 0.18, s * 0.82, s * 1.02), rm));
    const b = bow(rib, s * 3.2); b.position.y = s * 0.45; b.rotation.x = -0.6; g.add(b);
    g.position.set(x, s * 0.4, z);
    g.rotation.y = x * 1.3;
    giftGroup.add(g);
  });
  giftGroup.visible = false;

  // Falling snow
  const FLAKES = 380;
  const flakePos = new Float32Array(FLAKES * 3);
  const fr = rng(5);
  for (let i = 0; i < FLAKES; i++) { flakePos[i * 3] = (fr() - 0.5) * 7; flakePos[i * 3 + 1] = fr() * 4.2; flakePos[i * 3 + 2] = -2.5 + fr() * 5.5; }
  const fg = new BufferGeometry();
  fg.setAttribute('position', new Float32BufferAttribute(flakePos, 3));
  const flakes = new Points(fg, new PointsMaterial({ color: 0xffffff, size: 0.035, map: dotTex, transparent: true, opacity: 0.9, depthWrite: false }));
  if (shared) flakes.scale.set(1.8, 1.6, 1.4);
  scene.add(flakes);

  // ---------- State from the page ----------
  const protos = {};
  const proto = (id) => (protos[id] = protos[id] || BUILD[id]());
  let bulbs = [];
  let lightsKey = '';
  let topperId = '';
  // Where the branches really are at this angle and height: cast a ray in towards the trunk.
  const rc = new Raycaster();
  const surf = new Map();
  function surface(a, h) {
    const key = `${a.toFixed(2)},${h.toFixed(2)}`;
    if (surf.has(key)) return surf.get(key);
    tree.updateMatrixWorld(true);
    const dir = new Vector3(-Math.sin(a), 0, -Math.cos(a)).applyQuaternion(tree.quaternion);
    rc.set(tree.localToWorld(new Vector3(Math.sin(a) * 3, h, Math.cos(a) * 3)), dir);
    rc.far = 3.2;
    const hit = rc.intersectObjects(branches, false)[0];
    const r = (hit ? 3 - hit.distance / S : radiusAt(h) * CORE) / CORE;
    surf.set(key, r);
    return r;
  }
  const placeAt = (o, a, h, lift = 0) => {
    const rr = surface(a, h) * 0.9 + 0.02 + lift;
    o.position.set(Math.sin(a) * rr, h, Math.cos(a) * rr);
    o.rotation.y = a;
  };

  function setLights(cols) {
    const key = cols.join();
    if (key === lightsKey) return;
    lightsKey = key;
    lightGroup.clear();
    bulbs = [];
    warm.intensity = cols.length ? 2.2 : 0;
    if (!cols.length) return;
    const N = 70;
    const geo = new SphereGeometry(0.017, 8, 6);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const h = 0.58 + t * 1.38;
      const a = t * Math.PI * 2 * 5.5;
      const col = new Color(cols[i % cols.length]);
      const bulb = new Mesh(geo, new MeshBasicMaterial({ color: col }));
      placeAt(bulb, a, h, 0.005);
      const halo = glow(col, 0.13, 0.85);
      halo.position.copy(bulb.position);
      lightGroup.add(bulb, halo);
      bulbs.push({ bulb, halo, col, phase: i * 1.7 });
    }
  }

  let lastOrns = [];
  function update(t, { gifts = false, cols = [] } = {}) {
    lastOrns = t.orns;
    ornGroup.clear();
    t.orns.forEach((o, i) => {
      const id = kinds[o.k];
      if (!id) return;
      const m = proto(id).clone();
      m.scale.setScalar(1.35);
      placeAt(m, o.a, o.h, 0.02);
      m.userData.index = i;
      m.traverse((c) => { c.userData.index = i; });
      ornGroup.add(m);
    });
    if (t.topper !== topperId) {
      topperId = t.topper;
      if (topper) scene.remove(topper);
      topper = topperMesh(t.topper);
      topper.position.y = (H_MAX + 0.1) * S;
      topper.scale.setScalar(S);
      scene.add(topper);
    }
    setLights(cols);
    giftGroup.visible = gifts;
    dirty = true;
  }

  // ---------- The shared tree: everyone's decorations ----------
  // list: [{ id, kind, a, h }] with h in tree units. special: { mine, pending } drawn on their own with a glow.
  const instGroup = new Group();
  tree.add(instGroup);
    // ---------- Drawn decorations on the shared tree ----------
  // Every decoration is a puffy painted bauble with the person's own drawing on it, a gold cap, and a
  // wish tag on a thread. The drawings share one 2048 x 2048 picture (64 px a cell, 1024 cells), so
  // the whole tree is three instanced meshes however many people hang one.
  const CELL = 64;
  const ATLAS = 2048;
  const PER = ATLAS / CELL;
  const PAD = 2;
  const atlasCanvas = document.createElement('canvas');
  atlasCanvas.width = atlasCanvas.height = ATLAS;
  const actx = atlasCanvas.getContext('2d');
  const atlasTex = new CanvasTexture(atlasCanvas);
  atlasTex.colorSpace = SRGBColorSpace;
  atlasTex.anisotropy = 4;
  const cells = new Map(); // key -> { slot, real }
  let nextCell = 0;
  function cellFor(it) {
    const key = it.key ?? String(it.id);
    let c = cells.get(key);
    if (!c) {
      if (nextCell >= PER * PER) { cells.clear(); nextCell = 0; }
      c = { slot: nextCell++, real: false, drawn: false };
      cells.set(key, c);
    }
    if (!c.drawn || (it.img && !c.real)) {
      const x = (c.slot % PER) * CELL, y = Math.floor(c.slot / PER) * CELL;
      actx.clearRect(x, y, CELL, CELL);
      if (it.img) actx.drawImage(it.img, x, y, CELL, CELL);
      else doodle(actx, x, y, CELL, Number(it.seed ?? it.id) || 1);
      c.drawn = true; c.real = Boolean(it.img);
      atlasTex.needsUpdate = true;
    }
    const x = (c.slot % PER) * CELL, y = Math.floor(c.slot / PER) * CELL;
    return [(x + PAD) / ATLAS, 1 - (y + CELL - PAD) / ATLAS, (CELL - PAD * 2) / ATLAS, (CELL - PAD * 2) / ATLAS];
  }

  const BR = 0.058;
  const baubleGeo = (() => {
    const g = new SphereGeometry(BR, 22, 16);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      pos.setZ(i, z * 0.55);
      // the drawing is projected straight onto the front (and, mirrored, the back)
      uv.setXY(i, 0.5 + (z >= 0 ? x : -x) / (2 * BR), 0.5 + y / (2 * BR));
    }
    g.computeVertexNormals();
    return g;
  })();
  const capGeo = (() => {
    const parts = [];
    const tint = (g, hex) => {
      const c = new Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new Float32BufferAttribute(col, 3));
      g.deleteAttribute('uv');
      return g;
    };
    const cap = new CylinderGeometry(0.013, 0.015, 0.018, 14); cap.translate(0, BR + 0.006, 0); parts.push(tint(cap, 0xd9b04f));
    const loop = new TorusGeometry(0.009, 0.0024, 6, 14); loop.translate(0, BR + 0.022, 0); parts.push(tint(loop, 0xd9b04f));
    // thread from the cap down to the tag beside the bauble
    const thread = new CylinderGeometry(0.002, 0.002, 0.095, 5);
    thread.rotateZ(0.55); thread.translate(BR * 0.95, -0.0, 0.012); parts.push(tint(thread, 0xb8323f));
    return mergeGeometries(parts.map((g) => g.toNonIndexed()));
  })();
  const tagGeo = (() => {
    const sh = new Shape();
    const w = 0.025, h = 0.038, n = 0.009;
    sh.moveTo(-w, -h); sh.lineTo(w, -h); sh.lineTo(w, h - n); sh.lineTo(w - n, h); sh.lineTo(-w + n, h); sh.lineTo(-w, h - n); sh.closePath();
    const hole = new Shape(); hole.absarc(0, h - 0.011, 0.0045, 0, Math.PI * 2, true); sh.holes.push(hole);
    const g = new ExtrudeGeometry(sh, { depth: 0.002, bevelEnabled: false });
    g.rotateZ(-0.12);
    g.translate(BR * 1.3, -0.068, 0.012);
    return g;
  })();
  const TAG_COLS = { kraft: 0xc9a274, snow: 0xf4f1ea, berry: 0xb8323f, pine: 0x2f5d45, pink: 0xf2a9bf };
  const baubleMat = new MeshStandardMaterial({ map: atlasTex, roughness: 0.32, metalness: 0.08 });
  baubleMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aRect;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = vMapUv * aRect.zw + aRect.xy;\n#endif');
  };
  const capMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.6 });
  const tagMat = new MeshStandardMaterial({ roughness: 0.85 });
  const tmpM = new Matrix4();
  const tmpQ = new Quaternion();
  const tmpE = new Euler();
  const tmpS = new Vector3(1, 1, 1);
  const tmpP = new Vector3();
  const tmpC = new Color();

  function setShared(list, { mine = null, pending = null, cols = ['#ffd98a'], topperId: top = 'star' } = {}) {
    instGroup.children.forEach((m) => { if (m.isInstancedMesh) m.dispose(); });
    instGroup.clear();
    ornGroup.clear();
    const all = [...list];
    if (mine) all.push({ ...mine, id: 'mine', key: mine.key ?? 'mine' });
    if (pending) all.push({ ...pending, id: 'pending', key: pending.key ?? 'pending' });
    const n = all.length;
    if (n) {
      const geo = baubleGeo.clone();
      const rects = new Float32Array(n * 4);
      const bauble = new InstancedMesh(geo, baubleMat, n);
      const caps = new InstancedMesh(capGeo, capMat, n);
      const tags = new InstancedMesh(tagGeo, tagMat, n);
      const ids = all.map((it) => it.id);
      [bauble, caps, tags].forEach((m) => { m.userData.ids = ids; });
      all.forEach((it, i) => {
        rects.set(cellFor(it), i * 4);
        const own = it.id === 'mine' || it.id === 'pending';
        const rr = surface(it.a, it.h) * 0.9 + 0.05;
        const wob = Math.sin((Number(it.id) || 7) * 12.9898) * 0.25;
        tmpE.set(0.08, it.a + wob * 0.4, wob * 0.3);
        tmpQ.setFromEuler(tmpE);
        tmpS.setScalar(own ? 1.25 : 1);
        tmpM.compose(tmpP.set(Math.sin(it.a) * rr, it.h, Math.cos(it.a) * rr), tmpQ, tmpS);
        bauble.setMatrixAt(i, tmpM); caps.setMatrixAt(i, tmpM); tags.setMatrixAt(i, tmpM);
        tags.setColorAt(i, tmpC.setHex(TAG_COLS[it.tag] ?? TAG_COLS.kraft));
        if (own) {
          const halo = glow(it.id === 'pending' ? 0xffe3a8 : C.mineGlow, 0.42, 0.85);
          halo.position.set(Math.sin(it.a) * (rr - 0.04), it.h, Math.cos(it.a) * (rr - 0.04));
          halo.userData.index = it.id;
          ornGroup.add(halo);
        }
      });
      geo.setAttribute('aRect', new InstancedBufferAttribute(rects, 4));
      [bauble, caps, tags].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); instGroup.add(m); });
    }
    if (top !== topperId) {
      topperId = top;
      if (topper) scene.remove(topper);
      topper = topperMesh(top);
      topper.position.y = (H_MAX + 0.1) * S;
      topper.scale.setScalar(S);
      scene.add(topper);
    }
    setLights(cols);
    dirty = true;
  }

  // Camera for the shared tree: distance (zoom) and the height it looks at
  const cam = { d: 9.4, y: 2.55 };
  let FAR = 9.4;
  const NEAR = 2.6;
  function applyCam() {
    if (!shared) return;
    cam.d = MathUtils.clamp(cam.d, NEAR, FAR);
    const k = ((FAR - cam.d) / (FAR - NEAR)) * 2.1;
    cam.y = MathUtils.clamp(cam.y, 2.55 - k, 2.55 + k);
    camera.position.set(0, cam.y + 0.25 + cam.d * 0.02, cam.d);
    camera.lookAt(0, cam.y, 0);
    dirty = true;
  }
  let focusAnim = null;
  function zoom(dir) { cam.d *= dir > 0 ? 0.72 : 1.38; applyCam(); }
  function focus(a, h) {
    const from = { r: tree.rotation.y, d: cam.d, y: cam.y };
    let to = -a;
    while (to - from.r > Math.PI) to -= Math.PI * 2;
    while (to - from.r < -Math.PI) to += Math.PI * 2;
    focusAnim = { from, to: { r: to, d: 5.6, y: h * S }, start: performance.now(), ms: reduce ? 1 : 900 };
    spinVel = 0;
    dirty = true;
  }

  // ---------- Turning and tapping ----------
  const ray = new Raycaster();
  const ndc = new Vector2();
  let down = null;
  let spinVel = 0;
  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hitO = ray.intersectObjects(ornGroup.children, true)[0];
    const hitI = ray.intersectObjects(instGroup.children, false)[0];
    const hitB = ray.intersectObjects(branches, false)[0];
    const near = (h) => h && (!hitB || h.distance <= hitB.distance + 0.06 * S);
    if (near(hitO) && (!hitI || hitO.distance <= hitI.distance + 0.02)) { onTapOrn?.(hitO.object.userData.index); return; }
    if (near(hitI)) { onTapOrn?.(hitI.object.userData.ids[hitI.instanceId]); return; }
    if (hitB) {
      const p = tree.worldToLocal(hitB.point.clone());
      if (p.y < H_MIN + 0.05 || p.y > H_MAX - 0.08) return onTapTree?.(null);
      onTapTree?.(Math.atan2(p.x, p.z), p.y);
    } else onTapTree?.(null);
  }
  const pointers = new Map();
  let pinch = 0;
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && shared) {
      const [p, q] = [...pointers.values()];
      pinch = Math.hypot(p.x - q.x, p.y - q.y);
      if (down) down.moved = true;
      return;
    }
    down = { x: e.clientX, y: e.clientY, last: e.clientX, lastY: e.clientY, t: performance.now(), moved: false };
    spinVel = 0;
    focusAnim = null;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && shared && pinch) {
      const [p, q] = [...pointers.values()];
      const dist = Math.hypot(p.x - q.x, p.y - q.y);
      cam.d *= pinch / dist;
      pinch = dist;
      applyCam();
      return;
    }
    if (!down) return;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7) return;
    down.moved = true;
    const dx = e.clientX - down.last;
    const dy = e.clientY - down.lastY;
    down.last = e.clientX;
    down.lastY = e.clientY;
    tree.rotation.y += dx * 0.011;
    spinVel = dx * 0.011;
    if (shared) { cam.y += dy * 0.012 * (cam.d / FAR) * 2; applyCam(); }
    dirty = true;
  });
  canvas.addEventListener('wheel', (e) => {
    if (!shared) return;
    e.preventDefault();
    cam.d *= 1 + Math.max(-0.3, Math.min(0.3, e.deltaY * 0.0015));
    applyCam();
  }, { passive: false });
  const up = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
    if (!down) return;
    if (!down.moved && e.type === 'pointerup') pick(e);
    if (!pointers.size) down = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  // ---------- Loop ----------
  let dirty = true;
  let raf = 0;
  let last = performance.now();
  let twinkleUntil = 0;
  let spinFrom = 0;
  let spinStart = -1;
  // Everything on and under the tree casts and catches shadow; the shadow map is redrawn with each frame
  // that changes, not every frame
  let shadowRot = NaN;
  function castShadows() {
    const set = (o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } };
    tree.traverse(set); giftGroup.traverse(set);
    pal.bunny.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    renderer.shadowMap.needsUpdate = true;
  }
  const resize = () => {
    const w = host.clientWidth || 300;
    const h = fill ? host.clientHeight || Math.round((w * 680) / 600) : Math.round((w * 680) / 600);
    renderer.setSize(w, h, false);
    if (fill) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (shared) {
        // a narrow phone screen steps back so the whole tree fits across
        const far = 9.4 * Math.max(1.18, 0.66 / camera.aspect);
        if (cam.d >= FAR - 0.01) cam.d = far;
        FAR = far;
        applyCam();
      }
    }
    dirty = true;
  };
  if (shared) applyCam();
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!canvas.isConnected) { dispose(); return; }
    if (document.hidden) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    let moving = false;
    if (!reduce) {
      const p = fg.attributes.position;
      for (let i = 0; i < FLAKES; i++) {
        let y = p.getY(i) - dt * (0.22 + (i % 7) * 0.03);
        if (y < 0) y += 4.2;
        p.setY(i, y);
        p.setX(i, p.getX(i) + Math.sin(now / 900 + i) * dt * 0.05);
      }
      p.needsUpdate = true;
      if (topper?.userData.spin) topper.rotation.y = Math.sin(now / 1400) * 0.35;
      if (hoppers.length) placeHoppers(now);
      if (delivery) stepDelivery(now);
      moving = true;
    }
    if (!down && Math.abs(spinVel) > 0.0004) { tree.rotation.y += spinVel; spinVel *= 0.92; moving = true; }
    if (focusAnim) {
      const t = Math.min((now - focusAnim.start) / focusAnim.ms, 1);
      const e = 1 - (1 - t) ** 3;
      const { from, to } = focusAnim;
      tree.rotation.y = from.r + (to.r - from.r) * e;
      cam.d = from.d + (to.d - from.d) * e;
      cam.y = from.y + (to.y - from.y) * e;
      applyCam();
      if (t >= 1) focusAnim = null;
      moving = true;
    }
    if (spinStart >= 0) {
      const t = Math.min((now - spinStart) / 2600, 1);
      tree.rotation.y = spinFrom + (1 - (1 - t) ** 3) * Math.PI * 2;
      if (t >= 1) spinStart = -1;
      moving = true;
    }
    if (now < twinkleUntil) {
      bulbs.forEach((b) => { const on = (Math.sin(now / 150 + b.phase) + 1) / 2; b.halo.material.opacity = 0.25 + on * 0.75; });
      moving = true;
    } else if (twinkleUntil) {
      bulbs.forEach((b) => { b.halo.material.opacity = 0.85; });
      twinkleUntil = 0;
      dirty = true;
    }
    if (moving || dirty) {
      if (dirty || tree.rotation.y !== shadowRot) { castShadows(); shadowRot = tree.rotation.y; }
      renderer.render(scene, camera);
      dirty = false;
    }
  }
  raf = requestAnimationFrame(frame);

  function reveal() {
    if (reduce) { dirty = true; return; }
    twinkleUntil = performance.now() + 2600;
    spinFrom = tree.rotation.y;
    spinStart = performance.now();
  }

  // A still picture for the share card, drawn right after a render so the buffer is still there.
  function snapshot(w = 1200, h = 1360) {
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    // Turn the side with the most ornaments to the front for the picture
    const keep = tree.rotation.y;
    if (lastOrns.length) {
      const sx = lastOrns.reduce((s, o) => s + Math.sin(o.a), 0);
      const sz = lastOrns.reduce((s, o) => s + Math.cos(o.a), 0);
      if (Math.hypot(sx, sz) > 0.5) tree.rotation.y = -Math.atan2(sx, sz);
    }
    castShadows();
    renderer.render(scene, camera);
    out.getContext('2d').drawImage(canvas, 0, 0, w, h);
    tree.rotation.y = keep;
    dirty = true;
    return out;
  }

  function dispose() {
    cancelAnimationFrame(raf);
    ro.disconnect();
    renderer.dispose();
  }

  return { update, setShared, zoom, focus, reveal, deliver, snapshot, dispose, canvas, scale: S, front: () => -tree.rotation.y };
}
