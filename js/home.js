(function () {
  'use strict';
  const { $, $$, esc } = UI, cars = RC.get('cars').filter((c) => c.stock > 0).slice(0, 4);
  UI.cards($('#cars'), cars);
  if (!cars.length) return;
  let car = cars[0], paint = car.paint;
  const show = (wipe) => {
    LED.draw($('#hero'), { car, paint, price: car.price + (paint === car.paint ? 0 : RC.REPAINT), wipe });
    $('#hero').setAttribute('aria-label', `${car.name} in ${paint}, ${UI.money(car.price + (paint === car.paint ? 0 : RC.REPAINT))}`);
    $('#paintname').textContent = paint;
    const l = $('#herolink'); l.textContent = 'View ' + car.name; l.href = 'car.html?id=' + encodeURIComponent(car.id) + '&paint=' + encodeURIComponent(paint);
    $$('#tabs button').forEach((b, i) => b.setAttribute('aria-pressed', cars[i] === car));
  };
  const sw = () => UI.swatches($('#paints'), paint, (p) => { paint = p; show(true); });
  $('#tabs').innerHTML = cars.map((c) => `<button type="button">${esc(c.name)}</button>`).join('');
  $$('#tabs button').forEach((b, i) => { b.onclick = () => { car = cars[i]; paint = car.paint; sw(); show(true); }; });
  sw(); show(false);
})();
