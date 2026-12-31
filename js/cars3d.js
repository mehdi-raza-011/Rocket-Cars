/* Original car models, built from code. Units are roughly metres: +x is forward, +y is up.
   makeCar(body, build) returns a THREE.Group with userData { spin, prop, thrusters, dispose }. */
import * as THREE from '../vendor/three.min.js';
const { toCreasedNormals, RoundedBoxGeometry } = THREE;

const C = window.CATALOG, hex = (k) => C.PAINTS[k][1];

/* ---------- helpers ---------- */
/* Monotone cubic through points, so outlines are smooth but never overshoot */
function curve(p) {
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
const lerp = (a, b, t) => a + (b - a) * t;

/* Lofts rounded cross-sections along x. pick(x, zone, t) names the material of each face;
   zone is 'under', 'side' or 'top'. Arches cut wheel openings out of the lower edge. */
function loft(o, mats) {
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

/* ---------- skins: drawn on a canvas that wraps from sill (bottom) to roof centre (top) ---------- */
function rng(s) { return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0) / 4294967296; }
function skin(b, lines) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), A = hex(b.paint), B = hex(b.accent), r = rng(91), Y = (v) => H * (1 - v);
  x.fillStyle = A; x.fillRect(0, 0, W, H); x.fillStyle = x.strokeStyle = B; x.lineJoin = 'round';
  const poly = (p) => { x.beginPath(); p.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * W, Y(v))); x.closePath(); x.fill(); };
  switch (b.skin) {
    case 'stripes': x.fillRect(0, Y(0.955), W, H * 0.085); x.fillRect(0, Y(0.3), W, H * 0.035); x.fillRect(0, Y(0.25), W, H * 0.012); break;
    case 'split': poly([[0, 0], [0.62, 0], [0.36, 1], [0, 1]]); poly([[0.65, 0], [0.675, 0], [0.415, 1], [0.39, 1]]); break;
    case 'carbon': { x.fillStyle = '#17181d'; x.fillRect(0, 0, W, H); const s = 16; for (let i = 0; i < W / s; i++) for (let j = 0; j < H / s; j++) { x.fillStyle = (i + j) % 4 < 2 ? '#2b2d35' : '#101116'; x.fillRect(i * s, j * s, s - 1, s - 1); } x.fillStyle = A; x.fillRect(0, Y(0.36), W, H * 0.4); x.fillStyle = B; x.fillRect(0, Y(0.38), W, H * 0.02); break; }
    case 'camo': { const shades = [B, new THREE.Color(A).lerp(new THREE.Color(B), 0.45).getStyle(), new THREE.Color(A).multiplyScalar(0.55).getStyle()]; for (let i = 0; i < 120; i++) { x.fillStyle = shades[i % 3]; const cx = r() * W, cy = r() * H; x.beginPath(); for (let k = 0; k <= 9; k++) { const a = k / 9 * 6.283, q = 45 + r() * 95; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q * 1.6, cy + Math.sin(a) * q * 0.75); } x.closePath(); x.fill(); } break; }
    case 'flames': { const draw = (scale, col) => { x.fillStyle = col; [[0.15, 0.72], [0.72, 1]].forEach(([v0, v1]) => { const n = 5, h = (v1 - v0) / n; x.beginPath(); x.moveTo(W, Y(v0)); for (let i = 0; i < n; i++) { const L = (0.3 + 0.32 * ((i * 7) % 5) / 4) * scale, y = v0 + i * h, tip = 1 - L; x.lineTo(W * 0.93, Y(y)); x.bezierCurveTo(W * (tip + 0.22), Y(y - h * 0.1), W * (tip + 0.12), Y(y + h * 0.75), W * tip, Y(y + h * 0.35)); x.bezierCurveTo(W * (tip + 0.1), Y(y + h * 1.1), W * (tip + 0.2), Y(y + h * 0.6), W * (0.93 - 0.04 * (i % 2)), Y(y + h)); } x.lineTo(W, Y(v1)); x.closePath(); x.fill(); }); }; draw(1.12, B); draw(0.72, new THREE.Color(B).lerp(new THREE.Color('#ffd34d'), 0.55).getStyle()); break; }
    case 'tiger': for (let i = 0; i < 17; i++) { const u = 0.03 + i * 0.058, w = 0.011 + r() * 0.012, len = 0.35 + r() * 0.3; [[1, -1], [0.15, 1]].forEach(([s, d], k) => { const L = k ? len * 0.62 : len; x.beginPath(); x.moveTo((u - w) * W, Y(s)); x.quadraticCurveTo((u + 0.035) * W, Y(s + d * L * 0.5), (u - 0.012 + r() * 0.03) * W, Y(s + d * L)); x.quadraticCurveTo((u + 0.055) * W, Y(s + d * L * 0.45), (u + w) * W, Y(s)); x.fill(); }); } break;
    case 'hex': { const s = 44; for (let j = 0; j < H / (s * 1.5) + 1; j++) for (let i = 0; i < W / (s * 1.732) + 1; i++) { const cx = (i + (j % 2) / 2) * s * 1.732, cy = j * s * 1.5, f = 1 - cx / W + (r() - 0.5) * 0.5; if (f < 0.42) continue; x.globalAlpha = f > 0.72 ? 1 : 0.55; x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * s * 0.88, cy + Math.sin(a) * s * 0.88); } x.closePath(); x.fill(); } x.globalAlpha = 1; break; }
    case 'circuit': x.lineWidth = 9; for (let i = 0; i < 64; i++) { let px = Math.round(r() * 40) * 52, py = Math.round(r() * 20) * 52; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 3; k++) { const l = (1 + Math.floor(r() * 4)) * 52; if (k % 2) { const d = r() < 0.5 ? 1 : -1; px += 52; py += 52 * d; } else px += l; x.lineTo(px, py); } x.stroke(); x.beginPath(); x.arc(px, py, 15, 0, 7); x.fill(); } break;
    case 'shatter': { const mix = new THREE.Color(); const n = 13, m = 8, P = []; for (let i = 0; i <= n; i++) { P.push([]); for (let j = 0; j <= m; j++) P[i].push([(i + (i && i < n ? (r() - 0.5) * 0.85 : 0)) / n, (j + (j && j < m ? (r() - 0.5) * 0.85 : 0)) / m]); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) [[P[i][j], P[i + 1][j], P[i][j + 1]], [P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]].forEach((t) => { const f = Math.min(1, Math.max(0, 1.15 - i / n * 1.35 + (r() - 0.5) * 0.55)); x.fillStyle = mix.set(A).lerp(new THREE.Color(B), f).getStyle(); poly(t); x.strokeStyle = x.fillStyle; x.lineWidth = 2; x.stroke(); }); break; }
  }
  /* panel gaps */
  x.strokeStyle = 'rgba(0,0,0,.62)'; x.lineWidth = 5;
  (lines || []).forEach((l) => { x.beginPath(); l.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * W, Y(v))); x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const FINISH = { gloss: { metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }, matte: { metalness: 0, roughness: 0.78, clearcoat: 0 }, metallic: { metalness: 0.72, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05 }, pearl: { metalness: 0.6, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 420] }, chrome: { metalness: 1, roughness: 0.09, clearcoat: 0, envMapIntensity: 2.1 } };

