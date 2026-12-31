(function () {
  'use strict';
  const { $, esc, money } = UI, form = $('#quote'), f = form.elements, cars = RC.get('cars').filter((c) => c.stock > 0), u = RC.auth.user();
  f.car.innerHTML = cars.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  f.paint.innerHTML = Object.keys(RC.PAINTS).map((p) => `<option>${p}</option>`).join('');
  if (cars.some((c) => c.id === UI.param('car'))) f.car.value = UI.param('car');
  if (!cars.length) { $('#quotearea').innerHTML = '<p>Every car is out of stock right now. <a href="contact.html">Contact us</a> and we’ll tell you when one arrives.</p>'; return; }
  f.paint.value = RC.PAINTS[UI.param('paint')] ? UI.param('paint') : RC.car(f.car.value).paint;
  if (u) { f.name.value = u.name; f.email.value = u.email; }
  const total = () => { const c = RC.car(f.car.value); return c.price + (f.paint.value === c.paint ? 0 : RC.REPAINT); };
  function show(wipe) {
    const c = RC.car(f.car.value), re = f.paint.value !== c.paint;
    LED.draw($('#board'), { car: c, paint: f.paint.value, wipe }); $('#board').setAttribute('aria-label', `${c.name} in ${f.paint.value}`);
    $('#sum').innerHTML = `<dt>${esc(c.name)}</dt><dd>${money(c.price)}</dd><dt>${esc(f.paint.value)} paint</dt><dd>${re ? money(RC.REPAINT) : 'Included'}</dd><dt>Estimated total</dt><dd class="price">${money(total())}</dd>`;
  }
  f.car.onchange = () => { f.paint.value = RC.car(f.car.value).paint; show(true); }; f.paint.onchange = () => show(true); show(false);
  UI.onSubmit(form, (d) => {
    const c = RC.car(d.car), t = total();
    if (!RC.addRequest({ type: 'Quote', car: c.id, carName: c.name, paint: d.paint, amount: t, name: d.name.trim(), email: d.email.trim().toLowerCase(), phone: d.phone, message: d.message.trim() })) UI.toast('Your browser blocked storage, so this will be lost when you leave.');
    $('#quotearea').innerHTML = `<div class="done stack" tabindex="-1"><h2>Quote requested</h2><p>${esc(c.name)} in ${esc(d.paint)}, estimated at ${money(t)}.</p><p class="muted">This is a demo, so no email is sent. You can see the request ${u ? 'in your account' : 'by creating an account with ' + esc(d.email)}, and an admin can see it under Requests.</p><div class="row"><a class="btn" href="${u ? 'account.html' : 'signup.html'}">${u ? 'See your requests' : 'Create an account'}</a><a class="btn alt" href="inventory.html">Keep browsing</a></div></div>`;
    $('.done').focus(); scrollTo(0, 0);
  });
})();
