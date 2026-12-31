/* More cars: a steam hot rod, a moon rover and an ice cream truck */
import * as THREE from '../../vendor/three.min.js';
import { curve, loft, put, box, both, tube, cyl, thruster } from './kit.js';
import { standard, mirrors } from './chassis.js';
import { wheel } from './wheels.js';

const Z = Math.PI / 2, std = (o) => new THREE.MeshStandardMaterial(o), quiet = (o) => { o.castShadow = false; return o; };
const group = (g, p, r) => { const o = new THREE.Group(); o.position.set(...p); if (r) o.rotation.set(...r); g.add(o); return o; };
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n || 48);
/* One instanced mesh from a list of [position, rotation, scale, colour] */
function many(g, geo, mat, list) {
  const o = new THREE.Object3D(), c = new THREE.Color(), im = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach(([p, r, s, k], i) => { o.position.set(...p); o.rotation.set(...(r || [0, 0, 0])); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s || 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); if (k) im.setColorAt(i, c.set(k)); });
  im.castShadow = im.receiveShadow = true; g.add(im); return im;
}
/* A pair of wheels at x, d from the centre line */
const pair = (g, m, b, u, x, R, W, d) => both((k) => { const w = wheel(R, W, b.wheels, m); w.position.set(x, R, k * d); if (k < 0) w.rotation.y = Math.PI; g.add(w); u.spin.push([w, k]); });
/* A round tank along x whose skin coordinates match the lofted hull: sill at the bottom, roof centre on top */
function barrel(g, mat, prof, y, U) {
  const geo = lathe(prof.map(([x, r]) => [r, x]), 72); geo.rotateZ(-Z); geo.rotateX(Z); const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getY(i), p.getZ(i)); uv.setXY(i, (p.getX(i) - U[0]) / (U[1] - U[0]), r < 1e-4 ? 0.5 : 1 - Math.acos(Math.max(-1, Math.min(1, p.getY(i) / r))) / Math.PI); }
  return put(g, geo, mat, [0, y, 0]);
}
/* Baked wafer: a small diamond grid, made once per car */
function wafer(rx, ry) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e0a052'; x.fillRect(0, 0, 64, 64);
  [['#8f5520', 9, 0], ['#f3c37c', 3, 6]].forEach(([k, w, d]) => { x.strokeStyle = k; x.lineWidth = w; for (let i = -1; i < 3; i++) { x.beginPath(); x.moveTo(i * 64 + d, 0); x.lineTo(i * 64 + 64 + d, 64); x.moveTo(i * 64 + 64 + d, 0); x.lineTo(i * 64 + d, 64); x.stroke(); } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return std({ map: t, roughness: 0.75 });
}

export const BODY = {
  /* Steam-engine hot rod: boiler for a bonnet, open cab, working rods */
  kettle(g, m, b, u) {
    const U = [-2.05, 1.95], brass = std({ color: '#e0a63c', roughness: 0.24, metalness: 1 }), Y = 1.0, R = 0.47;
    /* boiler, frame, cab tub and canopy */
    barrel(g, m.paint, [[-0.32, 0.001], [-0.32, R], [1.62, R], [1.72, R * 0.97], [1.8, R * 0.86], [1.85, R * 0.66], [1.87, 0.001]], Y, U);
    g.add(loft({ x: [-0.5, 1.9], top: 0.7, bot: [[-0.5, 0.4], [1.9, 0.42]], w: 0.56, taper: 0.95, r: 0.07, u: U, n: 24, end: 0.05 }, { paint: m.accent, trim: m.trim }));
    g.add(loft({ x: [-2.05, -0.22], top: [[-2.05, 1.02], [-1.75, 1.14], [-1.35, 1.12], [-0.95, 0.98], [-0.6, 1.04], [-0.22, 1.3]], bot: [[-2.05, 0.5], [-1.7, 0.36], [-0.22, 0.36]], w: [[-2.05, 0.6], [-1.5, 0.71], [-0.22, 0.7]], taper: 0.98, belly: 0.02, r: 0.12, u: U, end: 0.16 }, m));
    g.add(loft({ x: [-1.72, -0.12], top: [[-1.72, 1.78], [-0.9, 1.84], [-0.12, 1.78]], bot: [[-1.72, 1.72], [-0.9, 1.775], [-0.12, 1.72]], w: 0.76, taper: 1, r: 0.03, crown: 0.075, end: 0.06, u: U, n: 30 }, m));
    both((k) => { tube(g, brass, [[-0.3, 1.18, k * 0.62], [-0.3, 1.74, k * 0.66]], 0.028); tube(g, brass, [[-1.5, 1.08, k * 0.62], [-1.58, 1.74, k * 0.66]], 0.028); tube(g, brass, [[-1.7, 1.725, k * 0.76], [-0.9, 1.78, k * 0.77], [-0.14, 1.725, k * 0.76]], 0.022); });
    /* cab: bench, wheel, firebox door and gauges */
    box(g, m.dark, [0.72, 0.16, 1.08], [-0.86, 1.01, 0], null, 0.05); box(g, m.trim, [0.42, 0.14, 0.98], [-1.08, 1.1, 0], null, 0.06); box(g, m.trim, [0.14, 0.44, 0.98], [-1.33, 1.28, 0], [0, 0, 0.16], 0.06);
    put(g, new THREE.TorusGeometry(0.15, 0.02, 8, 32), brass, [-0.62, 1.3, 0.2], [0, Z - 0.4, 0]); tube(g, m.steel, [[-0.62, 1.3, 0.2], [-0.36, 1.2, 0.2]], 0.018);
    cyl(g, brass, 0.13, 0.13, 0.04, [-0.34, 1.16, -0.16], [0, 0, Z]); quiet(cyl(g, m.burn, 0.095, 0.095, 0.05, [-0.345, 1.16, -0.16], [0, 0, Z])); [-0.05, 0.1].forEach((z) => { cyl(g, brass, 0.06, 0.06, 0.05, [-0.34, 1.37, z], [0, 0, Z], 20); quiet(cyl(g, m.head, 0.045, 0.045, 0.056, [-0.342, 1.37, z], [0, 0, Z], 20)); });
    /* coal on the back deck */
    many(g, new THREE.DodecahedronGeometry(0.095), m.dark, [[-1.62, 1.17, 0.24], [-1.66, 1.17, 0.04], [-1.6, 1.17, -0.18], [-1.78, 1.15, 0.16], [-1.8, 1.15, -0.1], [-1.66, 1.27, 0.12], [-1.68, 1.25, -0.08], [-1.62, 1.16, -0.34]].map((p, i) => [p, [i, i * 2, i * 3], 0.85 + (i % 3) * 0.17]));
    tube(g, brass, [[-1.5, 1.2, 0.6], [-1.86, 1.2, 0.54], [-1.98, 1.2, 0.36], [-1.98, 1.2, -0.36], [-1.86, 1.2, -0.54], [-1.5, 1.2, -0.6]], 0.022); [-0.36, 0.36].forEach((z) => cyl(g, brass, 0.018, 0.018, 0.2, [-1.96, 1.11, z], null, 10)); box(g, m.accent, [0.14, 0.15, 1.16], [-2.0, 0.44, 0], null, 0.04); both((k) => cyl(g, brass, 0.075, 0.075, 0.1, [-2.09, 0.44, k * 0.42], [0, 0, Z], 20));
    /* brass bands with rivets */
    const bands = [0.02, 0.86, 1.6], ring = new THREE.TorusGeometry(R + 0.004, 0.03, 10, 64), rv = []; bands.forEach((x) => put(g, ring, brass, [x, Y, 0], [0, Z, 0], [1, 1, 1.6]));
    bands.forEach((x, j) => [-0.085, 0.085].forEach((d) => { for (let i = 0; i < 24; i++) { const a = (i + 0.5) / 24 * Math.PI * 2; if (!(j === 2 && d > 0)) rv.push([[x + d, Y + Math.cos(a) * (R + 0.002), Math.sin(a) * (R + 0.002)]]); } }));
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; rv.push([[1.815, Y + Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8], null, 1.15]); }
    many(g, new THREE.SphereGeometry(0.019, 10, 8), m.metal, rv);
    /* nose: smokebox door, big lamp and hinge */
    put(g, new THREE.TorusGeometry(R * 0.6, 0.022, 10, 48), brass, [1.862, Y, 0], [0, Z, 0]); box(g, m.steel, [0.03, 0.05, R * 1.25], [1.88, Y - 0.17, 0]); box(g, m.steel, [0.03, 0.05, R * 1.25], [1.88, Y + 0.17, 0]);
    put(g, lathe([[0.001, -0.12], [0.1, -0.12], [0.17, 0], [0.19, 0.1], [0.165, 0.12]], 40), brass, [1.97, Y, 0], [0, 0, -Z]); quiet(put(g, new THREE.SphereGeometry(0.165, 32, 12, 0, Math.PI * 2, 0, Z), m.head, [2.07, Y, 0], [0, 0, -Z], [1, 0.35, 1]));
    /* funnel, steam dome, whistle and bell */
    put(g, lathe([[0.25, 0], [0.19, 0.06], [0.145, 0.13], [0.135, 0.24], [0.17, 0.35], [0.25, 0.45]]), m.trim, [1.3, Y + R - 0.05, 0]);
    put(g, lathe([[0.25, 0], [0.275, 0.01], [0.285, 0.05], [0.265, 0.09], [0.2, 0.1], [0.17, 0.05], [0.15, -0.06], [0.001, -0.06]]), brass, [1.3, Y + R + 0.39, 0]); put(g, new THREE.TorusGeometry(0.146, 0.02, 8, 40), brass, [1.3, Y + R + 0.1, 0], [Z, 0, 0]);
    put(g, lathe([[0.22, 0], [0.18, 0.05], [0.165, 0.18], [0.14, 0.26], [0.08, 0.31], [0.001, 0.325]]), brass, [0.46, Y + R - 0.04, 0]); [0.09, -0.09].forEach((z, i) => { cyl(g, brass, 0.024, 0.024, 0.16 + i * 0.05, [0.14, Y + R + 0.06, z], null, 14); cyl(g, m.steel, 0.034, 0.034, 0.03, [0.14, Y + R + 0.15 + i * 0.025, z], null, 14); });
    /* handrails, lamps and the front beam with its fan of bars */
    both((k) => { tube(g, brass, [[-0.1, Y + 0.24, k * 0.48], [0.7, Y + 0.24, k * 0.48], [1.62, Y + 0.24, k * 0.48]], 0.016); [0, 0.75, 1.5].forEach((x) => put(g, new THREE.SphereGeometry(0.03, 12, 10), brass, [x, Y + 0.24, k * 0.455]));
      cyl(g, brass, 0.085, 0.07, 0.1, [1.98, 0.7, k * 0.5], [0, 0, -Z], 24); quiet(cyl(g, m.amber, 0.066, 0.066, 0.02, [2.035, 0.7, k * 0.5], [0, 0, Z], 24)); box(g, m.tail, [0.05, 0.12, 0.12], [-2.03, 0.86, k * 0.42], null, 0.03); });
    box(g, m.accent, [0.14, 0.17, 1.24], [1.93, 0.55, 0], null, 0.04); for (let i = -4; i <= 4; i++) tube(g, m.metal, [[1.98, 0.5, i * 0.125], [2.3 - Math.abs(i) * 0.055, 0.14, i * 0.135]], 0.024); both((k) => tube(g, m.metal, [[2.3, 0.13, 0], [2.08, 0.13, k * 0.56]], 0.03));
    /* running gear. Rods share one crank angle with the wheels; the two sides are a quarter turn apart */
    const F = [1.3, 0.44, 0.3], B = [-1.24, 0.6, 0.36], c = 0.17; pair(g, m, b, u, F[0], F[1], F[2], 0.93); pair(g, m, b, u, B[0], B[1], B[2], 0.9);
    [F, B].forEach(([x, y]) => cyl(g, m.steel, 0.055, 0.055, 1.7, [x, y, 0], [Z, 0, 0], 14)); box(g, m.steel, [0.5, 0.14, 1.7], [0.36, 0.62, 0], null, 0.04);
    const L = 0.84, py = 0.86, sides = [], arm = Math.hypot(F[0] - B[0], F[1] - B[1]), bar = new THREE.CapsuleGeometry(0.034, arm, 6, 12), con = new THREE.CapsuleGeometry(0.032, L, 6, 12), pinG = new THREE.CylinderGeometry(0.06, 0.06, 0.09, 20), web = new THREE.BoxGeometry(c * 1.5, 0.1, 0.035);
    both((k) => {
      cyl(g, m.accent, 0.145, 0.145, 0.44, [0.36, py, k * 0.98], [0, 0, Z]); [0.13, 0.59].forEach((x) => cyl(g, brass, 0.16, 0.16, 0.05, [x, py, k * 0.98], [0, 0, Z])); box(g, m.steel, [0.3, 0.12, 0.18], [0.36, py + 0.15, k * 0.93], null, 0.03); [0.05, -0.05].forEach((d) => box(g, m.steel, [0.78, 0.022, 0.05], [-0.26, py + d * 1.5, k * 0.98], null, 0.008));
      const s = { off: k > 0 ? 0.7 : 0.7 + Z, rod: put(g, bar, m.metal), con: put(g, con, m.metal), head: group(g, [0, py, 0]), pins: [], webs: [] };
      cyl(s.head, m.metal, 0.024, 0.024, 0.74, [0.37, 0, k * 0.98], [0, 0, Z], 12); box(s.head, brass, [0.13, 0.11, 0.32], [0, 0, k * 1.1], null, 0.02);
      [F, B].forEach(([x, y, w], i) => { const e = (i ? 0.9 : 0.93) + w / 2; s.webs.push(put(g, web, m.steel, [x, y, k * (e + 0.02)])); s.pins.push(put(g, pinG, brass, [x, y, k * (i ? 1.2 : 1.17)], [Z, 0, 0], [1, i ? 1.7 : 1.2, 1])); }); s.k = k; sides.push(s);
    });
    let turn = 0; const lean = Math.atan2(F[1] - B[1], F[0] - B[0]);
    sides[0].head.userData.tick = (dt, now, st) => { turn -= st.spin * dt; sides.forEach((s) => {
      const a = turn + s.off, dx = Math.cos(a) * c, dy = Math.sin(a) * c, bx = B[0] + dx, by = B[1] + dy, hx = bx + Math.sqrt(L * L - (py - by) * (py - by));
      [F, B].forEach(([x, y], i) => { s.pins[i].position.x = x + dx; s.pins[i].position.y = y + dy; s.webs[i].position.x = x + dx / 2; s.webs[i].position.y = y + dy / 2; s.webs[i].rotation.z = a; });
      s.rod.position.set((F[0] + B[0]) / 2 + dx, (F[1] + B[1]) / 2 + dy, s.k * 1.18); s.rod.rotation.z = lean + Z; s.con.position.set((bx + hx) / 2, (by + py) / 2, s.k * 1.25); s.con.rotation.z = Math.atan2(py - by, hx - bx) + Z; s.head.position.x = hx; }); };
    /* smoke balls: three lumps per puff, looping up and back, faster when the wheels turn */
    const N = 6, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), std({ color: '#f4f1ff', roughness: 1, emissive: '#8d86a8', emissiveIntensity: 0.35 }), N * 3), o = new THREE.Object3D(), lump = [[0, 0, 0, 1], [-0.75, -0.2, 0.45, 0.7], [0.35, 0.3, -0.6, 0.66]]; let flow = 0; smoke.frustumCulled = false; g.add(smoke);
    smoke.userData.tick = (dt, now, st) => { flow += dt * (0.3 + st.spin * 0.05); for (let i = 0; i < N; i++) { const t = (flow + i / N + 0.09) % 1, r = 0.17 * Math.sin(Math.PI * Math.pow(t, 0.62)) + 0.001; lump.forEach(([x, y, z, s], j) => { o.position.set(1.3 - t * t * 1.7 + x * r, Y + R + 0.4 + Math.sqrt(t) * 0.46 + y * r, Math.sin(i * 2.4) * 0.12 * t + z * r); o.scale.setScalar(r * s); o.updateMatrix(); smoke.setMatrixAt(i * 3 + j, o.matrix); }); } smoke.instanceMatrix.needsUpdate = true; };
    [0.27, -0.27].forEach((z) => thruster(g, m, [-2.1, 0.66, z], 0.15, u.thrusters)); u.roof = [-0.92, 1.905, 0]; u.tail = [-1.84, 1.12, 0.68];
  },

  /* Six-wheeled moon rover with a bubble cockpit and a crew of one */
  lunabug(g, m, b, u) {
    const U = [-2.1, 2.1], cream = std({ color: '#fff1d2', roughness: 0.7 }), gold = std({ color: '#ffb52e', roughness: 0.12, metalness: 1 }), white = std({ color: '#f4f4f8', roughness: 0.45 });
    /* hull: biscuit, marshmallow, biscuit */
    g.add(loft({ x: U, top: [[-2.1, 1.12], [-1.75, 1.3], [-1.3, 1.4], [-0.25, 1.4], [0.1, 1.26], [1.45, 1.2], [2.1, 1.02]], bot: [[-2.1, 0.86], [2.1, 0.86]], w: [[-2.1, 0.74], [-1.2, 0.84], [1.2, 0.84], [2.1, 0.68]], taper: 0.9, belly: 0.03, r: 0.14, u: U, end: 0.24, pinch: 0.22 }, m));
    g.add(loft({ x: [-2.07, 2.07], top: 0.93, bot: 0.76, w: [[-2.07, 0.77], [-1.2, 0.88], [1.2, 0.88], [2.07, 0.71]], taper: 1, belly: 0.04, r: 0.075, crown: 0, end: 0.2, n: 40, pick: () => 'c' }, { c: cream }));
    g.add(loft({ x: [-2.02, 2.02], top: 0.8, bot: [[-2.02, 0.62], [-1.7, 0.46], [1.7, 0.46], [2.02, 0.62]], w: [[-2.02, 0.66], [-1.2, 0.74], [1.2, 0.74], [2.02, 0.62]], taper: 1.06, r: 0.1, end: 0.2, u: U, n: 40, arches: [-1.42, 0, 1.42].map((x) => [x, 0.42, 0.5]) }, { paint: m.accent, trim: m.trim }));
    /* six wheels under thick mudguards */
    const s = new THREE.Shape(); s.absarc(0, 0, 0.555, 0.22, Math.PI - 0.22, false); s.absarc(0, 0, 0.485, Math.PI - 0.22, 0.22, true); s.closePath(); const guard = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 28 }); guard.translate(0, 0, -0.18);
    [-1.42, 0, 1.42].forEach((x) => { pair(g, m, b, u, x, 0.43, 0.38, 0.98); both((k) => { put(g, guard, m.solid, [x, 0.43, k * 0.97]); tube(g, m.steel, [[x - 0.18, 0.72, k * 0.6], [x, 0.43, k * 0.86]], 0.04); }); cyl(g, m.steel, 0.05, 0.05, 1.8, [x, 0.43, 0], [Z, 0, 0], 12); });
    /* cockpit: tub, crew, stick and dome */
    const D = 0.8, dy = 1.2; cyl(g, m.dark, 0.54, 0.54, 0.06, [D, dy + 0.02, 0], null, 48); put(g, new THREE.TorusGeometry(0.585, 0.055, 14, 64), m.metal, [D, dy + 0.045, 0], [Z, 0, 0]); many(g, new THREE.SphereGeometry(0.022, 10, 8), m.steel, Array.from({ length: 16 }, (_, i) => [[D + Math.cos(i * Math.PI / 8) * 0.59, dy + 0.1, Math.sin(i * Math.PI / 8) * 0.59]]));
    box(g, m.accent, [0.12, 0.42, 0.42], [D - 0.27, dy + 0.24, 0], [0, 0, 0.14], 0.055); box(g, m.trim, [0.16, 0.2, 0.62], [D + 0.33, dy + 0.12, 0], [0, 0, 0.4], 0.04); quiet(many(g, new THREE.SphereGeometry(0.024, 10, 8), m.amber, [-0.2, -0.1, 0.1, 0.2].map((z) => [[D + 0.29, dy + 0.215, z]]))); tube(g, m.metal, [[D + 0.2, dy + 0.05, 0], [D + 0.17, dy + 0.24, 0]], 0.014); put(g, new THREE.SphereGeometry(0.03, 12, 10), m.tail, [D + 0.17, dy + 0.25, 0]);
    const crew = group(g, [D - 0.08, dy + 0.05, 0]); put(crew, new THREE.CapsuleGeometry(0.13, 0.1, 8, 20), white, [0, 0.12, 0]); const hd = group(crew, [0, 0.36, 0]); put(hd, new THREE.SphereGeometry(0.155, 28, 20), white); put(hd, new THREE.SphereGeometry(0.13, 28, 20), gold, [0.05, 0.005, 0], null, [0.92, 0.78, 1]); both((k) => { tube(crew, white, [[0, 0.2, k * 0.12], [0.1, 0.12, k * 0.17], [0.23, 0.17, k * 0.06]], 0.045); cyl(hd, m.steel, 0.04, 0.04, 0.03, [0, 0, k * 0.155], [Z, 0, 0], 16); });
    hd.userData.tick = (dt, now) => { hd.rotation.y = Math.sin(now * 0.7) * 0.5 - 0.25; hd.rotation.z = Math.sin(now * 1.9) * 0.05; crew.position.y = dy + 0.05 + Math.sin(now * 2.2) * 0.008; };
    const bub = new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.2, roughness: 0.02, metalness: 0, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false }); const dome = quiet(put(g, new THREE.SphereGeometry(0.565, 48, 24, 0, Math.PI * 2, 0, Z), bub, [D, dy + 0.06, 0], null, [1, 1.12, 1])); dome.receiveShadow = false; dome.renderOrder = 2;
    put(g, new THREE.TorusGeometry(0.568, 0.017, 8, 48, Math.PI), m.metal, [D, dy + 0.06, 0], [0, Z, 0], [1, 1.12, 1]);
    /* solar wings: hinged frames with blue cells */
    const cell = std({ color: '#1c3fae', roughness: 0.18, metalness: 0.65, emissive: '#0b1c66', emissiveIntensity: 0.5 }), cg = new THREE.BoxGeometry(0.185, 0.02, 0.185); both((k) => { const w = group(g, [-0.72, 1.44, k * 0.66], [k * -0.2, 0, 0]); box(w, white, [1.3, 0.045, 0.68], [0, 0, k * 0.4], null, 0.02); const l = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) l.push([[(i - 2.5) * 0.205, 0.022, k * (0.4 + (j - 1) * 0.205)]]); many(w, cg, cell, l); cyl(w, m.metal, 0.035, 0.035, 1.2, [0, -0.01, k * 0.03], [0, 0, Z], 14); [-0.4, 0.4].forEach((x) => tube(g, m.steel, [[-0.72 + x, 1.2, k * 0.76], [-0.72 + x, 1.5, k * 1.05]], 0.022)); });
    /* dish that sweeps round, and an antenna whose tip breathes on and off every two seconds */
    cyl(g, m.steel, 0.075, 0.1, 0.06, [-1.36, 1.43, -0.36], null, 20); cyl(g, m.metal, 0.028, 0.028, 0.4, [-1.36, 1.6, -0.36], null, 14); const dish = group(g, [-1.36, 1.84, -0.36]), tilt = group(dish, [0, 0, 0], [0, 0, -0.95]); const bowl = put(tilt, lathe([[0.001, 0], [0.1, 0.012], [0.2, 0.055], [0.29, 0.125], [0.3, 0.12], [0.2, 0.035], [0.1, -0.01], [0.001, -0.02]], 40), white); bowl.material.side = THREE.DoubleSide; [0, 1, 2].forEach((i) => { const a = i * Math.PI * 2 / 3; tube(tilt, m.metal, [[Math.cos(a) * 0.2, 0.055, Math.sin(a) * 0.2], [0, 0.24, 0]], 0.009); }); put(tilt, new THREE.SphereGeometry(0.035, 14, 10), gold, [0, 0.25, 0]); box(tilt, m.steel, [0.1, 0.08, 0.1], [0, -0.05, 0]);
    dish.userData.tick = (dt, now) => { dish.rotation.y = -0.75 + (now - 1.5) * 0.6; };
    cyl(g, m.steel, 0.05, 0.065, 0.07, [-1.36, 1.43, 0.4], null, 18); cyl(g, m.metal, 0.009, 0.016, 0.72, [-1.36, 1.8, 0.4], null, 10); [0.12, 0.24].forEach((y, i) => put(g, new THREE.TorusGeometry(0.055 - i * 0.012, 0.008, 6, 24), m.metal, [-1.36, 1.8 + y, 0.4], [Z, 0, 0])); const tip = std({ color: '#ff5a5a', emissive: '#ff1a2e', emissiveIntensity: 2 }), bulb = quiet(put(g, new THREE.SphereGeometry(0.05, 18, 14), tip, [-1.36, 2.18, 0.4])); bulb.userData.tick = (dt, now) => { tip.emissiveIntensity = 0.15 + 2.2 * Math.pow(0.5 + 0.5 * Math.sin((now - 1) * Math.PI), 2); };
    /* face and tail: goggle lamps, bumper, lights */
    both((k) => { cyl(g, m.metal, 0.155, 0.13, 0.16, [2.02, 1.03, k * 0.4], [0, 0, -Z]); quiet(put(g, new THREE.SphereGeometry(0.13, 28, 10, 0, Math.PI * 2, 0, Z), m.head, [2.095, 1.03, k * 0.4], [0, 0, -Z], [1, 0.4, 1])); box(g, m.steel, [0.3, 0.08, 0.09], [2.08, 0.66, k * 0.36], null, 0.02); box(g, m.tail, [0.06, 0.1, 0.2], [-2.1, 1.02, k * 0.48], null, 0.03); });
    box(g, m.trim, [0.17, 0.2, 1.34], [2.2, 0.64, 0], null, 0.08); [-0.4, 0, 0.4].forEach((z) => box(g, m.amber, [0.03, 0.05, 0.16], [2.285, 0.65, z], null, 0.012)); box(g, m.trim, [0.12, 0.16, 1.2], [-2.05, 0.62, 0], null, 0.05); for (let i = 0; i < 3; i++) box(g, m.dark, [0.03, 0.02, 0.34], [2.1, 0.99 + i * 0.045, 0], null, 0.008);
    thruster(g, m, [-2.14, 0.84, 0.22], 0.15, u.thrusters); thruster(g, m, [-2.14, 0.84, -0.22], 0.15, u.thrusters); u.roof = [-0.66, 1.425, 0]; u.tail = [-1.84, 1.27, 0.7];
  },

  /* Ice cream truck wearing its own menu */
  sundae(g, m, b, u) {
    const U = [-2.1, 2.1], cream = std({ color: '#fff3dc', roughness: 0.42 }), berry = std({ color: '#e5305f', roughness: 0.5 }), choc = std({ color: '#4a2413', roughness: 0.28 }), waf = wafer(1, 1), wafL = wafer(9, 1), warm = std({ color: '#ffd79a', emissive: '#ff9d3c', emissiveIntensity: 0.55, roughness: 0.9, side: THREE.BackSide }), hole = new THREE.MeshBasicMaterial({ visible: false });
    standard(g, m, { x: U, top: [[-2.1, 0.94], [-1.9, 1.0], [0.9, 1.02], [1.5, 1.0], [1.92, 0.9], [2.1, 0.76]], bot: [[-2.1, 0.46], [-1.8, 0.34], [1.8, 0.34], [2.1, 0.44]], w: [[-2.1, 0.86], [-1.3, 0.95], [1.3, 0.94], [2.1, 0.74]], taper: 0.97, belly: 0.03, r: 0.16, R: 0.43, wheels: [-1.28, 1.3], tyre: 0.33, flare: 0.075, flareMat: 'accent', poke: 0.08, end: 0.26, pinch: 0.2 }, b, u);
    /* upper body, with real openings for the hatches */
    const H = [-1.42, -0.3], hatch = (x, t) => x > H[0] && x < H[1] && t > 0.235 && t < 0.765;
    g.add(loft({ x: [-2.04, 1.3], top: [[-2.04, 1.5], [-1.85, 1.62], [0.45, 1.62], [0.68, 1.55], [1.3, 0.98]], bot: 0.85, w: [[-2.04, 0.84], [-1.6, 0.9], [0.5, 0.9], [1.3, 0.8]], taper: 0.93, r: 0.18, u: U, n: 80, end: 0.2, pinch: 0.12, cuts: [...H, -0.02, 0.06, 0.56, 0.6], pick: (x, z, t) => { if (z === 'under') return 'trim'; if (z === 'top') return x > 0.6 ? 'glass' : 'paint'; if (z === 'end') return x > 0 ? 'glass' : 'paint'; if (hatch(x, t)) return 'hole'; if (x > 0.06 && x < 0.56) return t > 0.24 && t < 0.86 ? 'glass' : 'paint'; return x > 0.68 && t > 0.24 ? 'glass' : 'paint'; } }, Object.assign({}, m, { hole })));
    both((k) => {
      put(g, new THREE.BoxGeometry(H[1] - H[0] + 0.1, 0.56, 0.82), warm, [(H[0] + H[1]) / 2, 1.24, k * 0.43]).castShadow = false; const cx = (H[0] + H[1]) / 2, w = H[1] - H[0], z = k * 0.885;
      [[1.455, 0.86], [1.03, 0.91]].forEach(([y, d]) => box(g, m.metal, [w + 0.1, 0.045, 0.06], [cx, y, k * d], null, 0.015)); H.forEach((x) => box(g, m.metal, [0.045, 0.44, 0.06], [x, 1.245, z], [-k * 0.09, 0, 0], 0.015));
      box(g, wafL, [w + 0.22, 0.05, 0.24], [cx, 1.025, k * 1.0], null, 0.018); [-0.4, 0.4].forEach((d) => tube(g, m.metal, [[cx + d, 1.0, k * 1.08], [cx + d, 0.86, k * 0.96]], 0.016));
      /* inside: steel worktop, back panel and syrup bottles */
      box(g, m.metal, [w + 0.06, 0.03, 0.82], [cx, 1.06, k * 0.43], null, 0.01); box(g, berry, [w + 0.06, 0.1, 0.02], [cx, 1.12, k * 0.05], null, 0.008); many(g, lathe([[0.001, 0], [0.055, 0], [0.055, 0.13], [0.02, 0.18], [0.02, 0.24], [0.001, 0.24]], 18), cream, ['#e5305f', '#ffc21f', '#4a2413', '#46b83c', '#1fa8e0'].map((c, i) => [[cx - 0.42 + i * 0.21, 1.07, k * 0.5], null, 1, c]));
      /* striped awning with a scalloped hem */
      const n = 8, sw = (w + 0.2) / n, a = group(g, [cx, 1.515, k * 0.86], [k * 0.2, 0, 0]), slab = new THREE.BoxGeometry(sw, 0.022, 0.32), lip = new THREE.CylinderGeometry(sw / 2, sw / 2, 0.022, 20), odd = [[], []], hem = [[], []];
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * sw; odd[i % 2].push([[x, 0, k * 0.16]]); hem[i % 2].push([[x, -0.012, k * 0.32], [Z - k * 0.2, 0, 0], [1, 1, 0.95]]); } [cream, berry].forEach((c, i) => { many(a, slab, c, odd[i]); many(a, lip, c, hem[i]); }); both((q) => tube(g, m.metal, [[cx + q * w * 0.5, 1.3, k * 0.89], [cx + q * w * 0.5, 1.45, k * 1.16]], 0.012));
      /* today's menu on the counter */
      [['#ff8fb8', -0.36], ['#8fe3c4', -0.12], ['#7a4326', 0.12]].forEach(([c, d]) => { put(g, new THREE.CylinderGeometry(0.06, 0.04, 0.09, 20), cream, [cx + d, 1.095, k * 1.04]); put(g, new THREE.SphereGeometry(0.066, 20, 14), std({ color: c, roughness: 0.6 }), [cx + d, 1.16, k * 1.04]); });
      box(g, wafL, [1.5, 0.07, 0.2], [0.01, 0.36, k * 0.99], null, 0.025); box(g, m.metal, [0.14, 0.03, 0.03], [0.0, 0.92, k * 0.985], null, 0.012);
      /* face and tail lights */
      cyl(g, m.metal, 0.175, 0.15, 0.16, [1.99, 0.76, k * 0.52], [0, 0, -Z]); quiet(put(g, new THREE.SphereGeometry(0.145, 28, 10, 0, Math.PI * 2, 0, Z), m.head, [2.065, 0.76, k * 0.52], [0, 0, -Z], [1, 0.42, 1])); quiet(cyl(g, m.amber, 0.05, 0.05, 0.06, [2.19, 0.4, k * 0.64], [0, 0, Z], 20)); [0.86, 0.72].forEach((y, i) => { cyl(g, m.metal, 0.082, 0.082, 0.05, [-2.08, y, k * 0.64], [0, 0, Z], 24); quiet(cyl(g, i ? m.amber : m.tail, 0.064, 0.064, 0.06, [-2.085, y, k * 0.64], [0, 0, Z], 24)); });
    });
    /* grille that grins, wafer bumpers */
    [0, 1, 2].forEach((i) => { const y = 0.7 - i * 0.065, w = 0.32 - i * 0.05; tube(g, m.metal, [[2.07, y + 0.05, w], [2.12, y, w * 0.6], [2.13, y - 0.02, 0], [2.12, y, -w * 0.6], [2.07, y + 0.05, -w]], 0.02); });
    box(g, wafL, [0.2, 0.15, 1.6], [2.1, 0.4, 0], null, 0.05).rotation.y = 0; box(g, wafL, [0.18, 0.15, 1.66], [-2.1, 0.44, 0], null, 0.05); mirrors(g, m, 0.78, 1.14, 0.96);
    /* back doors */
    box(g, m.dark, [0.02, 0.5, 0.014], [-2.045, 1.22, 0]); both((k) => { box(g, m.glass, [0.03, 0.2, 0.34], [-2.035, 1.3, k * 0.26], null, 0.014); box(g, m.metal, [0.04, 0.12, 0.03], [-2.05, 1.08, k * 0.06], null, 0.012); });
    /* icing roof: a cap with drips and sprinkles */
    g.add(loft({ x: [-2.0, 0.64], top: [[-2.0, 1.6], [-1.8, 1.68], [0.4, 1.68], [0.64, 1.6]], bot: 1.52, w: [[-2.0, 0.82], [-1.6, 0.885], [0.4, 0.885], [0.64, 0.86]], taper: 0.93, r: 0.09, end: 0.16, n: 40, pick: () => 'c' }, { c: cream }));
    const drips = []; both((k) => { for (let i = 0; i < 17; i++) { const x = -1.82 + i * 0.145, l = [0.5, 1.15, 0.7, 1.4, 0.6][i % 5], under = x > H[0] - 0.14 && x < H[1] + 0.14; drips.push([[x, 1.535 - (under ? 0.0 : l * 0.045), k * 0.862], [-k * 0.09, 0, 0], [1.05, under ? 0.6 : l, 0.6]]); } }); for (let i = 0; i < 9; i++) drips.push([[-2.0, 1.52 - [0.02, 0.05, 0.03][i % 3], (i - 4) * 0.165], null, [0.6, [0.6, 1.2, 0.8][i % 3], 1.1]]); many(g, new THREE.CapsuleGeometry(0.06, 0.07, 4, 10), cream, drips);
    const cols = ['#e5305f', '#1fa8e0', '#ffc21f', '#46b83c', '#7a3bd8', '#ff7a1c'], sprG = new THREE.CapsuleGeometry(0.017, 0.07, 2, 6), sprM = std({ color: '#ffffff', roughness: 0.4 }), spr = [], rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < 90; i++) { const x = -1.8 + rnd(i, 1) * 2.25, z = (rnd(i, 2) - 0.5) * 1.42; if (x > 0 && Math.abs(z) < 0.24) continue; spr.push([[x, 1.695 + 0.03 * (1 - Math.pow(z / 0.83, 2)), z], [Z, 0, rnd(i, 3) * 6.28], 1, cols[i % 6]]); } many(g, sprG, sprM, spr);
    /* the giant cone */
    const cone = group(g, [-0.12, 1.72, 0], [0, 0, 1.03]); cone.scale.setScalar(0.88); waf.map.repeat.set(9, 4); const cg = new THREE.CylinderGeometry(0.27, 0.035, 0.66, 40, 1); put(cone, cg, waf, [0, 0.33, 0]); put(cone, lathe([[0.25, 0.58], [0.3, 0.6], [0.315, 0.68], [0.3, 0.72], [0.24, 0.72]]), wafL); [[-0.36, 0.13], [-0.6, 0.24]].forEach(([x, h]) => both((k) => tube(g, m.metal, [[x, 1.68, k * 0.24], [x, 1.68 + h * 0.6, k * 0.22], [x + 0.02, 1.68 + h, 0]].slice(0, 3), 0.024)));
    const scoop = (p, r, mat, seed) => { const q = new THREE.SphereGeometry(r, 40, 28), a = q.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const n = v.clone().normalize(), f = 1 + 0.022 * Math.sin(n.x * 9 + seed) * Math.sin(n.y * 11 + seed * 2) + 0.02 * Math.sin(n.z * 13 + n.y * 6); v.multiplyScalar(f); const t = Math.atan2(v.z, v.x), sk = Math.exp(-Math.pow((n.y + 0.5) / 0.17, 2)); v.x *= 1 + sk * (0.2 + 0.07 * Math.sin(t * 9 + seed)); v.z *= 1 + sk * (0.2 + 0.07 * Math.sin(t * 9 + seed)); a.setXYZ(i, v.x, v.y, v.z); } q.computeVertexNormals(); return put(p, q, mat); };
    const s1 = group(cone, [0, 0.83, 0]); scoop(s1, 0.29, std({ color: '#ff9cc0', roughness: 0.65 }), 1); const s2 = group(s1, [0, 0.33, 0]); scoop(s2, 0.24, std({ color: '#a5ecd0', roughness: 0.65 }), 4);
    { const q = new THREE.SphereGeometry(0.252, 48, 20, 0, Math.PI * 2, 0, 1), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), t = Math.atan2(a.getZ(i), a.getX(i)), d = 1 - y / 0.252; a.setY(i, y - d * d * (0.5 + 0.42 * Math.sin(t * 6)) * 0.75); const nr = Math.sqrt(Math.max(0, 0.262 * 0.262 - a.getY(i) * a.getY(i))), r0 = Math.hypot(a.getX(i), a.getZ(i)) || 1; if (d > 0.02) { a.setX(i, a.getX(i) / r0 * nr); a.setZ(i, a.getZ(i) / r0 * nr); } } q.computeVertexNormals(); choc.side = THREE.DoubleSide; put(s2, q, choc); }
    const ch = group(s2, [0, 0.315, 0]); put(ch, new THREE.SphereGeometry(0.095, 28, 20), new THREE.MeshPhysicalMaterial({ color: '#d1001f', roughness: 0.15, clearcoat: 1 }), null, null, [1, 0.94, 1]); tube(ch, choc, [[0, 0.07, 0], [0.02, 0.15, 0], [0.09, 0.22, 0]], 0.011); cyl(s2, wafL, 0.04, 0.04, 0.5, [-0.12, 0.2, -0.17], [-0.5, 0, 0.35], 16);
    const dots = []; for (let i = 0; i < 26; i++) { const t = i * 2.4, y = 0.05 + rnd(i, 5) * 0.75, r = Math.sqrt(1 - y * y); dots.push([[Math.cos(t) * r * 0.265, y * 0.265, Math.sin(t) * r * 0.265], [rnd(i, 6) * 3, rnd(i, 7) * 3, rnd(i, 8) * 3], 0.7, cols[i % 6]]); } many(s2, sprG, sprM, dots);
    /* soft-serve physics: the scoops wobble, more when moving */
    s1.userData.tick = (dt, now, st) => { const a = 0.02 + st.spin * 0.003, q = Math.sin(now * 3.1); s1.rotation.set(Math.sin(now * 2.3) * a, 0, q * a); s2.rotation.set(Math.sin(now * 2.3 - 0.6) * a * 1.6, 0, Math.sin(now * 3.1 - 0.6) * a * 1.6); s1.scale.set(1 - q * a * 0.6, 1 + q * a, 1 - q * a * 0.6); };
    /* thrusters in rolled wafer sleeves */
    [0.3, -0.3].forEach((z) => { cyl(g, wafL, 0.19, 0.19, 0.2, [-2.12, 0.7, z], [0, 0, Z]); thruster(g, m, [-2.16, 0.7, z], 0.15, u.thrusters); }); u.roof = [0.3, 1.7, 0]; u.tail = [-1.84, 1.69, 0.72];
  }
};
const D = (a, b, h) => [[a, 0.2], [a, h || 0.7], [b, h || 0.7], [b, 0.2], [a, 0.2]];
export const LINES = { kettle: [[[0.16, 0.2], [0.16, 0.7], [0.36, 0.7], [0.36, 0.2]]], lunabug: [[[0.49, 0.2], [0.49, 1]], [[0.16, 0.74], [0.16, 1]]], sundae: [D(0.505, 0.655), [[0.8, 0.74], [0.8, 1]]] };
