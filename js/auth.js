(function () {
  'use strict';
  const { $, $$, esc } = UI, home = (u) => { location.href = u.role === 'admin' ? 'admin.html' : 'account.html'; };
  const su = $('#signup'), list = $('#profiles');
  $$('[data-demo]').forEach((b) => { b.onclick = () => home(RC.auth.demo(b.dataset.demo)); });
  if (list) {
    const users = RC.get('users'); $('#mine').hidden = !users.length;
    list.innerHTML = users.map((u, i) => `<button class="btn alt" type="button" data-i="${i}">${esc(u.name)}</button>`).join('');
    $$('[data-i]', list).forEach((b) => { b.onclick = () => home(RC.auth.open(users[b.dataset.i].email)); });
  }
  if (su) UI.onSubmit(su, (d) => {
    const u = RC.auth.create(d); if (u) return home(u);
    const e = su.elements.email; e.setAttribute('aria-invalid', 'true'); $('.err', e.parentElement).textContent = 'A profile with that email already exists. Use a different one.'; e.focus();
  });
})();
