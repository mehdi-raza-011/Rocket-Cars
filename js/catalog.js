/* Everything a build can be made of, with prices. A build is encoded as short keys, so it fits in a link. */
(function () {
  'use strict';
  const PAINTS = { chalk: ['Chalk', '#f2f1ee'], red: ['Signal red', '#d3122b'], rust: ['Rust', '#b6461a'], marigold: ['Marigold', '#f5a80c'], lime: ['Lime', '#8fce1c'], green: ['Pitch green', '#0b7a43'], mint: ['Mint', '#7fdcc0'], ice: ['Ice blue', '#49b4ea'], cobalt: ['Cobalt', '#1741d1'], violet: ['Ultraviolet', '#6a22d8'], pink: ['Bubblegum', '#f0559f'], sand: ['Sand', '#c6a878'], slate: ['Slate', '#59637a'], ink: ['Ink', '#15151c'] };
  const TIERS = { Standard: 0, Rare: 1, Elite: 2, Legend: 3 };
  const SKINS = { plain: ['No skin', 0], stripes: ['Race stripes', 800, 'Standard'], split: ['Half and half', 900, 'Standard'], carbon: ['Carbon weave', 1200, 'Standard'], camo: ['Camo', 1800, 'Rare'], flames: ['Flames', 2400, 'Rare'], tiger: ['Tiger', 2400, 'Rare'], hex: ['Hex plate', 3200, 'Elite'], circuit: ['Circuit', 3600, 'Elite'], shatter: ['Shatter', 5200, 'Legend'] };
  const FINISHES = { gloss: ['Gloss', 0], matte: ['Matte', 600, 'Standard'], metallic: ['Metallic', 900, 'Standard'], pearl: ['Pearl', 1800, 'Rare'], chrome: ['Chrome', 3500, 'Elite'] };
  const WHEELS = { five: ['Five spoke', 0], disc: ['Solid disc', 500, 'Standard'], mesh: ['Mesh', 900, 'Standard'], turbine: ['Turbine', 1600, 'Rare'], saw: ['Sawblade', 2600, 'Elite'] };
  const SPOILERS = { none: ['None', 0], lip: ['Lip', 300, 'Standard'], wing: ['Race wing', 1100, 'Standard'], fins: ['Twin fins', 1700, 'Rare'] };
  const TOPPERS = { none: ['None', 0], cone: ['Traffic cone', 200, 'Standard'], party: ['Party hat', 350, 'Standard'], propeller: ['Propeller cap', 900, 'Rare'], duck: ['Rubber duck', 1500, 'Elite'] };
  const BOOSTS = { flame: ['Flame', 0], ion: ['Ion', 900, 'Standard'], bubbles: ['Bubbles', 1200, 'Rare'], confetti: ['Confetti', 1500, 'Rare'], embers: ['Violet embers', 2800, 'Legend'] };
  const GLOW = 700, REPAINT = 1500;
  const LISTS = { paint: PAINTS, accent: PAINTS, skin: SKINS, finish: FINISHES, wheels: WHEELS, rim: PAINTS, spoiler: SPOILERS, topper: TOPPERS, glow: PAINTS, boost: BOOSTS };
  const KEYS = Object.keys(LISTS);
  const BASE = { paint: 'chalk', accent: 'ink', skin: 'plain', finish: 'gloss', wheels: 'five', rim: 'slate', spoiler: 'none', topper: 'none', glow: 'none', boost: 'flame' };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const clean = (b, base) => { const out = {}; KEYS.forEach((k) => { const v = b && b[k]; out[k] = typeof v === 'string' && (has(LISTS[k], v) || (k === 'glow' && v === 'none')) ? v : (base || BASE)[k]; }); return out; };
  const encode = (b) => KEYS.map((k) => b[k]).join('.');
  const decode = (s, base) => { const p = String(s || '').split('.'), b = {}; if (p.length === KEYS.length) KEYS.forEach((k, i) => { b[k] = p[i]; }); return clean(b, base); };
  /* Line items for everything that differs from how the car is listed */
  function lines(car, b) {
    const d = clean(car.build), out = [];
    if (b.paint !== d.paint || (b.skin !== 'plain' && b.accent !== d.accent)) out.push([PAINTS[b.paint][0] + ' repaint', REPAINT]);
    [['skin', SKINS, ' skin'], ['finish', FINISHES, ' finish'], ['wheels', WHEELS, ' wheels'], ['spoiler', SPOILERS, ''], ['topper', TOPPERS, ''], ['boost', BOOSTS, ' boost']].forEach(([k, l, s]) => { if (b[k] !== d[k] && l[b[k]][1]) out.push([l[b[k]][0] + s, l[b[k]][1]]); });
    if (b.glow !== 'none' && d.glow === 'none') out.push([PAINTS[b.glow][0] + ' underglow', GLOW]);
    return out;
  }
  window.CATALOG = { PAINTS, TIERS, SKINS, FINISHES, WHEELS, SPOILERS, TOPPERS, BOOSTS, GLOW, REPAINT, BASE, KEYS, clean, encode, decode, lines, total: (car, b) => lines(car, b).reduce((t, l) => t + l[1], car.price),
    BODIES: { pounce: 'Buggy', longjaw: 'Muscle car', brickett: 'City hatch', haulmark: 'Van', slipknife: 'Supercar', drover: 'Pickup', rallo: 'Rally car', skimmer: 'Hovercraft' } };
})();
