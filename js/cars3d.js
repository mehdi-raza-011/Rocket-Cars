/* Original car models, built from code. Units are roughly metres: +x is forward, +y is up.
   makeCar(body, build) returns a THREE.Group with userData { spin, rotors, thrusters, ticks, dispose }. */
import * as THREE from '../vendor/three.min.js';
import { put, box, both, hex } from './3d/kit.js';
import { skin } from './3d/skins.js';
import { topper } from './3d/toppers.js';
import * as One from './3d/bodies.js';
import * as Two from './3d/bodies-a.js';
import * as Three from './3d/bodies-b.js';

const BODY = Object.assign({}, One.BODY, Two.BODY, Three.BODY), LINES = Object.assign({}, One.LINES, Two.LINES, Three.LINES);
const FINISH = { gloss: { metalness: 0, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }, matte: { metalness: 0, roughness: 0.78, clearcoat: 0 }, metallic: { metalness: 0.72, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05 }, pearl: { metalness: 0.6, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 1, iridescenceIOR: 1.9 }, chrome: { metalness: 1, roughness: 0.09, clearcoat: 0, envMapIntensity: 2.1 } };

function materials(b, lines) {
  const coat = skin(b, lines), S = (o) => new THREE.MeshStandardMaterial(o), P = (o) => new THREE.MeshPhysicalMaterial(o), f = FINISH[b.finish];
  return {
    paint: Object.assign(P(Object.assign({}, f, coat.settings, { map: coat.map })), { userData: { tick: coat.tick } }), solid: P(Object.assign({ color: hex(b.paint) }, f)), accent: P(Object.assign({ color: hex(b.skin === 'plain' ? b.paint : b.accent) }, f)),
    glass: P({ color: '#0b1016', metalness: 0.1, roughness: 0.04, clearcoat: 1, envMapIntensity: 1.3 }),
    trim: S({ color: '#17181c', roughness: 0.62, metalness: 0.2 }), dark: S({ color: '#08090b', roughness: 0.9 }), tyre: S({ color: '#131316', roughness: 0.86 }),
    metal: S({ color: '#b9bec8', roughness: 0.24, metalness: 1 }), steel: S({ color: '#4d525c', roughness: 0.4, metalness: 0.9 }),
    rim: P({ color: hex(b.rim), metalness: 0.75, roughness: 0.28, clearcoat: 0.6 }),
    head: S({ color: '#ffffff', emissive: '#e6f1ff', emissiveIntensity: 1.6 }), amber: S({ color: '#ffb04a', emissive: '#ff8a00', emissiveIntensity: 1.1 }), tail: S({ color: '#ff2030', emissive: '#ff0a1e', emissiveIntensity: 1.5 }), burn: S({ color: '#ffcf8a', emissive: '#ff8b2e', emissiveIntensity: 1.8 })
  };
}

function spoiler(g, kind, m, at) {
  const [x, y, w] = at;
  if (kind === 'lip') box(g, m.trim, [0.24, 0.045, w * 1.7], [x + 0.04, y + 0.045, 0], [0, 0, -0.22]);
  if (kind === 'wing') { box(g, m.accent, [0.42, 0.045, w * 2.04], [x, y + 0.42, 0], [0, 0, -0.13], 0.02); both((s) => { box(g, m.trim, [0.5, 0.2, 0.03], [x, y + 0.42, s * w * 1.03], null, 0.012); box(g, m.steel, [0.13, 0.42, 0.035], [x + 0.06, y + 0.2, s * w * 0.52], [0, 0, 0.18], 0.012); }); }
  if (kind === 'fins') both((s) => { const sh = new THREE.Shape(); sh.moveTo(0.32, 0); sh.lineTo(-0.3, 0); sh.lineTo(-0.44, 0.42); sh.lineTo(-0.2, 0.42); sh.closePath(); put(g, new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), m.accent, [x + 0.06, y - 0.02, s * w * 0.8 - 0.0175], [s * 0.2, 0, 0]); });
}

export function makeCar(body, build) {
  if (!BODY[body]) body = 'rallo';
  const g = new THREE.Group(), m = materials(build, LINES[body] || []), u = { spin: [], rotors: [], thrusters: [], ticks: [] };
  BODY[body](g, m, build, u); spoiler(g, build.spoiler, m, u.tail); topper(g, build.topper, m, u.roof);
  if (m.paint.userData.tick) u.ticks.push(m.paint.userData.tick);
  g.traverse((o) => { if (o.userData.tick) u.ticks.push(o.userData.tick); });
  /* one tick up front, so still pictures and reduced motion show a good frame */
  u.ticks.forEach((f) => f(0, 1.5, { spin: 0, firing: false }));
  g.userData = u; u.hover = u.hover || body === 'skimmer';
  u.dispose = () => { const seen = new Set(Object.values(m)); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.dispose) o.dispose(); if (o.material) [].concat(o.material).forEach((x) => seen.add(x)); }); seen.forEach((x) => { Object.values(x).forEach((v) => { if (v && v.isTexture) v.dispose(); }); x.dispose(); }); };
  return g;
}
