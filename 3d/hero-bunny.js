// 3D bunny for the home hero. Source file: edit this, then rebuild the bundle the site loads:
//   npx esbuild 3d/hero-bunny.js --bundle --minify --format=esm --outfile=3d/hero-bunny.min.js
// (run `npm i three@0.187.0 esbuild` once first). app.js decides whether to load it at all.
import {
  Scene, PerspectiveCamera, WebGLRenderer, Group, Mesh, Vector3,
  SphereGeometry, CapsuleGeometry, LatheGeometry, CircleGeometry, TorusGeometry, PlaneGeometry, Vector2,
  MeshStandardMaterial, MeshBasicMaterial, HemisphereLight, DirectionalLight, CanvasTexture, MathUtils,
} from 'three';

const COLORS = {
  fur: 0xfffaf6,
  ear: 0xf4c6d9,
  beret: 0x8f96e0,
  eye: 0x221d33,
  blush: 0xf2a7c3,
  nose: 0xe98aa9,
  berry: 0xec5a6f,
  leaf: 0x7cc48a,
  seed: 0xffe9a8,
};

const plush = (color, roughness = 0.9) => new MeshStandardMaterial({ color, roughness, metalness: 0 });

function sphere(r, mat, seg = 32) {
  return new Mesh(new SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);
}

// Put a small mesh on the head's surface, facing outward. Head is an ellipsoid with radii (rx, ry, rz).
function onHead(mesh, x, y, radii, lift = 0) {
  const [rx, ry, rz] = radii;
  const z = rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2));
  mesh.position.set(x, y, z + lift);
  const normal = new Vector3(x / rx ** 2, y / ry ** 2, z / rz ** 2).normalize();
  mesh.lookAt(mesh.position.clone().add(normal));
  return mesh;
}

// Berry radius from the tip (t = 0) to the top (t = 1): round shoulders, soft point
const berryRadius = (t) => 0.42 * Math.sin(Math.PI * t) ** 0.6 * (0.55 + 0.45 * t);

function makeStrawberry() {
  const g = new Group();
  // Heart-ish berry profile, wide at the top, rounded point at the bottom
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const y = -0.5 + t;
    const r = berryRadius(t) + 0.005;
    pts.push(new Vector2(r, y));
  }
  pts[pts.length - 1].x = 0.001;
  const berry = new Mesh(new LatheGeometry(pts, 32), plush(COLORS.berry, 0.6));
  g.add(berry);

  const seedMat = plush(COLORS.seed, 0.6);
  const seedGeo = new SphereGeometry(0.022, 8, 6);
  for (let i = 0; i < 14; i++) {
    const t = 0.2 + (i % 3) * 0.22;
    const a = i * 2.4;
    const y = -0.5 + t;
    const r = berryRadius(t);
    const s = new Mesh(seedGeo, seedMat);
    s.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    g.add(s);
  }

  const leafMat = plush(COLORS.leaf, 0.8);
  for (let i = 0; i < 5; i++) {
    const leaf = sphere(0.09, leafMat, 12);
    leaf.scale.set(1, 0.3, 2);
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.1, 0.5, Math.sin(a) * 0.1);
    leaf.rotation.y = -a + Math.PI / 2;
    g.add(leaf);
  }
  const stem = new Mesh(new CapsuleGeometry(0.025, 0.08, 4, 8), leafMat);
  stem.position.y = 0.58;
  g.add(stem);
  return g;
}

function makeShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(34,29,51,0.22)');
  grad.addColorStop(1, 'rgba(34,29,51,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(2.4, 1.6), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  return m;
}

