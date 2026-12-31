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
      else if (el.dataset.match && el.value !== form.elements[el.dataset.match].value) m = 'The two passwords don’t match.';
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
    <a class="board" href="car.html?id=${encodeURIComponent(c.id)}" tabindex="-1" aria-hidden="true"><canvas></canvas></a>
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
      const li = ul.children[i]; LED.draw($('canvas', li), { car: c, paint: c.paint });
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
    $('button', t).onclick = () => { RC.set('compare', []); $$('[data-compare]').forEach((x) => { x.checked = false; }); tray(); };
  }
  function swatches(box, current, on) {
    box.innerHTML = Object.entries(RC.PAINTS).map(([n, h]) => `<label title="${n}"><input type="radio" name="paint" value="${n}" ${n === current ? 'checked' : ''}><span style="--c:${h}"></span><span class="sr">${n}</span></label>`).join('');
    box.onchange = (e) => on(e.target.value);
  }

  window.UI = { $, $$, esc, money, miles, date, toast, check, onSubmit, cards, tray, swatches, saveLabel, param: (k) => new URLSearchParams(location.search).get(k) };

  document.addEventListener('DOMContentLoaded', () => {
    const u = RC.auth.user(), s = RC.get('settings'), a = $('[data-account]');
    if (a && u) { a.textContent = u.role === 'admin' ? 'Admin' : 'My account'; a.href = u.role === 'admin' ? 'admin.html' : 'account.html'; if (/account\.html$/.test(location.pathname)) a.setAttribute('aria-current', 'page'); }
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
