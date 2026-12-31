(function () {
  'use strict';
  const { $, $$, esc } = UI, box = $('#compare');
  function render() {
    const cars = RC.get('compare').map(RC.car).filter(Boolean), rest = RC.get('cars').filter((c) => !cars.some((x) => x.id === c.id));
    const add = cars.length < 3 && rest.length ? `<div class="f" style="max-width:18rem;margin-bottom:1.75rem"><label for="add">Add a car</label><select id="add"><option value="">Choose a car</option>${rest.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div>` : '';
    const best = (k, f) => f(...cars.map((c) => +c[k]));
    const row = (l, k, fmt, f) => `<tr><th scope="row">${l}</th>${cars.map((c) => `<td class="${f && cars.length > 1 && +c[k] === best(k, f) ? 'best' : ''}">${esc(fmt ? fmt(c[k]) : c[k])}</td>`).join('')}</tr>`;
    box.innerHTML = add + (cars.length ? `<div class="scroll" tabindex="0" role="region" aria-label="Comparison table"><table class="compare"><thead><tr><td></td>${cars.map((c) => `<th scope="col" style="color:var(--ink);white-space:normal"><div class="board" style="margin-bottom:.9rem"><img alt=""></div><h2 style="font-size:1.35rem"><a href="car.html?id=${encodeURIComponent(c.id)}">${esc(c.name)}</a></h2></th>`).join('')}</tr></thead><tbody>
      ${row('Price', 'price', UI.money, Math.min)}${row('Year', 'year', null, Math.max)}${row('Mileage', 'mileage', UI.miles, Math.min)}${row('Condition', 'condition')}${row('Type', 'body', (b) => CATALOG.BODIES[b])}${row('Speed', 'speed', null, Math.max)}${row('Handling', 'handling', null, Math.max)}${row('Impact', 'impact', null, Math.max)}
      <tr><td></td>${cars.map((c) => `<td><div class="row" style="justify-content:flex-start">${c.stock > 0 ? `<a class="btn small" href="quote.html?car=${encodeURIComponent(c.id)}">Request a quote<span class="sr"> for ${esc(c.name)}</span></a>` : '<span class="muted">Out of stock</span>'}<button class="btn alt small" type="button" data-rm="${esc(c.id)}">Remove<span class="sr"> ${esc(c.name)}</span></button></div></td>`).join('')}</tr></tbody></table></div>` : '<div class="empty" style="padding-top:0"><p>Add a car above to start.</p></div>');
    $$('.board img', box).forEach((im, i) => UI.carImg(im, cars[i]));
    if ($('#add')) $('#add').onchange = (e) => { RC.toggle('compare', e.target.value, 3); render(); if ($('#add')) $('#add').focus(); };
    $$('[data-rm]').forEach((b) => { b.onclick = () => { RC.toggle('compare', b.dataset.rm); render(); if ($('#add')) $('#add').focus(); }; });
  }
  render();
})();
