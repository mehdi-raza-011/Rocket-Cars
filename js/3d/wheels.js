/* Wheels. wheel(R, W, style, m) returns a group facing +z, centred at the origin; the caller rolls it around z.
   Shapes are written straight into triangle lists, one list per material, so a wheel is a handful of draw calls.
   Finished geometry is cached by size and style, so all wheels of a car (and its spare) share it. */
import * as THREE from '../../vendor/three.min.js';
import { lerp } from './kit.js';
const PI2 = Math.PI * 2, { sin, cos, min, max, pow } = Math;

/* ---------- geometry writer ---------- */
/* Points are [x, y, z, f]; f is only used by glowing parts, as brightness or phase. */
class Pen {
  constructor() { this.list = {}; this.turn = 0; this.floor = -9; }
  tri(k, a, b, c) {
    const same = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-7; if (same(a, b) || same(b, c) || same(a, c)) return;
    const l = this.list[k] = this.list[k] || { p: [], f: [] }, s = sin(this.turn), t = cos(this.turn);
    [a, b, c].forEach((v) => { l.p.push(v[0] * t - v[1] * s, v[0] * s + v[1] * t, v[2]); l.f.push(v[3] || 0); });
  }
  quad(k, a, b, c, d) { this.tri(k, a, b, c); this.tri(k, a, c, d); }
  /* n copies around the axle */
  ring(n, fn, off) { for (let i = 0; i < n; i++) { this.turn = (i + (off || 0)) / n * PI2; fn(i); } this.turn = 0; }
  /* Revolves [r, z, f] points; the surface faces right of the travel direction. k may be one name or one per step. */
  spin(k, prof, seg, at) {
    const [x, y, z] = at || [0, 0, 0], q = (i, p) => { const a = i / seg * PI2; return [x + cos(a) * p[0], y + sin(a) * p[0], z + p[1], p[2]]; };
    for (let j = 0; j < prof.length - 1; j++) { const n = Array.isArray(k) ? k[j] : k; if (n) for (let i = 0; i < seg; i++) this.quad(n, q(i, prof[j]), q(i + 1, prof[j]), q(i + 1, prof[j + 1]), q(i, prof[j + 1])); }
  }
  bolt(k, r, h, at, seg) { this.spin(k, [[r, 0], [r, h * 0.65], [r * 0.72, h], [0, h]], seg || 6, at); }
  /* Block from four floor and four roof corners, counter-clockwise from outside */
  block(k, b, t, top) { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(k, b[i], b[j], t[j], t[i]); } this.quad(top || k, ...t); }
  /* Raised plate over a sector of the face */
  sector(k, a0, a1, r0, r1, z0, z1, e, f, top) {
    const c = (a, r, z) => [cos(a) * r, sin(a) * r, z, f], q = e / r0, p = e / r1;
    this.block(k, [c(a0, r0, z0), c(a0, r1, z0), c(a1, r1, z0), c(a1, r0, z0)], [c(a0 + q, r0 + e, z1), c(a0 + p, r1 - e, z1), c(a1 - p, r1 - e, z1), c(a1 - q, r0 + e, z1)], top);
  }
  /* Spoke: fn(t) gives { r, a: sweep angle, w: half width, z: face height, d: thickness, p: pitch, u: sideways shift } */
  spoke(sec, n, fn) {
    const row = (t) => { const o = fn(t), a = o.a || 0; return sec.pts.map(([kw, du, kd, dz]) => { const u = kw * o.w + min(1, o.w / (sec.b * 3)) * du, r = o.r, v = u + (o.u || 0); return [cos(a) * r - sin(a) * v, sin(a) * r + cos(a) * v, max(this.floor, o.z - kd * o.d - dz + u * (o.p || 0))]; }); };
    let last = row(0); const cap = (q, flip) => { for (let i = 1; i < q.length - 1; i++) flip ? this.tri(sec.mats[0], q[0], q[i + 1], q[i]) : this.tri(sec.mats[0], q[0], q[i], q[i + 1]); };
    cap(last); for (let s = 1; s <= n; s++) { const q = row(s / n); for (let i = 0; i < q.length - 1; i++) this.quad(sec.mats[i], last[i], q[i], q[i + 1], last[i + 1]); last = q; } cap(last, true);
  }
  done() { const out = {}; Object.keys(this.list).forEach((k) => { const l = this.list[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.p, 3)); if (/^glow/.test(k)) g.setAttribute('f', new THREE.Float32BufferAttribute(l.f, 1)); out[k] = /^glow/.test(k) ? g : THREE.toCreasedNormals(g, 0.6); }); return out; }
}
/* Spoke cross-sections, from the left foot over the top to the right foot. b is the machined edge. */
const flat = (b, top) => ({ b, pts: [[-1, 0, 1, 0], [-1, 0, 0, b], [-1, b, 0, 0], [1, -b, 0, 0], [1, 0, 0, b], [1, 0, 1, 0]], mats: ['rim', 'metal', top || 'rim', 'metal', 'rim'] });
const channel = (b, g) => ({ b, pts: [[-1, 0, 1, 0], [-1, 0, 0, b], [-1, b, 0, 0], [-0.32, 0, 0, 0], [-0.22, 0, 0, g], [0.22, 0, 0, g], [0.32, 0, 0, 0], [1, -b, 0, 0], [1, 0, 0, b], [1, 0, 1, 0]], mats: ['rim', 'metal', 'rim', 'metal', 'dark', 'metal', 'rim', 'metal', 'rim'] });
const ridge = (b, l, r) => ({ b, pts: [[-1, 0, 1, 0], [-1, 0, 0.55, 0], [0, 0, 0, 0], [1, 0, 0.55, 0], [1, 0, 1, 0]], mats: ['rim', l, r, 'rim'] });

