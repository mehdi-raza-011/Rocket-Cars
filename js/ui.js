/* Shared interface: header state, theme, toasts, forms, car cards. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const miles = (n) => Number(n).toLocaleString('en-US') + ' miles';
  const date = (s) => new Date(s + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  function toast(msg, action, fn) {
    const box = $('.toasts'), t = document.createElement('div'); t.className = 'toast'; t.append(msg);
    if (action) { const b = document.createElement('button'); b.type = 'button'; b.textContent = action; b.onclick = () => { t.remove(); fn(); }; t.append(b); }
    box.append(t); setTimeout(() => t.remove(), action ? 8000 : 4000);
  }

  /* Inline validation: fields sit in .f with an empty .err */
  function check(form) {
    let first = null;
    $$('.f', form).forEach((f) => {
      const el = $('input,select,textarea', f), err = $('.err', f); if (!el || !err) return;
      let m = ''; const v = el.validity, name = ($('label', f) || {}).textContent || 'This field';
      if (el.required && !el.value.trim()) m = el.dataset.empty || (el.tagName === 'SELECT' ? 'Choose an option.' : 'Enter a value for ' + name.toLowerCase() + '.');
      else if (v.typeMismatch) m = 'Enter a full email address, like name@example.com.';
      else if (v.tooShort) m = 'Use at least ' + el.minLength + ' characters.';
      else if (v.rangeUnderflow) m = 'Enter ' + el.min + ' or more.';
      else if (v.rangeOverflow) m = 'Enter ' + el.max + ' or less.';
      else if (!v.valid) m = 'Check this value.';
      if (!err.id) err.id = 'e' + Math.random().toString(36).slice(2, 8);
      err.textContent = m; el.setAttribute('aria-invalid', m ? 'true' : 'false');
      if (m) { el.setAttribute('aria-describedby', err.id); first = first || el; }
    });
    if (first) first.focus();
    return !first;
  }
  function onSubmit(form, fn) {
    form.noValidate = true;
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!check(form)) return;
      const b = $('[type=submit]', form); b.disabled = true;
      try { await fn(Object.fromEntries(new FormData(form)), form); } catch (x) { toast(x.message || 'That didn’t work. Try again.'); } finally { b.disabled = false; }
    });
  }

  const card = (c) => `<li class="car" data-id="${esc(c.id)}">
    <a class="board" href="car.html?id=${encodeURIComponent(c.id)}" tabindex="-1" aria-hidden="true"><img alt="" width="480" height="320"></a>
    <div class="headline"><h3><a href="car.html?id=${encodeURIComponent(c.id)}">${esc(c.name)}</a></h3><span class="price">${money(c.price)}</span></div>
    <p class="muted">${esc(c.year)}, ${esc(c.condition.toLowerCase())}, ${miles(c.mileage)}${c.stock > 0 ? '' : '. Out of stock'}</p>
    <div class="row"><label class="check"><input type="checkbox" data-compare ${RC.get('compare').includes(c.id) ? 'checked' : ''}>Compare<span class="sr"> ${esc(c.name)}</span></label>
    <button class="btn alt small" type="button" data-save></button></div></li>`;
  function saveLabel(b, id, name) {
    const on = RC.get('saved').includes(id); b.setAttribute('aria-pressed', on);
    b.innerHTML = (on ? 'Saved' : 'Save') + (name ? `<span class="sr"> ${esc(name)}</span>` : '');
  }
  function cards(ul, list) {
    ul.innerHTML = list.map(card).join('');
    list.forEach((c, i) => {
      const li = ul.children[i]; carImg($('img', li), c);
      const b = $('[data-save]', li); saveLabel(b, c.id, c.name);
      b.onclick = () => { RC.toggle('saved', c.id); saveLabel(b, c.id, c.name); ul.dispatchEvent(new CustomEvent('saved')); };
      const k = $('[data-compare]', li);
      k.onchange = () => { if (RC.toggle('compare', c.id, 3) === null) { k.checked = false; toast('You can compare three cars at a time. Remove one first.'); } tray(); };
    });
    tray();
  }
  function tray() {
    const t = $('.tray'); if (!t) return;
    const ids = RC.get('compare').filter((id) => RC.car(id)); t.hidden = !ids.length;
    if (!ids.length) return;
    t.innerHTML = `<div class="wrap"><span>Comparing ${ids.map((i) => esc(RC.car(i).name)).join(', ')}</span><span class="row"><button class="btn alt small" type="button">Clear</button><a class="btn small" href="compare.html">Compare ${ids.length > 1 ? ids.length + ' cars' : 'cars'}</a></span></div>`;
    $('button', t).onclick = () => { RC.set('compare', []); $$('[data-compare]').forEach((x) => { x.checked = false; }); tray(); const n = $('[data-compare]'); if (n) n.focus(); };
  }
  function swatches(name, current, none) {
    const o = Object.entries(CATALOG.PAINTS).map(([k, [n, h]]) => [k, n, h]); if (none) o.unshift(['none', none, 'transparent']);
    return `<div class="swatches">${o.map(([k, n, h]) => `<label title="${n}"><input type="radio" name="${name}" value="${k}" ${k === current ? 'checked' : ''}><span class="${k === 'none' ? 'off' : ''}" style="--c:${h}"></span><span class="sr">${n}</span></label>`).join('')}</div>`;
  }

  /* 3D is loaded only when a page needs it */
  let mod; const load3d = () => mod || (mod = import('./stage3d.js').then(() => window.Stage));
  /* A car's picture: the ready-made one if it looks as listed, otherwise rendered on the spot */
  function carImg(img, car, build) {
    const b = build || CATALOG.clean(car.build), t = img._t = (img._t || 0) + 1, put = (src) => { if (img._t === t) img.src = src; };
    if (CATALOG.encode(b) === RC.DEFAULTS[car.body]) { img.src = 'assets/cars/' + car.body + '.webp'; return; }
    load3d().then((S) => { if (img._t === t) put(S.thumb(car.body, b)); }).catch(() => put('assets/cars/' + car.body + '.webp'));
  }
  /* Puts a live car in el. Resolves to null, with a still picture in place, when WebGL is missing. */
  async function stage(el, car, build, opt) {
    el.classList.add('stage'); const img = new Image(); img.alt = ''; img.src = 'assets/cars/' + car.body + '.webp'; el.append(img);
    try {
      const S = await load3d(), s = S.create(el, Object.assign({ body: car.body, build, spin: true }, opt)); img.remove();
      s.canvas.setAttribute('role', 'img');
      const bar = document.createElement('div'); bar.className = 'stagebar';
      const add = (label, icon, fn) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.title = label; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`; b.onclick = fn; bar.append(b); };
      add('Turn left', '<path d="M14 5l-7 7 7 7"/>', () => s.turn(-0.5)); add('Turn right', '<path d="M10 5l7 7-7 7"/>', () => s.turn(0.5));
      if (opt && opt.zoom) { add('Zoom in', '<path d="M12 5v14M5 12h14"/>', () => s.dolly(0.85)); add('Zoom out', '<path d="M5 12h14"/>', () => s.dolly(1.18)); }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { add('Pause animation', '<path d="M9 6v12M15 6v12"/>', (e) => { const on = s.pause(), b = e.currentTarget; b.setAttribute('aria-label', on ? 'Play animation' : 'Pause animation'); b.title = b.getAttribute('aria-label'); $('path', b).setAttribute('d', on ? 'M8 5l11 7-11 7z' : 'M9 6v12M15 6v12'); }); }
      const f = document.createElement('button'); f.type = 'button'; f.className = 'fire'; f.textContent = 'Fire boost'; f.onclick = () => s.boost(); bar.append(f); el.append(bar);
      return s;
    } catch (e) { const p = document.createElement('p'); p.className = 'stagenote'; p.textContent = 'The 3D view needs WebGL, which is off or not supported in this browser.'; el.append(p); return null; }
  }
  const garage = (car, b) => 'garage.html?car=' + encodeURIComponent(car.id) + (b ? '&b=' + CATALOG.encode(b) : '');

  /* Saved builds, used in the garage and on the profile page */
  function builds(ul, empty) {
    const all = RC.get('builds').filter((b) => RC.car(b.car)); empty.hidden = all.length > 0;
    ul.innerHTML = all.map((b) => { const c = RC.car(b.car), u = garage(c, CATALOG.decode(b.code)); return `<li><a class="board" href="${u}" tabindex="-1" aria-hidden="true"><img alt="" width="480" height="320"></a><h3>${esc(b.name)}</h3><p class="muted">${esc(c.name)}, ${money(CATALOG.total(c, CATALOG.decode(b.code)))}</p><div class="row" style="margin-top:.7rem"><a class="btn alt small" href="${u}">Open<span class="sr"> ${esc(b.name)}</span></a><button class="btn alt small" type="button" data-id="${esc(b.id)}">Delete<span class="sr"> ${esc(b.name)}</span></button></div></li>`; }).join('');
    all.forEach((b, i) => { const im = $('img', ul.children[i]); if (/^data:image\/(webp|png|jpeg);base64,/.test(b.thumb || '')) im.src = b.thumb; else carImg(im, RC.car(b.car), CATALOG.decode(b.code)); });
    $$('[data-id]', ul).forEach((x) => { x.onclick = () => { const old = RC.get('builds'), gone = old.find((b) => b.id === x.dataset.id), at = old.indexOf(gone); RC.set('builds', old.filter((b) => b !== gone)); builds(ul, empty); const n = $('[data-id]', ul); if (n) n.focus(); else { ul.tabIndex = -1; ul.focus(); } toast(gone.name + ' deleted', 'Undo', () => { const cur = RC.get('builds'); cur.splice(Math.min(at, cur.length), 0, gone); RC.set('builds', cur); builds(ul, empty); }); }; });
  }

  window.UI = { $, $$, esc, money, miles, date, toast, check, onSubmit, cards, tray, swatches, saveLabel, load3d, carImg, stage, garage, builds, param: (k) => new URLSearchParams(location.search).get(k) };

  document.addEventListener('DOMContentLoaded', () => {
    const u = RC.auth.user(), s = RC.get('settings'), a = $('[data-account]');
    if (a && u) { a.textContent = u.role === 'admin' ? 'Admin' : 'My profile'; a.href = u.role === 'admin' ? 'admin.html' : 'account.html'; if (/account\.html$/.test(location.pathname)) a.setAttribute('aria-current', 'page'); }
    const n = $('.notice'); if (n && s.notice) { n.textContent = s.notice; n.hidden = false; }
    const m = $('.menu'), nav = $('.nav');
    if (m) m.onclick = () => { const o = nav.classList.toggle('open'); m.setAttribute('aria-expanded', o); };
    const th = $('[data-theme-toggle]');
    if (th) {
      const label = () => { th.textContent = document.documentElement.dataset.theme === 'light' ? 'Use dark theme' : 'Use light theme'; };
      label(); th.onclick = () => { const v = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = v; RC.set('settings', Object.assign(RC.get('settings'), { theme: v })); label(); };
    }
  });
})();
