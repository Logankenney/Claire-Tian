// pay (pay.html?ref=ct-xxxxx): the booking fee, after "send" on book.html (Logan, 2026-11-29):
// a flat $150, refundable if not confirmed by claire tian. a service that costs less than that, or the same, is paid in
// full at booking instead (photo walk $45, mini $150). keep in step with supabase/functions/book/index.ts.
const FEE = 150;
const FULL = { 'photo walk': 45, 'mini': 150 };      // services whose whole price is no more than the fee
// the ways to pay. an empty link shows the line greyed out, "soon".
//  card: a stripe payment link for each amount (dashboard > payment links): one for $150, one for $45.
//        stripe also shows apple pay and google pay.
//        the booking's ref goes with it, so stripe-paid (supabase/functions/stripe-paid) marks it paid in the crm.
//  the others are paid by hand: claire marks the booking "fee paid" in the crm when the money arrives.
const WAYS = [
  { name: 'card, apple pay, google pay', link: { 150: '', 45: '' }, make: (u, b) => u + '?client_reference_id=' + encodeURIComponent(b.ref) + (b.email ? '&prefilled_email=' + encodeURIComponent(b.email) : '') },
  { name: 'venmo', link: '', make: (u, b) => u + '?txn=pay&amount=' + b.due + '&note=' + encodeURIComponent('booking ' + b.ref) },       // https://venmo.com/u/<handle>
  { name: 'paypal', link: '', make: (u, b) => u.replace(/\/$/, '') + '/' + b.due + 'USD' },                                               // https://paypal.me/<handle>
  { name: 'cash app', link: '', make: (u, b) => u.replace(/\/$/, '') + '/' + b.due },                                                     // https://cash.app/$<cashtag>
];

(() => {
  const $ = id => document.getElementById(id);
  const ref = (new URLSearchParams(location.search).get('ref') || '').toLowerCase();
  let b = null; try { b = JSON.parse(sessionStorage.getItem('ct-booking') || 'null'); } catch (e) {}
  if (!b || b.ref !== ref) b = { ref };
  if (!/^ct-[a-z0-9]{5}$/.test(ref)) { $('ticket').innerHTML = '<span class="n">bookings</span><p>no booking here. <a class="go" href="book.html">start one</a>.</p><span></span>'; }
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v || '—'; };
  set('t-ref', ref); set('t-what', b.service); set('t-price', b.price); set('t-when', b.when); set('t-where', b.place); set('t-you', b.email);
  // what is due now: the fee, or the whole price when that is no more than the fee
  const full = b.service in FULL;
  b.due = b.fee_cents ? b.fee_cents / 100 : full ? FULL[b.service] : FEE;
  $('fee').textContent = '$' + b.due;
  $('fee-what').textContent = full ? 'paid in full' : 'booking fee';
  $('fee-why').textContent = full ? 'this one costs no more than the booking fee, so it is paid in full now. refundable if not confirmed by claire tian.'
                                  : 'holds your request while she decides. refundable if not confirmed by claire tian.';
  $('agree-text').textContent = full ? 'i understand this is paid in full now, refundable if not confirmed by claire tian' : 'i understand the booking fee is refundable if not confirmed by claire tian';
  const list = $('ways');
  WAYS.forEach(w => {
    const li = document.createElement('li');
    const link = typeof w.link === 'object' ? w.link[b.due] : w.link;
    if (link) { const a = document.createElement('a'); a.href = w.make(link, b); a.textContent = w.name; a.rel = 'noopener'; li.append(a); }
    else { const s = document.createElement('span'); s.className = 'off'; s.textContent = w.name; li.append(s); }
    const how = document.createElement('span'); how.className = link ? 'how' : 'how soon'; how.textContent = link ? '$' + b.due : 'soon';
    li.append(how); list.append(li);
  });
  // the ways to pay wake up once the refund terms are ticked
  const ok = $('agree'), pane = $('pay-pane');
  const sync = () => pane.classList.toggle('pay-off', !ok.checked);
  ok.addEventListener('change', sync); sync();
})();