const store = new Map();
function cached(key, draw) {
  let v = store.get(key); if (v) store.delete(key); else { const p = new Pen(); draw(p); v = p.done(); }
  store.set(key, v); if (store.size > 48) store.delete(store.keys().next().value); return v;
}

/* ---------- parts every wheel has ---------- */
/* Tyre with a ribbed sidewall and chunky arrow tread; highest point is exactly R */
function tyre(p, R, h) {
  p.spin('tyre', [[0.78, -0.8], [0.84, -0.96], [0.93, -0.94], [0.945, -0.7], [0.945, 0.7], [0.93, 0.94], [0.905, 0.985], [0.895, 0.95], [0.875, 0.95], [0.865, 1], [0.835, 1], [0.825, 0.94], [0.79, 0.86]].map(([r, z]) => [r * R, z * h]), 48);
  const n = 20, c = (a, z, r) => [cos(a) * r * R, sin(a) * r * R, z * h], lug = (q, r0, r1, e) => { const ma = q.reduce((s, v) => s + v[0], 0) / 4, mz = q.reduce((s, v) => s + v[1], 0) / 4; p.block('tyre', q.map((v) => c(v[0], v[1], v[2] || r0)), q.map((v) => c(lerp(v[0], ma, e), lerp(v[1], mz, e), v[3] || r1))); }, u = PI2 / n;
  [1, -1].forEach((s) => p.ring(n, () => {
    const f = (l) => (s > 0 ? l : l.map((v) => [v[0], -v[1], v[2], v[3]]).reverse());
    lug(f([[0.02 * u, 0.04], [0.5 * u, 0.04], [0.86 * u, 0.5], [0.36 * u, 0.5]]), 0.935, 1, 0.12);
    lug(f([[0.4 * u, 0.58], [0.92 * u, 0.58], [1.02 * u, 0.97, 0.9, 0.965], [0.5 * u, 0.97, 0.9, 0.965]]), 0.935, 1, 0.1);
  }, s > 0 ? 0 : 0.5));
  /* raised sidewall ribs in three groups, with a coloured dash between them */
  p.ring(36, (i) => { if (i % 12 < 7) p.sector('trim', 0.03, 0.13, 0.835 * R, 0.865 * R, 0.98 * h, 1.05 * h, 0.003 * R); else if (i % 12 > 7 && i % 12 < 11) p.sector('rim', 0, PI2 / 36, 0.843 * R, 0.857 * R, 0.98 * h, 1.03 * h, 0.002 * R); });
}
/* Stepped lip, machined edges, barrel, back plate, ring of lip bolts and (for open faces) a drilled brake disc */
function lip(p, R, h, F, open) {
  p.spin(['rim', 'rim', 'rim', 'metal', 'rim', 'rim', 'metal', 'steel', 'steel', 'dark'], [[0.8 * R, 0.8 * h], [0.8 * R, 1.0 * h], [0.79 * R, 1.05 * h], [0.765 * R, 1.05 * h], [0.75 * R, 0.98 * h], [0.745 * R, 0.8 * h], [F + 0.01 * R, 0.76 * h], [F, 0.7 * h], [F * 0.97, -0.3 * h], [F * 0.93, -0.88 * h], [0, -0.9 * h]], 48);
  p.spin('dark', [[0, -0.94 * h], [0.79 * R, -0.8 * h]], 32);
  p.ring(16, () => p.bolt('metal', 0.013 * R, 0.07 * h, [0.725 * R, 0, 0.785 * h]));
  if (!open) return;
  p.spin(['steel', 'metal', 'steel', 'dark'], [[0.8 * F, -0.72 * h], [0.8 * F, -0.6 * h], [0.46 * F, -0.45 * h], [0.42 * F, -0.62 * h], [0, -0.62 * h]], 40);
  p.ring(12, () => [0.54, 0.63, 0.72].forEach((q, i) => p.spin('dark', [[0.02 * F, 0], [0, 0.001]], 6, [cos(i * 0.16) * q * F, sin(i * 0.16) * q * F, lerp(-0.45, -0.6, (q - 0.46) / 0.34) * h + 0.02 * F])));
}
/* Hub with a stepped collar, a centre nut and a circle of wheel bolts */
function hub(p, F, z, r, n, hgt) {
  const k = hgt || 0.1 * F;
  p.spin(['rim', 'metal', 'rim', 'metal', 'dark'], [[r, z - k * 1.6], [r, z], [r * 0.92, z + k * 0.2], [r * 0.5, z + k * 0.2], [r * 0.45, z + k * 0.1], [0, z + k * 0.1]], 30);
  p.bolt('metal', r * 0.36, k * 1.1, [0, 0, z + k * 0.1]); p.bolt('rim', r * 0.2, k * 0.35, [0, 0, z + k * 1.15], 12);
  if (n) p.ring(n, () => p.bolt('metal', r * 0.115, k * 0.55, [r * 0.71, 0, z + k * 0.2]));
}

