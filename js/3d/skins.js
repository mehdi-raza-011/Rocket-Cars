/* Skins. skin(build, panelLines) returns { map } and, for animated skins, more material settings and a tick. */
import * as THREE from '../../vendor/three.min.js';
import { hex } from './kit.js';

/* ---------- animated skins: a GLSL function per skin, injected into the physical material ----------
   fx() gets p: position in car space, w: distance unrolled from the roof centre down over the sides (seamless
   over roof, pillars and hull), and writes col (paint), glow (light), bump (height) and metal (0 to 1).
   A is the base colour, B the bright one, T a clock that runs faster while boosting, S that surge from 0 to 1. */
const NOISE = `
uniform vec3 uP, uA, uB; uniform float uT, uS; varying vec3 vCar;
float h1(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float ns(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0, 1);
  return mix(mix(mix(h1(i), h1(i + e.yxx), f.x), mix(h1(i + e.xyx), h1(i + e.yyx), f.x), f.y), mix(mix(h1(i + e.xxy), h1(i + e.yxy), f.x), mix(h1(i + e.xyy), h1(i + e.yyy), f.x), f.y), f.z); }
float fbm(vec3 p) { return ns(p) * 0.55 + ns(p * 2.03 + 7.1) * 0.29 + ns(p * 4.1 + 3.7) * 0.16; }
float line(float d, float r, float aa) { return 1.0 - smoothstep(r - aa, r + aa, d); }
`;
const FX = {
  /* cooled plates with molten rock running between them */
  lava: `vec3 q = p * vec3(2.5, 3.1, 2.9) + (ns(p * 5.0) - 0.5) * 0.7, c = floor(q), f = fract(q); float a = 9.0, b = 9.0, id = 0.0;
    for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec3 g = vec3(i, j, k), o = h3(c + g); o = 0.5 + 0.36 * sin(uT * 0.35 + 6.283 * o); vec3 r = g + o - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = o.x; } else b = min(b, d); }
    float e = sqrt(b) - sqrt(a), flow = fbm(vec3(p.x * 1.7 + uT * 0.55, p.y * 2.2 - uT * 0.12, p.z * 1.9)), heat = smoothstep(0.3, 0.7, flow) + uS * 0.5, wd = 0.035 + 0.11 * heat, aa = fwidth(e);
    float crack = 1.0 - smoothstep(wd * 0.45 - aa, wd + aa, e), halo = exp(-e * 7.0) * heat, grit = ns(p * 24.0);
    col = (uA * 0.3 + 0.006) * (0.45 + 0.5 * grit + 0.5 * id) * smoothstep(-0.1, 0.5, e);
    glow = uB * (crack * (0.55 + 1.7 * heat) + halo * 0.35) + (uB * 0.7 + 0.3) * smoothstep(wd * 0.5 + aa, 0.0, e) * heat * 0.9; bump = smoothstep(0.0, 0.3, e) * 0.02 + grit * 0.003; rough = 0.35 * (1.0 - crack);`,
  /* two curtains of light with fine rays, one per colour, over a night version of the paint */
  aurora: `float t = uT * 0.22, h = w * 0.9; vec3 lift = mix(uA, vec3(dot(uA, vec3(0.333))), 0.1) + 0.03;
    float bend = ns(vec3(p.x * 0.9 - t, h * 1.1, t)) * 2.2 + ns(vec3(p.x * 2.1 + t * 0.7, h * 1.6, 4.0 + t)) * 0.7;
    float s1 = sin(h * 4.2 + bend * 3.1 + p.x * 0.5), s2 = sin(h * 3.6 - bend * 2.6 + p.x * 0.9 + 2.2 + t);
    float ray = ns(vec3(p.x * 13.0 + bend * 3.0, h * 0.9, t * 3.0)), ray2 = ns(vec3(p.x * 21.0 - bend * 4.0, h * 1.2, 9.0 + t * 3.0)), hem = smoothstep(0.0, 0.05 + fwidth(s1), s1), hem2 = smoothstep(0.0, 0.08 + fwidth(s2), s2);
    float c1 = hem * exp(-max(s1, 0.0) * 3.0) * (0.25 + 1.1 * ray * ray + 0.35 * ray), c2 = hem2 * exp(-max(s2, 0.0) * 2.6) * (0.2 + 1.2 * ray2 * ray2) * (1.0 - 0.8 * c1), glowy = exp(-abs(s1) * 14.0);
    col = uA * 0.13 + uB * 0.012; glow = (uB * c1 * 1.7 + lift * c2 * 1.5 + (uB * 0.8 + 0.12) * glowy * (0.3 + ray) * 0.7) * (1.0 + uS * 0.7);`,
  /* a grid that runs to a vanishing point ahead of the nose */
  neon: `float z = 4.3 - p.x, u = (w + 0.12) / z * 17.0, v = log(max(z, 0.2)) * 9.0 - uT * 0.35; vec2 g = vec2(u, v), aa = min(fwidth(g), 0.6), d = abs(fract(g - 0.5) - 0.5);
    vec2 l = vec2(line(d.x, 0.035, aa.x), line(d.y, 0.03, aa.y)) * (1.0 - smoothstep(0.35, 0.6, aa)), soft = exp(-d * 11.0); float grid = max(l.x, l.y);
    float lane = floor(u + 0.5), rnd = h1(vec3(lane, 3.0, 8.0)), run = 1.0 - fract(p.x * 0.36 + uT * (0.36 + 0.2 * rnd) + rnd * 7.0), pulse = pow(run, 4.0) * smoothstep(1.0, 0.985, run) * step(0.2, rnd);
    float cell = h1(vec3(floor(g), 2.0)), tile = smoothstep(0.72, 1.0, cell) * (0.5 + 0.5 * sin(uT * 1.3 + cell * 90.0));
    col = uA * (0.42 - 0.25 * max(soft.x, soft.y)) + uB * grid * 0.3; glow = uB * (l.x * 0.45 + l.y * 0.7 + 0.35 * uS * grid + (soft.x + soft.y) * 0.1 + tile * 0.2) + (uB * 0.8 + 0.2) * pulse * (line(d.x, 0.09, aa.x) * 4.5 + soft.x * 2.2) * (1.0 + uS * 0.6);`,
  /* two-colour nebula wound round a bright core, with stars in three dimensions */
  galaxy: `vec2 q = vec2(p.x + 0.15, w * 1.25 + 0.2); float r = length(q), an = atan(q.y, q.x), t = uT * 0.16;
    float tw = 2.3 / (0.45 + r) - t * 1.6; mat2 R = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)); vec2 k = R * q;
    float n = fbm(vec3(k * 1.5, r * 0.7 + 2.0)), m = fbm(vec3(k * 2.6 + n * 1.8, 5.0 + t)); float arm = 0.5 + 0.5 * cos(2.0 * (an + tw));
    float gas = smoothstep(0.42, 0.88, n * 0.6 + m * 0.45 + arm * 0.22), dust = smoothstep(0.42, 0.7, m), core = exp(-r * r * 5.0); vec3 neb = mix(uA + 0.015, uB, smoothstep(0.45, 0.6, m * 0.75 + arm * 0.25));
    col = uA * 0.07 + 0.003 + neb * gas * 0.2; glow = neb * gas * (0.12 + dust * dust * 1.3) * (1.0 + uS * 0.6) + (uB * 0.6 + 0.4) * core * 0.35;
    for (int i = 0; i < 2; i++) { float f = i == 0 ? 7.0 : 17.0; vec3 s = p * f + float(i) * 17.0, c = floor(s), o = h3(c); float br = h1(c + 5.0), rad = mix(0.05, 0.17, pow(br, 5.0)), d = length(fract(s) - (0.28 + 0.44 * o)), a = max(fwidth(s.x) + fwidth(s.y), 0.02);
      float on = step(0.3, br) * (0.5 + 0.5 * sin(uT * (1.0 + o.x * 1.6) + o.y * 40.0)); glow += mix(vec3(1.0), uB + 0.25, o.z * 0.7) * (smoothstep(rad + a * 0.5, rad * 0.2, d) + 0.25 * step(0.8, br) * exp(-d * 9.0) * smoothstep(0.5, 0.3, d)) * on * (i == 0 ? 2.4 : 1.3); }`,
  /* molten metal: folded bands of both colours with real relief */
  liquid: `float t = uT * 0.3; vec3 q = vec3(p.x * 0.95 + t * 0.8, w * 1.15, 0.0); float a = ns(q + vec3(0.0, t * 0.5, t * 0.6)), b = ns(q * 1.7 + vec3(a * 2.4, -t * 0.5, 4.0 + t * 0.7)); float h = a * 2.2 + b * 1.5 + w * 0.35 + p.x * 0.18;
    float wv = 0.5 + 0.5 * sin(h * 7.5), fine = 0.5 + 0.5 * sin(h * 22.5 + 1.0), aa = fwidth(wv);
    col = mix(uA, uB, smoothstep(0.5 - 0.09 - aa, 0.5 + 0.09 + aa, wv)); col *= 0.72 + 0.4 * fine; col += (col * 0.6 + 0.1) * pow(fine, 10.0) * 0.6; bump = wv * (0.045 + uS * 0.03) + fine * 0.007; metal = 0.62;
    glow = mix(uA, uB, wv) * (0.05 + uS * 0.22 * pow(fine, 3.0));`,
  /* slabs of accent that tear sideways in rows; each row jumps at most 2.4 times a second, even on boost */
  glitch: `float row = floor(w * 9.0), big = floor(w * 3.1 + 0.4), ph = h1(vec3(big, 1.0, 1.0)), tk = uT * 0.75 + ph, ep = floor(tk), f = fract(tk);
    float burst = smoothstep(0.0, 0.12, f) * smoothstep(0.75, 0.55, f) * step(0.42 - uS * 0.3, h1(vec3(big, ep, 4.0))), jit = h1(vec3(row, ep, 7.0)) - 0.5; float sh = burst * jit * 0.95, sp = 0.03 + 0.09 * burst * (0.4 + abs(jit));
    float m[3]; for (int i = 0; i < 3; i++) { float x = p.x + sh + float(i - 1) * sp, k = x * 1.05 - w * 0.55, e = fwidth(p.x) + fwidth(w); float bar = abs(fract(k) - 0.5), bl = h1(vec3(floor(x * 5.0), row, 11.0)); m[i] = max(line(bar, 0.2, e), step(0.84, bl)) * (1.0 - step(0.9, h1(vec3(floor(x * 7.0), row, 23.0)))); }
    vec3 s1 = uB.brg * 0.7 + uB * 0.3 + 0.05, s2 = uA.gbr * 0.6 + uA * 0.2 + uB * 0.2 + 0.05; float l = m[0] * (1.0 - m[1]), r = m[2] * (1.0 - m[1]), scan = 1.0 - 0.13 * smoothstep(0.3, 0.2, abs(fract(w * 30.0) - 0.5)) * smoothstep(0.5, 0.15, fwidth(w * 30.0));
    float px = step(0.8, h1(vec3(floor(p.x * 9.0), floor(w * 18.0), ep + 31.0))) * burst; col = mix(uA, uB, m[1]); col = mix(col, s1, l * 0.9); col = mix(col, s2, r * 0.9); col = mix(col, mix(uB, uA, m[1]), px) * scan;
    glow = (s1 * l + s2 * r) * (0.35 + 0.5 * burst) + uB * m[1] * (0.1 + 0.3 * burst) + mix(uB, uA, m[1]) * px * 0.35;`
};
function animated(b) {
  const P = new THREE.Color(hex(b.paint)), A = P.clone(), B = new THREE.Color(hex(b.accent)), lum = (c) => c.r * 0.21 + c.g * 0.72 + c.b * 0.07;
  /* light has to come from the brighter colour when the accent is near black */
  if (!/liquid|glitch/.test(b.skin) && lum(B) < 0.03) { if (lum(A) > lum(B)) { A.copy(B); B.copy(P); } else B.lerp(new THREE.Color('#ffffff'), 0.2); }
  const u = { uP: { value: P }, uA: { value: A }, uB: { value: B }, uT: { value: 1.5 }, uS: { value: 0 } };
  return {
    settings: {
      onBeforeCompile(s) {
        Object.assign(s.uniforms, u);
        s.vertexShader = 'varying vec3 vCar;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 q = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            q = instanceMatrix * q;
          #endif
          vCar = (modelMatrix * q).xyz; }`);
        s.fragmentShader = NOISE + `void fx(vec3 p, float w, inout vec3 col, inout vec3 glow, inout float bump, inout float metal, inout float rough) { ${FX[b.skin]} }\n` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec3 col = diffuseColor.rgb, glow = vec3(0.0); float bump = 0.0, metal = 0.0, rough = 0.0, gap = clamp(dot(diffuseColor.rgb, vec3(1.0)) / dot(uP, vec3(1.0)), 0.0, 1.0);
          fx(vCar, abs(vCar.z) - vCar.y, col, glow, bump, metal, rough);
          diffuseColor.rgb = col * gap; totalEmissiveRadiance += glow * gap * gap; metalnessFactor = max(metalnessFactor, metal); roughnessFactor = min(1.0, roughnessFactor * (1.0 - metal * 0.45) + rough);
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2)); }`);
      },
      customProgramCacheKey: () => 'skin-' + b.skin
    },
    tick(dt, now, s) { u.uS.value += ((s.firing ? 1 : 0) - u.uS.value) * Math.min(1, dt * 4); u.uT.value += dt * (1 + 2 * u.uS.value); }
  };
}

