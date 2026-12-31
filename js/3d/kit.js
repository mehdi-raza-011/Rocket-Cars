/* Building blocks for the 3D models: smooth lofted bodies, boxes, tubes and thrusters. */
import * as THREE from '../../vendor/three.min.js';
const { toCreasedNormals, RoundedBoxGeometry } = THREE;
const C = window.CATALOG;
export const hex = (k) => C.PAINTS[k][1];

/* ---------- helpers ---------- */
/* Monotone cubic through points, so outlines are smooth but never overshoot */
export function curve(p) {
  if (typeof p === 'number') return () => p;
  const n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}
export const lerp = (a, b, t) => a + (b - a) * t;

/* Lofts rounded cross-sections along x. pick(x, zone, t) names the material of each face;
   zone is 'under', 'side' or 'top'. Arches cut wheel openings out of the lower edge. */
export function loft(o, mats) {
  const top = curve(o.top), bot = curve(o.bot), wid = curve(o.w), tw = curve(o.taper == null ? 0.9 : o.taper), r0 = o.r || 0.1, crown = o.crown == null ? 0.03 : o.crown, belly = o.belly || 0;
  const xs = new Set(), a = o.x[0], b = o.x[1], N = o.n || 64;
  for (let i = 0; i <= N; i++) xs.add(+lerp(a, b, i / N).toFixed(4));
  (o.arches || []).forEach(([cx, , r]) => { for (let i = 0; i <= 22; i++) xs.add(+(cx - r * Math.cos(Math.PI * i / 22)).toFixed(4)); xs.add(+(cx - r - 0.004).toFixed(4)); xs.add(+(cx + r + 0.004).toFixed(4)); });
  (o.cuts || []).forEach((c) => xs.add(c));
  const X = [...xs].filter((x) => x >= a && x <= b).sort((p, q) => p - q);
  const floor = (x) => { let y = bot(x); (o.arches || []).forEach(([cx, cy, r]) => { const d = Math.abs(x - cx); if (d <= r + 0.0005) y = Math.max(y, cy + Math.sqrt(Math.max(0, r * r - d * d))); }); return y; };
  const half = []; /* [kind, param] from bottom centre to top centre */
  for (let i = 0; i < 4; i++) half.push(['u', i / 4]);
  for (let i = 0; i <= 5; i++) half.push(['c1', i / 5]);
  for (let i = 1; i < 10; i++) half.push(['s', i / 10]);
  for (let i = 0; i <= 5; i++) half.push(['c2', i / 5]);
  for (let i = 1; i <= 6; i++) half.push(['t', i / 6]);
  const M = half.length - 1, ring = 2 * M, pos = [], uv = [], info = [];
  const end = o.end == null ? 0.12 : o.end;
  X.forEach((x) => {
    /* ease the last few centimetres in, so the ends are rounded instead of cut off */
    const e = Math.min(1, Math.min(x - a, b - x) / end), k = Math.sqrt(1 - (1 - e) * (1 - e)), sq = 1 - (o.pinch == null ? 0.16 : o.pinch) * (1 - k);
    let y0 = floor(x), y1 = Math.max(top(x), y0 + 0.02); const mid = (y0 + y1) / 2; if (!(o.arches || []).some(([cx, , r]) => Math.abs(x - cx) <= r + 0.01)) y0 = lerp(mid, y0, sq); y1 = lerp(mid, y1, sq);
    const W = wid(x) * sq, h = y1 - y0, r = Math.min(r0, h * 0.45, W * 0.45);
    const zAt = (y, z) => { const t = (y - y0) / h; return z * lerp(1, tw(x), t * t * (3 - 2 * t) * 0.5 + t * 0.5) + (z > W * 0.5 ? belly * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) : 0); };
    const pts = half.map(([kd, p]) => {
      let y, z, v;
      if (kd === 'u') { z = (W - r) * p; y = y0; v = 0.15 * p; }
      else if (kd === 'c1') { const g = p * Math.PI / 2; z = W - r + r * Math.sin(g); y = y0 + r - r * Math.cos(g); }
      else if (kd === 's') { z = W; y = lerp(y0 + r, y1 - r, p); }
      else if (kd === 'c2') { const g = p * Math.PI / 2; z = W - r + r * Math.cos(g); y = y1 - r + r * Math.sin(g); }
      else { z = (W - r) * (1 - p); y = y1; v = 0.72 + 0.28 * p; }
      const t = (y - y0) / h; if (v === undefined) v = 0.15 + 0.57 * t;
      const zz = zAt(y, z); if (kd === 't' || (kd === 'c2' && p > 0.5)) y += crown * (1 - Math.pow(z / W, 2));
      return [y, zz, v];
    });
    const u = o.u ? (x - o.u[0]) / (o.u[1] - o.u[0]) : (x - a) / (b - a);
    for (let i = 0; i < ring; i++) { const p = i <= M ? pts[i] : pts[ring - i]; pos.push(x, p[0], i <= M ? p[1] : -p[1]); uv.push(u, p[2]); }
  });
  const faces = {}, add = (m, ...i) => (faces[m] = faces[m] || []).push(...i), pick = o.pick || ((x, z) => (z === 'under' ? 'trim' : 'paint'));
  for (let c = 0; c < X.length - 1; c++) for (let i = 0; i < ring; i++) {
    const j = (i + 1) % ring, hi = i < M ? i : ring - 1 - i, kd = half[Math.min(hi, M - 1)][0];
    const zone = kd === 'u' || (kd === 'c1' && half[hi][1] < 0.4) ? 'under' : kd === 't' || (kd === 'c2' && half[hi][1] >= 0.4) ? 'top' : 'side';
    const p = c * ring + i, q = c * ring + j, s = p + ring, t = q + ring, vm = (uv[p * 2 + 1] + uv[q * 2 + 1]) / 2;
    add(pick((X[c] + X[c + 1]) / 2, zone, (vm - 0.15) / 0.57), p, s, q, q, s, t);
  }
  [0, X.length - 1].forEach((c) => { const base = c * ring, id = pos.length / 3; let cy = 0; for (let i = 0; i < ring; i++) cy += pos[(base + i) * 3 + 1] / ring; pos.push(X[c], cy, 0); uv.push(c ? 1 : 0, 0.4); const m = pick(X[c], 'end', 0.5); for (let i = 0; i < ring; i++) { const p = base + i, q = base + (i + 1) % ring; if (c) add(m, id, q, p); else add(m, id, p, q); } });
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const idx = [], list = []; Object.keys(faces).forEach((m) => { g.addGroup(idx.length, faces[m].length, list.length); faces[m].forEach((i) => idx.push(i)); list.push(mats[m]); }); g.setIndex(idx);
  const groups = g.groups.slice(); g = toCreasedNormals(g, 0.62); g.clearGroups(); groups.forEach((x) => g.addGroup(x.start, x.count, x.materialIndex));
  const mesh = new THREE.Mesh(g, list); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}