/* ---------- faces: (p pen, F face radius, h half width, z height of the dished face at 0..1 of F) ---------- */
const FACE = {
  /* Five beefy spokes with a machined channel, flared into the lip */
  five(p, F, h, z) {
    const s = channel(0.03 * F, 0.07 * F);
    p.ring(5, () => { p.spoke(s, 8, (t) => { const q = lerp(0.2, 1.0, t); return { r: q * F, w: F * (0.15 + 0.1 * pow(t, 2.4) + 0.03 * pow(1 - t, 3)), z: z(q), d: 0.2 * F }; }); p.bolt('metal', 0.035 * F, 0.05 * F, [0.86 * F, 0, z(0.86) - 0.07 * F]); }, 0.25);
    hub(p, F, z(0.1) + 0.05 * F, 0.27 * F, 5);
  },
  /* Armoured aero disc: ten overlapping plates over a coloured dish */
  disc(p, F, h, z) {
    p.spin(['rim', 'metal', 'rim', 'metal', 'dark', 'metal', 'rim'], [[F, 0.66 * h], [0.9 * F, 0.62 * h], [0.88 * F, 0.5 * h], [0.84 * F, 0.48 * h], [0.82 * F, 0.36 * h], [0.4 * F, z(0.3) - 0.03 * F], [0.38 * F, z(0.3) + 0.03 * F], [0.2 * F, z(0.2) + 0.03 * F]], 48);
    const s = flat(0.022 * F);
    p.ring(10, () => { p.spoke(s, 5, (t) => { const q = lerp(0.4, 0.83, t); return { r: q * F, a: t * 0.12, w: q * F * 0.262, z: lerp(z(0.3) + 0.07 * F, 0.52 * h, t * t * 0.4 + t * 0.6), d: 0.08 * F, p: 0.14 }; }); p.bolt('metal', 0.028 * F, 0.035 * F, [0.94 * F, 0, 0.62 * h]); });
    hub(p, F, z(0.2) + 0.06 * F, 0.27 * F, 6);
  },
  /* Woven lattice: two layers of crossing blades, pinned where they meet */
  mesh(p, F, h, z) {
    const s = flat(0.016 * F), n = 12, sw = 0.46;
    [1, -1].forEach((k) => p.ring(n, () => p.spoke(s, 8, (t) => { const q = lerp(0.2, 1, t); return { r: q * F, a: k * sw * (t - 0.02), w: F * lerp(0.036, 0.05, t), z: z(q) + (k > 0 ? 0 : -0.035 * F), d: 0.09 * F }; })));
    const cross = (t) => { const q = lerp(0.2, 1, t); p.bolt('metal', 0.034 * F, 0.04 * F, [q * F, 0, z(q) - 0.005 * F], 8); };
    p.ring(n, () => cross(PI2 / n / 2 / sw + 0.02), 0.5); p.ring(n, () => cross(0.92), 0);
    hub(p, F, z(0.1) + 0.05 * F, 0.25 * F, 6);
  },
  /* Jet fan: pitched, swept blades in a shroud with a spinner nose */
  turbine(p, F, h, z) {
    const s = flat(0.014 * F);
    p.ring(15, () => p.spoke(s, 7, (t) => { const q = lerp(0.2, 0.96, t); return { r: q * F, a: 0.5 * t * t, w: F * lerp(0.06, 0.17, t), z: z(q) - 0.03 * F, d: 0.035 * F, p: lerp(0.95, 0.5, t) }; }));
    p.spin(['rim', 'metal', 'rim'], [[F, 0.74 * h], [0.93 * F, 0.74 * h], [0.915 * F, 0.68 * h], [0.915 * F, 0.3 * h]], 48);
    const z0 = z(0.1) - 0.06 * F, H = max(0.3 * F, 0.5 * h);
    p.spin(['rim', 'metal', 'rim', 'rim', 'rim', 'metal', 'metal'], [[0.29 * F, max(-0.86 * h, z0 - 0.1 * F)], [0.29 * F, z0 + 0.12 * F], [0.265 * F, z0 + 0.15 * F], [0.24 * F, z0 + H * 0.5], [0.185 * F, z0 + H * 0.74], [0.11 * F, z0 + H * 0.91], [0.05 * F, z0 + H * 0.98], [0, z0 + H]], 30);
  },
  /* Circular saw riding proud of the lip, held by a deep five-arm spider */
  saw(p, F, h, z) {
    const n = 20, u = PI2 / n, za = 1.0 * h, y = (r) => (1.06 + (1.06 - r) * 0.55) * h, c = (a, r, q) => [cos(a) * r * F, sin(a) * r * F, q == null ? y(r) : q];
    p.ring(n, (i) => {
      /* hooked tooth with a bright tip, over the tyre bead */
      const q = [[0, 1.02], [u * 0.02, 1.13], [u * 0.45, 1.09], [u, 1.02]], t = [[-u * 0.02, 1.04], [-u * 0.12, 1.21], [u * 0.26, 1.185], [u * 0.55, 1.07]];
      p.block('rim', q.map((v) => c(v[0], v[1], za)), q.map((v) => c(...v))); p.block('metal', t.map((v) => c(v[0], v[1], za)), t.map((v) => c(v[0], v[1], y(v[1]) + 0.05 * h)));
      if (i % 4 === 0) p.sector('dark', 0.1, 0.15, 0.84 * F, 1.0 * F, y(1), y(0.84) + 0.02 * h, 0.004 * F); else p.spin('dark', [[0.022 * F, 0], [0, 0.001]], 10, [cos(0.13) * 0.9 * F, sin(0.13) * 0.9 * F, y(0.9) + 0.02 * h]);
    });
    p.spin(['rim', 'rim', 'metal', 'rim', 'metal', 'rim', 'metal'], [[1.03 * F, za], [1.03 * F, y(1.03)], [0.79 * F, y(0.79)], [0.775 * F, y(0.79) + 0.07 * h], [0.72 * F, y(0.79) + 0.07 * h], [0.69 * F, y(0.79) - 0.06 * h], [0.67 * F, 0.5 * h], [0.7 * F, 0.45 * h]], 60);
    const s = ridge(0.03 * F, 'rim', 'metal');
    p.ring(5, () => p.spoke(s, 7, (t) => { const q = lerp(0.18, 0.71, t); return { r: q * F, a: 0.55 * t, w: F * lerp(0.1, 0.085, sin(t * 3)), z: lerp(z(0.1), 0.95 * h, pow(t, 1.5)), d: 0.13 * F }; }));
    hub(p, F, z(0.1) + 0.04 * F, 0.24 * F, 5);
  },
  /* Flower: three layers of cupped petals around a pin-cushion centre */
  blossom(p, F, h, z) {
    const petal = (k, r0, r1, w, z0, z1, off, n) => { const s = { b: 1, pts: [[-1, 0, 1.6, 0], [-1, 0, 0, 0], [-0.86, 0, 0.3, 0], [-0.4, 0, 1.15, 0], [0, 0, 1.45, 0], [0.4, 0, 1.15, 0], [0.86, 0, 0.3, 0], [1, 0, 0, 0], [1, 0, 1.6, 0]], mats: [k, 'metal', k, k, k, k, 'metal', k] }; p.ring(n, () => p.spoke(s, 9, (t) => ({ r: lerp(r0, r1, t) * F, w: F * w * max(0.04, pow(sin(Math.PI * min(1, 0.1 + 0.9 * pow(t, 1.25))), 0.62)), z: lerp(z0, z1, t * t * 0.7 + t * 0.3), d: 0.055 * F * (0.35 + sin(Math.PI * t)) })), off); };
    petal('rim', 0.2, 1.0, 0.31, z(0.1) - 0.02 * F, 0.74 * h, 0, 7); petal('tint', 0.14, 0.78, 0.22, z(0.1) + 0.05 * F, 0.66 * h, 0.5, 7); petal('rim', 0.08, 0.5, 0.15, z(0.1) + 0.12 * F, 0.55 * h, 0, 7);
    const c = z(0.1) + 0.1 * F; p.spin('metal', [[0.15 * F, c - 0.08 * F], [0.14 * F, c + 0.02 * F], [0.09 * F, c + 0.07 * F], [0, c + 0.09 * F]], 20); p.ring(9, () => p.bolt('tint', 0.02 * F, 0.05 * F, [0.115 * F, 0, c + 0.03 * F], 8)); p.ring(5, () => p.bolt('tint', 0.02 * F, 0.05 * F, [0.055 * F, 0, c + 0.07 * F], 8));
  },
  /* Daggers: each spoke is a blade split down the middle, points stabbing the lip */
  dagger(p, F, h, z) {
    const a = ridge(0.02 * F, 'rim', 'metal'), b = ridge(0.02 * F, 'metal', 'rim');
    p.ring(6, () => {
      [[a, -1], [b, 1]].forEach(([s, k]) => p.spoke(s, 8, (t) => { const q = lerp(0.24, 1.0, t), w = F * (t < 0.15 ? 0.095 : lerp(0.095, 0.005, pow((t - 0.15) / 0.85, 1.25))); return { r: q * F, u: k * (w + F * 0.012 + F * 0.022 * t), w, z: z(q) + 0.02 * F, d: 0.14 * F }; }));
      p.sector('metal', -0.42, 0.42, 0.27 * F, 0.335 * F, z(0.3) - 0.1 * F, z(0.3) + 0.075 * F, 0.012 * F);
    });
    /* short back-up blades between them, in steel */
    p.ring(6, () => p.spoke(ridge(0.02 * F, 'steel', 'steel'), 5, (t) => ({ r: lerp(0.24, 0.99, t) * F, w: F * lerp(0.05, 0.075, t), z: z(lerp(0.24, 1, t)) - 0.14 * F, d: 0.08 * F })), 0.5);
    hub(p, F, z(0.1) + 0.06 * F, 0.23 * F, 6);
  },
  /* Two sunken orbits, dark and studded, between coloured rails */
  comet(p, F, h) {
    p.spin(['rim', 'metal', 'dark', 'dark', 'metal', 'rim', 'metal', 'dark', 'dark', 'metal', 'rim', 'metal', 'rim'], [[F, 0.7 * h], [0.95 * F, 0.68 * h], [0.93 * F, 0.6 * h], [0.92 * F, 0.12 * h], [0.62 * F, 0.02 * h], [0.61 * F, 0.44 * h], [0.59 * F, 0.5 * h], [0.51 * F, 0.46 * h], [0.5 * F, -0.25 * h], [0.26 * F, -0.32 * h], [0.25 * F, 0.22 * h], [0.23 * F, 0.3 * h], [0.12 * F, 0.34 * h]].concat([[0, 0.34 * h]]), 48);
    p.ring(24, (i) => p.sector('steel', -0.018, 0.018, 0.65 * F, 0.7 * F, 0, 0.12 * h, 0.004 * F)); p.ring(24, () => p.sector('steel', -0.018, 0.018, 0.85 * F, 0.91 * F, 0, 0.2 * h, 0.004 * F)); p.ring(16, () => p.bolt('steel', 0.016 * F, 0.06 * h, [0.29 * F, 0, -0.32 * h]));
    p.ring(12, () => p.bolt('metal', 0.018 * F, 0.06 * h, [0.55 * F, 0, 0.47 * h])); p.ring(6, () => p.bolt('metal', 0.024 * F, 0.06 * h, [0.18 * F, 0, 0.31 * h])); p.bolt('metal', 0.1 * F, 0.16 * h, [0, 0, 0.34 * h]);
  },
  /* Funnel with swept guide fins; the light on its wall is a shader */
  vortex(p, F, h) {
    const y = (q) => (0.62 - 1.25 * pow(1 - q, 1.7)) * h, wall = []; for (let i = 0; i <= 12; i++) { const q = lerp(1, 0.14, i / 12); wall.push([q * F, y(q), 0]); } p.spin('glowA', wall, 48);
    const s = flat(0.012 * F); p.ring(6, () => p.spoke(s, 14, (t) => { const q = lerp(0.24, 1.0, t); return { r: q * F, a: -1.2 * Math.log(q), w: F * lerp(0.014, 0.05, t), z: y(q) + lerp(0.05, 0.13, sin(t * 2.4)) * F, d: 0.18 * F }; }));
    p.spin(['rim', 'metal', 'rim', 'metal', 'dark'], [[0.25 * F, y(0.22) - 0.05 * F], [0.23 * F, y(0.22) + 0.09 * F], [0.2 * F, y(0.22) + 0.11 * F], [0.17 * F, y(0.22) + 0.1 * F], [0.145 * F, y(0.22) + 0.03 * F], [0.145 * F, y(0.14) - 0.1 * F]], 30);
  },
  /* Armoured collar; core and shutters are separate moving parts */
  reactor(p, F, h) {
    p.spin(['rim', 'metal', 'rim', 'metal', 'rim', 'dark'], [[F, 0.72 * h], [0.93 * F, 0.72 * h], [0.91 * F, 0.64 * h], [0.76 * F, 0.58 * h], [0.735 * F, 0.5 * h], [0.735 * F, 0.38 * h], [0.97 * F, 0.38 * h]], 48);
    p.ring(6, () => { p.sector('rim', -0.27, 0.27, 0.755 * F, 0.93 * F, 0.55 * h, 0.8 * h, 0.018 * F); p.sector('dark', -0.12, 0.12, 0.81 * F, 0.875 * F, 0.7 * h, 0.81 * h, 0.006 * F); [-1, 1].forEach((k) => p.bolt('metal', 0.022 * F, 0.07 * h, [cos(k * 0.2) * 0.845 * F, sin(k * 0.2) * 0.845 * F, 0.8 * h])); }, 0.5);
  },
  /* Socket for the gimbal rings */
  gyro(p, F, h) {
    p.spin(['rim', 'metal', 'dark'], [[F, 0.7 * h], [0.965 * F, 0.68 * h], [0.95 * F, 0.6 * h], [0.95 * F, -0.86 * h]], 48);
    p.ring(24, () => p.sector('steel', -0.03, 0.03, 0.3 * F, 0.9 * F, -0.9 * h, -0.84 * h, 0.01 * F));
  },
  /* Stepped amphitheatre for the light bars */
  pulse(p, F, h) {
    const l = [[F, 0.7 * h]], k = []; for (let i = 4; i >= 0; i--) { const r = 0.2 + (i + 1) * 0.152, y = tier(i, h); l.push([r * F, y + 0.16 * h], [(r - 0.014) * F, y + 0.12 * h], [(r - 0.02) * F, y]); k.push('rim', 'metal', 'dark'); } l.push([0.2 * F, tier(0, h)]); k.push('dark'); p.spin(k, l, 48);
    hub(p, F, tier(0, h) + 0.12 * F, 0.2 * F, 6);
  }
};
const tier = (i, h) => (-0.5 + 0.26 * i) * h;

