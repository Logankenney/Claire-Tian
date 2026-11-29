// pay (pay.html?ref=ct-xxxxx): the booking fee, after "send" on book.html. one flat, non-refundable fee for every
// service (Logan, 2026-11-29). keep FEE in step with supabase/functions/book/index.ts.
const FEE = 150;
// the ways to pay. an empty link shows the line greyed out, "soon".
//  card: a stripe payment link for $150 (dashboard > payment links). stripe also shows apple pay and google pay.
//        the booking's ref goes with it, so stripe-paid (supabase/functions/stripe-paid) marks it paid in the crm.
//  the others are paid by hand: claire marks the booking "fee paid" in the crm when the money arrives.
const WAYS = [
  { name: 'card, apple pay, google pay', link: '', make: (u, b) => u + '?client_reference_id=' + encodeURIComponent(b.ref) + (b.email ? '&prefilled_email=' + encodeURIComponent(b.email) : '') },
  { name: 'venmo', link: '', make: (u, b) => u + '?txn=pay&amount=' + FEE + '&note=' + encodeURIComponent('booking ' + b.ref) },       // https://venmo.com/u/<handle>
  { name: 'paypal', link: '', make: (u, b) => u.replace(/\/$/, '') + '/' + FEE + 'USD' },                                               // https://paypal.me/<handle>
  { name: 'cash app', link: '', make: (u, b) => u.replace(/\/$/, '') + '/' + FEE },                                                     // https://cash.app/$<cashtag>
];

(() => {
  const $ = id => document.getElementById(id);
  const ref = (new URLSearchParams(location.search).get('ref') || '').toLowerCase();
  let b = null; try { b = JSON.parse(sessionStorage.getItem('ct-booking') || 'null'); } catch (e) {}
  if (!b || b.ref !== ref) b = { ref };
  if (!/^ct-[a-z0-9]{5}$/.test(ref)) { $('ticket').innerHTML = '<span class="n">book</span><p>no booking here. <a class="go" href="book.html">start one</a>.</p><span></span>'; }
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v || '—'; };
  set('t-ref', ref); set('t-what', b.service); set('t-price', b.price); set('t-when', b.when); set('t-where', b.place); set('t-you', b.email);
  $('fee').textContent = '$' + FEE;
  const list = $('ways');
  WAYS.forEach(w => {
    const li = document.createElement('li');
    if (w.link) { const a = document.createElement('a'); a.href = w.make(w.link, b); a.textContent = w.name; a.rel = 'noopener'; li.append(a); }
    else { const s = document.createElement('span'); s.className = 'off'; s.textContent = w.name; li.append(s); }
    const how = document.createElement('span'); how.className = w.link ? 'how' : 'how soon'; how.textContent = w.link ? '$' + FEE : 'soon';
    li.append(how); list.append(li);
  });
  // the ways to pay wake up once the fee is agreed to be non-refundable
  const ok = $('agree'), pane = $('pay-pane');
  const sync = () => pane.classList.toggle('pay-off', !ok.checked);
  ok.addEventListener('change', sync); sync();
})();
