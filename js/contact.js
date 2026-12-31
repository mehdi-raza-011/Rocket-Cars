(function () {
  'use strict';
  const { $, $$, esc } = UI, form = $('#contact'), f = form.elements, u = RC.auth.user();
  if (['trade', 'support'].includes(UI.param('topic'))) f.topic.value = UI.param('topic');
  if (UI.param('car')) f.message.value = `I’d like to trade in my car for a ${UI.param('car')}.`;
  if (u) { f.name.value = u.name; f.email.value = u.email; }
  const sync = () => { const t = f.topic.value === 'trade'; $('#trade').hidden = !t; $$('[data-trade]').forEach((i) => { i.required = t; i.disabled = !t; }); };
  f.topic.onchange = sync; sync();
  UI.onSubmit(form, (d) => {
    const type = { question: 'Question', trade: 'Trade-in', support: 'Support' }[d.topic];
    RC.addRequest({ type, name: d.name.trim(), email: d.email.trim().toLowerCase(), message: (d.topic === 'trade' ? `${d.tradeCar}, ${UI.miles(d.tradeMiles)}. ` : '') + d.message.trim() });
    $('#contactarea').innerHTML = `<div class="done stack" tabindex="-1"><h2>Message sent</h2><p>Thanks, ${esc(d.name.trim().split(' ')[0])}.</p><p class="muted">This is a demo, so no email is sent. An admin can see your message under Requests.</p><a class="btn alt" href="inventory.html">Browse inventory</a></div>`;
    $('.done').focus();
  });
})();
