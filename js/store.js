/* Data layer. Everything lives in this browser's localStorage, so the demo works with no server.
   To connect a real backend, replace read() and write(). */
(function () {
  'use strict';
  const PREFIX = 'rc.v2.';
  const memory = {};
  const read = (k) => {
    try { const v = localStorage.getItem(PREFIX + k); return v === null ? memory[k] : JSON.parse(v); }
    catch (e) { return memory[k]; }
  };
  const write = (k, v) => {
    memory[k] = v;
    try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); return true; } catch (e) { return false; }
  };

  const PAINTS = {
    'Titanium White': '#ffffff', 'Crimson': '#ff2a45', 'Burnt Sienna': '#e56a2e', 'Saffron': '#ffd136',
    'Forest Green': '#2fc463', 'Sky Blue': '#4fc6ff', 'Cobalt': '#4263ff', 'Purple': '#a552ff',
    'Pink': '#ff69bd', 'Grey': '#8d94a8'
  };
  const REPAINT = 1500;

  const CARS = [
    { id: 'octane', name: 'Octane', price: 20000, year: 2025, mileage: 0, condition: 'New', hitbox: 'Octane', paint: 'Titanium White', boost: 'Standard', certified: 'Striker', stock: 10, blurb: 'The all-rounder. Balanced handling and predictable touches make it the easiest car here to get along with, at any level.' },
    { id: 'dominus', name: 'Dominus', price: 25000, year: 2023, mileage: 12000, condition: 'Used', hitbox: 'Dominus', paint: 'Crimson', boost: 'Crimson Flamethrower', certified: 'Playmaker', stock: 5, blurb: 'Long, low and flat. Muscle-car looks with a wide nose that suits drivers who like controlled, drifting play.' },
    { id: 'fennec', name: 'Fennec', price: 70000, year: 2023, mileage: 8000, condition: 'Pre-owned', hitbox: 'Fennec', paint: 'Sky Blue', boost: 'Sky Blue Lightning', certified: 'Turtle', stock: 15, blurb: 'Boxy and compact. What you see is what you hit, which is why precision drivers keep coming back to it.' },
    { id: 'merc', name: 'Merc', price: 90000, year: 2020, mileage: 18000, condition: 'Pre-owned', hitbox: 'Merc', paint: 'Burnt Sienna', boost: 'Burnt Sienna Ion', certified: 'Guardian', stock: 7, blurb: 'A big-body build for heavy impacts. Tall, square and hard to move once it is parked in front of goal.' }
  ];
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
    return [[11, 6, 'octane', 4], [11, 19, 'dominus', 0], [10, 11, 'octane', 1], [9, 8, 'fennec', 2], [9, 23, 'octane', 3], [8, 14, 'dominus', 5],
      [7, 5, 'merc', 7], [7, 21, 'octane', 0], [6, 13, 'fennec', 6], [5, 9, 'octane', 2], [5, 24, 'dominus', 4], [4, 7, 'fennec', 1], [4, 16, 'octane', 6],
      [3, 12, 'merc', 3], [2, 4, 'octane', 5], [2, 18, 'fennec', 7], [1, 9, 'dominus', 2], [1, 15, 'merc', 0], [1, 26, 'octane', 1]
    ].map(([m, d, car, c], i) => ({ id: 1001 + i, car, carName: CARS.find((x) => x.id === car).name, customer: CUSTOMERS[c].id, customerName: CUSTOMERS[c].name, date: iso(new Date(now.getFullYear(), now.getMonth() - m, d)), amount: CARS.find((x) => x.id === car).price }));
  }
  const DEFAULTS = {
    cars: () => CARS, customers: () => CUSTOMERS, sales: seedSales,
    requests: () => [], users: () => [], saved: () => [], compare: () => [],
    settings: () => ({ theme: 'dark', lowStock: 5, notice: '' }), session: () => null
  };
  const get = (k) => {
    let v = read(k);
    if (v === undefined || (v === null && k !== 'session')) { v = JSON.parse(JSON.stringify(DEFAULTS[k]())); if (k !== 'session') write(k, v); }
    return v;
  };

  /* Accounts. Passwords are salted and hashed, but this is still a front-end demo, not real security. */
  async function hash(password, salt) {
    if (!(window.crypto && crypto.subtle)) throw new Error('Open the site over https to create or use an account.');
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 150000 }, key, 256);
    return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const DEMO = {
    customer: { pass: 'cus123', user: { name: 'Demo Customer', email: 'customer@example.com', role: 'customer' } },
    admin: { pass: 'admin123', user: { name: 'Demo Admin', email: 'admin@example.com', role: 'admin' } }
  };
  const auth = {
    user: () => get('session'),
    async signIn(id, password) {
      id = id.trim().toLowerCase();
      const demo = Object.prototype.hasOwnProperty.call(DEMO, id) && DEMO[id];
      if (demo && demo.pass === password) { write('session', demo.user); return demo.user; }
      const u = get('users').find((x) => x.email === id);
      if (u && u.hash === await hash(password, u.salt)) {
        const s = { name: u.name, email: u.email, role: 'customer' }; write('session', s); return s;
      }
      return null;
    },
    async signUp({ name, email, password, country }) {
      email = email.trim().toLowerCase();
      const users = get('users');
      if (users.some((u) => u.email === email) || Object.values(DEMO).some((d) => d.user.email === email)) return null;
      const salt = uid();
      users.push({ name, email, country, salt, hash: await hash(password, salt) });
      write('users', users);
      if (!get('customers').some((c) => c.email === email)) write('customers', get('customers').concat({ id: uid(), name, email, phone: '', address: country }));
      const s = { name, email, role: 'customer' }; write('session', s); return s;
    },
    signOut() { write('session', null); }
  };

  window.RC = {
    PAINTS, REPAINT, get, set: write, uid, iso, auth,
    car: (id) => get('cars').find((c) => c.id === id),
    toggle(list, id, max) {
      const v = get(list), i = v.indexOf(id);
      if (i >= 0) v.splice(i, 1); else { if (max && v.length >= max) return null; v.push(id); }
      write(list, v); return i < 0;
    },
    addRequest(r) { const all = get('requests'); all.unshift(Object.assign({ id: uid(), date: iso(new Date()), status: 'New' }, r)); return write('requests', all); },
    resetDemo() { ['cars', 'customers', 'sales', 'requests', 'saved', 'compare', 'settings'].forEach((k) => write(k, JSON.parse(JSON.stringify(DEFAULTS[k]())))); }
  };
})();
