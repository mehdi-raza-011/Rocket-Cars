/* Creature cars: an anglerfish, a crab and a horned dinosaur */
import * as THREE from '../../vendor/three.min.js';
import { curve, loft, put, box, both, tube, cyl, flare, thruster, hex } from './kit.js';
import { standard, mirrors } from './chassis.js';
import { wheel } from './wheels.js';

const V = (p) => new THREE.Vector3(...p), sin = Math.sin, PI = Math.PI;
const bone = () => new THREE.MeshPhysicalMaterial({ color: '#f3e6c8', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2 });
const at = (g, p, r) => { const q = new THREE.Group(); q.position.set(...p); if (r) q.rotation.set(...r); g.add(q); return q; };
/* Width points that round a plan view off to a blunt nose (dir 1) or tail (dir -1) */
const round = (x0, x1, W, n = 2.5) => { const p = []; for (let i = 0; i <= 12; i++) { const s = Math.sin(i / 12 * PI / 2); p.push([x0 + (x1 - x0) * s, Math.max(W * 0.06, W * Math.pow(1 - Math.pow(s, n), 1 / n))]); } return x1 < x0 ? p.reverse() : p; };
const knots = (w) => w.map((q) => +q[0].toFixed(4)); /* extra loft slices where a rounded end turns fast */
/* Tube whose radius follows fat(t): horns, legs, claws, tails */
function limb(g, mat, pts, fat, seg = 28, rad = 14) {
  const c = new THREE.CatmullRomCurve3(pts.map(V)), geo = new THREE.TubeGeometry(c, seg, 1, rad), p = geo.attributes.position, o = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, o); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(o).multiplyScalar(fat(i / seg)).add(o); p.setXYZ(k, v.x, v.y, v.z); } }
  geo.computeVertexNormals(); return put(g, geo, mat);
}
const taper = (a, b, k = 1) => (t) => a + (b - a) * Math.pow(t, k);
/* Many copies of one shape: list of [position, direction of +y, scale] */
function many(g, geo, mat, list) {
  const n = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
  list.forEach(([p, d, s], i) => { o.position.set(...p); o.quaternion.setFromUnitVectors(up, V(d).normalize()); if (s.length) o.scale.set(...s); else o.scale.setScalar(s); o.updateMatrix(); n.setMatrixAt(i, o.matrix); }); n.castShadow = true; g.add(n); return n;
}
const spike = () => { const c = new THREE.ConeGeometry(0.5, 1, 14); c.translate(0, 0.5, 0); return c; };
/* Webbed fin in the xy plane: rays fan out between two root points, with scalloped web between the tips */
function fin(g, web, ray, a, b, tips, th = 0.03) {
  const s = new THREE.Shape(), n = tips.length - 1; s.moveTo(...a); tips.forEach((t, i) => { if (!i) return s.lineTo(...t); const q = tips[i - 1], k = i / n - 0.5 / n, rx = a[0] + (b[0] - a[0]) * k, ry = a[1] + (b[1] - a[1]) * k, mx = (q[0] + t[0]) / 2, my = (q[1] + t[1]) / 2; s.quadraticCurveTo(mx + (rx - mx) * 0.3, my + (ry - my) * 0.3, ...t); }); s.lineTo(...b); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: th, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 8 }); e.translate(0, 0, -th / 2); put(g, e, web);
  tips.forEach((t, i) => { const k = i / n, r = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0]; limb(g, ray, [r, [(r[0] + t[0]) / 2, (r[1] + t[1]) / 2, 0], [t[0], t[1], 0]], taper(0.032, 0.014), 6, 8); });
}
/* Wall position of a loft at (x, y), to seat trim on its flanks */
const wall = (o) => { const T = curve(o.top), B = curve(o.bot), W = curve(o.w); return (x, y) => { const t = Math.min(1, Math.max(0, (y - B(x)) / (T(x) - B(x)))); return W(x) * (1 + (o.taper - 1) * (t * t * (3 - 2 * t) * 0.5 + t * 0.5)) + (o.belly || 0) * sin(PI * t); }; };

