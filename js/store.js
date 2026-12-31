/* Data layer. Everything lives in this browser's localStorage, so the demo works with no server.
   To connect a real backend, replace read() and write(). */
(function () {
  'use strict';
  const PREFIX = 'rc.v3.';
  const memory = {};
  const read = (k) => {
    try { const v = localStorage.getItem(PREFIX + k); return v === null ? memory[k] : JSON.parse(v); }
    catch (e) { return memory[k]; }
  };
  const write = (k, v) => {
    memory[k] = v;
    try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; } catch (e) { return false; }
  };

  const C = window.CATALOG, B = (o) => C.clean(o);
  const CARS = [
    { id: 'brickett', body: 'brickett', name: 'Brickett', price: 14000, year: 2026, mileage: 0, condition: 'New', stock: 12, speed: 48, handling: 88, impact: 40, build: B({ paint: 'mint', accent: 'chalk', wheels: 'disc', rim: 'chalk' }), blurb: 'A city car that turns on the spot. It won’t win a drag race, but nothing here is quicker to a loose ball in a tight corner.' },
    { id: 'pounce', body: 'pounce', name: 'Pounce', price: 18000, year: 2026, mileage: 0, condition: 'New', stock: 9, speed: 71, handling: 84, impact: 45, build: B({ paint: 'marigold', accent: 'ink', skin: 'tiger', rim: 'chalk' }), blurb: 'An open-frame buggy with long-travel suspension. Light, jumpy and very hard to pin down.' },
    { id: 'haulmark', body: 'haulmark', name: 'Haulmark', price: 26000, year: 2024, mileage: 18000, condition: 'Used', stock: 6, speed: 52, handling: 46, impact: 91, build: B({ paint: 'ice', accent: 'chalk', skin: 'split', rim: 'chalk' }), blurb: 'A big one-box van that fills most of the goal by itself. Park it, and let them try to get past.' },
    { id: 'rallo', body: 'rallo', name: 'Rallo', price: 34000, year: 2025, mileage: 6000, condition: 'Pre-owned', stock: 8, speed: 76, handling: 82, impact: 60, build: B({ paint: 'chalk', accent: 'red', skin: 'split', spoiler: 'wing', rim: 'chalk' }), blurb: 'Built for gravel stages and happy anywhere. The balanced pick if you want one car that does everything well.' },
    { id: 'drover', body: 'drover', name: 'Drover', price: 42000, year: 2025, mileage: 11000, condition: 'Pre-owned', stock: 7, speed: 58, handling: 55, impact: 95, build: B({ paint: 'rust', accent: 'ink', rim: 'chalk' }), blurb: 'A lifted pickup on oversized tyres. The heaviest hitter on the lot, with a spare in the bed for afterwards.' },
    { id: 'longjaw', body: 'longjaw', name: 'Longjaw', price: 58000, year: 2023, mileage: 12000, condition: 'Used', stock: 5, speed: 85, handling: 62, impact: 78, build: B({ paint: 'red', accent: 'chalk', skin: 'stripes', wheels: 'mesh', rim: 'chalk' }), blurb: 'A fastback with the engine coming through the bonnet. Loud, long and best pointed in a straight line.' },
    { id: 'slipknife', body: 'slipknife', name: 'Slipknife', price: 96000, year: 2026, mileage: 0, condition: 'New', stock: 3, speed: 97, handling: 79, impact: 42, build: B({ paint: 'lime', accent: 'ink', wheels: 'turbine', rim: 'ink', boost: 'ion' }), blurb: 'A wedge that slides under everything else on the pitch. The fastest car on wheels that we sell.' },
    { id: 'skimmer', body: 'skimmer', name: 'Skimmer', price: 120000, year: 2027, mileage: 0, condition: 'New', stock: 2, speed: 92, handling: 93, impact: 35, build: B({ paint: 'violet', accent: 'ice', skin: 'circuit', wheels: 'turbine', rim: 'chalk', glow: 'violet', boost: 'ion' }), blurb: 'No tyres, no grip limit. Four rotors hold it a hand’s width off the grass, and it corners like nothing else.' },
    { id: 'sundae', body: 'sundae', name: 'Sundae', price: 22000, year: 2026, mileage: 0, condition: 'New', stock: 8, speed: 44, handling: 58, impact: 82, build: B({ paint: 'pink', accent: 'chalk', skin: 'stripes', wheels: 'blossom', rim: 'chalk', boost: 'confetti' }), blurb: 'An ice cream truck with a cone on the roof that is bigger than the driver. Nobody expects to lose to it.' },
    { id: 'lunabug', body: 'lunabug', name: 'Lunabug', price: 38000, year: 2025, mileage: 4000, condition: 'Pre-owned', stock: 6, speed: 50, handling: 77, impact: 66, build: B({ paint: 'chalk', accent: 'marigold', wheels: 'mesh', rim: 'marigold', boost: 'ion' }), blurb: 'Six wheels, a bubble cockpit and a dish that never stops looking for home. Built for low gravity, good on grass.' },
    { id: 'scuttle', body: 'scuttle', name: 'Scuttle', price: 47000, year: 2026, mileage: 0, condition: 'New', stock: 7, speed: 63, handling: 95, impact: 57, build: B({ paint: 'red', accent: 'marigold', wheels: 'saw', rim: 'marigold', boost: 'bubbles' }), blurb: 'A crab that goes forwards. The claws are not just for show, and the eyes are always watching.' },
    { id: 'kettle', body: 'kettle', name: 'Kettle', price: 64000, year: 1998, mileage: 31000, condition: 'Used', stock: 4, speed: 60, handling: 41, impact: 98, build: B({ paint: 'green', accent: 'red', wheels: 'dagger', rim: 'red', boost: 'flame' }), blurb: 'A steam engine that jumped the rails and never looked back. Slow to boil, impossible to stop.' },
    { id: 'hornback', body: 'hornback', name: 'Hornback', price: 78000, year: 2026, mileage: 0, condition: 'New', stock: 5, speed: 66, handling: 52, impact: 100, build: B({ paint: 'lime', accent: 'violet', skin: 'hex', wheels: 'turbine', rim: 'violet', boost: 'embers' }), blurb: 'Three horns, armour plates and a tail that hits back. The hardest shove on the lot, sixty-six million years in the making.' },
    { id: 'gulper', body: 'gulper', name: 'Gulper', price: 110000, year: 2027, mileage: 0, condition: 'New', stock: 3, speed: 89, handling: 81, impact: 70, build: B({ paint: 'cobalt', accent: 'mint', skin: 'aurora', wheels: 'comet', rim: 'mint', glow: 'mint', boost: 'bubbles' }), blurb: 'It lives where the light doesn’t reach, so it brought its own. If you can see the lure, it is already too late.' }
  ];
  const FEATURED = ['gulper', 'scuttle', 'hornback', 'kettle', 'lunabug', 'sundae', 'slipknife', 'skimmer'];
  const CUSTOMERS = [
    ['Jordan Rivers', 'jordan.rivers', '0110', '42 Sunset Blvd, Oceanview'], ['Emily Winters', 'emily.winters', '0121', '7 Pine Hill Road, Snowtown'],
    ['Mason Cole', 'mason.cole', '0132', '91 Elm Street, Lakeview'], ['Sophia Lane', 'sophia.lane', '0143', '18 Meadow Way, Riverdale'],
    ['John Doe', 'john.doe', '0154', '3 Harbour Street, Oceanview'], ['Joe Blow', 'joe.blow', '0165', '60 Station Road, Lakeview'],
    ['Harry Pot', 'harry.pot', '0176', '12 Orchard Lane, Riverdale'], ['Jane Davis', 'jane.davis', '0187', '5 Summit Close, Snowtown']
  ].map((c, i) => ({ id: 'c' + (i + 1), name: c[0], email: c[1] + '@example.com', phone: '(555) 555-' + c[2], address: c[3] }));

  const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* Sample sales are placed relative to today, so the dashboard never looks stale. */
  function seedSales() {
    const now = new Date();
    return [[11, 6, 'rallo', 4], [11, 19, 'brickett', 0], [10, 11, 'pounce', 1], [9, 8, 'longjaw', 2], [9, 23, 'rallo', 3], [8, 14, 'drover', 5],
      [7, 5, 'slipknife', 7], [7, 21, 'brickett', 0], [6, 13, 'haulmark', 6], [5, 9, 'rallo', 2], [5, 24, 'drover', 4], [4, 7, 'longjaw', 1], [4, 16, 'pounce', 6],
      [3, 12, 'skimmer', 3], [2, 4, 'brickett', 5], [2, 18, 'rallo', 7], [1, 9, 'drover', 2], [1, 15, 'slipknife', 0], [1, 26, 'pounce', 1]
    ].map(([m, d, car, c], i) => ({ id: 1001 + i, car, carName: CARS.find((x) => x.id === car).name, customer: CUSTOMERS[c].id, customerName: CUSTOMERS[c].name, date: iso(new Date(now.getFullYear(), now.getMonth() - m, d)), amount: CARS.find((x) => x.id === car).price }));
  }
  const DEFAULTS = {
    cars: () => CARS, customers: () => CUSTOMERS, sales: seedSales,
    requests: () => [], builds: () => [], users: () => [], saved: () => [], compare: () => [],
    settings: () => ({ theme: 'dark', lowStock: 5, notice: '' }), session: () => null
  };
  const get = (k) => {
    let v = read(k);
    if (v === undefined || (v === null && k !== 'session')) { v = JSON.parse(JSON.stringify(DEFAULTS[k]())); if (k !== 'session') write(k, v); }
    return v;
  };

  /* Profiles. There are no passwords: a profile is only a name and email kept in this browser. */
  const DEMO = {
    customer: { name: 'Demo Customer', email: 'customer@example.com', role: 'customer' },
    admin: { name: 'Demo Admin', email: 'admin@example.com', role: 'admin' }
  };
  /* Clear what the earlier version of the site stored, including its password hashes. */
  try { Object.keys(localStorage).filter((k) => k.startsWith('rc.v2.')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* storage blocked */ }
  const auth = {
    user: () => get('session'),
    demo(kind) { write('session', DEMO[kind]); return DEMO[kind]; },
    open(email) {
      const u = get('users').find((x) => x.email === email); if (!u) return null;
      const s = { name: u.name, email: u.email, role: 'customer' }; write('session', s); return s;
    },
    create({ name, email, country }) {
      name = name.trim(); email = email.trim().toLowerCase();
      const users = get('users');
      if (users.some((u) => u.email === email) || Object.values(DEMO).some((d) => d.email === email)) return null;
      write('users', users.concat({ name, email, country }));
      if (!get('customers').some((c) => c.email === email)) write('customers', get('customers').concat({ id: uid(), name, email, phone: '', address: country }));
      return auth.open(email);
    },
    signOut() { write('session', null); }
  };

  /* Visitors who came before a car was added get it too, without touching what they changed. */
  (function addNewCars() {
    const have = read('cars'); if (!have) { write('known', CARS.map((c) => c.id)); return; }
    const known = read('known') || ['brickett', 'pounce', 'haulmark', 'rallo', 'drover', 'longjaw', 'slipknife', 'skimmer'], fresh = CARS.filter((c) => !known.includes(c.id));
    if (fresh.length) { write('cars', have.concat(fresh)); write('known', CARS.map((c) => c.id)); }
  })();

  window.RC = {
    FEATURED, DEFAULTS: Object.fromEntries(CARS.map((c) => [c.body, C.encode(c.build)])), get, set: write, uid, iso, auth,
    car: (id) => get('cars').find((c) => c.id === id),
    toggle(list, id, max) {
      const cars = get('cars'), v = get(list).filter((x) => x === id || cars.some((c) => c.id === x)), i = v.indexOf(id);
      if (i >= 0) v.splice(i, 1); else { if (max && v.length >= max) return null; v.push(id); }
      write(list, v); return i < 0;
    },
    addRequest(r) { const all = get('requests'); all.unshift(Object.assign({ id: uid(), date: iso(new Date()), status: 'New' }, r)); return write('requests', all); },
    resetDemo() { ['cars', 'customers', 'sales', 'requests', 'builds', 'saved', 'compare', 'settings'].forEach((k) => write(k, JSON.parse(JSON.stringify(DEFAULTS[k]())))); }
  };
})();
