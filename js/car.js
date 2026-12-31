(function () {
  'use strict';
  const { $, esc, money } = UI, box = $('#car'), c = RC.car(UI.param('id') || '');
  if (!c) { box.innerHTML = '<div class="pagehead"><h1>We don’t have that car</h1><p>It may have been sold or removed.</p></div><a class="btn" href="inventory.html">Browse inventory</a><div class="gap"></div>'; return; }
  document.title = `${c.year} ${c.name} | Rocket Cars`;
  const b = CATALOG.clean(c.build), K = CATALOG;
  const spec = [['Year', c.year], ['Type', K.BODIES[c.body]], ['Condition', c.condition], ['Mileage', UI.miles(c.mileage)], ['Paint', K.PAINTS[b.paint][0]], ['Skin', K.SKINS[b.skin][0]], ['Wheels', K.WHEELS[b.wheels][0]], ['Boost', K.BOOSTS[b.boost][0]]];
  box.innerHTML = `<nav class="crumb" aria-label="Breadcrumb"><a href="inventory.html">Inventory</a> / ${esc(c.name)}</nav>
  <div class="detail" style="padding-block:1.5rem 3rem"><div><div id="view"></div>
   <dl class="bars" style="margin-top:1.75rem">${['speed', 'handling', 'impact'].map((k) => `<dt>${k[0].toUpperCase() + k.slice(1)}</dt><i aria-hidden="true"><b style="width:${+c[k]}%"></b></i><dd>${+c[k]}</dd>`).join('')}</dl></div>
  <div class="stack"><h1>${esc(c.name)}</h1><p class="price">${money(c.price)}</p><p class="muted">${esc(c.blurb)}</p>
   <p><span class="tag ${c.stock > 0 ? 'good' : 'bad'}">${c.stock > 0 ? c.stock + ' in stock' : 'Out of stock'}</span></p>
   <div class="row"><a class="btn" href="${UI.garage(c)}">Customise</a>${c.stock > 0 ? `<a class="btn alt" href="quote.html?car=${encodeURIComponent(c.id)}">Request a quote</a>` : ''}<button class="btn alt" type="button" id="save"></button></div>
   <p><a href="contact.html?topic=trade&car=${encodeURIComponent(c.name)}">Trade in a car for this one</a></p>
   <dl class="specs">${spec.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div></div>
  <section class="two" style="padding-bottom:3.5rem"><div><h2>Estimate your payments</h2><p class="muted" style="margin:.75rem 0 1.5rem;max-width:48ch">An estimate only, based on the numbers you choose here and the car as listed.</p><p class="result" id="monthly" role="status"></p><p class="muted" id="total"></p></div>
   <form class="form" id="loan"><div class="f"><label for="dep">Deposit: <output id="depo"></output></label><input type="range" id="dep" min="0" max="80" step="5" value="20"></div>
   <div class="f"><label for="term">Term: <output id="termo"></output></label><input type="range" id="term" min="12" max="84" step="12" value="48"></div>
   <div class="f"><label for="apr">Interest rate: <output id="apro"></output></label><input type="range" id="apr" min="0" max="15" step="0.5" value="5"></div></form></section>
  <section class="band" style="border-top:1px solid var(--line)"><h2 style="margin-bottom:1.75rem">Other cars</h2><ul class="cars" id="cars"></ul></section>`;
  function loan() {
    const dep = +$('#dep').value, n = +$('#term').value, apr = +$('#apr').value, p = c.price * (1 - dep / 100), r = apr / 1200, m = r ? p * r / (1 - Math.pow(1 + r, -n)) : p / n;
    $('#depo').textContent = `${dep}% (${money(c.price * dep / 100)})`; $('#termo').textContent = n + ' months'; $('#apro').textContent = apr + '%';
    $('#monthly').textContent = money(m) + ' a month'; $('#total').textContent = `${money(m * n + c.price * dep / 100)} in total, including the deposit`;
  }
  const s = $('#save'); UI.saveLabel(s, c.id); s.onclick = () => { RC.toggle('saved', c.id); UI.saveLabel(s, c.id); };
  $('#loan').oninput = loan; $('#loan').onsubmit = (e) => e.preventDefault(); loan();
  UI.cards($('#cars'), RC.get('cars').filter((x) => x.id !== c.id).slice(0, 4));
  UI.stage($('#view'), c, b).then((v) => v && v.canvas.setAttribute('aria-label', c.name + ' in 3D'));
})();
