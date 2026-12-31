(function () {
  'use strict';
  const { $, esc } = UI, u = RC.auth.user();
  if (!u) { location.replace('login.html'); return; }
  $('#hello').textContent = 'Hello, ' + u.name.split(' ')[0]; $('#who').textContent = u.email;
  $('#out').onclick = () => { RC.auth.signOut(); location.href = 'login.html'; };
  const mine = RC.get('requests').filter((r) => r.email === u.email), tone = { New: 'warn', 'In progress': '', Closed: 'good' };
  $('#reqs').innerHTML = mine.length ? `<div class="scroll"><table><thead><tr><th>Date</th><th>Type</th><th>Details</th><th class="r">Estimate</th><th>Status</th></tr></thead><tbody>${mine.map((r) => `<tr><td style="white-space:nowrap">${UI.date(r.date)}</td><td>${esc(r.type)}</td><td>${r.code ? `<a href="garage.html?car=${encodeURIComponent(r.car)}&b=${encodeURIComponent(r.code)}">${esc(r.carName)} build</a>` : esc(r.message)}</td><td class="r">${r.amount ? UI.money(r.amount) : ''}</td><td><span class="tag ${tone[r.status]}">${esc(r.status)}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty" style="padding:1rem 0"><p>When you ask for a quote with this email address, you can follow it here.</p><a class="btn" href="quote.html">Request a quote</a></div>';
  UI.builds($('#builds'), $('#nobuilds'));
  const saved = () => { const l = RC.get('saved').map(RC.car).filter(Boolean); UI.cards($('#cars'), l); $('#none').hidden = l.length > 0; };
  $('#cars').addEventListener('saved', saved); saved();
})();
