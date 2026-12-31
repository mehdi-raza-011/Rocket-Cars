(function () {
  'use strict';
  const { $, $$, esc, money, date, toast } = UI, work = $('#work'), dlg = $('#dlg'), user = RC.auth.user();
  if (!user || user.role !== 'admin') { location.replace('login.html'); return; }
  $('#out').onclick = () => { RC.auth.signOut(); location.href = 'index.html'; };
  const get = RC.get, save = (k, v) => { if (!RC.set(k, v)) toast('Browser storage is full, so this change won’t be kept.'); };
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
  const view = {}; const state = { q: '', sort: null, dir: 1 };

  /* Generic table: cols = [label, key, render, right-aligned] */
  function table(cols, rows, actions) {
    const q = state.q.toLowerCase();
    let list = rows.filter((r) => !q || cols.some((c) => String(r[c[1]] == null ? '' : r[c[1]]).toLowerCase().includes(q)));
    if (state.sort) list = list.slice().sort((a, b) => { const x = a[state.sort], y = b[state.sort]; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * state.dir; });
    if (!list.length) return `<div class="empty"><p>${q ? 'Nothing matches that search.' : 'Nothing here yet.'}</p></div>`;
    return `<div class="scroll"><table><thead><tr>${cols.map((c) => `<th class="${c[3] ? 'r' : ''}" ${state.sort === c[1] ? `aria-sort="${state.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" data-sort="${c[1]}">${c[0]}${state.sort === c[1] ? (state.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}${actions ? '<th><span class="sr">Actions</span></th>' : ''}</tr></thead><tbody>${list.map((r) => `<tr data-id="${esc(r.id)}">${cols.map((c) => `<td class="${c[3] ? 'r' : ''}">${c[2] ? c[2](r) : esc(r[c[1]])}</td>`).join('')}${actions ? `<td><div class="row">${actions(r)}</div></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  }
  function screen(title, action, cols, rows, actions, bind, extra) {
    work.innerHTML = `<div class="split" style="margin:0"><h1>${title}</h1><div class="row">${extra || ''}${action ? `<button class="btn" type="button" id="new">${action}</button>` : ''}</div></div>
      <div class="tools"><input type="search" id="q" placeholder="Search" aria-label="Search ${title.toLowerCase()}" value="${esc(state.q)}"></div><div id="tbl"></div>`;
    const draw = () => {
      $('#tbl').innerHTML = table(cols, rows(), actions);
      $$('[data-sort]').forEach((b) => { b.onclick = () => { const k = b.dataset.sort; state.dir = state.sort === k ? -state.dir : 1; state.sort = k; draw(); $(`[data-sort="${k}"]`).focus(); }; });
      bind(draw);
    };
    $('#q').oninput = (e) => { state.q = e.target.value; draw(); }; draw(); return draw;
  }
  const idOf = (b) => b.closest('tr').dataset.id;
  const act = (sel, fn) => $$(sel, work).forEach((b) => { b.onclick = () => fn(idOf(b)); });
  const btns = (n) => `<button class="btn alt small" type="button" data-edit>Edit<span class="sr"> ${esc(n)}</span></button><button class="btn alt small" type="button" data-del>Delete<span class="sr"> ${esc(n)}</span></button>`;

  /* fields = [name, label, type, extra attributes | options] */
  function editor(title, button, fields, data, fn) {
    dlg.innerHTML = `<h2 id="dlgt">${title}</h2><form class="form"><div class="pair">${fields.map(([n, l, t, x]) => {
      const v = data[n] == null ? '' : data[n], a = `id="d_${n}" name="${n}"`;
      const ctl = t === 'select' ? `<select ${a} required>${x.map((o) => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(lab)}</option>`; }).join('')}</select>`
        : t === 'textarea' ? `<textarea ${a} rows="3">${esc(v)}</textarea>` : t === 'file' ? `<input ${a} type="file" accept="image/*">` : `<input ${a} type="${t}" value="${esc(v)}" ${x || ''}>`;
      return `<div class="f" ${t === 'textarea' || t === 'file' ? 'style="grid-column:1/-1"' : ''}><label for="d_${n}">${l}</label>${ctl}<span class="err"></span></div>`; }).join('')}</div>
      <div class="row"><button class="btn" type="submit">${button}</button><button class="btn alt" type="button" data-x>Cancel</button></div></form>`;
    $('[data-x]', dlg).onclick = () => dlg.close();
    UI.onSubmit($('form', dlg), async (d) => { await fn(d); dlg.close(); });
    dlg.showModal();
  }
  function remove(key, id, what, draw) {
    const old = get(key), item = old.find((x) => String(x.id) === id);
    save(key, old.filter((x) => x !== item)); draw(); badge();
    toast(`${what(item)} deleted`, 'Undo', () => { save(key, old); route(); });
  }

  /* Overview */
  const months = () => { const n = new Date(); return Array.from({ length: 12 }, (_, i) => new Date(n.getFullYear(), n.getMonth() - 11 + i, 1)); };
  function columns(data) {
    const W = 640, H = 270, L = 52, B = 30, T = 14, max = Math.max(...data.map((d) => d.v), 1), step = [1e4, 2e4, 25e3, 5e4, 1e5, 25e4, 5e5, 1e6].find((s) => max / s <= 5) || max / 4, top = Math.ceil(max / step) * step;
    const y = (v) => T + (H - T - B) * (1 - v / top), bw = (W - L) / data.length;
    let g = ''; for (let v = 0; v <= top; v += step) g += `<line class="grid" x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v ? '$' + v / 1000 + 'k' : '0'}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Revenue by month">${g}${data.map((d, i) => { const x = L + i * bw + (bw - 24) / 2, h = y(0) - y(d.v), r = Math.min(4, h); return `<g tabindex="0" role="img" aria-label="${d.full}: ${money(d.v)}" data-tip="${d.full}: ${money(d.v)}" data-x="${(x + 12) / W}" data-y="${y(d.v) / H}"><rect class="hit" x="${L + i * bw}" y="${T}" width="${bw}" height="${H - T - B}"/>${h ? `<path class="bar" d="M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${24 - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : ''}<text x="${x + 12}" y="${H - 8}" text-anchor="middle">${d.l}</text></g>`; }).join('')}</svg>`;
  }
  function bars(data) {
    const W = 420, rh = 46, L = 92, max = Math.max(...data.map((d) => d.v), 1);
    return `<svg viewBox="0 0 ${W} ${data.length * rh}" role="group" aria-label="Cars sold by model">${data.map((d, i) => { const w = Math.max(6, (W - L - 40) * d.v / max), y = i * rh + 12; return `<g><text x="0" y="${y + 16}">${esc(d.l.length > 11 ? d.l.slice(0, 10) + '…' : d.l)}</text><path class="bar" d="M${L} ${y}h${w - 4}q4 0 4 4v14q0 4 -4 4h${-(w - 4)}z"/><text class="v" x="${L + w + 9}" y="${y + 16}">${d.v}</text></g>`; }).join('')}</svg>`;
  }
  view.overview = () => {
    const ms = months(), from = RC.iso(ms[0]), sales = get('sales').filter((s) => s.date >= from), cars = get('cars'), reqs = get('requests').filter((r) => r.status !== 'Closed'), low = cars.filter((c) => c.stock <= get('settings').lowStock);
    const rev = ms.map((m) => { const k = RC.iso(m).slice(0, 7); return { l: m.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3), full: m.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), v: sum(sales.filter((s) => s.date.startsWith(k)), (s) => s.amount) }; });
    const by = Object.entries(sales.reduce((o, s) => { o[s.carName] = (o[s.carName] || 0) + 1; return o; }, {})).map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v).slice(0, 6);
    work.innerHTML = `<div class="split"><div><h1>Overview</h1><p class="muted">Last 12 months, sample data</p></div><button class="btn" type="button" id="sale">Record a sale</button></div>
      <dl class="kpis"><div><dt>Revenue</dt><dd>${money(sum(sales, (s) => s.amount))}</dd></div><div><dt>Cars sold</dt><dd>${sales.length}</dd></div><div><dt>Cars in stock</dt><dd>${sum(cars, (c) => c.stock)}</dd></div><div><dt>Open requests</dt><dd>${reqs.length}</dd></div></dl>
      <div class="charts"><section class="panel"><h3 style="margin-bottom:1.25rem">Revenue by month</h3><div class="chart" id="rev">${columns(rev)}</div><details><summary>Show as a table</summary><table><thead><tr><th>Month</th><th class="r">Revenue</th></tr></thead><tbody>${rev.map((d) => `<tr><td>${d.full}</td><td class="r">${money(d.v)}</td></tr>`).join('')}</tbody></table></details></section>
      <section class="panel"><h3 style="margin-bottom:1.25rem">Cars sold by model</h3><div class="chart">${by.length ? bars(by) : '<p class="muted">No sales yet.</p>'}</div></section></div>
      <div class="two"><section><h3>Low stock</h3>${low.length ? `<table><tbody>${low.map((c) => `<tr><td>${esc(c.name)}</td><td class="r"><span class="tag ${c.stock ? 'warn' : 'bad'}">${c.stock ? c.stock + ' left' : 'Out of stock'}</span></td></tr>`).join('')}</tbody></table>` : '<p class="muted" style="margin-top:.75rem">Every car is above your low-stock level.</p>'}</section>
      <section><h3>Latest requests</h3>${reqs.length ? `<table><tbody>${reqs.slice(0, 5).map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.carName || r.type)}</td><td class="r">${date(r.date)}</td></tr>`).join('')}</tbody></table><p style="margin-top:.75rem"><a href="#requests">See all requests</a></p>` : '<p class="muted" style="margin-top:.75rem">Quotes and messages sent from the site appear here.</p>'}</section></div>`;
    $('#sale').onclick = () => newSale(() => view.overview());
    const box = $('#rev'); let tip;
    const hide = () => { if (tip) { tip.remove(); tip = null; } };
    $$('g[tabindex]', box).forEach((g) => { const on = () => { hide(); tip = document.createElement('div'); tip.className = 'tip'; tip.textContent = g.dataset.tip; tip.style.left = Math.min(88, Math.max(14, g.dataset.x * 100)) + '%'; tip.style.top = g.dataset.y * 100 + '%'; box.append(tip); }; g.onmouseenter = g.onfocus = on; g.onmouseleave = g.onblur = hide; });
  };

  /* Inventory */
  function shrink(file) {
    return new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(file); i.onload = () => { const s = Math.min(1, 96 / i.width, 72 / i.height), c = document.createElement('canvas'); c.width = Math.max(1, i.width * s); c.height = Math.max(1, i.height * s); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/png')); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('That file isn’t an image we can read. Try a PNG or JPEG.')); }; i.src = u; });
  }
  function carForm(c, draw) {
    editor(c ? 'Edit ' + esc(c.name) : 'Add a car', c ? 'Save changes' : 'Add car', [['name', 'Name', 'text', 'required maxlength="40"'], ['price', 'Price (USD)', 'number', 'required min="1" max="10000000"'], ['year', 'Year', 'number', 'required min="1990" max="2100"'], ['mileage', 'Mileage', 'number', 'required min="0" max="999999"'], ['condition', 'Condition', 'select', ['New', 'Used', 'Pre-owned']], ['stock', 'In stock', 'number', 'required min="0" max="9999"'], ['paint', 'Paint', 'select', Object.keys(RC.PAINTS)], ['hitbox', 'Hitbox', 'text', 'required'], ['boost', 'Boost', 'text', 'required'], ['certified', 'Certified', 'text', 'required'], ['blurb', 'Description', 'textarea'], ['file', 'Photo (optional). Works best on a black background.', 'file']],
      c || { year: new Date().getFullYear(), mileage: 0, stock: 1, boost: 'Standard' }, async (d) => {
        const file = d.file; delete d.file; ['price', 'year', 'mileage', 'stock'].forEach((k) => { d[k] = Math.round(+d[k]); }); d.name = d.name.trim();
        if (file && file.size) d.image = await shrink(file);
        const all = get('cars'); if (c) Object.assign(all.find((x) => x.id === c.id), d); else all.push(Object.assign({ id: RC.uid() }, d));
        save('cars', all); draw(); toast(c ? 'Changes saved' : d.name + ' added');
      });
  }
  view.inventory = () => {
    const draw = screen('Inventory', 'Add car', [['Car', 'name', (c) => `<span class="cellcar"><span class="board mini"><canvas aria-hidden="true"></canvas></span>${esc(c.name)}</span>`], ['Year', 'year'], ['Condition', 'condition', (c) => `<span style="white-space:nowrap">${esc(c.condition)}</span>`], ['Mileage', 'mileage', (c) => c.mileage.toLocaleString('en-US'), 1], ['Price', 'price', (c) => money(c.price), 1], ['Stock', 'stock', (c) => `<span class="tag ${c.stock > get('settings').lowStock ? 'good' : c.stock ? 'warn' : 'bad'}">${c.stock}<span class="sr">${c.stock > get('settings').lowStock ? '' : ', low'}</span></span>`, 1]],
      () => get('cars'), (c) => btns(c.name), (d) => { $$('tbody tr', work).forEach((tr) => { const c = RC.car(tr.dataset.id); LED.draw($('canvas', tr), { car: c, paint: c.paint }); }); act('[data-edit]', (id) => carForm(RC.car(id), d)); act('[data-del]', (id) => remove('cars', id, (x) => x.name, d)); });
    $('#new').onclick = () => carForm(null, draw);
  };

  /* Sales */
  function newSale(draw) {
    const cars = get('cars').filter((c) => c.stock > 0), cs = get('customers');
    if (!cars.length || !cs.length) return toast(cars.length ? 'Add a customer before you record a sale.' : 'Every car is out of stock. Update the stock first.');
    editor('Record a sale', 'Record sale', [['car', 'Car', 'select', cars.map((c) => [c.id, c.name])], ['customer', 'Customer', 'select', cs.map((c) => [c.id, c.name])], ['date', 'Date', 'date', `required max="${RC.iso(new Date())}"`], ['amount', 'Amount (USD)', 'number', 'required min="1"']], { date: RC.iso(new Date()), amount: cars[0].price }, (d) => {
      const all = get('cars'), c = all.find((x) => x.id === d.car), sales = get('sales'); c.stock -= 1; save('cars', all);
      sales.push({ id: Math.max(1000, ...sales.map((s) => s.id)) + 1, car: c.id, carName: c.name, customer: d.customer, customerName: cs.find((x) => x.id === d.customer).name, date: d.date, amount: Math.round(+d.amount) }); save('sales', sales); draw(); toast('Sale recorded. ' + c.name + ' stock is now ' + c.stock + '.');
    });
    $('#d_car').onchange = (e) => { $('#d_amount').value = RC.car(e.target.value).price; };
  }
  function csv() {
    const cell = (v) => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const t = [['Sale', 'Car', 'Customer', 'Date', 'Amount']].concat(get('sales').map((s) => [s.id, s.carName, s.customerName, s.date, s.amount])).map((r) => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = 'rocket-cars-sales.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  view.sales = () => {
    if (!state.sort) { state.sort = 'date'; state.dir = -1; }
    const draw = screen('Sales', 'Record a sale', [['Sale', 'id'], ['Car', 'carName'], ['Customer', 'customerName'], ['Date', 'date', (s) => date(s.date)], ['Amount', 'amount', (s) => money(s.amount), 1]], () => get('sales'), (s) => `<button class="btn alt small" type="button" data-del>Delete<span class="sr"> sale ${s.id}</span></button>`, (d) => act('[data-del]', (id) => remove('sales', id, (x) => 'Sale ' + x.id, d)), '<button class="btn alt" type="button" id="csv">Export CSV</button>');
    $('#new').onclick = () => newSale(draw); $('#csv').onclick = csv;
  };

  /* Customers */
  function custForm(c, draw) {
    editor(c ? 'Edit ' + esc(c.name) : 'Add a customer', c ? 'Save changes' : 'Add customer', [['name', 'Name', 'text', 'required'], ['email', 'Email', 'email', 'required'], ['phone', 'Phone', 'tel'], ['address', 'Address', 'text']], c || {}, (d) => {
      const all = get('customers'); if (c) Object.assign(all.find((x) => x.id === c.id), d); else all.push(Object.assign({ id: RC.uid() }, d)); save('customers', all); draw(); toast(c ? 'Changes saved' : d.name + ' added');
    });
  }
  view.customers = () => {
    const rows = () => { const s = get('sales'); return get('customers').map((c) => Object.assign({}, c, { spent: sum(s.filter((x) => x.customer === c.id), (x) => x.amount) })); };
    const draw = screen('Customers', 'Add customer', [['Name', 'name', (c) => `<strong>${esc(c.name)}</strong>`], ['Email', 'email'], ['Phone', 'phone'], ['Address', 'address'], ['Spent', 'spent', (c) => money(c.spent), 1]], rows, (c) => btns(c.name), (d) => { act('[data-edit]', (id) => custForm(get('customers').find((x) => x.id === id), d)); act('[data-del]', (id) => remove('customers', id, (x) => x.name, d)); });
    $('#new').onclick = () => custForm(null, draw);
  };

  /* Requests */
  view.requests = () => {
    screen('Requests', '', [['Date', 'date', (r) => `<span style="white-space:nowrap">${date(r.date)}</span>`], ['From', 'name', (r) => `<strong>${esc(r.name)}</strong><br><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>`], ['Type', 'type'], ['Details', 'message', (r) => (r.carName ? `${esc(r.carName)} in ${esc(r.paint)}, ${money(r.amount)}<br>` : '') + esc(r.message)], ['Status', 'status', (r) => `<select data-status aria-label="Status for ${esc(r.name)}" style="min-width:9rem">${['New', 'In progress', 'Closed'].map((s) => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select>`]],
      () => get('requests'), (r) => `<button class="btn alt small" type="button" data-del>Delete<span class="sr"> request from ${esc(r.name)}</span></button>`, (d) => {
        $$('[data-status]').forEach((s) => { s.onchange = () => { const all = get('requests'); all.find((r) => r.id === idOf(s)).status = s.value; save('requests', all); badge(); toast('Status changed to ' + s.value.toLowerCase()); }; });
        act('[data-del]', (id) => remove('requests', id, (x) => 'Request from ' + x.name, d));
      });
  };

  /* Settings */
  view.settings = () => {
    const s = get('settings');
    work.innerHTML = `<h1>Settings</h1><form class="form" id="set" style="max-width:34rem;margin-top:1.75rem"><div class="f"><label for="notice">Notice at the top of the site</label><input id="notice" name="notice" maxlength="120" value="${esc(s.notice)}"><span class="hint">Leave empty to hide it.</span><span class="err"></span></div><div class="f"><label for="lowStock">Mark stock as low at</label><input id="lowStock" name="lowStock" type="number" min="0" max="999" required value="${s.lowStock}"><span class="err"></span></div><div><button class="btn" type="submit">Save settings</button></div></form>
      <section style="margin-top:3rem;padding-top:1.75rem;border-top:1px solid var(--line);max-width:34rem" class="stack"><h2>Reset the demo</h2><p class="muted">Puts back the original cars, customers and sales, and deletes all requests, saved cars and settings in this browser.</p><button class="btn danger" type="button" id="reset">Reset demo data</button></section>`;
    UI.onSubmit($('#set'), (d) => { save('settings', Object.assign(get('settings'), { notice: d.notice.trim(), lowStock: +d.lowStock })); toast('Settings saved'); });
    $('#reset').onclick = () => { dlg.innerHTML = '<h2 id="dlgt">Reset demo data?</h2><p>Everything you added or changed in this browser will be gone. You can’t undo this.</p><div class="row" style="margin-top:1.5rem"><button class="btn danger" type="button" data-y>Reset demo data</button><button class="btn alt" type="button" data-x>Cancel</button></div>'; $('[data-x]', dlg).onclick = () => dlg.close(); $('[data-y]', dlg).onclick = () => { RC.resetDemo(); dlg.close(); badge(); location.hash = 'overview'; toast('Demo data reset'); }; dlg.showModal(); };
  };

  function badge() { const n = get('requests').filter((r) => r.status === 'New').length; $('[data-new]').textContent = n ? n + ' new' : ''; }
  let current;
  function route() {
    const k = location.hash.slice(1); if (k === 'work') return;
    const next = Object.prototype.hasOwnProperty.call(view, k) ? k : 'overview'; if (next !== current) { state.q = ''; state.sort = null; state.dir = 1; } current = next;
    $$('.side nav a').forEach((a) => { if (a.hash === '#' + current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    view[current](); badge();
  }
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); }); route();
})();