function materials(b, lines) {
  const map = skin(b, lines), S = (o) => new THREE.MeshStandardMaterial(o), P = (o) => new THREE.MeshPhysicalMaterial(o), f = FINISH[b.finish];
  return {
    paint: P(Object.assign({ map }, f)), solid: P(Object.assign({ color: hex(b.paint) }, f)), accent: P(Object.assign({ color: hex(b.skin === 'plain' ? b.paint : b.accent) }, f)),
    glass: P({ color: '#0b1016', metalness: 0.1, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.3 }),
    trim: S({ color: '#17181c', roughness: 0.62, metalness: 0.2 }), dark: S({ color: '#08090b', roughness: 0.9 }), tyre: S({ color: '#131316', roughness: 0.86 }),
    metal: S({ color: '#b9bec8', roughness: 0.24, metalness: 1 }), steel: S({ color: '#4d525c', roughness: 0.4, metalness: 0.9 }),
    rim: P({ color: hex(b.rim), metalness: 0.75, roughness: 0.28, clearcoat: 0.6 }),
    head: S({ color: '#ffffff', emissive: '#e6f1ff', emissiveIntensity: 1.6 }), amber: S({ color: '#ffb04a', emissive: '#ff8a00', emissiveIntensity: 1.1 }), tail: S({ color: '#ff2030', emissive: '#ff0a1e', emissiveIntensity: 1.5 }), burn: S({ color: '#ffcf8a', emissive: '#ff8b2e', emissiveIntensity: 1.8 })
  };
}

/* ---------- parts ---------- */
const put = (g, geo, mat, p, r, s) => { const m = new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (r) m.rotation.set(...r); if (s) m.scale.set(...s); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const box = (g, mat, size, p, r, rad) => put(g, new RoundedBoxGeometry(size[0], size[1], size[2], 3, Math.min(rad == null ? 0.03 : rad, Math.min(...size) * 0.49)), mat, p, r);
const both = (fn) => { fn(1); fn(-1); };
const tube = (g, mat, pts, rad) => put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.15), pts.length * 8, rad, 10), mat);
const cyl = (g, mat, r1, r2, h, p, r, seg) => put(g, new THREE.CylinderGeometry(r1, r2, h, seg || 32), mat, p, r);

function wheel(R, W, style, m) {
  const g = new THREE.Group(), h = W / 2, ri = R * 0.66;
  const prof = [[ri, -h * 0.86], [R * 0.86, -h], [R * 0.965, -h * 0.84], [R, -h * 0.55], [R, h * 0.55], [R * 0.965, h * 0.84], [R * 0.86, h], [ri, h * 0.86]].map((p) => new THREE.Vector2(...p));
  put(g, new THREE.LatheGeometry(prof, 56), m.tyre, null, [Math.PI / 2, 0, 0]);
  const n = 30, tread = new THREE.InstancedMesh(new THREE.BoxGeometry(R * 0.11, R * 0.05, h * 0.82), m.tyre, n * 2), o = new THREE.Object3D();
  for (let i = 0; i < n * 2; i++) { const a = (i / n + (i % 2) * 0.5 / n) * Math.PI, s = i % 2 ? 1 : -1; o.position.set(Math.cos(a) * R, Math.sin(a) * R, s * h * 0.43); o.rotation.set(0, 0, a + Math.PI / 2); o.rotateY(s * 0.35); o.updateMatrix(); tread.setMatrixAt(i, o.matrix); }
  g.add(tread);
  put(g, new THREE.CylinderGeometry(ri, ri, W * 0.8, 48, 1, true), Object.assign(m.steel.clone(), { side: THREE.DoubleSide }), null, [Math.PI / 2, 0, 0]);
  cyl(g, m.dark, ri * 0.99, ri * 0.99, W * 0.1, [0, 0, -h * 0.1], [Math.PI / 2, 0, 0], 48);
  cyl(g, m.metal, ri * 0.66, ri * 0.66, W * 0.08, [0, 0, h * 0.12], [Math.PI / 2, 0, 0], 40);
  put(g, new THREE.TorusGeometry(ri * 0.97, R * 0.035, 10, 56), m.rim, [0, 0, h * 0.86]);
  const face = new THREE.Group(); face.position.z = h * 0.6; g.add(face);
  const ext = (pts, depth, z) => { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); const e = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 2 }); e.translate(0, 0, z || 0); return e; };
  const ringOf = (k, geo) => { for (let i = 0; i < k; i++) put(face, geo, m.rim, null, [0, 0, i / k * Math.PI * 2]); };
  if (style === 'five') ringOf(5, ext([[-ri * 0.14, 0], [-ri * 0.2, ri * 0.93], [ri * 0.2, ri * 0.93], [ri * 0.14, 0]], h * 0.2));
  if (style === 'disc') { put(face, new THREE.CylinderGeometry(ri * 0.95, ri * 0.95, h * 0.16, 56), m.rim, [0, 0, h * 0.08], [Math.PI / 2, 0, 0]); put(face, new THREE.TorusGeometry(ri * 0.62, ri * 0.03, 8, 48), m.trim, [0, 0, h * 0.17]); for (let i = 0; i < 8; i++) cyl(face, m.dark, ri * 0.07, ri * 0.07, h * 0.04, [Math.cos(i * Math.PI / 4) * ri * 0.79, Math.sin(i * Math.PI / 4) * ri * 0.79, h * 0.165], [Math.PI / 2, 0, 0], 16); }
  if (style === 'mesh') { const s = ext([[-ri * 0.045, 0], [-ri * 0.045, ri * 0.95], [ri * 0.045, ri * 0.95], [ri * 0.045, 0]], h * 0.12); for (let i = 0; i < 10; i++) [0.3, -0.3].forEach((k) => { const q = new THREE.Group(); q.rotation.z = i / 10 * Math.PI * 2; put(q, s, m.rim, [k * ri * 0.22, 0, 0], [0, 0, k * 0.72]); face.add(q); }); }
  if (style === 'turbine') { const s = ext([[-ri * 0.1, ri * 0.12], [ri * 0.12, ri * 0.93], [ri * 0.4, ri * 0.84], [ri * 0.06, ri * 0.1]], h * 0.1); for (let i = 0; i < 11; i++) { const q = new THREE.Group(); q.rotation.z = i / 11 * Math.PI * 2; put(q, s, m.rim, null, [0, 0.22, 0]); face.add(q); } }
  if (style === 'saw') { const p = []; for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; p.push([Math.cos(a) * ri * 0.74, Math.sin(a) * ri * 0.74], [Math.cos(a + 0.32) * ri * 0.95, Math.sin(a + 0.32) * ri * 0.95]); } put(face, ext(p, h * 0.1), m.rim); for (let i = 0; i < 4; i++) cyl(face, m.dark, ri * 0.13, ri * 0.13, h * 0.05, [Math.cos(i * Math.PI / 2 + 0.4) * ri * 0.46, Math.sin(i * Math.PI / 2 + 0.4) * ri * 0.46, h * 0.125], [Math.PI / 2, 0, 0], 24); }
  cyl(face, m.rim, ri * 0.19, ri * 0.23, h * 0.34, [0, 0, h * 0.14], [Math.PI / 2, 0, 0], 32); cyl(face, m.metal, ri * 0.1, ri * 0.1, h * 0.38, [0, 0, h * 0.16], [Math.PI / 2, 0, 0], 6);
  return g;
}
function thruster(g, m, p, r, list) {
  cyl(g, m.steel, r * 0.78, r, 0.26, p, [0, 0, -Math.PI / 2]); put(g, new THREE.TorusGeometry(r * 0.97, r * 0.12, 10, 36), m.metal, [p[0] - 0.13, p[1], p[2]], [0, Math.PI / 2, 0]);
  cyl(g, m.dark, r * 0.86, r * 0.86, 0.02, [p[0] - 0.128, p[1], p[2]], [0, 0, Math.PI / 2]); cyl(g, m.burn, r * 0.42, r * 0.42, 0.02, [p[0] - 0.136, p[1], p[2]], [0, 0, Math.PI / 2]); list.push([p[0] - 0.16, p[1], p[2], r]);
}
const flare = (g, mat, cx, cy, r, z, t) => put(g, new THREE.TorusGeometry(r + t * 0.35, t, 10, 40, Math.PI * 1.04), mat, [cx, cy, z], [0, 0, -0.02 * Math.PI], [1, 1, 1.5]);