/* ---------- parts ---------- */
export const put = (g, geo, mat, p, r, s) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (r) m.rotation.set(...r); if (s) m.scale.set(...s); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
export const box = (g, mat, size, p, r, rad) => put(g, new RoundedBoxGeometry(size[0], size[1], size[2], 3, Math.min(rad == null ? 0.03 : rad, Math.min(...size) * 0.49)), mat, p, r);
export const both = (fn) => { fn(1); fn(-1); };
export const tube = (g, mat, pts, rad) => put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15), pts.length * 8, rad, 10), mat);
export const cyl = (g, mat, r1, r2, h, p, r, seg) => put(g, new THREE.CylinderGeometry(r1, r2, h, seg || 32), mat, p, r);

export function thruster(g, m, p, r, list) {
  cyl(g, m.steel, r * 0.78, r, 0.26, p, [0, 0, -Math.PI / 2]); put(g, new THREE.TorusGeometry(r * 0.97, r * 0.12, 10, 36), m.metal, [p[0] - 0.13, p[1], p[2]], [0, Math.PI / 2, 0]);
  cyl(g, m.dark, r * 0.86, r * 0.86, 0.02, [p[0] - 0.128, p[1], p[2]], [0, 0, Math.PI / 2]); cyl(g, m.burn, r * 0.42, r * 0.42, 0.02, [p[0] - 0.136, p[1], p[2]], [0, 0, Math.PI / 2]); list.push([p[0] - 0.16, p[1], p[2], r]);
}
export const flare = (g, mat, cx, cy, r, z, t) => put(g, new THREE.TorusGeometry(r + t * 0.35, t, 10, 40, Math.PI * 1.04), mat, [cx, cy, z], [0, 0, -0.02 * Math.PI], [1, 1, 1.5]);

