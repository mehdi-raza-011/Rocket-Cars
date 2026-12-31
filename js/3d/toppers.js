/* Roof toppers. topper(g, kind, m, at) adds one at the roof mount, standing on y=0 of its own group.
   Each kind is one entry in KINDS; any object with userData.tick is animated. Fixed parts are merged
   into vertex-coloured meshes and repeats are instanced, so a topper stays under 20 draw calls. */
import * as THREE from '../../vendor/three.min.js';
import { put, box, both, cyl, lerp } from './kit.js';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
const D = new THREE.Object3D(), V = new THREE.Vector3(), W = new THREE.Vector3(), CO = new THREE.Color();
const frac = (x) => x - Math.floor(x), clamp = (x) => Math.min(1, Math.max(0, x)), rnd = (i) => frac(sin(i * 127.1 + 11.7) * 43758.5);
/* two hex colours blended, as a colour for bag() */
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp(t)).getHexString();
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.55 }, o));
const vc = (o) => std(Object.assign({ vertexColors: true }, o));
const glow = (o) => new THREE.MeshBasicMaterial(Object.assign({ vertexColors: true }, o));
const ball = (r, a, b) => new THREE.SphereGeometry(r, a || 14, b || 9);
const rod = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n || 16);
const spun = (p, n) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(q[0], q[1])), n || 36);
const brick = (x, y, z, r) => new THREE.RoundedBoxGeometry(x, y, z, 1, r == null ? Math.min(x, y, z) * 0.35 : r);

/* Collects shapes, each with its own colour (hex, or a function of the untransformed point), into one mesh */
function bag() {
  const pos = [], nor = [], col = [], idx = [], b = {
    add(geo, c, p, r, s) {
      const P = geo.attributes.position, N = geo.attributes.normal, base = pos.length / 3; D.position.set(...(p || [0, 0, 0])); D.rotation.set(...(r || [0, 0, 0])); D.scale.set(...(s || [1, 1, 1])); D.updateMatrix(); if (typeof c === 'string') CO.set(c);
      for (let i = 0; i < P.count; i++) {
        V.fromBufferAttribute(P, i); if (typeof c === 'function') CO.set(c(V.x, V.y, V.z)); V.applyMatrix4(D.matrix); pos.push(V.x, V.y, V.z);
        W.fromBufferAttribute(N, i).divide(D.scale).normalize().applyQuaternion(D.quaternion); nor.push(W.x, W.y, W.z); col.push(CO.r, CO.g, CO.b);
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(base + geo.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i);
      return b;
    },
    geo() { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setIndex(idx); return o; },
    mesh: (g, mat, p) => put(g, b.geo(), mat, p)
  }; return b;
}
/* Moves every point of a shape with f(v), then rebuilds the normals; edges sharper than crease stay hard */
function warp(geo, f, crease) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); f(V, i); P.setXYZ(i, V.x, V.y, V.z); } return THREE.toCreasedNormals(geo, crease || 1.3); }
/* A ribbon: f(v, t, s) places the point t (0..1) along and s (-1..1) across */
const strip = (n, f, across) => warp(new THREE.PlaneGeometry(1, 2, n, across || 1), (v) => { const t = v.x + 0.5, s = v.y; f(v, t, s); });
/* Repeats of one shape that move every frame; set(i, position, scale, rotation) */
function many(g, geo, mat, n) { const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; g.add(o); return { o, set(i, x, y, z, sx, sy, sz, rx, ry, rz) { D.position.set(x, y, z); D.rotation.set(rx || 0, ry || 0, rz || 0); D.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); D.updateMatrix(); o.setMatrixAt(i, D.matrix); o.instanceMatrix.needsUpdate = true; } }; }
const flat = (o) => { o.castShadow = o.receiveShadow = false; return o; };
const tick = (o, f) => { o.userData.tick = f; return o; };
const group = (g, p) => { const o = new THREE.Group(); if (p) o.position.set(...p); g.add(o); return o; };
function star(n, r1, r2, depth) { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = PI / 2 + i * PI / n, r = i % 2 ? r2 : r1; s[i ? 'lineTo' : 'moveTo'](r * cos(a), r * sin(a)); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelSize: depth * 0.4, bevelThickness: depth * 0.4, bevelSegments: 2 }).translate(0, 0, -depth / 2); }
function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* Springy lean: boosting throws the topper back and it wobbles upright after. It shears instead of
   turning, so the base stays flat on the roof. */
function sway(t, soft) {
  let a = 0, v = 0; t.matrixAutoUpdate = false;
  tick(t, (dt, now, s) => {
    const goal = s.firing ? 0.3 * soft + 0.025 * sin(now * 17) : 0; dt = Math.min(dt, 0.1);
    for (let n = Math.ceil(dt / 0.012), h = dt / (n || 1); n > 0; n--) { v += ((goal - a) * 130 - v * 7) * h; a += v * h; }
    const q = 1 - Math.min(0.12, Math.abs(a) * 0.25); t.matrix.set(1, -a, 0, 0, 0, q, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1); t.matrixWorldNeedsUpdate = true;
  });
}