function spoiler(g, kind, m, at) {
  const [x, y, w] = at;
  if (kind === 'lip') box(g, m.trim, [0.24, 0.045, w * 1.7], [x + 0.04, y + 0.045, 0], [0, 0, -0.22]);
  if (kind === 'wing') { box(g, m.accent, [0.42, 0.045, w * 2.04], [x, y + 0.42, 0], [0, 0, -0.13], 0.02); both((s) => { box(g, m.trim, [0.5, 0.2, 0.03], [x, y + 0.42, s * w * 1.03], null, 0.012); box(g, m.steel, [0.13, 0.42, 0.035], [x + 0.06, y + 0.2, s * w * 0.52], [0, 0, 0.18], 0.012); }); }
  if (kind === 'fins') both((s) => { const sh = new THREE.Shape(); sh.moveTo(0.32, 0); sh.lineTo(-0.3, 0); sh.lineTo(-0.44, 0.42); sh.lineTo(-0.2, 0.42); sh.closePath(); put(g, new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), m.accent, [x + 0.06, y - 0.02, s * w * 0.8 - 0.0175], [s * 0.2, 0, 0]); });
}
function topper(g, kind, m, at, u) {
  if (kind === 'none') return; const t = new THREE.Group(); t.position.set(...at); t.scale.setScalar(1.15); g.add(t);
  const S = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r || 0.5 });
  if (kind === 'cone') { const o = S('#ff5a13'), w = S('#f5f5f5'); box(t, o, [0.36, 0.035, 0.36], [0, 0.018, 0]); [[0.145, 0.115, 0.11, o], [0.115, 0.085, 0.11, w], [0.085, 0.057, 0.1, o], [0.057, 0.028, 0.1, w]].reduce((y, [a, b, h, c]) => { cyl(t, c, b, a, h, [0, y + h / 2, 0]); return y + h; }, 0.035); }
  if (kind === 'party') { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f0559f'; x.fillRect(0, 0, 128, 128); x.lineWidth = 14; ['#ffd136', '#49b4ea'].forEach((k, i) => { x.strokeStyle = k; for (let j = -2; j < 4; j++) { x.beginPath(); x.moveTo(j * 64 + i * 32, 0); x.lineTo(j * 64 + 64 + i * 32, 128); x.stroke(); } }); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; put(t, new THREE.ConeGeometry(0.16, 0.42, 40, 1), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5 }), [0, 0.21, 0]); put(t, new THREE.IcosahedronGeometry(0.055, 1), S('#ffd136', 0.9), [0, 0.43, 0]); }
  if (kind === 'propeller') { ['#d3122b', '#f5a80c', '#1741d1', '#0b7a43', '#d3122b', '#f5a80c', '#1741d1', '#0b7a43'].forEach((c, i) => put(t, new THREE.SphereGeometry(0.2, 8, 16, i * Math.PI / 4, Math.PI / 4, 0, Math.PI / 2), S(c), [0, 0, 0], null, [1, 0.85, 1])); cyl(t, m.metal, 0.012, 0.012, 0.12, [0, 0.22, 0]); const p = new THREE.Group(); p.position.y = 0.275; box(p, S('#f5a80c'), [0.46, 0.016, 0.07], [0, 0, 0], [0.25, 0, 0], 0.007); put(p, new THREE.SphereGeometry(0.026, 16, 12), S('#d3122b')); t.add(p); u.prop = p; }
  if (kind === 'duck') { const y = S('#ffd21f', 0.35), o = S('#ff7a12', 0.4); put(t, new THREE.SphereGeometry(0.18, 32, 24), y, [-0.02, 0.13, 0], null, [1.2, 0.8, 0.95]); put(t, new THREE.ConeGeometry(0.09, 0.18, 24), y, [-0.23, 0.2, 0], [0, 0, 0.9]); put(t, new THREE.SphereGeometry(0.12, 32, 24), y, [0.12, 0.31, 0]); put(t, new THREE.SphereGeometry(0.06, 24, 16), o, [0.245, 0.29, 0], null, [1.1, 0.4, 1.15]); both((s) => { put(t, new THREE.SphereGeometry(0.018, 12, 10), m.dark, [0.205, 0.35, s * 0.066]); put(t, new THREE.SphereGeometry(0.09, 20, 16), y, [-0.06, 0.15, s * 0.155], [0, 0, 0.3], [1.3, 0.75, 0.4]); }); }
}

