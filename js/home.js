(async function () {
  'use strict';
  const { $, $$, esc } = UI, stock = RC.get('cars').filter((c) => c.stock > 0), rank = (c) => (RC.FEATURED.indexOf(c.id) + 1) || 99;
  const cars = stock.slice().sort((a, b) => rank(a) - rank(b)).slice(0, 8);
  UI.cards($('#cars'), cars.slice(0, 4));
  if (!cars.length) return;
  let i = 0, view = null;
  const show = () => {
    const c = cars[i], b = CATALOG.clean(c.build); if (view) { view.set(c.body, b); view.canvas.setAttribute('aria-label', c.name + ' in 3D'); } else { const im = $('#hero > img'); if (im) im.src = 'assets/cars/' + c.body + '.webp'; }
    $('#heroname').textContent = `${c.name}, ${UI.money(c.price)}`; $('#herolink').href = UI.garage(c); $('#herolink').textContent = 'Customise the ' + c.name;
    $$('#tabs button').forEach((x, k) => x.setAttribute('aria-pressed', k === i));
  };
  $('#tabs').innerHTML = cars.map((c) => `<button type="button">${esc(c.name)}</button>`).join('');
  $$('#tabs button').forEach((b, k) => { b.onclick = () => { i = k; show(); }; });
  show(); view = await UI.stage($('#hero'), cars[i], CATALOG.clean(cars[i].build)); show();
})();