/* ---------- light ---------- */
/* Glow colour: the rim colour, lifted if it is dark, given some hue if it is nearly black */
function glowOf(rim) { const c = {}; rim.getHSL(c, THREE.SRGBColorSpace); return new THREE.Color().setHSL(c.h, c.l < 0.5 && c.s < 0.35 ? 0.75 : c.s, max(c.l, 0.56), THREE.SRGBColorSpace); }
function light(col, frag, opt, vert) {
  return new THREE.ShaderMaterial(Object.assign({ uniforms: { c: { value: col }, t: { value: 0 }, F: { value: 1 }, k: { value: 0 } },
    vertexShader: `attribute float f; uniform float t, F, k; varying float v; varying vec2 q; void main(){ v = f; vec3 p = position; q = p.xy / F; ${vert || ''} gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 c; uniform float t, k; varying float v; varying vec2 q; vec3 hot(float x){ return c * min(x, 1.) + vec3(max(x - 1., 0.)); } void main(){ ${frag} gl_FragColor.a = 1.;
      #include <colorspace_fragment>
    }` }, opt));
}
const SUM = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
const PLAIN = 'gl_FragColor = vec4(hot(v * (1. + k)), 1.);';
const ball = (p, k, r, z, f, sq, n) => { const l = []; for (let i = 0; i <= 8; i++) { const a = (i / 8 - 0.5) * Math.PI; l.push([max(0, cos(a) * r), z + sin(a) * r * (sq || 1), f * (0.62 + 0.38 * max(0, sin(a)))]); } p.spin(k, l, n || 20); };