/* ---------- the eight bodies ---------- */
/* Shared recipe for cars with a hull, a cabin and four arches */
function standard(g, m, s, build, u) {
  const ar = s.wheels.map((x) => [x, s.R, s.R * (s.arch || 1.17)]), U = [s.x[0], s.x[1]];
  g.add(loft({ x: s.x, top: s.top, bot: s.bot, w: s.w, taper: s.taper, r: s.r || 0.1, belly: s.belly, crown: s.crown, arches: ar, end: s.end, pinch: s.pinch, u: U }, m));
  if (s.cabin) { const c = s.cabin; g.add(loft({ x: c.x, top: c.top, bot: c.bot, w: c.w, taper: c.taper, r: c.r || 0.09, crown: 0.025, end: 0.02, pinch: 0, u: U, n: 90, cuts: [...c.roof, ...(c.pillars || []).flat()],
    pick: (x, z, t) => { if (z === 'top') return x > c.roof[0] && x < c.roof[1] ? 'paint' : 'glass'; if (z === 'under') return 'trim'; if (z === 'end') return 'glass'; if (c.solid && x > c.solid[0] && x < c.solid[1]) return 'paint'; if ((c.pillars || []).some((p) => x > p[0] && x < p[1])) return c.pillarMat || 'paint'; return t > 0.93 && x > c.roof[0] && x < c.roof[1] ? 'paint' : 'glass'; } }, m)); }
  const wd = curve(s.w), tw = s.tyre || 0.3;
  s.wheels.forEach((x) => both((k) => { const z = wd(x) + (s.poke || 0.02) - tw / 2, w = wheel(s.R, tw, build.wheels, m); w.position.set(x, s.R, k * z); if (k < 0) w.rotation.y = Math.PI; g.add(w); u.spin.push([w, k]); if (s.flare) flare(g, m[s.flareMat || 'trim'], x, s.R, s.R * 1.17, k * (wd(x) - 0.01), s.flare); }));
  s.wheels.forEach((x) => cyl(g, m.steel, 0.05, 0.05, wd(x) * 1.7, [x, s.R, 0], [Math.PI / 2, 0, 0], 12));
}
const mirrors = (g, m, x, y, z) => both((k) => { box(g, m.solid, [0.12, 0.1, 0.17], [x, y, k * z], null, 0.04); box(g, m.trim, [0.05, 0.035, 0.14], [x + 0.02, y - 0.05, k * (z - 0.1)]); });
const door = (a, b, c, d) => [[a, 0.2], [a, 0.72], [b, 0.72], [b, 0.2], [a, 0.2]];

