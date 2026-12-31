/* The 3D stage: camera, studio light, floor, underglow and boost trails.
   Stage.create(el, { body, build, spin, zoom }) -> { set, boost, turn, zoom, snapshot } */
import * as THREE from '../vendor/three.min.js';
import { makeCar } from './cars3d.js';

const { OrbitControls } = THREE, C = window.CATALOG, calm = matchMedia('(prefers-reduced-motion: reduce)');
function studio(r) {
  const s = new THREE.Scene(), P = (w, h, p, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: '#2a2542', side: THREE.BackSide })));
  P(30, 1.6, [0, 1.2, 14], '#cfd4ff', 1.1); P(30, 1.6, [0, 1.2, -14], '#cfd4ff', 1.1); P(28, 1.6, [14, 1.2, 0], '#cfd4ff', 1.1); P(28, 1.6, [-14, 1.2, 0], '#cfd4ff', 1.1);
  P(9, 3.2, [0, 8, 0], '#ffffff', 7); P(12, 1.4, [0, 5, 8], '#eef2ff', 5); P(12, 1.4, [0, 5, -8], '#e4dcff', 4); P(2, 5, [10, 3, 2], '#ffffff', 4); P(2, 5, [-10, 3, -3], '#b79cff', 5); P(24, 24, [0, -4, 0], '#0c0a16', 1);
  const g = new THREE.PMREMGenerator(r), t = g.fromScene(s, 0.02).texture; g.dispose(); return t;
}
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

const TRAILS = {
  flame: { n: 110, col: ['#fff2b0', '#ffb02e', '#ff5a13', '#7a1a08'], size: 0.2, grow: 0.5, v: 5.5, life: 0.5, spread: 0.35 }, ion: { n: 110, col: ['#ffffff', '#8fe3ff', '#2f7bff', '#1a1fae'], size: 0.13, grow: 0.2, v: 9, life: 0.42, spread: 0.12 },
  bubbles: { n: 46, col: ['#e8fbff', '#a9ecff', '#ffd2f4', '#cdbbff'], size: 0.12, grow: 1.1, v: 2.2, life: 1.3, spread: 0.7, solid: 1, up: 0.8 }, confetti: { n: 90, col: ['#ffd136', '#f0559f', '#49b4ea', '#8fce1c'], size: 0.1, grow: 0, v: 4, life: 1, spread: 1.1, solid: 1, flat: 1, up: -0.6 },
  embers: { n: 130, col: ['#ffffff', '#d9a8ff', '#8b3dff', '#2a0a66'], size: 0.12, grow: 0.7, v: 5, life: 0.75, spread: 0.6 }
};

