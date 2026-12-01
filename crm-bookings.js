// bookings in the crm (crm.html): what came in through book.html, with its status. reads and writes only through
// crm_bookings() and crm_booking_update() in crm/bookings.sql, as the signed-in person; staff and admin only.
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const STATUS = ['requested', 'fee paid', 'confirmed', 'declined', 'cancelled'];
  const when = t => t ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).toLowerCase() : '';
  const day = d => d ? new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).toLowerCase() : 'whenever';
  let rows = [], picked = null, on = false;
  STATUS.forEach(s => $('b-status').insertAdjacentHTML('beforeend', `<option>${s}</option>`));

  // the two tabs show once someone is signed in (crm.js shows "refresh" at the same time)
  const sync = () => { $('tab-people').hidden = $('tab-books').hidden = $('refresh').hidden; if ($('refresh').hidden && on) show(false); };
  new MutationObserver(sync).observe($('refresh'), { attributes: true, attributeFilter: ['hidden'] });
  const show = b => {
    on = b; $('books').hidden = !b; if (!$('refresh').hidden) $('app').hidden = b;
    $('tab-people').setAttribute('aria-pressed', !b); $('tab-books').setAttribute('aria-pressed', b);
    if (b) load();
  };
  sync();
  $('tab-people').addEventListener('click', () => show(false));
  $('tab-books').addEventListener('click', () => show(true));
  $('refresh').addEventListener('click', () => { if (on) load(); });

  async function load() {
    try { rows = (await ctAuth.rpc('crm_bookings')) || []; draw(); if (picked) open(picked); }
    catch (e) { $('b-empty').hidden = false; $('b-empty').textContent = /does not exist|could not find/i.test(e.message) ? 'bookings are not set up yet (crm/bookings.sql).' : e.message; }
  }
  const shown = () => rows.filter(b => !$('b-status').value || b.status === $('b-status').value);
  function draw() {
    const list = shown();
    $('b-rows').tBodies[0].innerHTML = list.map(b => `<tr data-id="${b.id}" class="${b.id === picked ? 'on' : ''}">
      <td>${when(b.at)}</td><td>${esc(b.ref)}</td><td>${esc(b.service)}</td><td>${day(b.day)}</td><td>${esc(b.place)}</td>
      <td class="email">${esc(b.email)}</td><td>${esc(b.status)}</td></tr>`).join('');
    $('b-empty').hidden = list.length > 0;
    $('b-empty').textContent = rows.length ? 'none match.' : 'no bookings yet.';
  }
  $('b-status').addEventListener('input', draw);
  $('b-rows').addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr) open(tr.dataset.id); });

  function open(id) {
    picked = id; draw();
    const b = rows.find(r => r.id === id);
    if (!b) { $('b-detail').innerHTML = '<p class="muted pad">gone.</p>'; return; }
    const map = b.lat != null ? `https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}` + (b.place_id && !b.place_id.startsWith('osm:') ? '&query_place_id=' + encodeURIComponent(b.place_id) : '') : '';
    $('b-detail').innerHTML = `
      <h2>${esc(b.service)} · ${esc(b.ref)}</h2>
      <div class="muted">sent ${when(b.at)}${b.emailed ? ' · emailed to claire' : ' · not emailed'}${b.member_id ? ' · a member' : ''}</div>
      <ul class="log" style="margin-top:14px">
        <li><span>when</span><span>${day(b.day)}</span></li>
        <li><span>where</span><span>${esc(b.place || '?')}${map ? ` · <a href="${esc(map)}" target="_blank" rel="noopener">map</a>` : ''}</span></li>
        <li><span>email</span><span class="note-body">${esc(b.email)} · <a href="mailto:${esc(b.email)}?subject=${encodeURIComponent('your booking ' + b.ref)}">email them</a></span></li>
        <li><span>price</span><span>${esc(b.price)}</span></li>
        <li><span>booking fee</span><span>${b.fee_cents != null ? '$' + (b.fee_cents / 100) : '—'}${b.paid_at && b.status === 'declined' ? ' · refund owed' : ''}${b.paid_at ? ' · paid ' + when(b.paid_at) + (b.payment ? ' (' + esc(b.payment.startsWith('cs_') ? 'stripe' : b.payment) + ')' : '') : ' · not paid'}</span></li>
      </ul>
      <div class="fields">
        <label for="b-st">status</label><select id="b-st">${STATUS.map(s => `<option${s === b.status ? ' selected' : ''}>${s}</option>`).join('')}</select>
        <label for="b-note">note</label><input id="b-note" value="${esc(b.note)}" placeholder="paid by venmo, moved to the 14th..." spellcheck="false">
      </div>
      <div class="row"><button class="send" id="b-save" type="button">save</button><span id="b-say" class="muted"></span></div>`;
    $('b-save').addEventListener('click', async () => {
      $('b-say').textContent = 'saving...';
      try { await ctAuth.rpc('crm_booking_update', { p_id: id, p_patch: { status: $('b-st').value, note: $('b-note').value } }); $('b-say').textContent = 'saved.'; load(); }
      catch (e) { $('b-say').textContent = e.message; }
    });
  }

  $('b-csv').addEventListener('click', () => {
    const cols = ['at', 'ref', 'service', 'price', 'day', 'place', 'email', 'status', 'fee_cents', 'paid_at', 'payment', 'note'];
    const cell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const text = [cols.join(','), ...shown().map(b => cols.map(c => cell(b[c])).join(','))].join('\n') + '\n';
    if (window.webkit && webkit.messageHandlers && webkit.messageHandlers.ctSave) return webkit.messageHandlers.ctSave.postMessage({ name: 'claire-tian-bookings.csv', text });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = 'claire-tian-bookings-' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  });
})();