const BODY = {
  /* Fastback muscle car with a tall blower */
  longjaw(g, m, b, u) {
    standard(g, m, { x: [-2.25, 2.3], top: [[-2.25, 0.84], [-2.05, 0.97], [-1.3, 1.0], [0, 0.93], [1.4, 0.945], [2.1, 0.84], [2.3, 0.7]], bot: [[-2.25, 0.42], [-1.9, 0.27], [1.9, 0.25], [2.3, 0.34]], w: [[-2.25, 0.86], [-1.35, 1.0], [-0.2, 0.92], [1.4, 0.97], [2.3, 0.84]], taper: 0.93, belly: 0.035, R: 0.43, wheels: [-1.36, 1.42], tyre: 0.36,
      cabin: { x: [-1.98, 0.62], top: [[-1.98, 0.95], [-1.0, 1.29], [-0.55, 1.36], [-0.2, 1.36], [0.05, 1.3], [0.62, 0.9]], bot: 0.86, w: [[-1.98, 0.68], [-0.6, 0.8], [0.62, 0.76]], taper: 0.72, roof: [-0.98, -0.12], pillars: [[-1.98, -1.05], [-0.62, -0.5]] } }, b, u);
    box(g, m.trim, [0.08, 0.24, 1.42], [2.255, 0.6, 0]); for (let i = 0; i < 9; i++) box(g, m.metal, [0.03, 0.17, 0.02], [2.3, 0.6, (i - 4) * 0.095]); both((k) => { box(g, m.head, [0.05, 0.09, 0.2], [2.295, 0.62, k * 0.57], null, 0.02); box(g, m.tail, [0.05, 0.08, 0.5], [-2.245, 0.76, k * 0.42], null, 0.02); });
    box(g, m.trim, [0.22, 0.12, 1.66], [2.2, 0.34, 0], null, 0.05); box(g, m.trim, [0.2, 0.14, 1.6], [-2.18, 0.46, 0], null, 0.05);
    box(g, m.steel, [0.62, 0.16, 0.42], [1.15, 0.97, 0]); box(g, m.metal, [0.5, 0.15, 0.34], [1.15, 1.09, 0]); for (let i = 0; i < 6; i++) box(g, m.steel, [0.025, 0.17, 0.36], [0.95 + i * 0.08, 1.09, 0]); box(g, m.solid, [0.36, 0.13, 0.4], [1.17, 1.23, 0], [0, 0, -0.06], 0.05); box(g, m.dark, [0.02, 0.08, 0.32], [1.35, 1.225, 0]);
    both((k) => { for (let i = 0; i < 4; i++) tube(g, m.metal, [[1.35 - i * 0.2 - 0.38, 0.62, k * 0.9], [1.32 - i * 0.2 - 0.4, 0.52, k * 1.0], [0.4 - i * 0.05, 0.31, k * 1.0]].slice(0, 3), 0.028); cyl(g, m.metal, 0.05, 0.05, 1.05, [-0.18, 0.3, k * 1.0], [0, 0, Math.PI / 2]); });
    mirrors(g, m, 0.38, 1.0, 0.95); thruster(g, m, [-2.3, 0.42, 0.42], 0.15, u.thrusters); thruster(g, m, [-2.3, 0.42, -0.42], 0.15, u.thrusters);
    u.roof = [-0.52, 1.385, 0]; u.tail = [-2.0, 1.0, 0.86];
  },
  /* Tiny upright city car */
  brickett(g, m, b, u) {
    standard(g, m, { x: [-1.52, 1.52], top: [[-1.52, 0.9], [-1.4, 1.0], [0.6, 1.0], [1.2, 0.94], [1.52, 0.82]], bot: [[-1.52, 0.38], [-1.2, 0.28], [1.2, 0.28], [1.52, 0.38]], w: [[-1.52, 0.8], [-1, 0.86], [1, 0.86], [1.52, 0.78]], taper: 0.97, r: 0.12, R: 0.36, wheels: [-0.98, 0.98], tyre: 0.27, flare: 0.045, end: 0.16, poke: 0.05,
      cabin: { x: [-1.47, 0.72], top: [[-1.47, 1.5], [-1.38, 1.62], [0.1, 1.64], [0.3, 1.58], [0.72, 0.98]], bot: 0.93, w: [[-1.47, 0.76], [0.72, 0.77]], taper: 0.88, r: 0.12, roof: [-1.45, 0.2], pillars: [[-1.47, -1.3], [-0.72, -0.63], [0.0, 0.07]] } }, b, u);
    both((k) => { cyl(g, m.metal, 0.17, 0.17, 0.07, [1.5, 0.74, k * 0.53], [0, 0, Math.PI / 2]); cyl(g, m.head, 0.135, 0.135, 0.08, [1.51, 0.74, k * 0.53], [0, 0, Math.PI / 2]); cyl(g, m.amber, 0.045, 0.045, 0.07, [1.5, 0.5, k * 0.58], [0, 0, Math.PI / 2]); box(g, m.tail, [0.05, 0.26, 0.1], [-1.51, 0.78, k * 0.66], null, 0.03); });
    for (let i = 0; i < 3; i++) box(g, m.trim, [0.05, 0.03, 0.56], [1.51, 0.66 + i * 0.07, 0]); box(g, m.trim, [0.18, 0.13, 1.5], [1.5, 0.4, 0], null, 0.06); box(g, m.trim, [0.18, 0.13, 1.5], [-1.5, 0.42, 0], null, 0.06);
    both((k) => { tube(g, m.steel, [[0.02, 1.62, k * 0.6], [0.0, 1.73, k * 0.6], [-1.2, 1.73, k * 0.6], [-1.24, 1.62, k * 0.6]], 0.02); }); for (let i = 0; i < 4; i++) cyl(g, m.steel, 0.016, 0.016, 1.2, [-0.12 - i * 0.32, 1.73, 0], [Math.PI / 2, 0, 0], 10);
    mirrors(g, m, 0.5, 1.12, 0.92); thruster(g, m, [-1.56, 0.6, 0], 0.16, u.thrusters); u.roof = [-0.25, 1.745, 0]; u.tail = [-1.36, 1.62, 0.66];
  },
  /* One-box van with round windows */
  haulmark(g, m, b, u) {
    standard(g, m, { x: [-2.2, 2.12], top: [[-2.2, 1.06], [0.8, 1.06], [1.7, 0.98], [2.12, 0.8]], bot: [[-2.2, 0.46], [-1.9, 0.34], [1.8, 0.34], [2.12, 0.42]], w: [[-2.2, 0.93], [1.4, 0.95], [2.12, 0.84]], taper: 1, r: 0.09, R: 0.45, wheels: [-1.3, 1.28], tyre: 0.33, flare: 0.06, poke: 0.07, end: 0.14,
      cabin: { x: [-2.17, 1.72], top: [[-2.17, 1.86], [-2.05, 1.98], [-0.2, 2.0], [0.55, 1.94], [0.85, 1.82], [1.72, 0.98]], bot: 0.95, w: [[-2.17, 0.915], [0.9, 0.93], [1.72, 0.86]], taper: 0.9, r: 0.16, roof: [-2.16, 0.78], solid: [-2.17, 0.02], pillars: [[0.62, 0.72]] } }, b, u);
    both((k) => { [-0.55, -1.25].forEach((x) => { put(g, new THREE.TorusGeometry(0.2, 0.03, 12, 40), m.metal, [x, 1.5, k * 0.893], [-k * 0.09, 0, 0]); cyl(g, m.glass, 0.2, 0.2, 0.04, [x, 1.5, k * 0.885], [Math.PI / 2 - k * 0.09, 0, 0]); }); box(g, m.head, [0.06, 0.15, 0.26], [2.09, 0.76, k * 0.6], null, 0.04); box(g, m.amber, [0.05, 0.05, 0.26], [2.1, 0.63, k * 0.6], null, 0.02); box(g, m.tail, [0.05, 0.36, 0.1], [-2.19, 1.05, k * 0.8], null, 0.03); box(g, m.steel, [1.5, 0.07, 0.12], [0, 0.36, k * 1.0], null, 0.03); });
    box(g, m.trim, [0.05, 0.14, 0.7], [2.115, 0.74, 0]); box(g, m.trim, [0.24, 0.2, 1.8], [2.08, 0.44, 0], null, 0.07); box(g, m.trim, [0.2, 0.16, 1.78], [-2.16, 0.48, 0], null, 0.06); box(g, m.dark, [0.02, 1.3, 0.015], [-2.205, 1.2, 0]);
    box(g, m.trim, [1.0, 0.1, 0.9], [-1.1, 2.04, 0], null, 0.045); [0.3, 0.1, -0.1, -0.3].forEach((k) => cyl(g, m.head, 0.062, 0.062, 0.05, [0.62, 2.02, k * 1.6], [0, 0, Math.PI / 2])); box(g, m.trim, [0.06, 0.15, 1.18], [0.585, 2.0, 0], null, 0.03);
    mirrors(g, m, 1.12, 1.32, 1.02); [0.5, -0.5].forEach((z) => thruster(g, m, [-2.26, 0.74, z], 0.17, u.thrusters)); u.roof = [-0.15, 2.02, 0]; u.tail = [-2.0, 2.0, 0.76];
  },
  /* Low wedge supercar */
  slipknife(g, m, b, u) {
    standard(g, m, { x: [-2.2, 2.35], top: [[-2.2, 0.82], [-2.0, 0.9], [-1.3, 0.93], [-0.3, 0.82], [0.7, 0.76], [1.42, 0.745], [2.1, 0.45], [2.35, 0.3]], bot: [[-2.2, 0.42], [-1.8, 0.2], [1.8, 0.16], [2.35, 0.19]], w: [[-2.2, 0.92], [-1.3, 1.04], [-0.2, 0.9], [1.4, 1.0], [2.0, 0.92], [2.35, 0.72]], taper: 0.86, belly: 0.02, r: 0.08, crown: 0.02, R: 0.37, arch: 1.1, wheels: [-1.36, 1.3], tyre: 0.36, end: 0.1,
      cabin: { x: [-1.7, 1.12], top: [[-1.7, 0.86], [-0.75, 1.1], [-0.3, 1.14], [0.05, 1.11], [1.12, 0.66]], bot: 0.68, w: [[-1.7, 0.42], [-0.5, 0.74], [0.3, 0.74], [1.12, 0.6]], taper: 0.62, r: 0.1, roof: [-0.7, -0.05], pillars: [[-1.7, -0.78]], pillarMat: 'trim' } }, b, u);
    both((k) => { box(g, m.head, [0.36, 0.03, 0.1], [1.93, 0.505, k * 0.62], [0, k * 0.35, -0.42], 0.012); box(g, m.dark, [0.3, 0.12, 0.34], [2.2, 0.27, k * 0.42], [0, 0, 0], 0.03); const s = new THREE.Shape(); s.moveTo(-0.95, 0.8); s.lineTo(-0.35, 0.72); s.lineTo(-0.5, 0.42); s.lineTo(-0.88, 0.42); s.closePath(); put(g, new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), m.dark, [0, 0, k * 0.93 - (k > 0 ? 0 : 0.03)], [k * -0.06, 0, 0]); box(g, m.trim, [2.0, 0.06, 0.16], [0, 0.17, k * 0.93], null, 0.02); });
    box(g, m.trim, [0.42, 0.03, 1.72], [2.18, 0.16, 0], null, 0.012); box(g, m.tail, [0.04, 0.035, 1.6], [-2.2, 0.76, 0], null, 0.015); box(g, m.dark, [0.08, 0.2, 1.5], [-2.17, 0.58, 0]); for (let i = 0; i < 5; i++) box(g, m.trim, [0.5, 0.2, 0.02], [-2.02, 0.24, (i - 2) * 0.28], null, 0.008); for (let i = 0; i < 5; i++) box(g, m.trim, [0.09, 0.025, 0.72 - i * 0.05], [-0.95 - i * 0.17, 1.085 - i * 0.045, 0], [0, 0, 0.12], 0.01);
    mirrors(g, m, 0.62, 0.92, 0.9); thruster(g, m, [-2.22, 0.58, 0.2], 0.13, u.thrusters); thruster(g, m, [-2.22, 0.58, -0.2], 0.13, u.thrusters); u.roof = [-0.38, 1.16, 0]; u.tail = [-1.98, 0.91, 0.84];
  },
  /* Lifted pickup */
  drover(g, m, b, u) {
    const U = [-2.4, 2.35]; standard(g, m, { x: U, top: [[-2.4, 0.86], [-0.62, 0.86], [-0.5, 1.2], [0.6, 1.2], [1.6, 1.17], [2.15, 1.1], [2.35, 0.98]], bot: [[-2.4, 0.62], [-2, 0.52], [2, 0.52], [2.35, 0.6]], w: [[-2.4, 0.9], [2, 0.92], [2.35, 0.86]], taper: 0.97, r: 0.08, R: 0.54, wheels: [-1.42, 1.44], tyre: 0.4, flare: 0.075, poke: 0.14, end: 0.1,
      cabin: { x: [-0.62, 1.0], top: [[-0.62, 1.7], [-0.52, 1.84], [0.2, 1.86], [0.42, 1.8], [1.0, 1.17]], bot: 1.1, w: [[-0.62, 0.84], [1.0, 0.84]], taper: 0.86, r: 0.1, roof: [-0.6, 0.34], pillars: [[-0.62, -0.5], [0.14, 0.22]] } }, b, u);
    both((k) => { g.add(loft({ x: [-2.38, -0.6], top: 1.24, bot: [[-2.38, 0.8], [-0.6, 0.8]], w: 0.045, taper: 0.9, r: 0.03, crown: 0, end: 0.03, u: U, n: 24, arches: [[-1.42, 0.54, 0.63]] }, m)).children.at(-1).position.z = k * 0.865; tube(g, m.steel, [[-0.72, 1.2, k * 0.72], [-0.8, 1.9, k * 0.62], [-0.8, 1.93, 0]], 0.04); tube(g, m.steel, [[-0.8, 1.75, k * 0.64], [-1.7, 1.24, k * 0.76]], 0.03); });
    box(g, m.solid, [0.07, 0.42, 1.72], [-2.36, 1.02, 0], null, 0.03); box(g, m.dark, [1.66, 0.03, 1.64], [-1.5, 0.915, 0]); for (let i = 0; i < 9; i++) box(g, m.trim, [1.6, 0.02, 0.05], [-1.5, 0.935, (i - 4) * 0.18]);
    { const sp = wheel(0.42, 0.26, b.wheels, m); sp.rotation.x = -Math.PI / 2; sp.position.set(-1.5, 1.06, 0); g.add(sp); }
    box(g, m.trim, [0.08, 0.34, 1.06], [2.33, 0.86, 0], null, 0.04); for (let i = 0; i < 2; i++) box(g, m.metal, [0.04, 0.035, 0.98], [2.375, 0.8 + i * 0.13, 0]); both((k) => { box(g, m.head, [0.06, 0.2, 0.24], [2.32, 0.9, k * 0.69], null, 0.04); box(g, m.tail, [0.05, 0.3, 0.12], [-2.4, 1.0, k * 0.8], null, 0.03); box(g, m.steel, [1.7, 0.06, 0.14], [0.05, 0.5, k * 1.0], null, 0.03); });
    box(g, m.steel, [0.26, 0.2, 1.9], [2.4, 0.58, 0], null, 0.06); tube(g, m.steel, [[2.46, 0.6, 0.42], [2.56, 0.98, 0.38], [2.56, 0.98, -0.38], [2.46, 0.6, -0.42]], 0.035); [0.42, 0.14, -0.14, -0.42].forEach((z) => { cyl(g, m.trim, 0.1, 0.1, 0.09, [-0.76, 2.03, z], [0, 0, Math.PI / 2]); cyl(g, m.head, 0.08, 0.08, 0.02, [-0.71, 2.03, z], [0, 0, Math.PI / 2]); });
    mirrors(g, m, 0.72, 1.32, 1.0); [0.55, -0.55].forEach((z) => thruster(g, m, [-2.44, 0.64, z], 0.14, u.thrusters)); u.roof = [-0.15, 1.885, 0]; u.tail = [-2.24, 1.24, 0.82];
  },
  /* Gravel-stage rally coupe */
  rallo(g, m, b, u) {
    standard(g, m, { x: [-1.98, 2.02], top: [[-1.98, 0.94], [-1.8, 1.02], [-0.8, 1.02], [0.6, 0.97], [1.5, 0.9], [1.9, 0.8], [2.02, 0.7]], bot: [[-1.98, 0.46], [-1.6, 0.31], [1.6, 0.31], [2.02, 0.36]], w: [[-1.98, 0.84], [-1.18, 0.98], [-0.1, 0.86], [1.22, 0.96], [2.02, 0.82]], taper: 0.92, belly: 0.02, r: 0.09, R: 0.41, wheels: [-1.2, 1.24], tyre: 0.33, poke: 0.03,
      cabin: { x: [-1.62, 0.78], top: [[-1.62, 1.0], [-1.12, 1.4], [-0.85, 1.47], [-0.1, 1.48], [0.12, 1.42], [0.78, 0.94]], bot: 0.9, w: [[-1.62, 0.72], [-0.4, 0.79], [0.78, 0.77]], taper: 0.78, roof: [-1.06, 0.03], pillars: [[-1.62, -1.12], [-0.46, -0.37]] } }, b, u);
    box(g, m.trim, [0.12, 0.13, 1.2], [2.02, 0.98 - 0.02, 0], null, 0.05); [0.45, 0.15, -0.15, -0.45].forEach((z) => { cyl(g, m.trim, 0.135, 0.135, 0.14, [2.06, 0.93, z], [0, 0, Math.PI / 2]); cyl(g, m.amber, 0.112, 0.112, 0.02, [2.135, 0.93, z], [0, 0, Math.PI / 2]); });
    box(g, m.trim, [0.07, 0.15, 1.0], [2.0, 0.62, 0]); box(g, m.steel, [0.4, 0.05, 1.4], [1.9, 0.33, 0], [0, 0, -0.3], 0.02); both((k) => { box(g, m.head, [0.06, 0.12, 0.2], [1.99, 0.65, k * 0.63], null, 0.04); box(g, m.tail, [0.05, 0.15, 0.3], [-1.975, 0.8, k * 0.55], null, 0.03); [-1.2, 1.24].forEach((x) => box(g, m.accent, [0.025, 0.36, 0.34], [x - 0.53, 0.32, k * 0.83], [0, 0, -0.12], 0.008)); });
    box(g, m.trim, [0.17, 0.12, 1.56], [-1.95, 0.5, 0], null, 0.05); box(g, m.solid, [0.42, 0.1, 0.36], [-0.1, 1.53, 0], [0, 0, 0.05], 0.04); box(g, m.dark, [0.02, 0.06, 0.28], [0.112, 1.545, 0]); both((k) => { for (let i = 0; i < 3; i++) box(g, m.dark, [0.05, 0.02, 0.24], [0.95 + i * 0.1, 0.978 - i * 0.012, k * 0.36], null, 0.005); });
    mirrors(g, m, 0.52, 1.06, 0.93); thruster(g, m, [-2.02, 0.6, 0.0], 0.16, u.thrusters); u.roof = [-0.72, 1.5, 0]; u.tail = [-1.74, 1.03, 0.82];
  },
  /* Open-frame dune buggy with exposed suspension */
  pounce(g, m, b, u) {
    const U = [-1.55, 1.95];
    g.add(loft({ x: U, top: [[-1.55, 0.72], [-1.1, 0.86], [-0.5, 0.8], [0.35, 0.8], [0.9, 0.84], [1.6, 0.66], [1.95, 0.52]], bot: [[-1.55, 0.5], [-1.1, 0.34], [1.0, 0.32], [1.95, 0.44]], w: [[-1.55, 0.36], [-0.9, 0.56], [0.2, 0.6], [1.1, 0.42], [1.95, 0.24]], taper: 0.88, r: 0.09, u: U, end: 0.2 }, m));
    box(g, m.dark, [0.95, 0.05, 0.84], [-0.1, 0.82, 0]); both((k) => { box(g, m.trim, [0.4, 0.12, 0.34], [0, 0.86, k * 0.21], null, 0.05); box(g, m.trim, [0.13, 0.5, 0.34], [-0.26, 1.08, k * 0.21], [0, 0, 0.18], 0.06); });
    put(g, new THREE.TorusGeometry(0.13, 0.018, 8, 28), m.trim, [0.4, 1.02, 0.21], [0, Math.PI / 2 - 0.35, 0]);
    both((k) => { tube(g, m.accent, [[0.92, 0.82, k * 0.42], [0.42, 1.5, k * 0.46], [-0.42, 1.56, k * 0.46], [-1.3, 0.86, k * 0.4]], 0.036); tube(g, m.accent, [[-0.42, 1.56, k * 0.46], [-0.5, 0.82, k * 0.54]], 0.034); tube(g, m.accent, [[0.88, 0.62, k * 0.5], [0.1, 0.6, k * 0.8], [-0.6, 0.62, k * 0.62]], 0.034); });
    [[0.42, 1.5], [-0.42, 1.56]].forEach(([x, y]) => cyl(g, m.accent, 0.034, 0.034, 0.92, [x, y, 0], [Math.PI / 2, 0, 0], 14)); tube(g, m.accent, [[0.42, 1.5, 0.44], [-0.42, 1.56, -0.44]], 0.026); g.add(loft({ x: [-0.4, 0.36], top: 1.6, bot: 1.565, w: 0.42, taper: 1, r: 0.015, crown: 0.02, u: U, end: 0.05 }, m));
    box(g, m.steel, [0.5, 0.34, 0.46], [-1.12, 0.92, 0], null, 0.06); both((k) => { cyl(g, m.metal, 0.07, 0.07, 0.36, [-1.12, 1.16, k * 0.15], [k * 0.4, 0, 0]); tube(g, m.metal, [[-1.05, 1.0, k * 0.24], [-1.3, 1.0, k * 0.42], [-1.62, 1.16, k * 0.42]], 0.045); });
    [[1.28, 0.4, 0.27, 0.92], [-1.2, 0.5, 0.42, 0.92]].forEach(([x, R, w, z]) => both((k) => { const h = wheel(R, w, b.wheels, m); h.position.set(x, R, k * z); if (k < 0) h.rotation.y = Math.PI; g.add(h); u.spin.push([h, k]); [[0.16, 0.1], [-0.16, -0.06]].forEach(([dx, dy]) => tube(g, m.steel, [[x + dx, 0.5 + dy * 0.6, k * 0.3], [x, R + dy, k * (z - w * 0.3)]], 0.028)); tube(g, m.metal, [[x - 0.05, 0.84, k * 0.32], [x, R + 0.04, k * (z - w * 0.45)]], 0.022); const c = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 6, 18), m.amber); for (let i = 0; i < 6; i++) { const s = c.clone(); s.position.lerpVectors(new THREE.Vector3(x - 0.05, 0.84, k * 0.32), new THREE.Vector3(x, R + 0.04, k * (z - w * 0.45)), 0.12 + i * 0.12); s.lookAt(x, R, k * z); g.add(s); }
      const f = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.1, R + 0.1, w * 1.05, 28, 1, true, Math.PI * 0.12, Math.PI * 0.62), Object.assign(m.solid.clone(), { side: THREE.DoubleSide })); f.rotation.set(Math.PI / 2, x > 0 ? 0.5 : -0.35, 0, 'XYZ'); f.rotation.set(-Math.PI / 2, x > 0 ? -1.4 : -1.3, 0); f.position.set(x, R, k * z); f.castShadow = true; g.add(f); }));
    both((k) => { cyl(g, m.trim, 0.12, 0.12, 0.12, [1.42, 0.84, k * 0.27], [0, 0, Math.PI / 2]); cyl(g, m.head, 0.1, 0.1, 0.02, [1.485, 0.84, k * 0.27], [0, 0, Math.PI / 2]); box(g, m.tail, [0.04, 0.09, 0.14], [-1.5, 0.76, k * 0.24], null, 0.02); }); box(g, m.trim, [0.08, 0.09, 0.8], [0.44, 1.6, 0], null, 0.035); for (let i = 0; i < 5; i++) box(g, m.head, [0.02, 0.055, 0.12], [0.482, 1.6, (i - 2) * 0.15], null, 0.01);
    tube(g, m.steel, [[1.85, 0.46, 0.2], [2.08, 0.6, 0.34], [2.12, 0.62, 0], [2.08, 0.6, -0.34], [1.85, 0.46, -0.2]], 0.034); thruster(g, m, [-1.6, 0.64, 0], 0.16, u.thrusters); u.roof = [-0.05, 1.625, 0]; u.tail = [-1.35, 1.12, 0.52];
  },
  /* Hovercraft that rides on four flat rotors */
  skimmer(g, m, b, u) {
    const U = [-2.15, 2.3], y = 0.26;
    g.add(loft({ x: U, top: [[-2.15, 0.6 + y], [-1.6, 0.74 + y], [-0.4, 0.68 + y], [1.2, 0.56 + y], [2.3, 0.36 + y]], bot: [[-2.15, 0.36 + y], [-1.3, 0.16 + y], [1.3, 0.18 + y], [2.3, 0.3 + y]], w: [[-2.15, 0.46], [-1.3, 0.62], [0, 0.5], [1.2, 0.44], [2.3, 0.1]], taper: 0.72, belly: 0.05, r: 0.12, u: U, end: 0.3, pinch: 0.4 }, m));
    g.add(loft({ x: [-0.95, 1.15], top: [[-0.95, 0.68 + y], [-0.35, 0.98 + y], [0.1, 0.99 + y], [1.15, 0.54 + y]], bot: 0.5 + y, w: [[-0.95, 0.2], [-0.1, 0.4], [1.15, 0.2]], taper: 0.55, r: 0.14, end: 0.1, u: U, pick: () => 'glass' }, m));
    [[1.12, 0.98, 0.42], [-1.22, 1.04, 0.5]].forEach(([x, z, R]) => both((k) => { put(g, new THREE.TorusGeometry(R + 0.07, 0.075, 16, 56), m.solid, [x, 0.52, k * z], [Math.PI / 2, 0, 0], [1, 1, 1.5]); put(g, new THREE.TorusGeometry(R + 0.075, 0.02, 8, 56), m.trim, [x, 0.52, k * z], [Math.PI / 2, 0, 0], [1.065, 1.065, 1]); const w = wheel(R, 0.16, b.wheels, m); w.rotation.x = -Math.PI / 2; w.position.set(x, 0.52, k * z); const h = new THREE.Group(); h.add(w); g.add(h); u.rotors.push(w); g.add(Object.assign(new THREE.Mesh(new THREE.RingGeometry(R * 0.45, R * 0.98, 48), new THREE.MeshBasicMaterial({ color: b.glow === 'none' ? '#8fd0ff' : hex(b.glow), transparent: true, opacity: 0.75, side: THREE.DoubleSide })), { })).children.at(-1).rotation.x = Math.PI / 2; g.children.at(-1).position.set(x, 0.42, k * z);
      box(g, m.trim, [0.32, 0.1, 0.5], [x + (x > 0 ? -0.05 : 0.05), 0.58, k * 0.52], [k * 0.05, 0, 0], 0.045); }));
    both((k) => { box(g, m.head, [0.3, 0.035, 0.05], [1.88, 0.735, k * 0.2], [0, k * 0.17, -0.2], 0.015); box(g, m.tail, [0.04, 0.05, 0.34], [-2.13, 0.84, k * 0.2], null, 0.02); box(g, m.dark, [0.42, 0.09, 0.05], [-0.72, 0.86, k * 0.5], [0, 0, 0.04], 0.03); }); thruster(g, m, [-2.16, 0.72, 0], 0.17, u.thrusters); u.roof = [-0.2, 0.99 + y + 0.02, 0]; u.tail = [-1.85, 0.72 + y, 0.5];
  }
};
const D = (a, b) => [[a, 0.2], [a, 0.7], [b, 0.7], [b, 0.2], [a, 0.2]];
const LINES = { longjaw: [D(0.37, 0.62), [[0.65, 0.74], [0.97, 0.74]], [[0.65, 0.74], [0.65, 1]]], brickett: [D(0.36, 0.7), [[0.74, 0.74], [0.74, 1]]], haulmark: [D(0.53, 0.78), D(0.18, 0.5)], slipknife: [D(0.41, 0.68), [[0.76, 0.74], [0.76, 1]]], drover: [D(0.4, 0.66), [[0.72, 0.74], [0.72, 1]]], rallo: [D(0.36, 0.64), [[0.71, 0.74], [0.71, 1]]], pounce: [], skimmer: [[[0.72, 0.4], [0.72, 1]]] };

export function makeCar(body, build) {
  if (!BODY[body]) body = 'rallo';
  const g = new THREE.Group(), m = materials(build, LINES[body]), u = { spin: [], rotors: [], thrusters: [], prop: null };
  BODY[body](g, m, build, u); spoiler(g, build.spoiler, m, u.tail); topper(g, build.topper, m, u.roof, u);
  g.userData = u; u.hover = body === 'skimmer';
  u.dispose = () => g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((x) => { if (x.map) x.map.dispose(); x.dispose(); }); });
  return g;
}
