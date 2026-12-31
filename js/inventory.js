(function () {
  'use strict';
  const { $, esc } = UI, form = $('#filters'), all = RC.get('cars');
  const fill = (id, vals) => { $(id).innerHTML += [...new Set(vals)].map((v) => `<option>${esc(v)}</option>`).join(''); };
  fill('#year', all.map((c) => c.year).sort((a, b) => b - a)); fill('#condition', all.map((c) => c.condition));
  new URLSearchParams(location.search).forEach((v, k) => { if (form.elements[k]) form.elements[k].value = v; });
  const sorts = { '': (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, new: (a, b) => b.year - a.year, miles: (a, b) => a.mileage - b.mileage };
  function run() {
    const q = Object.fromEntries(new FormData(form)), n = q.name.trim().toLowerCase();
    const list = all.filter((c) => (!n || c.name.toLowerCase().includes(n)) && (!q.price || c.price <= +q.price) && (!q.year || c.year >= +q.year) && (!q.mileage || c.mileage <= +q.mileage) && (!q.condition || c.condition === q.condition)).sort(sorts[q.sort] || sorts['']);
    UI.cards($('#cars'), list);
    $('#count').textContent = list.length + (list.length === 1 ? ' car' : ' cars'); $('#none').hidden = list.length > 0;
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v)); $('#clear').hidden = ![...p.keys()].some((k) => k !== 'sort');
    try { history.replaceState(null, '', p.size || [...p].length ? '?' + p : location.pathname); } catch (e) { /* opened from disk */ }
  }
  form.oninput = run; form.onsubmit = (e) => e.preventDefault();
  $('#clear').onclick = () => { form.reset(); run(); $('#name').focus(); };
  run();
})();
