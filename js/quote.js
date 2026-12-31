(function () {
  'use strict';
  const { $, esc, money } = UI, K = CATALOG, form = $('#quote'), f = form.elements, cars = RC.get('cars').filter((c) => c.stock > 0), u = RC.auth.user();
  if (!cars.length) { $('#quotearea').innerHTML = '<p>Every car is out of stock right now. <a href="contact.html">Contact us</a> and we’ll tell you when one arrives.</p>'; return; }
  f.car.innerHTML = cars.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  if (cars.some((c) => c.id === UI.param('car'))) f.car.value = UI.param('car');
  else if (UI.param('car')) UI.toast('That car is out of stock, so we picked another.');
  let c = RC.car(f.car.value), b = UI.param('b') && c.id === UI.param('car') ? K.decode(UI.param('b'), K.clean(c.build)) : K.clean(c.build);
  if (u) { f.name.value = u.name; f.email.value = u.email; }
  function show() {
    UI.carImg($('#pic'), c, b); $('#pic').alt = c.name + ' as you built it'; $('#change').href = UI.garage(c, b); $('#change').textContent = 'Change this build in the garage';
    $('#sum').innerHTML = [[c.name + ' as listed', money(c.price)]].concat(K.lines(c, b).map(([n, v]) => [n, money(v)])).map(([n, v]) => `<dt>${esc(n)}</dt><dd>${v}</dd>`).join('') + `<dt>Estimated total</dt><dd class="price">${money(K.total(c, b))}</dd>`;
  }
  f.car.onchange = () => { c = RC.car(f.car.value); b = K.clean(c.build); show(); }; show();
  UI.onSubmit(form, (d) => {
    const t = K.total(c, b);
    if (!RC.addRequest({ type: 'Quote', car: c.id, carName: c.name, code: K.encode(b), amount: t, name: d.name.trim(), email: d.email.trim().toLowerCase(), phone: d.phone, message: d.message.trim() })) UI.toast('Your browser blocked storage, so this will be lost when you leave.');
    $('#quotearea').innerHTML = `<div class="done stack" tabindex="-1"><h2>Quote requested</h2><p>Your ${esc(c.name)} build, estimated at ${money(t)}.</p><p class="muted">This is a demo, so no email is sent. You can see the request ${u ? 'in your profile' : 'by creating a profile with ' + esc(d.email)}, and an admin can see it under Requests.</p><div class="row"><a class="btn" href="${u ? 'account.html' : 'signup.html'}">${u ? 'See your requests' : 'Create a profile'}</a><a class="btn alt" href="inventory.html">Keep browsing</a></div></div>`;
    $('.done').focus(); scrollTo(0, 0);
  });
})();
