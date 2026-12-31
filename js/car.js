(function () {
  'use strict';
  const { $, esc, money } = UI, box = $('#car'), c = RC.car(UI.param('id') || '');
  if (!c) { box.innerHTML = '<div class="pagehead"><h1>We don’t have that car</h1><p>It may have been sold or removed.</p></div><a class="btn" href="inventory.html">Browse inventory</a>'; return; }
  document.title = `${c.year} ${c.name} | Rocket Cars`;
  let paint = RC.PAINTS[UI.param('paint')] ? UI.param('paint') : c.paint;
  const spec = [['Year', c.year], ['Condition', c.condition], ['Mileage', UI.miles(c.mileage)], ['Hitbox', c.hitbox], ['Listed paint', c.paint], ['Boost', c.boost], ['Certified', c.certified]];
  box.innerHTML = `<nav class="crumb" aria-label="Breadcrumb"><a href="inventory.html">Inventory</a> / ${esc(c.name)}</nav>
  <div class="detail" style="padding-block:1.5rem 3rem"><div><div class="board"><canvas id="board" role="img"></canvas></div>
   <fieldset class="rail"><legend class="sr">Paint finish</legend><div class="paintline" style="margin:0"><span id="pn"></span><span class="muted" id="pc"></span></div><div class="swatches" id="paints"></div></fieldset></div>
  <div class="stack"><h1>${esc(c.name)}</h1><p class="price" id="price"></p><p class="muted">${esc(c.blurb)}</p>
   <p><span class="tag ${c.stock > 0 ? 'good' : 'bad'}">${c.stock > 0 ? c.stock + ' in stock' : 'Out of stock'}</span></p>
   <div class="row"><a class="btn" id="quote">Request a quote</a><a class="btn alt" href="contact.html?topic=trade&car=${encodeURIComponent(c.name)}">Trade in for this car</a><button class="btn alt" type="button" id="save"></button></div>
   <dl class="specs">${spec.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div></div>
  <section class="two" style="padding-bottom:3.5rem"><div><h2>Estimate your payments</h2><p class="muted" style="margin:.75rem 0 1.5rem;max-width:48ch">An estimate only, based on the numbers you choose here. Your quote will have the final figures.</p><p class="result" id="monthly" role="status"></p><p class="muted" id="total"></p></div>
   <form class="form" id="loan"><div class="f"><label for="dep">Deposit: <output id="depo"></output></label><input type="range" id="dep" min="0" max="80" step="5" value="20"></div>
   <div class="f"><label for="term">Term: <output id="termo"></output></label><input type="range" id="term" min="12" max="84" step="12" value="48"></div>
   <div class="f"><label for="apr">Interest rate: <output id="apro"></output></label><input type="range" id="apr" min="0" max="15" step="0.5" value="5"></div></form></section>
  <section class="band" style="border-top:1px solid var(--line)"><h2 style="margin-bottom:1.75rem">Other cars</h2><ul class="cars" id="cars"></ul></section>`;
  const price = () => c.price + (paint === c.paint ? 0 : RC.REPAINT);
  function loan() {
    const dep = +$('#dep').value, n = +$('#term').value, apr = +$('#apr').value, p = price() * (1 - dep / 100), r = apr / 1200;
    const m = r ? p * r / (1 - Math.pow(1 + r, -n)) : p / n;
    $('#depo').textContent = `${dep}% (${money(price() * dep / 100)})`; $('#termo').textContent = n + ' months'; $('#apro').textContent = apr + '%';
    $('#monthly').textContent = money(m) + ' a month'; $('#total').textContent = `${money(m * n + price() * dep / 100)} in total, including the deposit`;
  }
  function show(wipe) {
    LED.draw($('#board'), { car: c, paint, wipe }); $('#board').setAttribute('aria-label', `${c.name} in ${paint}`);
    $('#pn').textContent = paint; $('#pc').textContent = paint === c.paint ? 'Included' : `Repaint adds ${money(RC.REPAINT)}`;
    $('#price').textContent = money(price()); $('#quote').href = `quote.html?car=${encodeURIComponent(c.id)}&paint=${encodeURIComponent(paint)}`; loan();
  }
  UI.swatches($('#paints'), paint, (p) => { paint = p; show(true); });
  const s = $('#save'); UI.saveLabel(s, c.id); s.onclick = () => { RC.toggle('saved', c.id); UI.saveLabel(s, c.id); };
  $('#loan').oninput = loan; $('#loan').onsubmit = (e) => e.preventDefault();
  UI.cards($('#cars'), RC.get('cars').filter((x) => x.id !== c.id).slice(0, 4)); show(false);
})();
