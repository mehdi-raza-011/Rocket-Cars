/* The garage: change a build and see it straight away. The build lives in the address, so every state can be shared. */
(async function () {
  'use strict';
  const { $, $$, esc, money } = UI, K = CATALOG, cars = RC.get('cars'), all = RC.get('builds');
  let car = RC.car(UI.param('car') || '') || cars[0]; if (!car) { $('#bench').innerHTML = '<div><h1>Garage</h1><p>There are no cars to customise yet.</p></div>'; return; }
  let b = UI.param('b') ? K.decode(UI.param('b'), K.clean(car.build)) : K.clean(car.build), view = null, tab = 'paint';
  const cost = (v) => (v[1] ? '+' + money(v[1]) : 'Included') + (v[2] ? `, ${v[2].toLowerCase()}` : '');
  const picks = (key, title, list, dir) => { const an = K.ANIMATED[key] || [], all = Object.entries(list); return an.length ? pick(key, 'Animated ' + title.toLowerCase(), all.filter(([k]) => an.includes(k)), dir) + pick(key, title, all.filter(([k]) => !an.includes(k)), dir) : pick(key, title, all, dir); };
  const pick = (key, title, list, dir) => `<fieldset><legend>${title}</legend><div class="opts">${list.map(([k, v]) => `<label class="opt"><input type="radio" name="${key}" value="${k}" ${b[key] === k ? 'checked' : ''}>${dir && !(k === 'none') ? `<img src="assets/parts/${dir}-${k}.webp" alt="" width="240" height="150" loading="lazy">` : ''}<span><strong>${v[0]}</strong><small>${cost(v)}</small></span></label>`).join('')}</div></fieldset>`;
  const colour = (key, title, none) => `<fieldset><legend>${title}: <span data-n="${key}"></span></legend>${UI.swatches(key, b[key], none)}</fieldset>`;
  const TABS = {
    paint: ['Paint', () => colour('paint', 'Colour') + picks('finish', 'Finish', K.FINISHES, 'finish')],
    skin: ['Skins', () => picks('skin', 'Skins', K.SKINS, 'skin') + colour('accent', 'Second colour')],
    wheels: ['Wheels', () => picks('wheels', 'Wheels', K.WHEELS, 'wheels') + colour('rim', 'Rim colour')],
    extras: ['Extras', () => picks('spoiler', 'Spoiler', K.SPOILERS, 'spoiler') + picks('topper', 'Topper', K.TOPPERS, 'topper') + colour('glow', 'Underglow', 'Off')],
    boost: ['Boost', () => picks('boost', 'Boost trail', K.BOOSTS, 'boost')]
  };
  const names = () => $$('[data-n]').forEach((n) => { const v = b[n.dataset.n]; n.textContent = v === 'none' ? 'Off' : K.PAINTS[v][0]; });
  function kit() { $$('.kinds button').forEach((x) => { const on = x.dataset.k === tab; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; }); $('#kit').innerHTML = TABS[tab][1](); $('#kit').setAttribute('aria-labelledby', 't-' + tab); names(); }
  function sync(redraw) {
    if (view && redraw) { view.set(car.body, b); view.canvas.setAttribute('aria-label', `Your ${car.name} in 3D`); } else if (redraw) { const im = $('#view > img'); if (im) im.src = 'assets/cars/' + car.body + '.webp'; }
    const l = K.lines(car, b); $('#total').textContent = money(K.total(car, b));
    $('#lines').innerHTML = [[car.name + ' as listed', car.price]].concat(l).map(([n, v]) => `<dt>${esc(n)}</dt><dd>${money(v)}</dd>`).join(''); $('#extras').textContent = l.length ? `Includes ${l.length} ${l.length === 1 ? 'change' : 'changes'}` : 'As listed';
    $('#quote').href = 'quote.html?car=' + encodeURIComponent(car.id) + '&b=' + K.encode(b); $('#quote').hidden = car.stock < 1;
    try { history.replaceState(null, '', UI.garage(car, b)); } catch (e) { /* opened from disk */ }
  }
  $('#carpick').innerHTML = cars.map((c) => `<option value="${esc(c.id)}" ${c === car || c.id === car.id ? 'selected' : ''}>${esc(c.name)}, ${money(c.price)}</option>`).join('');
  $('#carpick').onchange = (e) => { car = RC.car(e.target.value); b = K.clean(car.build); kit(); sync(true); };
  $('.kinds').innerHTML = Object.entries(TABS).map(([k, v]) => `<button type="button" role="tab" id="t-${k}" aria-controls="kit" data-k="${k}">${v[0]}</button>`).join('');
  $$('.kinds button').forEach((x, i, a) => { x.onclick = () => { tab = x.dataset.k; kit(); }; x.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = a[(i + d + a.length) % a.length]; n.click(); n.focus(); } }; });
  $('#kit').onchange = (e) => {
    const k = e.target.name; b = Object.assign({}, b, { [k]: e.target.value });
    /* a second colour only shows on a skin, so make sure it differs from the paint */
    if (k === 'skin' && b.skin !== 'plain' && b.accent === b.paint) { b.accent = b.paint === 'ink' ? 'chalk' : 'ink'; kit(); $(`[name=skin][value=${b.skin}]`).focus(); }
    names(); sync(true); if (k === 'boost' && view) view.boost();
  };
  const any = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
  $('#random').onclick = () => { b = K.clean({ paint: any(K.PAINTS), accent: any(K.PAINTS), skin: any(K.SKINS), finish: any(K.FINISHES), wheels: any(K.WHEELS), rim: any(K.PAINTS), spoiler: any(K.SPOILERS), topper: any(K.TOPPERS), glow: Math.random() < 0.5 ? 'none' : any(K.PAINTS), boost: any(K.BOOSTS) }); if (b.accent === b.paint) b.accent = b.paint === 'ink' ? 'chalk' : 'ink'; kit(); sync(true); };
  $('#reset').onclick = () => { b = K.clean(car.build); kit(); sync(true); };
  $('#share').onclick = async () => {
    const url = new URL(UI.garage(car, b), location.href).href;
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: `My ${car.name} build`, url }); else { await navigator.clipboard.writeText(url); UI.toast('Link copied'); } }
    catch (e) { if (e.name !== 'AbortError') UI.toast('Copy the address from your browser to share this build.'); }
  };
  const dlg = $('#dlg'); $('#save').onclick = () => { $('#bname').value = `${K.PAINTS[b.paint][0]} ${car.name}`; dlg.showModal(); $('#bname').select(); };
  $('#cancel').onclick = () => dlg.close();
  UI.onSubmit($('#saveform'), (d) => {
    const list = RC.get('builds'); if (list.length >= 24) { dlg.close(); UI.toast('You can keep 24 builds. Delete one first.'); return; }
    list.unshift({ id: RC.uid(), name: d.bname.trim(), car: car.id, code: K.encode(b), thumb: view ? view.snapshot(480, 320) : '' });
    const ok = RC.set('builds', list); dlg.close(); UI.builds($('#builds'), $('#nobuilds')); UI.toast(ok ? 'Build saved' : 'Your browser blocked storage, so this won’t be kept.');
  });
  kit(); sync(false); UI.builds($('#builds'), $('#nobuilds'));
  view = await UI.stage($('#view'), car, b, { zoom: true }); sync(true);
})();