function create(el, opt) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!opt.still, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(opt.still ? 1 : Math.min(devicePixelRatio || 1, 2));
  const cv = r.domElement; el.prepend(cv); cv.style.cssText = 'width:100%;height:100%;display:block';
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, 1, 0.1, 60); scene.environment = studio(r); scene.environmentIntensity = 0.85;
  const key = new THREE.DirectionalLight('#ffffff', 2.1); key.position.set(3, 7, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 16 }); key.shadow.radius = 7; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3.5, 96), new THREE.MeshStandardMaterial({ color: '#1a1430', roughness: 0.5, metalness: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const edge = new THREE.Mesh(new THREE.RingGeometry(3.42, 3.5, 128), new THREE.MeshBasicMaterial({ color: '#7c3aed' })); edge.rotation.x = -Math.PI / 2; edge.position.y = 0.004; scene.add(edge);
  const tex = glowTex(), glow = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.9), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.012; scene.add(glow);
  const lamp = new THREE.PointLight('#fff', 0, 4, 1.6); lamp.position.y = 0.16; scene.add(lamp);

  const oc = new OrbitControls(cam, cv); oc.enableDamping = true; oc.enablePan = false; oc.enableZoom = !!opt.zoom; oc.minPolarAngle = 0.35; oc.maxPolarAngle = 1.52; oc.target.set(0, 0.62, 0); oc.autoRotate = !!opt.spin && !calm.matches; oc.autoRotateSpeed = 1.1;
  if (!opt.zoom) cv.style.touchAction = 'pan-y';
  let dist = 11; const place = (a) => { const e = 1.27; cam.position.set(Math.sin(e) * Math.cos(a) * dist, 0.62 + Math.cos(e) * dist, Math.sin(e) * Math.sin(a) * dist); oc.update(); };
  function size() { const w = opt.still ? opt.w : el.clientWidth, h = opt.still ? opt.h : el.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; const want = Math.max(8.2, 12.6 / cam.aspect); const k = want / dist; dist = want; oc.minDistance = want * 0.5; oc.maxDistance = want * 1.25; cam.position.sub(oc.target).multiplyScalar(k).add(oc.target); cam.updateProjectionMatrix(); kick(); }

  let car = null, spin = 0, shot = null, last = 0, run = false, seen = true, until = 0;
  const kick = () => { until = performance.now() + 500; if (!run && seen && !opt.still) { run = true; last = performance.now(); requestAnimationFrame(tick); } };
  function set(body, build) {
    const old = car; car = makeCar(body, build); scene.add(car); if (old) { scene.remove(old); old.userData.dispose(); }
    const on = build.glow !== 'none', c = on ? C.PAINTS[build.glow][1] : '#000'; glow.visible = on; glow.material.color.set(c); glow.material.opacity = 0.95; lamp.color.set(c); lamp.intensity = on ? 3 : 0; api.build = build; api.body = body; kick();
  }
  /* boost */
  const pool = 260, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), pool); bits.frustumCulled = false; bits.count = 0; scene.add(bits);
  let parts = [], fire = 0; const o3 = new THREE.Object3D(), col = new THREE.Color(), c2 = new THREE.Color();
  function boost(ms) { fire = performance.now() + (ms || 1800); const t = TRAILS[api.build.boost]; bits.material.blending = t.solid ? THREE.NormalBlending : THREE.AdditiveBlending; bits.material.opacity = t.solid ? 0.9 : 0.85; bits.material.needsUpdate = true; kick(); }
  function trail(dt, now) {
    const t = TRAILS[api.build.boost], th = car.userData.thrusters;
    if (now < fire) { let k = Math.min(12, t.n / t.life * dt + Math.random()); while (k-- >= 1 && parts.length < pool) { const p = th[Math.floor(Math.random() * th.length)]; parts.push({ x: p[0], y: p[1], z: p[2] + (Math.random() - 0.5) * p[3], vx: -t.v * (0.7 + Math.random() * 0.5), vy: (Math.random() - 0.5) * t.spread * 2 + (t.up || 0) * 0.4, vz: (Math.random() - 0.5) * t.spread * 2, a: 0, l: t.life * (0.6 + Math.random() * 0.6), s: t.size * (0.7 + Math.random() * 0.6), c: Math.floor(Math.random() * 4), w: Math.random() * 6 }); } }
    parts = parts.filter((p) => (p.a += dt) < p.l);
    parts.forEach((p, i) => { p.x += p.vx * dt; p.vx *= 1 - 1.2 * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.vy += (t.up || 0) * dt; p.z += p.vz * dt; const k = p.a / p.l; const s = p.s * (1 + t.grow * k) * (t.solid ? Math.min(1, (1 - k) * 4) : 1 - k * k) * 0.55; o3.position.set(p.x, p.y, p.z); o3.rotation.set(p.w + p.a * 7, p.w * 2 + p.a * 5, 0); o3.scale.set(s, t.flat ? s * 0.12 : s, s); o3.updateMatrix(); bits.setMatrixAt(i, o3.matrix); if (t.solid) col.set(t.col[p.c]); else { const f = k * 3, j = Math.min(2, Math.floor(f)); col.set(t.col[j]).lerp(c2.set(t.col[j + 1]), f - j); } bits.setColorAt(i, col); });
    bits.count = parts.length; bits.instanceMatrix.needsUpdate = true; if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!seen) { run = false; return; }
    const moved = oc.update(dt), firing = now < fire || parts.length > 0; if (moved) until = now + 300;
    const target = now < fire ? 14 : 0; spin += (target - spin) * Math.min(1, dt * 4); const u = car.userData;
    if (spin > 0.02) u.spin.forEach(([w, k]) => { w.rotation.z -= k * spin * dt; });
    const idle = !calm.matches && (oc.autoRotate || firing);
    if (u.rotors.length && !calm.matches) u.rotors.forEach((w) => { w.rotation.z += dt * (3 + spin); });
    if (u.prop && !calm.matches) u.prop.rotation.y += dt * (3 + spin * 1.5);
    if (firing || bits.count) trail(dt, now);
    if (u.hover && !calm.matches) car.position.y = Math.sin(now / 700) * 0.025 + 0.03; else car.position.y = 0;
    r.render(scene, cam);
    if (idle || firing || spin > 0.02 || now < until || (!calm.matches && (u.prop || u.rotors.length))) requestAnimationFrame(tick); else run = false;
  }
  oc.addEventListener('start', () => { oc.autoRotate = false; kick(); }); oc.addEventListener('change', () => { if (!run) kick(); });
  const api = {
    set, boost, canvas: cv,
    turn(a) { oc.autoRotate = false; const p = cam.position.clone().sub(oc.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(oc.target); cam.position.copy(p); kick(); },
    dolly(k) { cam.position.sub(oc.target).setLength(Math.min(oc.maxDistance, Math.max(oc.minDistance, cam.position.distanceTo(oc.target) * k))).add(oc.target); kick(); },
    /* Renders the current car from the standard angle and returns an image */
    snapshot(w, h, type) {
      const rt = Stage.still || (Stage.still = create(document.createElement('div'), { still: true, w: w || 480, h: h || 320, body: api.body, build: api.build })); rt.set(api.body, api.build); return rt.shoot(w || 480, h || 320, type);
    },
    shoot(w, h, type, a, f) { opt.w = w; opt.h = h; dist = 11; size(); oc.minDistance = 0.5; oc.target.set(f ? f[0] : 0, f ? f[1] : 0.62, f ? f[2] : 0); if (f) dist = f[3]; place(a == null ? 0.72 : a); if (f) { cam.position.add(new THREE.Vector3(f[0], f[1] - 0.62, f[2])); oc.update(); } r.render(scene, cam); r.render(scene, cam); return cv.toDataURL(type || 'image/webp', 0.86); }
  };
  if (opt.still) { floor.visible = edge.visible = false; const sh = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.5 })); sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true; scene.add(sh); }
  set(opt.body, opt.build); size(); place(0.72);
  if (!opt.still) { new ResizeObserver(size).observe(el); new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (seen) kick(); }).observe(el); calm.addEventListener('change', () => { if (calm.matches) oc.autoRotate = false; }); }
  return api;
}
const Stage = { create, thumb(body, build, w, h, type, a, f) { const s = Stage.still || (Stage.still = create(document.createElement('div'), { still: true, w: w || 480, h: h || 320, body, build })); s.set(body, build); return s.shoot(w || 480, h || 320, type, a, f); } };
window.Stage = Stage; window.dispatchEvent(new Event('stage-ready'));