/* ---------- moving parts: (add(key, draw, parent), F, h, col, key) => tick ---------- */
const MOVE = {
  comet(g, part, F, h, col) {
    const mat = light(col, PLAIN, SUM), orbit = (id, n, r, z, size, len, dir) => {
      const o = part('comet' + id, (p) => p.ring(n, () => {
        const S = 18, at = (t, rr, zz, f) => { const a = -dir * t * len; return [cos(a) * rr, sin(a) * rr, zz, f]; }, Q = (a, b, c, d) => (dir > 0 ? p.quad('glow', a, b, c, d) : p.quad('glow', d, c, b, a));
        for (let i = 0; i < S; i++) { const t = i / S, t1 = (i + 1) / S, fd = (x) => 1.15 * pow(1 - x, 1.6);
          /* tail tube, then light spilt on the track floor */
          for (let j = 0; j < 6; j++) { const P = (x, m) => { const b = m / 6 * PI2, w = size * (1 - x * 0.85); return at(x, r + cos(b) * w, z + sin(b) * w, fd(x)); }; Q(P(t, j), P(t, j + 1), P(t1, j + 1), P(t1, j)); }
          [-1, 1].forEach((k) => { const w = size * 2.1, y = z - size * 1.5, A = at(t, r, y, fd(t) * 0.6), B = at(t1, r, y, fd(t1) * 0.6), C = at(t1, r + k * w, y, 0), D = at(t, r + k * w, y, 0); if (k > 0) Q(D, A, B, C); else Q(A, D, C, B); }); }
        const s = []; for (let i = 0; i <= 6; i++) { const a = (i / 6 - 0.5) * Math.PI; s.push([max(0, cos(a)) * size * 1.35, sin(a) * size * 1.35, 1.6]); } p.spin('glow', s, 12, [r, 0, z]); p.spin('glow', [[size * 3.4, 0, 0], [size * 2, 0, 0.16], [0, 0, 0.7]], 16, [r, 0, z]);
      }), { glow: mat }); o.rotation.z = id; return o;
    };
    mat.side = THREE.DoubleSide;
    const a = orbit(1, 3, 0.775 * F, 0.12 * h + 0.07 * F, 0.05 * F, 1.7, 1), b = orbit(2, 2, 0.385 * F, -0.24 * h + 0.06 * F, 0.04 * F, 2.4, -1);
    return (dt, s) => { a.rotation.z += dt * (1.9 + s * 0.35); b.rotation.z -= dt * (2.7 + s * 0.45); };
  },
  vortex(g, part, F, h, col) {
    const wall = light(col, `float r = length(q), a = atan(q.y, q.x) / 6.28318, l = log(r) * 1.7; float x = fract(3. * a + l + t), y = fract(6. * a + l * 2. + t * 2. + .35), e = smoothstep(1.02, .85, r);
      float b = pow(x, 7.) * smoothstep(1., .95, x) * 1.8 + pow(y, 14.) * smoothstep(1., .92, y) * .4; b *= mix(1.15, .8, r) * e; b += .5 * smoothstep(.42, .12, r); gl_FragColor = vec4(c * .02 + hot(b), 1.);`); wall.uniforms.F.value = F; g.userData.wall = wall;
    const eye = light(col, PLAIN), o = part('eye', (p) => ball(p, 'glow', 0.12 * F, 0, 1.55, 0.8), { glow: eye }); o.position.z = (0.62 - 1.25 * pow(0.78, 1.7)) * h + 0.02 * F;
    let e = 0; return (dt, s) => { wall.uniforms.t.value = (wall.uniforms.t.value + dt * (0.55 + s * 0.09)) % 1; e += dt * 2; eye.uniforms.k.value = sin(e) * 0.12; };
  },
  reactor(g, part, F, h, col, m) {
    const n = 6, core = light(col, PLAIN), back = light(col, 'float r = length(q), a = atan(q.y, q.x) / 6.28318, s = step(.5, fract(r * 9.)), w = smoothstep(.0, .06, abs(fract(a * 9. + (s * 2. - 1.) * t / 6.28318) - .5) - .12); float l = smoothstep(.0, .12, .5 - abs(fract(r * 18.) - .5)); gl_FragColor = vec4(hot(1.25 * exp(-pow(r * 1.9, 2.)) + l * w * (.75 - r * .5) + k * (1. - r)), 1.);'); back.uniforms.F.value = F;
    part('back', (p) => p.spin('glow', [[0.93 * F, -0.4 * h], [0, -0.4 * h]], 36), { glow: back });
    const o = part('core', (p) => { ball(p, 'glow', 0.25 * F, 0, 1.5, min(1, 0.5 * h / (0.25 * F)), 24); }, { glow: core }); o.position.z = -0.12 * h;
    /* six shutter plates; they slide out under the collar */
    const geo = cached(['shutter', F, h].join(), (p) => { const s = 0.92, c = (a, r, z) => [cos(a) * r * F, sin(a) * r * F, z * h], A = Math.PI / 6; const q = (e, z) => [c(-A * s, 0.27 + e, z), c(-A * s, 0.74 - e, z), c(A * s, 0.74 - e, z), c(A * s, 0.27 + e, z)].map((v, i) => [v[0], v[1] + (i < 2 ? e * 0.7 : -e * 0.7) * F, v[2]]);
      p.block('rim', q(0, 0.12), q(0, 0.24)); p.block('metal', q(0, 0.24), q(0.022, 0.3)); p.block('rim', q(0.022, 0.3), q(0.024, 0.302)); p.sector('dark', -0.2, 0.2, 0.42 * F, 0.5 * F, 0.3 * h, 0.315 * h, 0.01 * F); p.sector('metal', -0.32, 0.32, 0.56 * F, 0.6 * F, 0.3 * h, 0.345 * h, 0.008 * F); });
    const ins = ['rim', 'metal', 'dark'].map((k) => { const x = new THREE.InstancedMesh(geo[k], m[k], n); x.frustumCulled = false; x.receiveShadow = true; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(x); return x; }), d = new THREE.Object3D();
    let a = 1.9, w = 0;
    return (dt, s) => { a += dt * (1.15 + s * 0.2); w += dt * (3 + s * 0.5); const v = 0.5 - 0.5 * cos(a), e = v * v * (3 - 2 * v);
      for (let i = 0; i < n; i++) { const b = i / n * PI2; d.position.set(cos(b) * e * 0.2 * F, sin(b) * e * 0.2 * F, 0); d.rotation.z = b; d.updateMatrix(); ins.forEach((x) => x.setMatrixAt(i, d.matrix)); } ins.forEach((x) => { x.instanceMatrix.needsUpdate = true; });
      o.scale.setScalar(0.86 + 0.16 * e); core.uniforms.k.value = -0.2 + 0.25 * e; back.uniforms.k.value = -0.22 + 0.3 * e; back.uniforms.t.value = w % PI2; };
  },
  gyro(g, part, F, h, col, m) {
    const mat = light(col, PLAIN), reach = h * 0.98, all = Object.assign({}, m, { glow: mat });
    /* a ring may tumble freely if it fits inside the tyre's width; larger ones swing as far as they can */
    const rings = [[0.86, 0.09, 1.1, 0.5], [0.655, 0.085, 1.5, 2.3], [0.46, 0.075, 2.0, -0.4]].map(([q, th, sp, off], i) => {
      const r = q * F, t = th * F, w = min(0.085 * F, 0.3 * h), top = r, r0 = r - t;
      const o = part('gyro' + i, (p) => {
        p.spin(['rim', 'metal', 'rim', 'glow', 'rim', 'metal', 'rim', 'metal', 'rim', 'glow', 'rim', 'metal'], [[top, -w * 0.7], [top, w * 0.7], [top - t * 0.15, w], [top - t * 0.38, w], [top - t * 0.68, w], [r0 + t * 0.12, w], [r0, w * 0.7], [r0, -w * 0.7], [r0 + t * 0.12, -w], [top - t * 0.68, -w], [top - t * 0.38, -w], [top - t * 0.15, -w], [top, -w * 0.7]].map(([x, z]) => [x, z, 1.12]), 48);
        /* pivot pins mark the axis each ring turns on */
        p.ring(2, () => [1, -1].forEach((k) => { if (k > 0) p.bolt('metal', t * 0.34, w * 0.35, [(top + r0) / 2, 0, w]); else p.sector('metal', -0.05, 0.05, r0 + t * 0.2, top - t * 0.2, w * 0.9, w * 1.25, t * 0.05); }));
      }, all), far = Math.hypot(top, w), hold = new THREE.Group();
      g.remove(o); hold.add(o); hold.rotation.z = off; hold.position.z = 0.06 * h; g.add(hold);
      return { o, hold, sp, a: [1.3, 2.2, 0.9][i], free: far < reach, max: Math.asin(min(1, max(0.1, (reach - w * 1.1) / top))), turn: [0.35, -0.5, 0.7][i] };
    });
    const c = part('gyrocore', (p) => { ball(p, 'glow', min(0.2 * F, 0.75 * h), 0, 1.5); p.spin(['metal', 'rim', 'metal'], [[0.29 * F, -0.02 * F], [0.29 * F, 0.02 * F], [0.235 * F, 0.02 * F], [0.235 * F, -0.02 * F]], 32); }, all); c.position.z = 0.06 * h;
    return (dt, s) => { const v = 1 + s * 0.16; rings.forEach((r) => { r.a += dt * r.sp * v; r.hold.rotation.z += dt * r.turn * v; r.o.rotation.x = r.free ? r.a : sin(r.a) * r.max; }); };
  },
  pulse(g, part, F, h, col) {
    /* f holds the ring number; each ring lights, and lifts, a beat after the one inside it */
    const wave = 'float w = pow(.5 + .5 * cos(6.28318 * (t - f * .2)), 3.); v = w;', mat = light(col, 'gl_FragColor = vec4(hot(.035 + v * 1.25), 1.);', null, wave + ' p.z += w * k;'); mat.uniforms.k.value = 0.16 * h; mat.uniforms.t.value = 0.42;
    part('bars', (p) => { for (let i = 0; i < 5; i++) { const n = 10 + i * 4, r = 0.2 + i * 0.152, y = tier(i, h); p.ring(n, () => p.sector('glow', -PI2 / n * 0.34, PI2 / n * 0.34, (r + 0.022) * F, (r + 0.118) * F, y - 0.12 * h, y + 0.1 * h, 0.012 * F, i), i % 2 ? 0.5 : 0); } }, { glow: mat });
    return (dt, s) => { mat.uniforms.t.value = (mat.uniforms.t.value + dt * (0.55 + s * 0.07)) % 1; };
  }
};