export function makeBunny() {
  const fur = plush(COLORS.fur);
  const bunny = new Group();
  const body = new Group();
  bunny.add(body);

  const torso = sphere(0.7, fur);
  torso.scale.set(1, 0.92, 0.9);
  torso.position.y = 0.66;
  body.add(torso);

  const tail = sphere(0.2, fur, 16);
  tail.position.set(0, 0.45, -0.62);
  body.add(tail);

  for (const side of [-1, 1]) {
    const foot = sphere(0.22, fur, 20);
    foot.scale.set(1, 0.55, 1.35);
    foot.position.set(side * 0.34, 0.11, 0.42);
    body.add(foot);
  }

  // Head
  const R = [0.78, 0.68, 0.72];
  const head = new Group();
  head.position.y = 1.62;
  body.add(head);
  const skull = sphere(1, fur, 40);
  skull.scale.set(...R);
  head.add(skull);

  const ears = [];
  const earInner = plush(COLORS.ear);
  for (const side of [-1, 1]) {
    const pivot = new Group();
    pivot.position.set(side * 0.34, 0.5, -0.08);
    pivot.rotation.z = -side * 0.28;
    const ear = new Mesh(new CapsuleGeometry(0.17, 0.62, 8, 20), fur);
    ear.scale.z = 0.6;
    ear.position.y = 0.45;
    const inner = new Mesh(new CapsuleGeometry(0.085, 0.5, 6, 16), earInner);
    inner.scale.z = 0.3;
    inner.position.set(0, 0.47, 0.085);
    pivot.add(ear, inner);
    head.add(pivot);
    ears.push(pivot);
  }

  // Beret, tilted to one side, with the little nub on top
  const beretMat = plush(COLORS.beret, 0.95);
  const beret = new Group();
  beret.position.set(0.12, 0.55, 0.04);
  beret.rotation.set(0.12, 0, -0.22);
  const cap = sphere(0.6, beretMat);
  cap.scale.set(1, 0.3, 0.95);
  const band = new Mesh(new TorusGeometry(0.47, 0.05, 10, 40), beretMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.06;
  const nub = sphere(0.07, beretMat, 12);
  nub.position.y = 0.2;
  beret.add(cap, band, nub);
  head.add(beret);

  // Face
  const eyeMat = new MeshStandardMaterial({ color: COLORS.eye, roughness: 0.25 });
  const shine = new MeshBasicMaterial({ color: 0xffffff });
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = onHead(new Group(), side * 0.27, -0.02, R);
    const ball = sphere(0.075, eyeMat, 16);
    ball.scale.z = 0.5;
    const glint = sphere(0.024, shine, 8);
    glint.position.set(0.025, 0.03, 0.035);
    eye.add(ball, glint);
    head.add(eye);
    eyes.push(eye);

    const blush = onHead(new Mesh(new CircleGeometry(0.1, 24), new MeshBasicMaterial({ color: COLORS.blush, transparent: true, opacity: 0.75 })), side * 0.45, -0.17, R, 0.004);
    blush.scale.y = 0.6;
    head.add(blush);
  }
  const nose = onHead(sphere(0.045, plush(COLORS.nose, 0.5), 12), 0, -0.13, R);
  nose.scale.set(1.3, 0.9, 0.7);
  head.add(nose);
  const mouth = onHead(new Mesh(new TorusGeometry(0.05, 0.012, 6, 16, Math.PI), eyeMat), 0, -0.2, R, -0.005);
  mouth.rotateZ(Math.PI);
  head.add(mouth);

  // Arms hugging the strawberry
  const berry = makeStrawberry();
  berry.position.set(0, 0.86, 0.72);
  berry.rotation.set(0.2, 0, 0.15);
  berry.scale.setScalar(0.62);
  body.add(berry);
  for (const side of [-1, 1]) {
    const arm = new Mesh(new CapsuleGeometry(0.13, 0.3, 6, 16), fur);
    arm.position.set(side * 0.3, 0.88, 0.62);
    arm.rotation.set(Math.PI / 2.4, 0, side * 0.9);
    body.add(arm);
  }

  bunny.add(makeShadow());
  return { bunny, body, head, ears, eyes };
}

