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
  CanvasTexture, SRGBColorSpace, RepeatWrapping, AdditiveBlending, MathUtils, InstancedMesh, Matrix4, Quaternion, Euler,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeBunny } from './hero-bunny.js';

export const H_MIN = 0.5;
export const H_MAX = 2.1;

// Seven tiers of branches from the bottom up: [base height, apex height, radius]
const TIERS = Array.from({ length: 7 }, (_, i) => {
  const base = 0.46 + i * 0.205;
  return [base, Math.min(H_MAX, base + 0.62), 0.86 - i * 0.1];
});
export function radiusAt(h) {
  let r = 0;
  TIERS.forEach(([b, a, R]) => { if (h >= b && h <= a) r = Math.max(r, (R * (a - h)) / (a - b)); });
  return r;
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
export function mount(host, { kinds, onTapTree, onTapOrn, reduce = false, shared = false } = {}) {
  const S = shared ? 2.2 : 1;
  const scene = new Scene();
  scene.background = new Color(0x18204a);
  const camera = new PerspectiveCamera(34, 600 / 680, 0.1, 80);
  camera.position.set(0, 1.42, 4.7);
  camera.lookAt(0, 1.18, 0);

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.className = 'xt-3d';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A Christmas tree in the snow under a starry night. Drag to turn it.');
  host.appendChild(canvas);

  scene.add(new HemisphereLight(0xaebcff, 0x56607e, 1.5));
  const moonLight = new DirectionalLight(0xdfe6ff, 1.4);
  moonLight.position.set(-3, 5, 4);
  scene.add(moonLight);
  const warm = new PointLight(0xffc98a, 0, 3.2, 1.6);
  warm.position.set(0, 1.1, 1.1);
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
  scene.add(moon);
  const moonGlow = glow(0xfff0c8, 6, 0.35); moonGlow.position.copy(moon.position); scene.add(moonGlow);

  // Snowy ground, hills and far pines
  const snow = mat(0xeef2fb, 1);
  const ground = new Mesh(new CircleGeometry(40, 48), snow);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  [[-7, -14, 7, 0.24], [6, -16, 9, 0.18], [0, -22, 12, 0.14]].forEach(([x, z, s, k]) => {
    const hill = new Mesh(new SphereGeometry(1, 32, 16), mat(0xdfe6f5, 1));
    hill.scale.set(s, s * k * 3, s * 0.6);
    hill.position.set(x, 0, z);
    scene.add(hill);
  });
  const pineMat = mat(0x22365a, 1, { flatShading: true });
  const pineSnow = mat(0xe3e9f6, 1, { flatShading: true });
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
  const trunk = new Mesh(new CylinderGeometry(0.08, 0.11, 0.6, 12), mat(0x7a4e32, 0.9));
  trunk.position.y = 0.3;
  tree.add(trunk);
  const mound = new Mesh(new SphereGeometry(1, 24, 12), snow);
  mound.scale.set(0.55, 0.12, 0.55);
  tree.add(mound);
  const greens = [mat(0x2f6b55, 0.85, { flatShading: true }), mat(0x2a604c, 0.85, { flatShading: true })];
  const tipSnow = mat(0xf4f7ff, 0.9, { flatShading: true });
  const branches = [];
  TIERS.forEach(([b, a, R], i) => {
    const seg = 22;
    const geo = new ConeGeometry(R, a - b, seg, 3);
    const pos = geo.attributes.position;
    const half = (a - b) / 2;
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v);
      const rad = Math.hypot(x, z);
      if (rad < 1e-4) continue;
      const j = Math.round((Math.atan2(x, z) + Math.PI) / ((Math.PI * 2) / seg)) % seg;
      const t = (half - y) / (a - b); // 0 at apex, 1 at hem
      const k = 1 + (j % 2 ? 0.1 : -0.06) * t * t + Math.sin(j * 2.3 + i) * 0.03 * t;
      pos.setX(v, x * k); pos.setZ(v, z * k);
      if (y <= -half + 1e-4 && j % 2) pos.setY(v, y - 0.05);
    }
    geo.computeVertexNormals();
    const cone = new Mesh(geo, greens[i % 2]);
    cone.position.y = (a + b) / 2;
    cone.rotation.y = i * 0.37;
    cone.userData.branch = true;
    tree.add(cone);
    branches.push(cone);
    // a little snow on the tips
    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2 + i;
      const puff = new Mesh(new SphereGeometry(0.05, 6, 4), tipSnow);
      puff.scale.set(1.4, 0.45, 1);
      puff.position.set(Math.sin(ang) * R * 0.92, b + 0.02, Math.cos(ang) * R * 0.92);
      tree.add(puff);
    }
  });

  const ornGroup = new Group();
  const lightGroup = new Group();
  const giftGroup = new Group();
  let topper = null;
  tree.add(ornGroup, lightGroup);
  scene.add(giftGroup);

  // Studio bunny keeping the tree company
  const pal = makeBunny();
  pal.bunny.scale.setScalar(0.3);
  if (shared) pal.bunny.position.set(-1.45, 0, 2.7); else pal.bunny.position.set(-0.8, 0, 1.0);
  pal.bunny.rotation.y = 0.5;
  scene.add(pal.bunny);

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
    const r = hit ? 3 - hit.distance / S : radiusAt(h);
    surf.set(key, r);
    return r;
  }
  const placeAt = (o, a, h, lift = 0) => {
    const rr = surface(a, h) + 0.03 + lift;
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
  const tmpM = new Matrix4();
  const tmpQ = new Quaternion();
  const tmpE = new Euler();
  const tmpS = new Vector3(1.35, 1.35, 1.35);
  function setShared(list, { mine = null, pending = null, cols = ['#ffd98a'], topperId: top = 'star' } = {}) {
    instGroup.children.forEach((m) => m.dispose?.());
    instGroup.clear();
    const byKind = {};
    list.forEach((it) => { if (BUILD[it.kind]) (byKind[it.kind] = byKind[it.kind] || []).push(it); });
    Object.entries(byKind).forEach(([kind, its]) => {
      const im = new InstancedMesh(bakeKind(kind), bakedMat, its.length);
      im.userData.ids = its.map((it) => it.id);
      its.forEach((it, i) => {
        const rr = surface(it.a, it.h) + 0.05;
        tmpE.set(0, it.a, 0);
        tmpQ.setFromEuler(tmpE);
        tmpM.compose(new Vector3(Math.sin(it.a) * rr, it.h, Math.cos(it.a) * rr), tmpQ, tmpS);
        im.setMatrixAt(i, tmpM);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      instGroup.add(im);
    });
    ornGroup.clear();
    [['mine', mine], ['pending', pending]].forEach(([tag, it]) => {
      if (!it || !BUILD[it.kind]) return;
      const m = proto(it.kind).clone();
      m.scale.setScalar(1.6);
      placeAt(m, it.a, it.h, 0.04);
      m.traverse((c) => { c.userData.index = tag; });
      const halo = glow(tag === 'pending' ? 0xffe3a8 : 0xffb8d0, 0.38, 0.9);
      halo.position.z = -0.03;
      halo.userData.index = tag;
      m.add(halo);
      ornGroup.add(m);
    });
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
  const FAR = 9.4;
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
    focusAnim = { from, to: { r: to, d: 4.8, y: h * S }, start: performance.now(), ms: reduce ? 1 : 900 };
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
  const resize = () => {
    const w = host.clientWidth || 300;
    const h = Math.round((w * 680) / 600);
    renderer.setSize(w, h, false);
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
    if (moving || dirty) { renderer.render(scene, camera); dirty = false; }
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

  return { update, setShared, zoom, focus, reveal, snapshot, dispose, canvas, scale: S, front: () => -tree.rotation.y };
}