export function wheel(R, W, style, m) {
  if (!FACE[style]) style = 'five';
  const g = new THREE.Group(), h = W / 2, F = R * 0.7, D = min(h * 1.05, R * 0.26), z = (q) => 0.68 * h - D * (1 - pow(q, 1.7)), own = Object.assign({}, m);
  const part = (key, draw, mats, to) => { const geo = cached([key, R, W].join(), draw), o = new THREE.Group(); Object.keys(geo).forEach((k) => { const x = new THREE.Mesh(geo[k], mats[k]); x.castShadow = key === 'tyre'; x.receiveShadow = !/^glow/.test(k); o.add(x); }); (to || g).add(o); return o; };
  if (style === 'blossom') { own.tint = m.rim.clone(); const c = {}; m.rim.color.getHSL(c); own.tint.color.lerp(new THREE.Color(c.l > 0.7 ? '#8f86b8' : '#ffffff'), 0.42); }
  part('tyre', (p) => tyre(p, R, h), own);
  const tick = MOVE[style] && MOVE[style](g, part, F, h, glowOf(m.rim.color), own); if (g.userData.wall) { own.glowA = g.userData.wall; delete g.userData.wall; }
  const face = part(style, (p) => { p.floor = -0.86 * h; lip(p, R, h, F, !tick && style !== 'disc'); FACE[style](p, F, h, z); }, own);
  if (tick) face.userData.tick = (dt, now, s) => tick(dt, s.spin);
  return g;
}