export function mount(slot) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 1.6, 8);
  camera.lookAt(0, 1.45, 0);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.className = 'hero-3d';
  canvas.setAttribute('aria-hidden', 'true');

  scene.add(new HemisphereLight(0xffffff, 0xf3d9e6, 1.9));
  const key = new DirectionalLight(0xfff4ec, 1.9);
  key.position.set(3, 5, 6);
  const rim = new DirectionalLight(0xdfe2ff, 1.1);
  rim.position.set(-4, 3, -4);
  scene.add(key, rim);

  const { bunny, body, head, ears, eyes } = makeBunny();
  scene.add(bunny);

  // Pointer anywhere on the page steers where the bunny looks
  const look = { x: 0, y: 0 };
  const onPointer = (e) => {
    const r = slot.getBoundingClientRect();
    look.x = MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2), -1, 1);
    look.y = MathUtils.clamp((e.clientY - (r.top + r.height * 0.35)) / (window.innerHeight / 2), -1, 1);
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  // Tap or click the bunny: a little hop
  let hopStart = -1;
  const onTap = () => { if (hopStart < 0) hopStart = performance.now(); };
  slot.addEventListener('pointerdown', onTap);

  const resize = () => {
    const { width, height } = slot.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep the whole bunny in frame on tall, narrow phone slots too
    camera.position.z = camera.aspect < 1 ? 8 / camera.aspect : 8;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(slot);
  resize();

  let nextBlink = 2000;
  let nextWiggle = 3500;
  const tick = (now) => {
    const t = now / 1000;
    // Idle breathing
    body.position.y = Math.sin(t * 2) * 0.025;
    body.scale.set(1 + Math.sin(t * 2) * 0.008, 1 - Math.sin(t * 2) * 0.008, 1);

    // Look toward the pointer, eased
    bunny.rotation.y += (look.x * 0.55 - bunny.rotation.y) * 0.06;
    head.rotation.x += (look.y * 0.25 - head.rotation.x) * 0.06;
    head.rotation.z += (-look.x * 0.08 + Math.sin(t * 0.9) * 0.04 - head.rotation.z) * 0.06;

    // Hop
    if (hopStart >= 0) {
      const p = (now - hopStart) / 550;
      if (p >= 1) { hopStart = -1; bunny.position.y = 0; }
      else bunny.position.y = Math.sin(p * Math.PI) * 0.45;
    }

    // Blink
    const sinceBlink = now - nextBlink;
    const lid = sinceBlink > 0 && sinceBlink < 140 ? 0.1 : 1;
    eyes.forEach((e) => { e.scale.y = lid; });
    if (sinceBlink >= 140) nextBlink = now + 2500 + Math.random() * 3000;

    // Ear wiggle now and then, and flop while hopping
    const w = now - nextWiggle;
    const wiggle = w > 0 && w < 600 ? Math.sin((w / 600) * Math.PI * 3) * 0.18 : 0;
    if (w >= 600) nextWiggle = now + 4000 + Math.random() * 4000;
    const flop = hopStart >= 0 ? -Math.sin(((now - hopStart) / 550) * Math.PI) * 0.25 : 0;
    ears[0].rotation.x = flop; ears[1].rotation.x = flop;
    ears[0].rotation.z = 0.28 + wiggle;
    ears[1].rotation.z = -0.28 + flop * 0.3;

    renderer.render(scene, camera);
  };

  // Draw only while the hero is on screen and the tab is visible
  let onScreen = true;
  const sync = () => renderer.setAnimationLoop(onScreen && !document.hidden ? tick : null);
  const io = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); });
  io.observe(slot);
  document.addEventListener('visibilitychange', sync);

  tick(performance.now());
  slot.appendChild(canvas);
  slot.classList.add('is-3d');
  sync();

  return () => {
    renderer.setAnimationLoop(null);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('pointermove', onPointer);
    slot.removeEventListener('pointerdown', onTap);
    renderer.dispose();
    canvas.remove();
    slot.classList.remove('is-3d');
  };
}