const KINDS = {
  /* Road cone: heavy rubber foot, moulded lip, two reflective sleeves */
  cone(g) {
    const foot = bag().add(brick(0.46, 0.05, 0.46, 0.022), '#1b1b20', [0, 0.035, 0]); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, z]) => foot.add(brick(0.1, 0.03, 0.1, 0.012), '#1b1b20', [x * 0.17, 0.015, z * 0.17]).add(ball(0.018, 10, 6), '#5b5d66', [x * 0.185, 0.06, z * 0.185], null, [1, 0.4, 1])); foot.mesh(g, vc({ roughness: 0.85 }));
    const c = group(g, [0, 0.055, 0]), R = (y) => 0.165 - y * 0.228; put(c, spun([[0.205, 0], [0.205, 0.016], [0.185, 0.03], [R(0.03), 0.045], [R(0.53), 0.53], [0.04, 0.548], [0.028, 0.548], [0.022, 0.5], [0, 0.5]]), std({ color: '#ff4f0c', roughness: 0.42 }));
    const band = (a, b) => spun([[R(a), a], [R(a) + 0.006, a + 0.004], [R(b) + 0.006, b - 0.004], [R(b), b]]);
    bag().add(band(0.16, 0.27), '#ffffff').add(band(0.35, 0.43), '#ffffff').mesh(c, vc({ roughness: 0.22, metalness: 0.25, emissive: '#c9d6e6', emissiveIntensity: 0.28 }));
    tick(c, (dt, now) => { c.rotation.z = 0.035 * sin(now * 3.1); c.rotation.x = 0.035 * sin(now * 2.3 + 1); });
  },
  /* Paper party hat worn at an angle, with curled streamers and a fluffy pompom */
  party(g) {
    const h = group(g, [0, 0.035, 0]), P = ['#ffd136', '#36c4f0', '#ffffff', '#8b4dff', '#5fdc6a', '#ff5a3c']; h.rotation.z = 0.08;
    const map = paint(256, 256, (x) => { x.fillStyle = '#f23d93'; x.fillRect(0, 0, 256, 256); x.lineWidth = 17; ['#ffd136', '#36c4f0'].forEach((k, i) => { x.strokeStyle = k; for (let j = -2; j < 5; j++) { x.beginPath(); x.moveTo(j * 64 + i * 32, 0); x.lineTo(j * 64 + 128 + i * 32, 256); x.stroke(); } }); });
    put(h, new THREE.CylinderGeometry(0.012, 0.2, 0.5, 40, 1, true), std({ map, roughness: 0.45 }), [0, 0.25, 0]);
    const b = bag(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; b.add(ball(0.034, 10, 7), i % 2 ? '#ffffff' : '#ffd136', [0.203 * cos(a), 0, 0.203 * sin(a)]); }
    for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + 0.5) / 46, a = i * 2.4, r = Math.sqrt(1 - y * y); b.add(new THREE.ConeGeometry(0.024, 0.085, 5), i % 3 ? '#ffd136' : '#fff3b8', [0.05 * r * cos(a), 0.51 + 0.05 * y, 0.05 * r * sin(a)], [0, -a, -Math.acos(y)], [1, 1, 1]); }
    b.mesh(h, vc({ roughness: 0.8 }));
    const curl = bag(); P.forEach((c, i) => { const a = i / 6 * TAU + 0.35, L = 0.3 + 0.1 * rnd(i); curl.add(strip(44, (v, t, s) => { const q = t * TAU * 3.4, r = 0.04 + 0.27 * Math.pow(t, 0.7), k = 0.034 * Math.min(1, t * 5); v.set(r + k * cos(q), 0.02 + 0.05 * sin(t * 4) - L * t * t - s * 0.013, k * sin(q)); }), c, [0, 0, 0], [0, a, 0]); });
    const st = curl.mesh(h, vc({ roughness: 0.4, side: THREE.DoubleSide }), [0, 0.49, 0]); tick(st, (dt, now, s) => { st.rotation.y = 0.22 * sin(now * 1.7); st.rotation.z = 0.07 * sin(now * 2.6) + (s.firing ? 0.25 : 0); st.scale.y = 1 + 0.07 * sin(now * 3.4); });
  },
  /* Beanie: eight stitched panels, brim and a twin-blade propeller geared to the wheels */
  propeller(g, m) {
    const b = bag(), C = ['#d3122b', '#ffb514', '#1f55e0', '#12a05a'];
    for (let i = 0; i < 8; i++) { b.add(new THREE.SphereGeometry(0.25, 5, 12, i * PI / 4, PI / 4, 0, PI / 2), C[i % 4], [0, 0.03, 0], null, [1, 1.02, 1]); both((s) => { for (let k = 1; k < 9; k++) { const e = k * 0.155 + 0.13, a = i * PI / 4 + s * 0.04 / Math.max(0.4, sin(e)); b.add(new THREE.BoxGeometry(0.026, 0.004, 0.007), '#fff4d8', [0.251 * cos(a) * sin(e), 0.03 + 0.256 * cos(e), 0.251 * sin(a) * sin(e)], [0, -a, -e]); } }); }
    b.add(new THREE.TorusGeometry(0.248, 0.022, 10, 40), '#1f55e0', [0, 0.03, 0], [PI / 2, 0, 0]);
    b.add(warp(rod(0.2, 0.2, 0.022, 36), (v) => { v.x = v.x * 1.05 + 0.2; v.z *= 1.05; const k = Math.max(0, v.x - 0.2); v.y += 0.012 - k * k * 0.35 - v.z * v.z * 0.3 + 0.025; }, 0.7), '#d3122b');
    b.add(ball(0.04), '#ffb514', [0, 0.292, 0], null, [1, 0.55, 1]).mesh(g, vc({ roughness: 0.75 })); cyl(g, m.metal, 0.012, 0.012, 0.13, [0, 0.36, 0], null, 12);
    const p = group(g, [0, 0.43, 0]), q = bag(); both((s) => q.add(warp(new THREE.BoxGeometry(0.29, 0.016, 0.13, 10, 1, 4), (v) => { const t = v.x / 0.29 + 0.5, w = 0.35 + 0.65 * Math.sqrt(clamp(1 - Math.pow((t - 0.62) / 0.5, 2))) * 1.0; v.z *= w * (t > 0.95 ? 0.6 : 1); const e = 0.42 - 0.2 * t, y = v.y, z = v.z; v.y = y * cos(e) - z * sin(e); v.z = y * sin(e) + z * cos(e); v.x += 0.165; }, 0.8), s > 0 ? '#ffb514' : '#d3122b', null, [0, s > 0 ? 0 : PI, 0]));
    q.add(ball(0.04), '#1f55e0').add(ball(0.02, 12, 8), '#ffffff', [0, 0.036, 0]).mesh(p, vc({ roughness: 0.3 })); tick(p, (dt, now, s) => { p.rotation.y += dt * (3.5 + s.spin * 1.6 + (s.firing ? 12 : 0)); p.position.y = 0.43 + 0.006 * sin(now * 5); });
  },
  /* Bath duck, first officer of the roof */
  duck(g) {
    const Y = '#ffcc12', O = '#ff6d0a', gloss = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 });
    const b = bag().add(warp(ball(1, 28, 18), (v) => { const k = Math.max(0, -v.x - 0.25); v.y = Math.max(v.y, -0.86) + k * k * 1.7; v.z *= 1 - k * 0.55; }), Y, [-0.03, 0.17, 0], null, [0.29, 0.19, 0.225]);
    both((s) => b.add(warp(ball(1, 16, 10), (v) => { const k = Math.max(0, -v.x); v.y += k * k * 0.7; v.y *= 1 - k * 0.3; }), '#ffbe00', [-0.07, 0.2, s * 0.205], [s * -0.12, s * 0.14, 0], [0.155, 0.085, 0.042])); b.mesh(g, gloss);
    const h = group(g, [0.1, 0.32, 0]), q = bag().add(ball(0.155, 24, 16), Y, [0, 0.09, 0]).add(warp(ball(1), (v) => { v.y += v.x * v.x * 0.35 * Math.sign(v.x); }), O, [0.16, 0.07, 0], null, [0.095, 0.028, 0.088]).add(ball(1), '#e2540a', [0.145, 0.044, 0], [0, 0, -0.18], [0.07, 0.02, 0.066]);
    both((s) => q.add(ball(0.037), '#ffffff', [0.122, 0.125, s * 0.075], null, [0.7, 1.15, 0.8]).add(ball(0.025), '#0c0c12', [0.139, 0.125, s * 0.077], null, [0.7, 1.15, 0.8]).add(ball(0.009, 6, 4), '#ffffff', [0.156, 0.14, s * 0.07]).add(ball(0.028, 10, 6), '#ff9a3c', [0.09, 0.065, s * 0.121], null, [0.8, 0.6, 0.3])); q.mesh(h, gloss);
    /* captain's cap */
    bag().add(spun([[0.112, 0], [0.114, 0.045], [0.16, 0.082], [0.155, 0.1], [0.09, 0.116], [0, 0.118]]), (x, y) => (y < 0.046 ? '#14204f' : '#ffffff')).add(new THREE.TorusGeometry(0.115, 0.006, 4, 24), '#ffc83a', [0, 0.012, 0], [PI / 2, 0, 0]).add(ball(0.09, 18, 6), '#0d0f18', [0.085, 0.004, 0], [0, 0, -0.22], [1, 0.12, 1.08]).add(star(5, 0.03, 0.014, 0.01), '#ffc83a', [0.13, 0.058, 0], [0, PI / 2, 0]).mesh(h, vc({ roughness: 0.4 }), [-0.012, 0.195, 0]).rotation.set(0.1, 0, 0.1);
    tick(h, (dt, now, s) => { h.position.y = 0.32 + 0.014 * sin(now * 4.2); h.rotation.z = 0.07 * sin(now * 4.2 + 0.8) + (s.firing ? 0.12 : 0); h.rotation.y = 0.24 * sin(now * 0.9 - 1); });
  },
  /* Potted cactus with shades, dancing to music only it can hear */
  cactus(g) {
    bag().add(spun([[0, 0], [0.135, 0], [0.165, 0.14], [0.19, 0.14], [0.195, 0.19], [0.17, 0.195], [0.16, 0.17], [0, 0.17]]), (x, y, z) => (y > 0.165 && y < 0.18 && Math.hypot(x, z) < 0.165 ? '#4a2f22' : y > 0.135 ? '#e8743c' : '#d3602c')).add(new THREE.TorusGeometry(0.158, 0.011, 5, 30), '#ffe3b0', [0, 0.085, 0], [PI / 2, 0, 0]).mesh(g, vc({ roughness: 0.8 }));
    const G1 = '#1c8a3f', G2 = '#5fd05a', body = group(g, [0, 0.165, 0]), mat = vc({ roughness: 0.6 });
    const rib = (r, L, n) => warp(new THREE.CapsuleGeometry(r, L, n > 7 ? 6 : 4, n * 4), (v) => { const a = Math.atan2(v.z, v.x), k = 1 + 0.085 * cos(a * n); v.x *= k; v.z *= k; }), tint = (n) => (x, y, z) => mix(G1, G2, 0.5 + 0.5 * cos(Math.atan2(z, x) * n));
    const b = bag().add(rib(0.115, 0.2, 9), tint(9), [0, 0.2, 0]); for (let i = 0; i < 45; i++) { const a = (i % 9) / 9 * TAU, y = 0.09 + Math.floor(i / 9) * 0.055; if (cos(a) < 0.3) b.add(new THREE.ConeGeometry(0.004, 0.034, 4), '#fff8d6', [0.135 * cos(a), y, 0.135 * sin(a)], [0, -a, -PI / 2]); }
    /* flower */
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.add(ball(0.036, 10, 6), '#ff4fa0', [0.036 * cos(a), 0.425, 0.036 * sin(a)], [0, -a, 0.55], [1.15, 0.35, 0.7]); } b.add(ball(0.022, 12, 8), '#ffd83a', [0, 0.434, 0]);
    /* grin */
    b.add(new THREE.TorusGeometry(0.042, 0.007, 6, 16, PI * 0.8), '#0d3a1c', [0.124, 0.215, 0], [0, PI / 2, PI * 1.1]); b.mesh(body, mat);
    const sh = bag(); both((s) => sh.add(brick(0.028, 0.068, 0.098, 0.013), '#08080c', [0.13, 0.27, s * 0.057], [0, s * -0.28, 0]).add(brick(0.004, 0.012, 0.05, 0.002), '#8fd8ff', [0.1455, 0.286, s * 0.06], [0.5, s * -0.28, 0]).add(brick(0.1, 0.014, 0.01), '#08080c', [0.072, 0.29, s * 0.113], [0, s * 0.22, 0])); sh.add(brick(0.018, 0.018, 0.05), '#08080c', [0.14, 0.285, 0]).mesh(body, vc({ roughness: 0.12 }));
    const arms = []; both((s) => { const a = group(body, [0, s > 0 ? 0.2 : 0.14, s * 0.1]); bag().add(rib(0.046, 0.08, 7), tint(7), [0, 0, s * 0.055], [PI / 2, 0, 0]).add(rib(0.047, s > 0 ? 0.12 : 0.09, 7), tint(7), [0, s > 0 ? 0.07 : 0.055, s * 0.11]).mesh(a, mat); arms.push(a); });
    tick(body, (dt, now) => { const q = now * 3.6; body.rotation.x = 0.12 * sin(q); body.rotation.y = 0.2 * sin(q / 2); body.scale.y = 1 + 0.035 * cos(q * 2); body.position.z = -0.012 * sin(q); arms[0].rotation.x = -0.16 + 0.2 * sin(q + 0.6); arms[1].rotation.x = 0.16 + 0.2 * sin(q + 0.6); });
  },
  /* Salmon nigiri for one, served on a wooden board */
  sushi(g) {
    const wood = (x, y, z) => mix('#d99a55', '#b87434', 0.5 + 0.5 * sin(z * 70 + 2.2 * sin(x * 9))), b = bag().add(warp(new THREE.BoxGeometry(0.68, 0.04, 0.46, 8, 1, 18), () => {}, 0.5), wood, [0, 0.075, 0]); [-0.2, 0.2].forEach((x) => b.add(new THREE.BoxGeometry(0.06, 0.06, 0.4), '#a5652c', [x, 0.03, 0]));
    /* wasabi, ginger, chopsticks on a rest, flag pole */
    b.add(warp(ball(0.05, 12, 8), (v) => { v.multiplyScalar(1 + 0.16 * sin(v.x * 90) * cos(v.z * 80)); }), '#8fce3c', [0.26, 0.115, -0.15], null, [1, 0.75, 1]); for (let i = 0; i < 4; i++) b.add(new THREE.TorusGeometry(0.022 + i * 0.006, 0.006, 4, 10, 4.8), '#ffb3b0', [-0.27, 0.105 + i * 0.006, -0.15], [PI / 2 - 0.25, 0, i * 1.3], [1, 1, 2.6]);
    both((s) => b.add(rod(0.012, 0.008, 0.66, 8), (x, y) => (y > 0.16 ? '#ffcf4a' : '#c01f2e'), [0, 0.127, 0.185 + s * 0.02], [0, s * 0.03, PI / 2 + 0.03])); b.add(brick(0.035, 0.022, 0.1), '#f4f1ea', [0.2, 0.103, 0.185]); b.mesh(g, vc({ roughness: 0.6 }));
    const n = group(g, [0, 0.095, -0.03]);
    /* rice: a soft block covered in grains */
    const R = [0.212, 0.09, 0.117], rice = bag().add(brick(0.42, 0.18, 0.23, 0.06), '#f3efe4', [0, 0.09, 0]); rice.mesh(n, vc({ roughness: 0.7, emissive: '#fff4e0', emissiveIntensity: 0.16 }));
    const gr = many(n, new THREE.CapsuleGeometry(0.0098, 0.02, 1, 4), std({ color: '#fffdf6', roughness: 0.45 }), 150); for (let i = 0; i < 150; i++) { const q = (i + 0.5) / 150 * 6.2, y = rnd(i + 300), S = q < 3.1 ? 1 : -1, h = q % 3.1, e = S * (h < 2 ? h - 1 : 1), f = S * (h < 2 ? 1 : 1 - (h - 2) / 0.55), k = 1 - 0.09 * Math.pow(Math.abs(y * 2 - 1), 4) - (h < 0.12 || h > 1.88 && h < 2.1 || h > 3 ? 0.07 : 0); gr.set(i, R[0] * e * k, 0.012 + y * 0.145, R[2] * f * k, 1, 1, 1, rnd(i + 7) * 3, rnd(i + 9) * 3, rnd(i + 5) * 3); }
    /* salmon draped over the top */
    const map = paint(256, 128, (x) => { x.fillStyle = '#ff6a2e'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#ffc9a0'; for (let i = -2; i < 9; i++) { x.lineWidth = 5 + (i & 1) * 3; x.beginPath(); x.moveTo(i * 34, 0); x.quadraticCurveTo(i * 34 + 46, 64, i * 34 + 12, 128); x.stroke(); } });
    const fish = warp(new THREE.BoxGeometry(0.52, 0.055, 0.265, 18, 1, 8), (v) => { const p = v.x / 0.26, q = v.z / 0.135; v.z *= 1 - 0.22 * Math.pow(Math.abs(p), 4); v.x *= 1 - 0.08 * q * q; v.y *= 1 - 0.35 * Math.max(Math.pow(Math.abs(p), 6), Math.pow(Math.abs(q), 6)); v.y += -0.06 * Math.pow(Math.abs(p), 3) - 0.035 * q * q + 0.008 * sin(v.x * 26); }, 0.75), sal = put(n, fish, new THREE.MeshPhysicalMaterial({ map, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.15 }), [0, 0.208, 0]);
    tick(sal, (dt, now) => { sal.scale.set(1 + 0.012 * sin(now * 4), 1 + 0.05 * sin(now * 4 + 1), 1); });
    const f = group(n, [-0.03, 0.22, 0]); f.rotation.z = 0.07; bag().add(rod(0.006, 0.006, 0.29, 8), '#e8c48a', [0, 0.145, 0]).add(ball(0.013, 10, 8), '#ffcf4a', [0, 0.292, 0]).mesh(f, vc());
    const fl = bag().add(strip(12, (v, t, s) => { v.set(-t * 0.19, s * 0.056 * (1 - t * 0.98), 0.022 * sin(t * 7) * t); }), (x) => (frac(-x / 0.19 * 1.6) < 0.5 ? '#ffffff' : '#e0243a')).mesh(f, vc({ side: THREE.DoubleSide }), [-0.004, 0.228, 0]); tick(fl, (dt, now, s) => { const w = s.firing ? 3 : 1; fl.rotation.y = 0.5 + 0.3 * sin(now * 2.4 * w); fl.scale.z = 1.6 * sin(now * 4.5 * w); });
  },
  /* Slouched wizard hat with a small solar system of gold stars */
  wizard(g) {
    const map = paint(256, 256, (x) => { const k = x.createLinearGradient(0, 0, 0, 256); k.addColorStop(0, '#6a4cff'); k.addColorStop(1, '#1f2fb4'); x.fillStyle = k; x.fillRect(0, 0, 256, 256); x.fillStyle = '#ffd34a'; for (let i = 0; i < 15; i++) { const cx = (i * 97 + 20) % 236 + 10, cy = 60 + (i * 53) % 170, r = 7 + (i % 3) * 4; x.beginPath(); if (i % 4 === 3) { x.arc(cx, cy, r + 3, 0.6, 5); x.arc(cx + 5, cy - 1, r - 1, 4.7, 0.9, true); } else for (let j = 0; j < 10; j++) x.lineTo(cx + (j % 2 ? r * 0.45 : r) * sin(j * PI / 5) * 0.8, cy - (j % 2 ? r * 0.45 : r) * cos(j * PI / 5)); x.fill(); } });
    const h = group(g), N = 26, L = 0.7, sp = [[0, 0]], ang = (t) => 1.95 * Math.pow(clamp((t - 0.34) / 0.66), 1.15); for (let i = 0; i < N; i++) { const a = ang((i + 0.5) / N), p = sp[i]; sp.push([p[0] - sin(a) * L / N, p[1] + cos(a) * L / N]); }
    const crown = warp(new THREE.CylinderGeometry(0.5, 1, 1, 32, N, true), (v) => { const t = v.y + 0.5, i = Math.round(t * N), a = ang(t), c = Math.atan2(v.z, v.x), r = lerp(0.2, 0.018, Math.pow(t, 0.8)) * (1 + 0.05 * sin(t * 34 + cos(c)) * Math.min(1, t * 3)), x = r * cos(c); v.set(sp[i][0] + x * cos(a), sp[i][1] + x * sin(a), r * sin(c)); }), cloth = std({ map, roughness: 0.7 }); put(h, crown, cloth, [0.02, 0.05, 0]);
    const tip = sp[N], b = bag().add(warp(spun([[0.17, 0.02], [0.24, 0.012], [0.37, 0.026], [0.385, 0.04], [0.37, 0.05], [0.24, 0.044], [0.19, 0.062], [0.17, 0.062]], 48), (v) => { const a = Math.atan2(v.z, v.x), r = Math.hypot(v.x, v.z); v.y += (r - 0.2) * 0.24 * (0.8 + sin(a * 2 + 0.8) + 0.25 * sin(a * 5)); }), '#2a35c4', [0.02, 0, 0]).mesh(h, vc({ roughness: 0.7 }));
    bag().add(spun([[0.2, 0], [0.207, 0.004], [0.197, 0.05], [0.188, 0.054]]), '#ffc43a', [0.02, 0.045, 0]).add(new THREE.TorusGeometry(0.036, 0.009, 6, 4), '#fff0b0', [0.226, 0.088, 0], [0, PI / 2, 0], [1.1, 1, 1]).add(ball(0.03), '#ffd34a', [tip[0] + 0.02, tip[1] + 0.03, 0]).mesh(h, vc({ roughness: 0.28, metalness: 0.55, emissive: '#7a4800', emissiveIntensity: 0.5 }));
    const st = many(g, star(5, 0.052, 0.024, 0.018), std({ color: '#ffd23c', emissive: '#ff9d00', emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.4 }), 6);
    tick(st.o, (dt, now) => { for (let i = 0; i < 6; i++) { const a = now * 0.9 + i / 6 * TAU, k = 0.75 + 0.25 * sin(now * 2 + i * 2); st.set(i, 0.37 * cos(a), 0.32 + 0.13 * sin(a * 1 + 0.9) + 0.02 * sin(now * 2 + i), 0.37 * sin(a), k * (i % 2 ? 0.75 : 1.1), null, null, 0, now * 1.6 + i, 0.2); } });
    tick(h, (dt, now) => { h.rotation.y = 0.05 * sin(now * 1.3); h.scale.y = 1 + 0.02 * sin(now * 2.1); });
  },
  /* Mirror ball over its own tiny dance floor */
  disco(g, m) {
    const f = bag().add(spun([[0, 0], [0.33, 0], [0.36, 0.02], [0.36, 0.045], [0.34, 0.055], [0, 0.055]], 48), '#15121f'); f.mesh(g, vc({ roughness: 0.15, metalness: 0.3 })); put(g, new THREE.TorusGeometry(0.352, 0.011, 8, 48), m.metal, [0, 0.05, 0], [PI / 2, 0, 0]);
    put(g, spun([[0.09, 0.055], [0.08, 0.075], [0.03, 0.09], [0.018, 0.12], [0.018, 0.16], [0.05, 0.175], [0.05, 0.19], [0, 0.19]], 24), m.metal);
    const b = group(g, [0, 0.4, 0]), r = 0.222, pts = []; put(b, ball(r - 0.006, 24, 16), std({ color: '#2a2c36', metalness: 0.8, roughness: 0.4 })); put(b, spun([[0.034, -0.012], [0.03, 0], [0.02, 0.028], [0, 0.03]], 16), m.metal, [0, r + 0.008, 0]);
    for (let i = 1; i < 14; i++) { const e = i / 14 * PI, n = Math.max(5, Math.round(TAU * sin(e) / 0.232)); for (let j = 0; j < n; j++) pts.push([e, j / n * TAU]); }
    const t = many(b, new THREE.PlaneGeometry(0.044, 0.044), new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.62, roughness: 0.16, envMapIntensity: 1.8, emissive: '#6d7fa8', emissiveIntensity: 0.22 }), pts.length), C = ['#ffffff', '#aebbd6', '#ffffff', '#ff9bdc', '#86e6ff', '#7f8aa6', '#ffe08a'];
    pts.forEach(([e, a], i) => { V.set(sin(e) * cos(a), cos(e), sin(e) * sin(a)); D.position.copy(V).multiplyScalar(r); D.scale.setScalar(1); D.lookAt(V.x * 2, V.y * 2, V.z * 2); D.rotateX((rnd(i) - 0.5) * 0.24); D.rotateY((rnd(i + 50) - 0.5) * 0.24); D.updateMatrix(); t.o.setMatrixAt(i, D.matrix); t.o.setColorAt(i, CO.set(C[Math.floor(rnd(i + 90) * 7)])); });
    tick(b, (dt, now, s) => { b.rotation.y += dt * (s.firing ? 4 : 1.1); });
    /* light specks sweeping the floor, and sparkles off the ball */
    const K = ['#ff2f9a', '#27d8ff', '#ffd22e', '#7cff4a', '#a45bff'], add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }, sp = many(g, new THREE.CircleGeometry(0.032, 14), new THREE.MeshBasicMaterial(Object.assign({ opacity: 0.95 }, add)), 20), ray = new THREE.OctahedronGeometry(1), gl = many(g, bag().add(ray, '#ffffff', null, null, [0.06, 0.009, 0.009]).add(ray, '#ffffff', null, null, [0.009, 0.06, 0.009]).add(ray, '#ffffff', null, null, [0.009, 0.009, 0.06]).geo(), new THREE.MeshBasicMaterial(Object.assign({ opacity: 0.9 }, add)), 5);
    for (let i = 0; i < 20; i++) sp.o.setColorAt(i, CO.set(K[i % 5])); for (let i = 0; i < 5; i++) gl.o.setColorAt(i, CO.set(i % 2 ? '#ffffff' : K[i]));
    tick(sp.o, (dt, now) => { for (let i = 0; i < 20; i++) { const a = i * 2.4 - now * 0.7, q = 0.13 + 0.17 * Math.sqrt(rnd(i)); sp.set(i, q * cos(a), 0.0575 + i * 0.0001, q * sin(a), 0.7 + 0.5 * rnd(i + 3), 0.6, 1, -PI / 2, 0, -a); } });
    tick(gl.o, (dt, now) => { for (let i = 0; i < 5; i++) { const a = 0.5 + i * 1.256 + Math.floor(now * 0.5 + i / 5) * 2.1, k = Math.pow(sin(frac(now * 0.5 + i / 5) * PI), 3), e = 1.1 + 0.7 * sin(i * 3); gl.set(i, 0.245 * sin(e) * cos(a), 0.4 + 0.245 * cos(e), 0.245 * sin(e) * sin(a), k * 1.2 + 0.001, null, null, 0, PI / 2 - a, 0); } });
  },
  /* Goldfish doing laps of a glass bowl */
  fishbowl(g) {
    const r = 0.285, cy = 0.262, lev = 0.13, t0 = Math.acos(lev / (r * 0.955)), bot = PI - 0.42, clear = { transparent: true, depthWrite: false };
    bag().add(spun([[0, 0], [0.15, 0], [0.16, 0.012], [0.13, 0.026], [0, 0.026]]), '#e7c27a').mesh(g, vc({ roughness: 0.3, metalness: 0.7 }));
    const w = group(g, [0, cy, 0]);
    /* gravel */
    const n = 86, gv = many(w, new THREE.IcosahedronGeometry(0.022, 0), std({ color: '#ffffff', roughness: 0.6, flatShading: true }), n), G = ['#ff5fa8', '#ffd24a', '#49d3f0', '#ffffff', '#9a6bff']; for (let i = 0; i < n; i++) { const a = i * 2.4, q = 0.185 * Math.sqrt(i / n); gv.set(i, q * cos(a), -0.2 + 0.015 * rnd(i) - 0.02 * (1 - q / 0.19), q * sin(a), 0.9 + 0.4 * rnd(i + 2), null, null, i, i * 2, 0); gv.o.setColorAt(i, CO.set(G[i % 5])); }
    /* weed */
    const wd = many(w, warp(new THREE.ConeGeometry(0.02, 0.26, 5, 8), (v) => { const y = v.y + 0.13; v.set(v.x + 0.018 * sin(y * 40), y, v.z * 0.5); }), std({ color: '#2fb84a', roughness: 0.5 }), 7);
    tick(wd.o, (dt, now) => { for (let i = 0; i < 7; i++) { const a = i < 4 ? 2.3 + i * 0.3 : 5.2 + i * 0.28, q = 0.1 + 0.035 * (i % 2); wd.set(i, q * cos(a), -0.205, q * sin(a), 1, 0.75 + 0.4 * rnd(i), 1, 0.13 * sin(now * 1.6 + i), i, 0.16 * sin(now * 1.3 + i * 1.7)); } });
    /* fish: head to +x, tail hinged behind */
    const f = group(w), mat = vc({ roughness: 0.3, side: THREE.DoubleSide, emissive: '#ff5a00', emissiveIntensity: 0.38 }), b = bag().add(warp(ball(1, 18, 12), (v) => { const k = Math.max(0, -v.x); v.y *= 1 - 0.45 * k; v.z *= 1 - 0.4 * k; }), (x, y) => mix('#ff6a0a', '#ffe2b0', -y * 1.3 - 0.2), null, null, [0.095, 0.066, 0.05]);
    b.add(strip(8, (v, t, s) => { v.set(0.045 - t * 0.11, 0.05 + (s * 0.5 + 0.5) * 0.052 * sin(PI * Math.pow(t, 0.7)), 0); }), '#ff4a00'); both((s) => b.add(ball(0.021, 10, 7), '#ffffff', [0.06, 0.018, s * 0.034]).add(ball(0.013, 10, 8), '#08080c', [0.069, 0.019, s * 0.046]).add(strip(4, (v, t, q) => { v.set(-t * 0.05, -t * 0.035 + q * 0.022 * t, 0.045 * t); }), '#ff4a00', [0.015, -0.02, s * 0.04], null, [1, 1, 1])); b.mesh(f, mat); flat(f.children[0]);
    const tail = group(f, [-0.08, 0, 0]); flat(bag().add(strip(8, (v, t, s) => { v.set(-t * (0.075 + 0.035 * Math.abs(s)), s * (0.014 + 0.062 * Math.pow(t, 0.8)), 0.012 * sin(t * 4)); }, 4), (x) => mix('#ff6a0a', '#ffd9a0', -x * 9)).mesh(tail, mat));
    tick(f, (dt, now, s) => { const a = -(now * 0.95) + 2.7; f.position.set(0.12 * cos(a), 0.0 + 0.025 * sin(now * 1.4), 0.12 * sin(a)); f.rotation.set(0, -a + PI / 2 + 0.1 * sin(now * 8), 0.12 * cos(now * 1.4)); tail.rotation.y = 0.6 * sin(now * 8 - 1); });
    /* bubbles, water, glass */
    const bu = many(w, ball(0.011, 7, 5), std({ color: '#ffffff', emissive: '#8fdcff', emissiveIntensity: 0.4, roughness: 0.1 }), 6); tick(bu.o, (dt, now) => { for (let i = 0; i < 6; i++) { const p = frac(now * 0.35 + i / 6 + (i % 2) * 0.05); bu.set(i, 0.11 + 0.012 * sin(p * 14 + i), -0.18 + p * 0.3, -0.07 + 0.012 * cos(p * 11), (0.5 + p * 0.8) * (p > 0.96 ? 0.01 : 1)); } });
    const wa = flat(put(w, new THREE.SphereGeometry(r * 0.955, 28, 10, 0, TAU, t0, bot - t0), new THREE.MeshStandardMaterial(Object.assign({ color: '#2aa6ee', opacity: 0.2, roughness: 0.2 }, clear)))); wa.renderOrder = 1;
    const su = flat(put(w, new THREE.CircleGeometry(r * 0.955 * sin(t0), 36), new THREE.MeshStandardMaterial(Object.assign({ color: '#a8e6ff', opacity: 0.5, roughness: 0.08, side: THREE.DoubleSide }, clear)), [0, lev, 0], [-PI / 2, 0, 0])); su.renderOrder = 2; tick(su, (dt, now, s) => { su.rotation.y = (s.firing ? 0.1 : 0.025) * sin(now * 5); });
    const gs = flat(put(w, new THREE.SphereGeometry(r, 32, 12, 0, TAU, 0.72, bot - 0.72), new THREE.MeshPhysicalMaterial(Object.assign({ color: '#e8f7ff', opacity: 0.16, roughness: 0.03, clearcoat: 1, envMapIntensity: 2 }, clear)))); gs.renderOrder = 3;
    const rim = put(w, new THREE.TorusGeometry(r * sin(0.72) + 0.008, 0.014, 8, 32), std({ color: '#dff4ff', roughness: 0.08, metalness: 0.2 }), [0, r * cos(0.72), 0], [PI / 2, 0, 0]); rim.castShadow = false;
    const hi = (a, w0, e0, e1) => strip(10, (v, t, s) => { const e = lerp(e0, e1, t), q = a + s * w0 * sin(t * PI); v.set((r + 0.003) * sin(e) * cos(q), (r + 0.003) * cos(e), (r + 0.003) * sin(e) * sin(q)); }, 2), hl = flat(bag().add(hi(1.35, 0.1, 0.85, 1.75), '#ffffff').add(hi(1.35, 0.06, 1.85, 2.05), '#ffffff').add(hi(0.05, 0.05, 0.95, 1.6), '#ffffff').add(hi(3.6, 0.1, 0.85, 1.7), '#ffffff').mesh(w, glow(Object.assign({ opacity: 0.62, side: THREE.DoubleSide }, clear)))); hl.renderOrder = 4;
  },
  /* Desert-island volcano that never quite calms down */
  volcano(o) {
    const g = group(o); g.scale.set(0.92, 1, 0.92);
    const H = 0.37, at = (v, a, t, up) => { const r = lerp(0.345, 0.095, Math.pow(t, 0.72)) * (1 + 0.1 * (1 - t * 0.6) * sin(a * 5 + 1) + 0.05 * sin(a * 11 + t * 6)) + up; return v.set(r * cos(a), 0.03 + t * H + up * 0.5, r * sin(a)); };
    const cone = warp(new THREE.CylinderGeometry(1, 1, 1, 44, 9, true), (v) => at(v, Math.atan2(v.z, v.x), v.y + 0.5, 0), 0.25);
    const b = bag().add(cone, (x, y, z) => { const t = (y - 0.03) / H + 0.08 * sin(Math.atan2(z, x) * 7); return t < 0.16 ? mix('#3fae49', '#5b8a3a', t * 5) : t < 0.8 ? mix('#7a4a35', '#4a2c2c', t) : '#2b1c22'; });
    b.add(spun([[0, 0], [0.37, 0], [0.4, 0.015], [0.37, 0.035], [0.3, 0.045]]), (x, y) => (y < 0.036 ? '#f0cf8a' : '#3fae49')).add(spun([[0.1, 0], [0.085, 0.012], [0.07, -0.05]], 24), '#2b1c22', [0, 0.03 + H, 0]);
    /* palm */
    for (let i = 0; i < 5; i++) b.add(rod(0.011, 0.014, 0.04, 8), i % 2 ? '#a8703c' : '#c08a4e', [0.325 + i * i * 0.0025, 0.05 + i * 0.034, 0.15], [0, 0, -i * 0.09]); for (let i = 0; i < 7; i++) b.add(warp(ball(1, 10, 6), (v) => { v.y -= (v.x + 1) * (v.x + 1) * 0.5; v.x += 1; }), i % 2 ? '#2fa84a' : '#54cc58', [0.366, 0.215, 0.15], [0, i / 7 * TAU, 0.35], [0.05, 0.02, 0.02]);
    b.mesh(g, vc({ roughness: 0.85, side: THREE.DoubleSide }));
    /* rivers of lava and the crater pool */
    const l = bag(); [[0.75, 0.05, 0.1], [2.5, 0.09, 0.3], [4.3, 0.07, 0.2], [-0.35, 0.08, 0.45]].forEach(([a, w, e], j) => l.add(strip(16, (v, t, s) => { const q = lerp(1.02, e, t); at(v, a + s * w * (0.8 + 0.7 * t) + 0.13 * sin(t * 6 + j) * t, q, 0.004 + 0.02 * (1 - s * s) * (t > 0.99 ? 0 : 1)); }, 4), (x, y) => mix('#ff2a00', '#ffb81c', (y - 0.12) / 0.3))); l.add(new THREE.CircleGeometry(0.086, 24), (x, y) => mix('#fff3a0', '#ff8a10', Math.hypot(x, y) / 0.08), [0, H + 0.022, 0], [-PI / 2, 0, 0]);
    const lm = flat(l.mesh(g, glow({ side: THREE.DoubleSide }))), pl = new THREE.PointLight('#ff6a1a', 0.7, 0.55, 1.2); pl.position.set(0, H + 0.16, 0); g.add(pl);
    tick(lm, (dt, now) => { const k = 0.88 + 0.12 * sin(now * 2.4); lm.material.color.setScalar(k); pl.intensity = 0.7 * k; });
    /* flying blobs, then smoke */
    const N = 10, bl = many(g, new THREE.IcosahedronGeometry(0.026, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N), LC = ['#ffc21c', '#ff7a10', '#ff4a08']; for (let i = 0; i < N; i++) bl.o.setColorAt(i, CO.set(LC[i % 3]));
    tick(bl.o, (dt, now, s) => { for (let i = 0; i < N; i++) { const q = now * 0.75 + i * 0.37, p = frac(q), n = Math.floor(q), a = rnd(i + n * 13) * TAU, d = 0.1 + 0.24 * rnd(i * 3 + n), y = H + 0.02 + 1.35 * p - 1.72 * p * p, k = (0.7 + 0.7 * rnd(i + 40)) * Math.min(1, p * 8, (1 - p) * 7) + 0.001; bl.set(i, d * p * cos(a), y * 0.97, d * p * sin(a), k, k * (1 + 0.5 * Math.abs(1 - p * 2)), k); } });
    const M = 8, sm = many(g, new THREE.IcosahedronGeometry(0.07, 2), std({ color: '#ffffff', roughness: 1 }), M); tick(sm.o, (dt, now) => { for (let i = 0; i < M; i++) { const p = frac(now * 0.28 + i / M), k = Math.min(1, 0.35 + p * 1.6) * Math.min(1, (1 - p) * 3.2) + 0.001; sm.set(i, -0.02 - 0.17 * p * p + 0.02 * sin(i * 5), H + 0.04 + 0.3 * p, 0.03 * sin(i * 3 + p * 3), k, k * 0.9, k, i, i * 2 + p, 0); } }); for (let i = 0; i < M; i++) sm.o.setColorAt(i, CO.set(i % 2 ? '#6d6772' : '#8b858f'));
  },
  /* A small, cross storm with its own puddle */
  storm(g) {
    put(g, warp(new THREE.CircleGeometry(1, 40).rotateX(-PI / 2), (v) => { const a = Math.atan2(v.z, v.x), k = 0.27 + 0.035 * sin(a * 3 + 1) + 0.02 * sin(a * 5); v.multiplyScalar(k); v.y = 0.012; }), new THREE.MeshPhysicalMaterial({ color: '#2b86d8', roughness: 0.06, clearcoat: 1 }));
    const c = group(g, [0, 0.47, 0]), b = bag(); [[0, 0.03, 0, 0.17], [0.155, -0.005, 0.085, 0.155], [-0.18, -0.01, 0.02, 0.13], [0.08, 0.08, -0.06, 0.13], [-0.09, 0.09, 0.05, 0.13], [0.06, -0.02, 0.13, 0.12], [-0.08, -0.02, -0.13, 0.12], [0.09, -0.02, -0.13, 0.11], [-0.1, -0.03, 0.13, 0.11], [0.27, -0.045, 0, 0.075], [-0.29, -0.045, 0, 0.08]].forEach(([x, y, z, r]) => b.add(warp(ball(r, 17, 10), (v) => { if (v.y + y < -0.085) v.y = -0.085 - y + (v.y + y + 0.085) * 0.25; }), (p, q) => mix('#3d4668', '#c9d3ea', (q + y + 0.1) / 0.32), [x, y, z]));
    b.mesh(c, vc({ roughness: 0.9 }));
    /* scowl, turned to the front corner */
    const f = bag(); both((s) => f.add(ball(0.031), '#ffffff', [0, 0.0, s * 0.056], null, [0.5, 1, 0.85]).add(ball(0.017), '#101426', [0.014, -0.004, s * 0.05], null, [0.5, 1, 1]).add(brick(0.022, 0.018, 0.074, 0.007), '#1c2238', [0.012, 0.036, s * 0.056], [s * -0.42, 0, 0])); f.add(new THREE.TorusGeometry(0.026, 0.007, 6, 14, PI), '#1c2238', [0.004, -0.066, 0], [0, PI / 2, 0]); const fm = f.mesh(c, vc({ roughness: 0.4 }), [0.284, 0.02, 0.155]); fm.rotation.y = -0.5; flat(fm);
    tick(c, (dt, now) => { c.position.y = 0.47 + 0.018 * sin(now * 1.8); c.rotation.z = 0.03 * sin(now * 1.3); c.rotation.y = 0.08 * sin(now * 0.8); });
    const N = 30, r = many(g, rod(0.006, 0.006, 1, 4), new THREE.MeshBasicMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.85 }), N); tick(r.o, (dt, now) => { for (let i = 0; i < N; i++) { const p = frac(now * 1.3 + rnd(i)), a = i * 2.4, q = 0.23 * Math.sqrt((i + 0.5) / N), y = 0.4 * (1 - p), h = Math.min(0.085, y, 0.44 - y) + 0.001; r.set(i, q * cos(a) * 1.15, y + h / 2, q * sin(a), 1, h, 1); } });
    const R = many(g, new THREE.TorusGeometry(0.03, 0.004, 3, 14), new THREE.MeshBasicMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.7 }), 5); tick(R.o, (dt, now) => { for (let i = 0; i < 5; i++) { const p = frac(now * 0.9 + i / 5), a = i * 2.4 + 0.5; R.set(i, 0.14 * cos(a), 0.016, 0.14 * sin(a), 0.2 + p * 1.2, 0.2 + p * 1.2, 0.6 * (1 - p) + 0.01, PI / 2); } });
    /* one soft bolt every 2.6 seconds: fades in and out, no hard flash */
    const z = new THREE.Shape(); [[0.03, 0], [-0.055, -0.17], [-0.005, -0.16], [-0.045, -0.33], [0.075, -0.115], [0.02, -0.125], [0.085, 0]].forEach((p, i) => z[i ? 'lineTo' : 'moveTo'](p[0], p[1])); z.closePath();
    const bo = flat(put(g, new THREE.ExtrudeGeometry(z, { depth: 0.022, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true }), [0.13, 0.4, 0.1], [0, 0.85, 0], [1.15, 1.12, 1.15])); tick(bo, (dt, now) => { const p = frac((now - 1.1) / 2.6) * 2.6, k = clamp(p / 0.25) * clamp((1.15 - p) / 0.5); bo.visible = k > 0.01; bo.material.opacity = k; });
  },
  /* Saucer caught borrowing a cow */
  ufo(g, m) {
    const u = group(g, [0, 0.57, 0]); u.scale.setScalar(0.84);
    put(u, spun([[0, -0.055], [0.13, -0.055], [0.15, -0.075], [0.2, -0.06], [0.42, -0.012], [0.5, 0.012], [0.505, 0.026], [0.49, 0.038], [0.34, 0.066], [0.24, 0.095], [0.22, 0.112], [0.18, 0.112]], 36), std({ color: '#c3c9dc', metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide }));
    const tr = bag().add(new THREE.TorusGeometry(0.498, 0.017, 6, 36), '#5a2fd0', [0, 0.025, 0], [PI / 2, 0, 0]).add(new THREE.TorusGeometry(0.203, 0.017, 6, 28), '#5a2fd0', [0, 0.112, 0], [PI / 2, 0, 0]); for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; tr.add(new THREE.BoxGeometry(0.12, 0.006, 0.012), '#7d86a4', [0.33 * cos(a), 0.0725, 0.33 * sin(a)], [0, -a, -0.24]); } tr.mesh(u, vc({ roughness: 0.35, metalness: 0.3 }));
    /* pilot */
    const pi = bag().add(warp(ball(0.085, 18, 12), (v) => { v.x *= 1 + v.y * 2.4; v.z *= 1 + v.y * 2.8; }), '#7be04a', [0, 0.19, 0]).add(ball(0.07), '#5a2fd0', [0, 0.09, 0]); both((s) => pi.add(ball(0.03), '#0a0d14', [0.07, 0.2, s * 0.038], [s * 0.5, 0, 0], [0.6, 1.15, 0.8]).add(ball(0.007, 6, 4), '#ffffff', [0.09, 0.214, s * 0.036]).add(rod(0.004, 0.004, 0.05, 6), '#5cb834', [0, 0.275, s * 0.03], [s * 0.35, 0, 0]).add(ball(0.013, 8, 6), '#ffd23c', [0, 0.299, s * 0.04])); const pm = pi.mesh(u, vc({ roughness: 0.4 })); tick(pm, (dt, now) => { pm.rotation.y = -0.35 + 0.35 * sin(now * 0.9); });
    const dm = flat(put(u, new THREE.SphereGeometry(0.2, 24, 7, 0, TAU, 0, PI / 2), new THREE.MeshPhysicalMaterial({ color: '#bff3ff', transparent: true, opacity: 0.24, roughness: 0.03, clearcoat: 1, envMapIntensity: 2, depthWrite: false }), [0, 0.112, 0], null, [1, 1.08, 1])); dm.renderOrder = 2;
    /* running lights: a slow chase around the rim */
    const N = 12, L = many(u, ball(0.026, 8, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N), LC = ['#ff3b6b', '#ffd23c', '#3cf0d0'].map((c) => new THREE.Color(c)); for (let i = 0; i < N; i++) { const a = i / N * TAU; L.set(i, 0.43 * cos(a), 0.05, 0.43 * sin(a), 1, 0.7, 1); L.o.setColorAt(i, LC[i % 3]); }
    tick(L.o, (dt, now) => { for (let i = 0; i < N; i++) { const k = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * cos(i / N * TAU * 2 - now * 3), 2); L.o.setColorAt(i, CO.copy(LC[i % 3]).multiplyScalar(k)); } L.o.instanceColor.needsUpdate = true; });
    tick(u, (dt, now, s) => { u.position.y = 0.57 + 0.016 * sin(now * 1.9); u.rotation.z = 0.045 * sin(now * 1.3) + (s.firing ? 0.1 : 0); u.rotation.x = 0.045 * cos(now * 1.1); });
    /* tractor beam, brighter at the top */
    const al = paint(4, 64, (x) => { const k = x.createLinearGradient(0, 0, 0, 64); k.addColorStop(0, '#ffffff'); k.addColorStop(1, '#7a7a7a'); x.fillStyle = k; x.fillRect(0, 0, 4, 64); }), be = flat(put(g, new THREE.CylinderGeometry(0.11, 0.3, 0.52, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#6dffb8', alphaMap: al, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), [0, 0.268, 0])); be.renderOrder = 1; tick(be, (dt, now) => { be.material.opacity = 0.55 + 0.05 * sin(now * 2.2); });
    const R = many(g, new THREE.TorusGeometry(1, 0.02, 3, 28), new THREE.MeshBasicMaterial({ color: '#c8ffe4', transparent: true, opacity: 0.7, depthWrite: false }), 3); tick(R.o, (dt, now) => { for (let i = 0; i < 3; i++) { const p = frac(now * 0.4 + i / 3), r = lerp(0.295, 0.13, p); R.set(i, 0, 0.015 + p * 0.49, 0, r, r, r * sin(p * PI) + 0.001, PI / 2); } });
    /* cow */
    const c = group(g, [0, 0.19, 0]), k = bag().add(brick(0.17, 0.1, 0.1, 0.036), '#ffffff').add(brick(0.075, 0.075, 0.07, 0.022), '#ffffff', [0.105, 0.045, 0], [0, 0, -0.15]).add(brick(0.036, 0.042, 0.062, 0.015), '#ff9db0', [0.146, 0.03, 0], [0, 0, -0.15]).add(ball(0.026, 9, 5), '#ff9db0', [-0.03, -0.05, 0], null, [1, 0.6, 1]).add(rod(0.005, 0.005, 0.07, 6), '#ffffff', [-0.105, 0.03, 0], [0, 0, 0.9]).add(ball(0.013, 8, 6), '#17171c', [-0.135, 0.053, 0]);
    both((s) => { [0.055, -0.055].forEach((x) => k.add(rod(0.015, 0.014, 0.06, 8), '#ffffff', [x, -0.068, s * 0.032], [s * -0.2, 0, x * 5]).add(rod(0.0155, 0.016, 0.018, 8), '#17171c', [x * 1.17, -0.102, s * 0.039], [s * -0.2, 0, x * 5])); k.add(ball(0.01, 6, 4), '#0a0a10', [0.135, 0.062, s * 0.03]).add(ball(0.02, 9, 5), s > 0 ? '#17171c' : '#ffffff', [0.085, 0.07, s * 0.05], [s * 0.4, 0, 0], [0.6, 0.45, 1]).add(new THREE.ConeGeometry(0.009, 0.03, 8), '#f2d9a0', [0.09, 0.094, s * 0.022], [s * 0.3, 0, 0]).add(ball(0.034, 9, 5), '#17171c', [s * 0.035 - 0.01, 0.012, s * 0.043], null, [1, 0.85, 0.26]); }); k.add(ball(0.036, 9, 5), '#17171c', [-0.045, 0.042, 0.012], null, [1, 0.28, 0.9]).add(ball(0.026, 9, 5), '#17171c', [0.055, 0.044, -0.02], null, [0.8, 0.26, 0.9]);
    k.mesh(c, vc({ roughness: 0.6 })); tick(c, (dt, now) => { c.position.y = 0.19 + 0.028 * sin(now * 1.2); c.rotation.set(0.14 * sin(now * 1.1), now * 0.6 - 1.9, 0.16 * sin(now * 0.9)); });
  }
};

/* how far each one leans when boosting */
const SOFT = { cone: 0.8, party: 1, propeller: 0.45, duck: 0.7, cactus: 0.9, sushi: 0.4, wizard: 1, disco: 0.7, fishbowl: 0.45, volcano: 0.35, storm: 1.1, ufo: 0.9 };

export function topper(g, kind, m, at) {
  if (!Object.prototype.hasOwnProperty.call(KINDS, kind)) return; const t = group(g, at), lean = group(t);
  KINDS[kind](lean, m); sway(lean, SOFT[kind]);
}