/* ---------- skins: drawn on a canvas that wraps from sill (bottom) to roof centre (top) ---------- */
function rng(s) { return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917)) >>> 0) / 4294967296; }
const mix = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString(), tint = (c, k) => { const o = {}, q = new THREE.Color(c); q.getHSL(o); return '#' + q.setHSL(o.h, o.s, o.l + (0.94 - o.l) * k * (o.l < 0.15 ? 0.45 : 1)).getHexString(); }, warm = (c, k) => { const o = {}, q = new THREE.Color(c); q.getHSL(o); return '#' + q.setHSL(o.h + (o.h > 0.94 ? 0.12 : o.h < 0.13 ? 0.06 : 0) * k, o.s, Math.min(0.86, o.l + 0.2 * k)).getHexString(); }, shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k * k).getHexString();
export function skin(b, lines) {
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), A = hex(b.paint), B = hex(b.accent), r = rng(91), Y = (v) => H * (1 - v);
  x.fillStyle = A; x.fillRect(0, 0, W, H); x.fillStyle = x.strokeStyle = B; x.lineJoin = 'round';
  const poly = (p) => { x.beginPath(); p.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * W, Y(v))); x.closePath(); x.fill(); };
  switch (b.skin) {
    case 'stripes': x.fillRect(0, Y(0.955), W, H * 0.085); x.fillRect(0, Y(0.3), W, H * 0.035); x.fillRect(0, Y(0.25), W, H * 0.012); break;
    case 'split': poly([[0, 0], [0.62, 0], [0.36, 1], [0, 1]]); poly([[0.65, 0], [0.675, 0], [0.415, 1], [0.39, 1]]); break;
    case 'carbon': { x.fillStyle = '#17181d'; x.fillRect(0, 0, W, H); const s = 16; for (let i = 0; i < W / s; i++) for (let j = 0; j < H / s; j++) { x.fillStyle = (i + j) % 4 < 2 ? '#2b2d35' : '#101116'; x.fillRect(i * s, j * s, s - 1, s - 1); } x.fillStyle = A; x.fillRect(0, Y(0.36), W, H * 0.4); x.fillStyle = B; x.fillRect(0, Y(0.38), W, H * 0.02); break; }
    case 'camo': { const shades = [B, new THREE.Color(A).lerp(new THREE.Color(B), 0.45).getStyle(), new THREE.Color(A).multiplyScalar(0.55).getStyle()]; for (let i = 0; i < 120; i++) { x.fillStyle = shades[i % 3]; const cx = r() * W, cy = r() * H; x.beginPath(); for (let k = 0; k <= 9; k++) { const a = k / 9 * 6.283, q = 45 + r() * 95; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q * 1.6, cy + Math.sin(a) * q * 0.75); } x.closePath(); x.fill(); } break; }
    case 'flames': { const dark = new THREE.Color(A).getHSL({}).l < 0.25, contrast = dark ? tint(B, 0.75) : shade(mix(A, B, 0.35), 0.35);
      /* one outline per layer: round valleys at the nose, S-curved licks that taper to a point */
      const draw = (k, col, edge) => {
        const N = [[0.0, 0.19, 0.5, 0.9], [0.19, 0.35, 0.26, 0.88], [0.35, 0.51, 0.44, 0.93], [0.51, 0.72, 0.1, 0.9], [0.72, 0.85, 0.42, 0.97], [0.85, 1.08, 0.24, 0.9]], at = (u, v) => [u * W, Y(v)];
        x.beginPath(); x.moveTo(W * 1.05, Y(-0.05)); x.lineTo(...at(0.9, -0.05));
        N.forEach(([a, c, tip, deep], i) => { const h = c - a, g = h * (0.07 + (1 - k) * 0.42), root = deep + (1 - k) * 0.1, next = (N[i + 1] || N[i])[3] + (1 - k) * 0.1, lo = a + g, hi = c - g, t = 1 - (1 - tip) * k, L = root - t, m = (a + c) / 2, d = i % 2 ? 0.45 : 0.62, y = a + h * (i % 2 ? 0.95 : 0.12), n = root - 0.05, q = next - 0.05;
          x.lineTo(...at(root, lo)); x.bezierCurveTo(...at(root, lo + h * 0.16), ...at(n + 0.02, lo + h * 0.24), ...at(n, lo + h * 0.17)); x.bezierCurveTo(...at(n - L * 0.3, lo - h * 0.12), ...at(n - L * d, m - h * 0.42), ...at(t, y));
          x.bezierCurveTo(...at(n - L * (d - 0.14), m + h * 0.22), ...at(q - L * 0.3, hi + h * 0.1), ...at(q, hi - h * 0.17)); x.bezierCurveTo(...at(q + 0.02, hi - h * 0.24), ...at(next, hi - h * 0.16), ...at(next, hi)); });
        x.lineTo(W * 1.05, Y(1.06)); x.closePath(); x.fillStyle = col; x.fill(); if (edge) { x.strokeStyle = edge; x.lineWidth = 9; x.stroke(); }
      };
      const g = x.createLinearGradient(W, 0, W * 0.4, 0); g.addColorStop(0, warm(B, 0.95)); g.addColorStop(0.45, warm(B, 0.6)); g.addColorStop(1, warm(B, 0.2)); draw(1, B, contrast); x.save(); x.clip(); draw(0.74, g); x.restore(); draw(1, 'rgba(0,0,0,0)', contrast); break; }
    case 'tiger': for (let i = 0; i < 17; i++) { const u = 0.03 + i * 0.058, w = 0.011 + r() * 0.012, len = 0.35 + r() * 0.3; [[1, -1], [0.15, 1]].forEach(([s, d], k) => { const L = k ? len * 0.62 : len; x.beginPath(); x.moveTo((u - w) * W, Y(s)); x.quadraticCurveTo((u + 0.035) * W, Y(s + d * L * 0.5), (u - 0.012 + r() * 0.03) * W, Y(s + d * L)); x.quadraticCurveTo((u + 0.055) * W, Y(s + d * L * 0.45), (u + w) * W, Y(s)); x.fill(); }); } break;
    case 'hex': { /* bevelled plates that shrink and thin out towards the nose */
      const s = 50, cell = (cx, cy, q) => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); }, dk = shade(A, 0.55), pal = [B, B, mix(A, B, 0.6), tint(B, 0.22)];
      for (let j = 0; j < H / (s * 1.5) + 1; j++) for (let i = 0; i < W / (s * 1.732) + 1; i++) { const cx = (i + (j % 2) / 2) * s * 1.732, cy = j * s * 1.5, f = 1.12 - cx / W + (r() - 0.5) * 0.42, c = pal[Math.floor(r() * 4)]; if (f < 0.24) continue; const q = s * (0.5 + 0.42 * Math.min(1, f * 1.25)); cell(cx, cy, s * 0.99); x.fillStyle = dk; x.fill(); if (f < 0.4) { cell(cx, cy, s * 0.9); x.fillStyle = A; x.fill(); continue; } cell(cx, cy, q); x.fillStyle = tint(c, 0.4); x.fill(); cell(cx + 2, cy + 4, q * 0.9); x.fillStyle = c; x.fill(); }
      break; }
    case 'circuit': { /* bundles of parallel tracks with solder pads, and a few chips */
      const q = 32, hot = new THREE.Color(A).getHSL({}).l > 0.6 ? shade(B, 0.7) : tint(B, 0.55); x.fillStyle = shade(A, 0.62); x.fillRect(0, 0, W, H); x.lineCap = 'round';
      for (let j = 0; j < 11; j++) for (let i = 0; i < 6; i++) { const n = 1 + Math.floor(r() * 3), sx = i * 352 + Math.floor(r() * 5) * q, sy = j * 96 + 24, l1 = (2 + Math.floor(r() * 4)) * q, l2 = (2 + Math.floor(r() * 5)) * q, d = r() < 0.5 ? -1 : 1, st = (1 + Math.floor(r() * 2)) * q;
        for (let k = 0; k < n; k++) { const y = sy + k * q, bend = d > 0 ? n - 1 - k : k, a = sx + l1 + bend * q * 0.42, ex = a + st + l2 - k * q; [[14, B], [4, hot]].forEach(([lw, c]) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); x.moveTo(sx, y); x.lineTo(a, y); x.lineTo(a + st, y + st * d); x.lineTo(ex, y + st * d); x.stroke(); }); [[sx, y], [ex, y + st * d]].forEach(([px, py]) => { x.fillStyle = B; x.beginPath(); x.arc(px, py, 15, 0, 7); x.fill(); x.fillStyle = A; x.beginPath(); x.arc(px, py, 6, 0, 7); x.fill(); }); } }
      [[0.5, 0.46], [0.12, 0.5], [0.88, 0.86], [0.3, 0.86]].forEach(([u, v]) => { const cx = u * W, cy = Y(v); x.fillStyle = B; for (let k = -3; k <= 3; k++) { x.fillRect(cx + k * 24 - 6, cy - 84, 12, 168); x.fillRect(cx - 108, cy + k * 20 - 5, 216, 10); } x.fillStyle = shade(A, 0.3); x.fillRect(cx - 90, cy - 66, 180, 132); x.strokeStyle = B; x.lineWidth = 7; x.strokeRect(cx - 70, cy - 46, 140, 92); x.fillStyle = hot; x.beginPath(); x.arc(cx - 48, cy - 24, 9, 0, 7); x.fill(); });
      break; }
    case 'shatter': { /* faceted shards, darker gaps, a lit edge on each */
      const n = 13, m = 8, P = [], gap = shade(mix(A, B, 0.5), 0.22); for (let i = 0; i <= n; i++) { P.push([]); for (let j = 0; j <= m; j++) P[i].push([(i + (i && i < n ? (r() - 0.5) * 0.85 : 0)) / n, (j + (j && j < m ? (r() - 0.5) * 0.85 : 0)) / m]); }
      x.fillStyle = gap; x.fillRect(0, 0, W, H);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) [[P[i][j], P[i + 1][j], P[i][j + 1]], [P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]]].forEach((t) => {
        const f = Math.min(1, Math.max(0, 1.3 - i / n * 1.65 + (r() - 0.5) * 0.75)), c = f > 0.62 ? B : f < 0.38 ? A : mix(A, B, 0.5), k = r(), cu = (t[0][0] + t[1][0] + t[2][0]) / 3, cv = (t[0][1] + t[1][1] + t[2][1]) / 3, s = t.map(([u, v]) => [cu + (u - cu) * 0.93, cv + (v - cv) * 0.93]);
        const gr = x.createLinearGradient(s[0][0] * W, Y(s[0][1]), s[2][0] * W, Y(s[2][1])); gr.addColorStop(0, tint(c, 0.12 + k * 0.3)); gr.addColorStop(1, shade(c, 0.6 + k * 0.4)); x.fillStyle = gr; poly(s);
        x.strokeStyle = tint(c, 0.4); x.lineWidth = 5; x.beginPath(); x.moveTo(s[0][0] * W, Y(s[0][1])); x.lineTo(s[2][0] * W, Y(s[2][1])); x.stroke(); });
      break; }
  }
  /* panel gaps */
  x.strokeStyle = 'rgba(0,0,0,.62)'; x.lineWidth = 5;
  (lines || []).forEach((l) => { x.beginPath(); l.forEach(([u, v], i) => x[i ? 'lineTo' : 'moveTo'](u * W, Y(v))); x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return Object.assign({ map: t }, FX[b.skin] ? animated(b) : null);
}
