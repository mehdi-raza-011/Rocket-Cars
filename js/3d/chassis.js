/* Recipe shared by cars with a hull, a cabin and four wheel arches. */
import * as THREE from '../../vendor/three.min.js';
import { curve, loft, put, box, both, cyl, flare } from './kit.js';
import { wheel } from './wheels.js';

/* Shared recipe for cars with a hull, a cabin and four arches */
export function standard(g, m, s, build, u) {
  const ar = s.wheels.map((x) => [x, s.R, s.R * (s.arch || 1.17)]), U = [s.x[0], s.x[1]];
  g.add(loft({ x: s.x, top: s.top, bot: s.bot, w: s.w, taper: s.taper, r: s.r || 0.1, belly: s.belly, crown: s.crown, arches: ar, end: s.end, pinch: s.pinch, u: U }, m));
  if (s.cabin) { const c = s.cabin; g.add(loft({ x: c.x, top: c.top, bot: c.bot, w: c.w, taper: c.taper, r: c.r || 0.09, crown: 0.025, end: 0.02, pinch: 0, u: U, n: 90, cuts: [...c.roof, ...(c.pillars || []).flat()],
    pick: (x, z, t) => { if (z === 'top') return x > c.roof[0] && x < c.roof[1] ? 'paint' : 'glass'; if (z === 'under') return 'trim'; if (z === 'end') return 'glass'; if (c.solid && x > c.solid[0] && x < c.solid[1]) return 'paint'; if ((c.pillars || []).some((p) => x > p[0] && x < p[1])) return c.pillarMat || 'paint'; return t > 0.93 && x > c.roof[0] && x < c.roof[1] ? 'paint' : 'glass'; } }, m)); }
  const wd = curve(s.w), tw = s.tyre || 0.3;
  s.wheels.forEach((x) => both((k) => { const z = wd(x) + (s.poke || 0.02) - tw / 2, w = wheel(s.R, tw, build.wheels, m); w.position.set(x, s.R, k * z); if (k < 0) w.rotation.y = Math.PI; g.add(w); u.spin.push([w, k]); if (s.flare) flare(g, m[s.flareMat || 'trim'], x, s.R, s.R * 1.17, k * (wd(x) - 0.01), s.flare); }));
  s.wheels.forEach((x) => cyl(g, m.steel, 0.05, 0.05, wd(x) * 1.7, [x, s.R, 0], [Math.PI / 2, 0, 0], 12));
}
export const mirrors = (g, m, x, y, z) => both((k) => { box(g, m.solid, [0.12, 0.1, 0.17], [x, y, k * z], null, 0.04); box(g, m.trim, [0.05, 0.035, 0.14], [x + 0.02, y - 0.05, k * (z - 0.1)]); });
export const door = (a, b, c, d) => [[a, 0.2], [a, 0.72], [b, 0.72], [b, 0.2], [a, 0.2]];