export const BODY = {
  /* Deep-sea anglerfish: the grille is a mouth and the lure lights the road */
  gulper(g, m, b, u) {
    const ivory = bone(), glow = b.glow === 'none' ? '#7dffe0' : hex(b.glow), lum = new THREE.MeshStandardMaterial({ color: '#0c1a1a', emissive: glow, emissiveIntensity: 0.95, roughness: 0.25 }), U = [-2.0, 2.0];
    const H = { x: U, top: [[-2.0, 0.86], [-1.5, 1.0], [-0.7, 1.16], [0.3, 1.27], [1.2, 1.3], [1.7, 1.21], [2.0, 1.1]], bot: [[-2.0, 0.5], [-1.6, 0.32], [1.16, 0.3], [1.3, 0.7], [1.6, 0.86], [2.0, 0.9]], w: [[-2.0, 0.42], [-1.2, 0.86], [-0.2, 0.93], ...round(0.7, 2.0, 0.98)], taper: 0.78, r: 0.2, belly: 0.05, crown: 0.05, end: 0.1 };
    const z = wall(H), R = 0.43; g.add(loft({ ...H, u: U, cuts: knots(H.w), arches: [-1.16, 0.68].map((x) => [x, R, R * 1.17]) }, m));
    g.add(loft({ x: [-1.0, 0.86], top: [[-1.0, 1.05], [-0.62, 1.44], [-0.25, 1.62], [0.1, 1.62], [0.34, 1.54], [0.86, 1.2]], bot: 1.0, w: [[-1.0, 0.5], [-0.2, 0.72], [0.86, 0.62]], taper: 0.7, r: 0.13, crown: 0.025, end: 0.02, pinch: 0, u: U, n: 90, cuts: [-0.6, 0.16, -0.62, -0.27, -0.19], pick: (x, k, t) => ((k === 'top' || t > 0.93) && x > -0.6 && x < 0.16) || (k === 'side' && (x < -0.62 || (x > -0.27 && x < -0.19))) ? 'paint' : 'glass' }, m));
    const W = curve(H.w); [-1.16, 0.68].forEach((x) => { cyl(g, m.steel, 0.05, 0.05, W(x) * 1.7, [x, R, 0], [PI / 2, 0, 0], 12); both((k) => { const w = wheel(R, 0.36, b.wheels, m); w.position.set(x, R, k * (W(x) - 0.11)); if (k < 0) w.rotation.y = PI; g.add(w); u.spin.push([w, k]); flare(g, m.trim, x, R, R * 1.17, k * (W(x) - 0.01), 0.05); }); });
    /* underslung jaw, throat, grille bars and a mouthful of needle teeth */
    g.add(loft({ x: [1.14, 2.2], top: [[1.14, 0.56], [1.7, 0.46], [2.2, 0.56]], bot: [[1.14, 0.3], [1.7, 0.2], [2.2, 0.32]], w: round(1.14, 2.2, 0.97), cuts: knots(round(1.14, 2.2, 1)), taper: 1.02, r: 0.1, u: U, end: 0.08 }, m));
    g.add(loft({ x: [1.1, 1.84], top: 1.0, bot: 0.36, w: round(1.1, 1.84, 0.84), taper: 1, r: 0.05, u: U, pick: () => 'dark', end: 0.05 }, m));
    for (let i = -4; i <= 4; i++) cyl(g, m.steel, 0.022, 0.022, 0.5, [1.87 - i * i * 0.012, 0.68, i * 0.135], null, 10);
    const teeth = [], rim = (x0, L, W, a) => [x0 + L * Math.pow(Math.cos(a), 0.8), W * Math.sign(a) * Math.pow(Math.abs(sin(a)), 0.8)];
    for (let i = 0; i < 17; i++) { const a = (i - 8) / 8 * 1.35, q = rim(1.14, 0.98, 0.88, a), h = [0.3, 0.17, 0.24][i % 3]; teeth.push([[q[0], 0.44, q[1]], [0.12, 1, 0.12 * sin(a)], [0.085, h, 0.085]]); }
    for (let i = 0; i < 16; i++) { const a = (i - 7.5) / 8 * 1.3, q = rim(0.8, 1.13, 0.85, a), h = [0.18, 0.28, 0.2][i % 3]; teeth.push([[q[0], 0.93 - (q[0] < 1.6 ? (1.6 - q[0]) * 0.22 : 0), q[1]], [0.06, -1, 0], [0.08, h, 0.08]]); }
    many(g, spike(), ivory, teeth);
    /* big round eyes that blink */
    both((k) => { const e = at(g, [1.22, 1.33, k * 0.62], [0, -k * 0.5, 0]); put(e, new THREE.SphereGeometry(0.27, 32, 24), m.solid, [-0.07, 0, 0]); put(e, new THREE.SphereGeometry(0.235, 32, 24), m.head, [0.04, 0, 0]); put(e, new THREE.TorusGeometry(0.235, 0.03, 12, 40), m.metal, [0.05, 0, 0], [0, PI / 2, 0]); put(e, new THREE.SphereGeometry(0.115, 24, 16), m.dark, [0.2, 0, 0], null, [0.75, 1, 1]);
      const lid = at(e, [0.04, 0, 0]); put(lid, new THREE.SphereGeometry(0.26, 32, 12, 0, PI * 2, 0, PI / 2), m.accent, null, [k * 0.22, 0, 0]); lid.userData.tick = (dt, now) => { const c = now % 4.6, z = c < 0.36 ? sin(c / 0.36 * PI) : 0; lid.rotation.z = 0.12 - z * 1.25; }; });
    /* lure on a stalk */
    const st = at(g, [0.98, 1.3, 0]); limb(st, m.accent, [[-0.06, -0.06, 0], [0.12, 0.5, 0], [0.62, 0.84, 0], [1.12, 0.68, 0]], taper(0.06, 0.02), 30, 10); for (let i = 0; i < 3; i++) put(st, new THREE.TorusGeometry(0.058 - i * 0.004, 0.016, 8, 20), m.metal, [0.0 + i * 0.025, 0.12 + i * 0.09, 0], [PI / 2, 0.25, 0]);
    const lu = at(st, [1.12, 0.68, 0]); limb(lu, m.accent, [[0, 0, 0], [0.05, -0.07, 0], [0.05, -0.14, 0]], () => 0.018, 8, 8); cyl(lu, m.metal, 0.045, 0.075, 0.07, [0.05, -0.16, 0]); put(lu, new THREE.SphereGeometry(0.125, 28, 20), lum, [0.05, -0.29, 0], null, [1, 1.12, 1]).castShadow = false; both((k) => limb(lu, lum, [[0.05, -0.4, 0], [0.03, -0.48, k * 0.04], [0.06, -0.56, k * 0.05]], taper(0.02, 0.008), 8, 6).castShadow = false);
    const lamp = new THREE.PointLight(glow, 1.6, 2.6, 1.8); lamp.position.set(0.16, -0.3, 0); lu.add(lamp);
    st.userData.tick = (dt, now, s) => { st.rotation.z = sin(now * 1.3) * 0.05 + s.spin * 0.012; st.rotation.x = sin(now * 0.9) * 0.1; lu.rotation.x = sin(now * 1.8 - 0.8) * 0.3; lu.rotation.z = sin(now * 1.3 - 0.9) * 0.18 - s.spin * 0.02; lum.emissiveIntensity = 0.95 + sin(now * 2.2) * 0.25; lamp.intensity = 1.6 + sin(now * 2.2) * 0.5; };
    /* gills, flank lights and side fins */
    const dots = []; both((k) => { for (let i = 0; i < 3; i++) { const x = 0.02 - i * 0.12; tube(g, m.dark, [0.98, 0.85, 0.7, 0.58].map((y, j) => [x - [0, 0.05, 0.05, 0][j], y, k * (z(x, y) + 0.004)]), 0.02); } for (let i = 0; i < 8; i++) { const x = -1.85 + i * 0.27, y = 0.9 + i * 0.022 + sin(i * 0.9) * 0.02; dots.push([[x, y, k * (z(x, y) + 0.005)], [0, 1, 0], 0.036 - Math.abs(i - 4) * 0.003]); } });
    many(g, new THREE.SphereGeometry(1, 12, 10), lum, dots).castShadow = false;
    both((k) => { const f = at(g, [-0.3, 0.72, k * 0.9], [0, 0, -0.2]), w = at(f, [0, 0, 0]); fin(w, m.accent, m.trim, [0.12, 0.02], [-0.12, -0.02], [[-0.06, 0.46], [-0.27, 0.42], [-0.42, 0.26], [-0.46, 0.06]]); f.userData.tick = (dt, now, s) => { w.rotation.x = k * (0.75 + sin(now * (2 + s.spin * 0.3) + k * 0.4) * 0.22); w.rotation.y = k * 0.3; }; });
    /* low dorsal sail */
    fin(at(g, [-1.3, 1.02, 0]), m.accent, m.trim, [0.34, 0.06], [-0.42, -0.06], [[0.16, 0.36], [-0.1, 0.36], [-0.34, 0.29], [-0.56, 0.18]]);
    /* two-joint tail */
    const t1 = at(g, [-1.86, 0.76, 0]), t2 = at(t1, [-0.3, 0.02, 0]); limb(t1, m.solid, [[0.14, 0, 0], [-0.12, 0.01, 0], [-0.36, 0.02, 0]], taper(0.2, 0.09), 12, 18); fin(t2, m.accent, m.trim, [0.02, 0.09], [0.02, -0.09], [[-0.42, 0.62], [-0.44, 0.34], [-0.36, 0.1], [-0.36, -0.1], [-0.42, -0.26], [-0.38, -0.44]], 0.035);
    t1.userData.tick = (dt, now, s) => { const w = now * 2.4 + s.spin * 0.05, k = 1 + s.spin * 0.03; t1.rotation.y = sin(w) * 0.2 * k; t2.rotation.y = sin(w - 1.1) * 0.36 * k; };
    both((k) => { box(g, m.tail, [0.05, 0.1, 0.16], [-1.93, 0.88, k * 0.27], [0, k * 0.3, 0], 0.024); thruster(g, m, [-2.0, 0.54, k * 0.3], 0.13, u.thrusters); box(g, m.trim, [1.0, 0.09, 0.14], [-0.24, 0.32, k * 0.9], null, 0.04); }); mirrors(g, m, 0.52, 1.3, 0.84);
    u.roof = [-0.2, 1.645, 0]; u.tail = [-1.62, 0.98, 0.6];
  },
  /* Crab: a domed shell on leg-shaped fenders, claws first */
  scuttle(g, m, b, u) {
    const ivory = bone(), U = [-1.62, 1.55], R = 0.42, wx = [-0.98, 0.95], wz = 0.98;
    const H = { x: U, top: [[-1.62, 0.72], [-1.3, 0.93], [-0.7, 1.08], [0.2, 1.1], [0.95, 1.0], [1.55, 0.74]], bot: [[-1.62, 0.5], [-1.2, 0.34], [1.15, 0.32], [1.55, 0.46]], w: [...round(-0.5, -1.62, 1.04, 2.7), ...round(0.35, 1.55, 1.04, 2.7)], taper: 0.7, r: 0.14, belly: 0.05, crown: 0.07, end: 0.08 };
    g.add(loft({ ...H, u: U, cuts: knots(H.w), arches: wx.map((x) => [x, R, 0.5]) }, m));
    /* canopy */
    g.add(loft({ x: [-0.78, 0.86], top: [[-0.78, 1.05], [-0.4, 1.4], [-0.05, 1.5], [0.2, 1.48], [0.86, 1.03]], bot: 0.95, w: [[-0.78, 0.46], [0, 0.66], [0.86, 0.5]], taper: 0.66, r: 0.12, u: U, end: 0.03, cuts: [-0.42, 0.18, -0.12, -0.05], pick: (x, k, t) => (k === 'top' && x > -0.42 && x < 0.18) || (x > -0.12 && x < -0.05) || x < -0.42 ? 'paint' : 'glass' }, m));
    /* wheels, each under a jointed leg that ends in a pointed toe */
    wx.forEach((x, i) => { const d = i ? 1 : -1; cyl(g, m.steel, 0.05, 0.05, wz * 1.8, [x, R, 0], [PI / 2, 0, 0], 12); both((k) => {
      const w = wheel(R, 0.34, b.wheels, m); w.position.set(x, R, k * wz); if (k < 0) w.rotation.y = PI; g.add(w); u.spin.push([w, k]);
      const J = [[x - d * 0.62, 0.68, k * 0.92], [x - d * 0.34, 0.98, k * 1.04], [x + d * 0.3, 1.0, k * 1.06], [x + d * 0.62, 0.62, k * 1.04], [x + d * 0.7, 0.1, k * 1.0]], bow = (p, q, h) => [p, [(p[0] + q[0]) / 2 + h[0], (p[1] + q[1]) / 2 + h[1], (p[2] + q[2]) / 2], q];
      limb(g, m.solid, bow(J[0], J[1], [0, 0.05]), (t) => 0.11 + 0.03 * sin(t * PI), 12); limb(g, m.accent, bow(J[1], J[2], [0, 0.06]), (t) => 0.13 + 0.05 * sin(t * PI), 16, 18); limb(g, m.accent, bow(J[2], J[3], [d * 0.05, 0.04]), (t) => 0.115 + 0.03 * sin(t * PI), 12); limb(g, m.solid, bow(J[3], J[4], [d * 0.05, 0]), taper(0.1, 0.012, 1.3), 14);
      [1, 2, 3].forEach((j) => put(g, new THREE.SphereGeometry(j === 3 ? 0.125 : 0.148, 24, 16), m.trim, J[j])); }); });
    /* claws: a fixed upper pincer and a snapping lower one */
    both((k) => { const sh = at(g, [1.22, 0.7, k * 0.52]); limb(sh, m.solid, [[-0.1, 0, 0], [0.24, 0.02, k * 0.13], [0.42, 0.1, k * 0.16]], (t) => 0.1 + 0.03 * sin(t * PI), 14); put(sh, new THREE.SphereGeometry(0.14, 22, 16), m.trim, [0.42, 0.1, k * 0.16]);
      const c = at(sh, [0.46, 0.12, k * 0.16], [0, k * 0.34, 0]), P = { u: [0, 1], r: 0.12, crown: 0.02, pick: () => 'accent' };
      put(c, new THREE.SphereGeometry(0.29, 32, 24), m.accent, [0.24, 0.03, 0], null, [1.1, 0.92, 0.74]);
      const up = at(c, [0.3, 0.1, 0]), lo = at(c, [0.3, -0.06, 0]);
      up.add(loft({ ...P, x: [-0.12, 0.72], top: [[-0.12, 0.12], [0.16, 0.22], [0.42, 0.18], [0.72, -0.08]], bot: [[-0.12, -0.12], [0.2, 0.0], [0.45, -0.01], [0.72, -0.11]], w: [[-0.12, 0.17], [0.15, 0.18], [0.72, 0.03]], taper: 0.75, n: 28 }, m)); lo.add(loft({ ...P, x: [-0.1, 0.6], top: [[-0.1, 0.06], [0.2, -0.08], [0.4, -0.08], [0.6, 0.02]], bot: [[-0.1, -0.16], [0.18, -0.24], [0.4, -0.19], [0.6, 0.0]], w: [[-0.1, 0.13], [0.15, 0.14], [0.6, 0.025]], taper: 0.9, n: 28 }, m));
      const nub = spike(); many(up, nub, ivory, [0.14, 0.27, 0.4, 0.53].map((x, i) => [[x, 0.02 - i * 0.012, 0], [0, -1, 0], [0.085, 0.09, 0.085]])); many(lo, nub, ivory, [0.16, 0.28, 0.4].map((x) => [[x, -0.1, 0], [0, 1, 0], [0.075, 0.08, 0.075]]));
      sh.userData.tick = (dt, now, s) => { const q = 0.5 + 0.5 * sin(now * 1.5 + (k > 0 ? 0 : 1.9)), o = q * q * (3 - 2 * q); up.rotation.z = 0.06 + o * 0.3; lo.rotation.z = -0.06 - o * 0.36; sh.rotation.z = 0.12 + sin(now * 0.8 + k) * 0.05 + s.spin * 0.012; sh.rotation.y = k * sin(now * 0.6 + k) * 0.05; }; });
    /* periscope eyes */
    both((k) => { cyl(g, m.trim, 0.085, 0.11, 0.08, [0.9, 1.05, k * 0.3], [0, 0, -0.2]); limb(g, m.solid, [[0.88, 1.02, k * 0.3], [0.9, 1.25, k * 0.33], [0.9, 1.5, k * 0.35]], () => 0.05, 10, 14); [1.2, 1.3].forEach((y) => put(g, new THREE.TorusGeometry(0.052, 0.014, 8, 22), m.metal, [0.9, y, k * 0.33], [PI / 2, 0, 0])); const e = at(g, [0.9, 1.6, k * 0.35]);
      put(e, new THREE.SphereGeometry(0.17, 28, 20), m.solid, [-0.02, 0, 0]); put(e, new THREE.SphereGeometry(0.145, 28, 20), m.head, [0.05, 0, 0]); put(e, new THREE.TorusGeometry(0.147, 0.02, 10, 32), m.metal, [0.05, 0, 0], [0, PI / 2, 0]); put(e, new THREE.SphereGeometry(0.072, 28, 20), m.dark, [0.165, 0, 0], null, [0.6, 1, 1]);
      e.userData.tick = (dt, now) => { e.rotation.y = sin(now * 0.7) * 0.5 + sin(now * 1.9 + k * 1.4) * 0.18; e.rotation.z = sin(now * 1.1 + k) * 0.13; }; });
    /* shell rim spikes and barnacle bolts */
    const z = wall(H), sp = []; both((k) => { [-0.36, -0.14, 0.08, 0.3].forEach((x) => sp.push([[x, 0.66, k * (z(x, 0.66) - 0.02)], [0, 0.25, k], [0.13, 0.15, 0.13]])); [-0.55, -0.2, 0.2].forEach((a) => sp.push([[-1.5 + Math.abs(a) * 0.1, 0.84, k * (0.38 + a)], [-1, 0.5, 0], [0.1, 0.13, 0.1]])); }); many(g, spike(), ivory, sp);
    both((k) => { [[-0.98, 0.42, 0.1], [-1.2, 0.2, 0.065], [-0.86, 0.17, 0.05]].forEach(([x, w, r]) => { const y = curve(H.top)(x) + 0.05; put(g, new THREE.SphereGeometry(r, 18, 10, 0, PI * 2, 0, PI / 2), m.accent, [x, y - 0.005 - w * 0.04, k * w], null, [1, 0.6, 1]); }); });
    /* grin grille, lamps, sills, exhausts */
    box(g, m.dark, [0.1, 0.13, 0.62], [1.535, 0.6, 0], null, 0.05); for (let i = -3; i <= 3; i++) box(g, m.metal, [0.03, 0.11, 0.022], [1.588, 0.6, i * 0.08], null, 0.008); box(g, m.trim, [0.22, 0.1, 0.86], [1.46, 0.4, 0], null, 0.045);
    both((k) => { box(g, m.trim, [0.86, 0.09, 0.16], [-0.01, 0.34, k * 0.98], null, 0.04); box(g, m.tail, [0.05, 0.07, 0.24], [-1.58, 0.7, k * 0.34], [0, k * 0.2, 0], 0.024); thruster(g, m, [-1.68, 0.52, k * 0.26], 0.13, u.thrusters); });
    u.roof = [-0.1, 1.53, 0]; u.tail = [-1.28, 0.97, 0.66];
  },
  /* Three-horned dinosaur pickup with an armoured frill */
  hornback(g, m, b, u) {
    const ivory = bone(), U = [-2.05, 1.95];
    const H = { x: U, top: [[-2.05, 0.98], [-1.8, 1.1], [-0.6, 1.12], [0.6, 1.2], [1.2, 1.17], [1.6, 1.05], [1.95, 0.86]], bot: [[-2.05, 0.64], [-1.7, 0.5], [1.5, 0.5], [1.95, 0.56]], w: [[-2.05, 0.7], [-1.4, 0.9], [0.2, 0.9], [1.2, 0.86], [1.6, 0.7], [1.95, 0.46]], taper: 0.88, r: 0.14, belly: 0.03, crown: 0.05, end: 0.12 };
    standard(g, m, { ...H, R: 0.53, wheels: [-1.28, 1.12], tyre: 0.42, poke: 0.18, flare: 0.09, flareMat: 'accent', arch: 1.15,
      cabin: { x: [-0.52, 0.86], top: [[-0.52, 1.68], [-0.4, 1.78], [0.1, 1.8], [0.32, 1.74], [0.86, 1.18]], bot: 1.06, w: [[-0.52, 0.8], [0.86, 0.76]], taper: 0.82, r: 0.11, roof: [-0.5, 0.26], pillars: [[-0.52, -0.36], [0.06, 0.14]] } }, b, u);
    /* frill: a flared shield behind the cab, edged with spikes */
    const F = (r0, r1, t, mat, x) => { const p = []; for (let i = 0; i <= 10; i++) { const k = i / 10; p.push([r0 + (r1 - r0) * k, 0.42 * k * k]); } for (let i = 10; i >= 0; i--) { const k = i / 10; p.push([r0 + (r1 - r0) * k, 0.42 * k * k + t]); } p.push(p[0].slice()); const a0 = PI / 2 - 1.5, geo = new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), 88, a0, 3), v = geo.attributes.position; for (let i = 0; i < v.count; i++) { const X = v.getX(i), Z = v.getZ(i), r = Math.hypot(X, Z), a = Math.atan2(X, Z), k = Math.max(0, (r - r0) / (r1 - r0)), s = 1 + 0.07 * k * k * Math.abs(Math.cos((a - PI / 2) * 9 / 3 * PI)); v.setX(i, X * s); v.setZ(i, Z * s); } geo.computeVertexNormals(); const f = put(g, geo, mat, [x, 1.02, 0], [0, 0, PI / 2]); return f; };
    F(0.5, 1.12, 0.07, m.paint, -0.5); F(0.5, 0.86, 0.05, m.accent, -0.45);
    const sp = []; for (let i = -4; i <= 4; i++) { const a = i * 3 / 9, r = 1.15; sp.push([[-0.95, 1.02 + r * Math.cos(a), r * sin(a)], [-0.45, Math.cos(a), sin(a)], [0.17, 0.2, 0.17]]); }
    /* back plates: a jagged row that shrinks toward the tail */
    const pl = new THREE.Shape(); pl.moveTo(-0.5, 0); pl.lineTo(-0.62, 0.45); pl.lineTo(-0.1, 1); pl.lineTo(0.42, 0.5); pl.lineTo(0.5, 0); pl.closePath(); const pg = new THREE.ExtrudeGeometry(pl, { depth: 0.16, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); pg.translate(0, 0, -0.08);
    many(g, pg, m.accent, [[-0.98, 0.42], [-1.28, 0.36], [-1.55, 0.3], [-1.8, 0.24]].map(([x, s]) => [[x, curve(H.top)(x) + 0.03, 0], [0, 1, 0], [s, s, s]]));
    /* swaying tail with a spiked club */
    const t1 = at(g, [-1.94, 0.84, 0]), t2 = at(t1, [-0.28, -0.03, 0]); limb(t1, m.solid, [[0.14, 0, 0], [-0.12, 0, 0], [-0.32, -0.03, 0]], taper(0.24, 0.15), 14, 20); limb(t2, m.solid, [[0.04, 0, 0], [-0.15, 0.0, 0], [-0.34, 0.08, 0]], taper(0.15, 0.09), 14, 18); put(t2, new THREE.SphereGeometry(0.15, 24, 18), m.accent, [-0.36, 0.09, 0], null, [1.2, 0.85, 1.1]);
    many(t1, pg, m.accent, [[[-0.08, 0.19, 0], [0, 1, 0], [0.18, 0.18, 0.18]], [[-0.24, 0.14, 0], [0, 1, 0], [0.14, 0.14, 0.14]]]); many(t2, spike(), ivory, [[[-0.36, 0.18, 0], [-0.2, 1, 0], [0.1, 0.18, 0.1]], [[-0.33, 0.1, 0.12], [-0.1, 0.2, 1], [0.1, 0.2, 0.1]], [[-0.33, 0.1, -0.12], [-0.1, 0.2, -1], [0.1, 0.2, 0.1]], [[-0.48, 0.1, 0], [-1, 0.15, 0], [0.1, 0.18, 0.1]]]);
    t1.userData.tick = (dt, now, s) => { const w = now * 1.6 + s.spin * 0.04; t1.rotation.y = sin(w) * 0.24; t2.rotation.y = sin(w - 0.9) * 0.4; t2.rotation.z = sin(w * 0.7) * 0.08; };
    /* horns with growth rings */
    both((k) => { limb(g, ivory, [[0.72, 1.2, k * 0.52], [1.05, 1.5, k * 0.58], [1.5, 1.72, k * 0.56], [1.98, 1.78, k * 0.48]], taper(0.115, 0.006, 1.2), 30, 18); put(g, new THREE.TorusGeometry(0.115, 0.035, 10, 28), m.accent, [0.76, 1.225, k * 0.522], [0, PI / 2, 0.75, 'ZYX']); });
    limb(g, ivory, [[1.6, 1.0, 0], [1.75, 1.24, 0], [1.92, 1.42, 0]], taper(0.13, 0.006, 1.1), 20, 18); put(g, new THREE.TorusGeometry(0.13, 0.035, 10, 28), m.accent, [1.63, 1.07, 0], [PI / 2, 0.45, 0]);
    /* beak bumper over a steel jaw */
    g.add(loft({ x: [1.66, 2.42], top: [[1.66, 0.98], [2.0, 0.88], [2.28, 0.68], [2.42, 0.42]], bot: [[1.66, 0.66], [2.1, 0.6], [2.3, 0.44], [2.42, 0.32]], w: [[1.66, 0.62], [2.0, 0.44], [2.3, 0.2], [2.42, 0.08]], taper: 0.7, r: 0.1, u: U, end: 0.08, n: 36, pick: () => 'ivory' }, { ivory }));
    g.add(loft({ x: [1.5, 2.22], top: 0.6, bot: [[1.5, 0.36], [2.22, 0.42]], w: [[1.5, 0.66], [1.9, 0.5], [2.22, 0.2]], taper: 1, r: 0.07, u: U, end: 0.1, pick: () => 'steel' }, m)); both((k) => put(g, new THREE.SphereGeometry(0.05, 14, 10), m.dark, [2.02, 0.79, k * 0.33], [0, k * 0.5, -0.3], [1.5, 0.8, 0.6]));
    /* brow-shaded eyes, toes, steps, lamps */
    const z = wall(H), sc = []; both((k) => { const e = at(g, [1.4, 1.13, k * 0.47], [0, -k * 0.4, 0]); e.scale.setScalar(1.35); put(e, new THREE.SphereGeometry(0.125, 24, 18), m.head); put(e, new THREE.TorusGeometry(0.125, 0.028, 10, 30), m.trim, [0.02, 0, 0], [0, PI / 2, 0]); put(e, new THREE.SphereGeometry(0.05, 14, 10), m.dark, [0.095, -0.01, 0], null, [0.7, 1.3, 0.8]); put(e, new THREE.SphereGeometry(0.155, 24, 10, 0, PI * 2, 0, PI / 2), m.accent, [0.01, 0.02, 0], [k * 0.3, 0, -0.1]);
      box(g, m.steel, [1.1, 0.08, 0.24], [-0.08, 0.48, k * 0.98], null, 0.035); box(g, m.tail, [0.06, 0.1, 0.24], [-2.04, 0.9, k * 0.4], [0, k * 0.12, 0], 0.03); thruster(g, m, [-2.08, 0.62, k * 0.4], 0.15, u.thrusters);
for (let i = 0; i < 9; i++) { const x = -0.52 + i * 0.115, y = i % 2 ? 0.72 : 0.9; sc.push([[x, y, k * (z(x, y) - 0.005)], [0, 1, 0], [0.115, 0.095, 0.045]]); } });
    many(g, new THREE.SphereGeometry(1, 18, 12), m.accent, sc);
    many(g, spike(), ivory, sp); mirrors(g, m, 0.62, 1.34, 0.94);
    u.roof = [-0.12, 1.825, 0]; u.tail = [-1.78, 1.1, 0.72];
  }
};
const D = (a, b) => [[a, 0.2], [a, 0.7], [b, 0.7], [b, 0.2], [a, 0.2]];
export const LINES = { gulper: [], scuttle: [D(0.42, 0.6)], hornback: [[[0.68, 0.74], [0.68, 1]]] };
