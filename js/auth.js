(function () {
  'use strict';
  const { $, $$ } = UI, home = (u) => { location.href = u.role === 'admin' ? 'admin.html' : 'account.html'; };
  const li = $('#login'), su = $('#signup');
  if (li) {
    UI.onSubmit(li, async (d) => { const u = await RC.auth.signIn(d.id, d.password); $('#bad').hidden = !!u; if (u) home(u); });
    $$('[data-demo]').forEach((b) => { b.onclick = async () => home(await RC.auth.signIn(b.dataset.demo, b.dataset.demo === 'admin' ? 'admin123' : 'cus123')); });
  }
  if (su) UI.onSubmit(su, async (d) => {
    const u = await RC.auth.signUp(d); if (u) return home(u);
    const e = su.elements.email; e.setAttribute('aria-invalid', 'true'); $('.err', e.parentElement).textContent = 'That email already has an account. Sign in instead.'; e.focus();
  });
})();
