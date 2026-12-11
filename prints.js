// prints (Logan, 2026-12-08): every film photograph can be bought as a limited edition print, at most 10 of each
// picture across every size and frame. prints.html (all of them) → print.html?p=<file> (size, frame, add to bag) →
// bag.html (the bag and checkout) → stripe → order.html?ref=<ref> (the confirmation).
// needs site.js first (photoList, photoSizes, peopleIn, apart, describe, setPhoto). prices: prints/prices.json.
// the "print" function (supabase/functions/print) keeps the edition count, takes the order and opens stripe checkout.
const PRINT_URL = "https://sunvqcispixmiapylcuo.supabase.co/functions/v1/print";
const PRINT_EMAIL = "hello@claire-tian.com";          // the order goes here by email while the function is not live

const NOTES = [
  'limited print run of 10',
  'hand signed by claire tian',
  'Signed Certificate of Authenticity',
  'authentic negative preserved in resin available',
];

const $ = id => document.getElementById(id);
let EST = false;   // prices.json "estimate": true shows every price with a ~ and sends orders as requests, not to stripe
// the bag page (body data-plain) shows plain prices, no ~ (Logan 12-11); the estimate note there still says they are estimates
const PLAIN = document.body && document.body.hasAttribute('data-plain');
const money = (c, firm) => c == null ? 'tbd' : (EST && !firm && !PLAIN ? '~' : '') + '$' + (c / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
let pricesP, takenP;
const prices = () => pricesP || (pricesP = fetch('prints/prices.json', { cache: 'no-cache' }).then(r => r.json()).then(p => { EST = !!p.estimate; return p; }));
// a frame's price can be one number, or one per size: { "<size id>": cents }
const frameCents = (f, size) => f == null || f.cents == null ? null : typeof f.cents === 'object' ? (f.cents[size] ?? null) : f.cents;
// the bag lives in this browser only: [{ photo, size, frame }]. one line is one print, so one edition.
const bag = {
  get() { try { const b = JSON.parse(localStorage.getItem('ct-bag') || '[]'); return Array.isArray(b) ? b : []; } catch (e) { return []; } },
  set(b) { try { localStorage.setItem('ct-bag', JSON.stringify(b)); } catch (e) {} bagLink(); },
};
const bagLink = () => {
  const a = $('bagl'); if (!a) return;
  const n = bag.get().length;
  a.textContent = n ? 'bag ' + n : 'bag';
  a.hidden = !n && !a.hasAttribute('aria-current');
};
// how many of each picture are already taken: from the function when it is live, else from prints/editions.json
const taken = () => takenP || (takenP = (async () => {
  try {
    const c = new AbortController(); setTimeout(() => c.abort(), 4000);
    const r = await fetch(PRINT_URL, { signal: c.signal });
    if (r.ok) { const j = await r.json(); if (j && j.taken) return j.taken; }
  } catch (e) {}
  try { const r = await fetch('prints/editions.json', { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch (e) {}
  return {};
})());
// film photographs only, not a copy of another, not left out in prices.json
async function printable() {
  const [list, p] = await Promise.all([photoList(), prices()]);
  let details = {};
  try { const r = await fetch('photos/details.json', { cache: 'no-cache' }); if (r.ok) details = await r.json(); } catch (e) {}
  const set = n => n.replace(/\.[^.]+$/, '').replace(/[-_]\d+$/, '');
  return list.filter(n => {
    if ((p.leave_out || []).some(x => x === n || x === set(n))) return false;
    const f = Object.assign({}, details[set(n)], details[n]);
    return !/digital/.test(String(f.film || '') + ' ' + String(f.camera || ''));
  });
}
// the prints page (Logan, 2026-12-10): when prices.json has a "show" list, prints.html shows only those, in that
// order, and the countdown counts only them. the others keep their own print.html page. no list: every print shows.
const shown = (p, names) => Array.isArray(p.show) ? p.show.filter(n => names.includes(n)) : names;
const lineCents = (p, it) => {
  const s = p.sizes.find(x => x.id === it.size), f = p.frames.find(x => x.id === it.frame);
  const fc = frameCents(f, it.size);
  if (!(s && f && s.cents != null && fc != null)) return null;
  // add-ons (prices.json "extras", e.g. the resin negative, $250)
  return (it.extras || []).reduce((sum, id) => { const x = (p.extras || []).find(e => e.id === id); return sum == null || !x || x.cents == null ? null : sum + x.cents; }, s.cents + fc);
};
// "16 × 24 in · black wood · resin negative"
const spec = (p, it) => [nameOf(p, 'sizes', it.size), nameOf(p, 'frames', it.frame)].concat((it.extras || []).map(id => nameOf(p, 'extras', id))).join(' · ');
const nameOf = (p, kind, id) => ((p[kind] || []).find(x => x.id === id) || { name: id }).name;
// every print is an edition of 10 unless prices.json "edition" says otherwise (Logan, 2026-12-10)
const maxOf = p => Number(p.edition) || 10;
const leftOf = (p, t, photo) => Math.max(0, maxOf(p) - (Number(t[photo]) || 0));
const rows = (dl, pairs) => { dl.innerHTML = ''; pairs.forEach(([k, v]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v; d.append(dt, dd); dl.append(d); }); };

bagLink();

// the countdown (Logan, 2026-12-08): every prints page carries one quiet line, bottom right beside "ig":
// how many originals are left across every picture, out of how many there ever will be
(async () => {
  if (!document.querySelector('.wall.prints, #shop, #bag, #order')) return;
  const el = document.createElement('span'); el.className = 'orig'; el.setAttribute('aria-live', 'polite');
  document.body.append(el);
  const [all_, p, t] = await Promise.all([printable(), prices(), taken()]);
  const names = shown(p, all_);
  if (!names.length) return el.remove();
  // the total is only the prints the prints page shows (Logan, 2026-12-10): their editions added up, and what is left of them
  const all = names.reduce(s => s + maxOf(p), 0), left = names.reduce((s, n) => s + leftOf(p, t, n), 0);
  el.textContent = 'originals available ' + left.toLocaleString('en-US') + ' of ' + all.toLocaleString('en-US');
})();

// ---- prints.html: every print, newest first, with how many are left ----------------------------------------------
// (Logan, 2026-12-10): in full colour, five to a row, every print going down the page; a click opens that print's page
const WALL_SIZES = '(max-width: 720px) calc(50vw - 24px), calc((100vw - 290px) / 5)';
const wall = document.querySelector('.wall.prints');
if (wall) (async () => {
  const [all_, info, who, p, t] = await Promise.all([printable(), photoSizes(), peopleIn(), prices(), taken()]);
  const names = shown(p, all_);
  if (!names.length) return;
  wall.querySelectorAll('figure').forEach(f => f.remove());
  (Array.isArray(p.show) ? names : apart(names.slice().reverse(), who)).forEach(name => {
    const left = leftOf(p, t, name);
    const f = figure(name, true, info[name]);
    const a = f.querySelector('a.frame');
    f.querySelector('img').sizes = WALL_SIZES;
    a.href = 'print.html?p=' + encodeURIComponent(name);
    a.setAttribute('aria-label', describe(name) + ', print, ' + (left ? left + ' of ' + maxOf(p) + ' left' : 'sold out'));
    if (!left) f.classList.add('out');
    const c = document.createElement('figcaption'); c.textContent = left ? 'originals available ' + left + ' of ' + maxOf(p) : 'originals gone';
    f.append(c); wall.append(f);
  });
})();

// ---- print.html?p=<file>: one print. size and frame, the price, add to bag -----------------------------------------
const shop = $('shop');
if (shop) (async () => {
  const name = new URLSearchParams(location.search).get('p') || '';
  const gone = () => { shop.hidden = true; $('gone').hidden = false; };
  if (!/^[\w.-]+$/.test(name)) return gone();
  const [ok, info, p, t] = await Promise.all([printable(), photoSizes(), prices(), taken()]);
  if (!ok.includes(name)) return gone();
  document.title = describe(name) + ' · print · claire tian';
  $('p-name').textContent = describe(name);
  const img = $('p-shot'); img.alt = describe(name); setPhoto(img, name, info[name], ONE_SIZES);
  let details = {};
  try { const r = await fetch('photos/details.json', { cache: 'no-cache' }); if (r.ok) details = await r.json(); } catch (e) {}
  const set = name.replace(/\.[^.]+$/, '').replace(/[-_]\d+$/, '');
  const facts = Object.assign({}, details[set], details[name]);
  rows($('p-facts'), ['date', 'location', 'camera', 'film'].map(k => [k, String(facts[k] || '').trim() || '—']));
  const notes = $('p-notes'); NOTES.forEach(n => { const li = document.createElement('li'); li.textContent = n; notes.append(li); });

  const pick = { size: p.sizes[0].id, frame: p.frames[0].id, extras: [] };
  const mount = $('p-mount');
  const choose = (kind, list) => {
    const ul = $('p-' + kind);
    list.forEach((o, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button'); b.type = 'button'; b.dataset.id = o.id;
      b.setAttribute('aria-pressed', i === 0);
      const n = document.createElement('span'); n.className = 'nm'; n.textContent = o.name;
      const c = document.createElement('span'); c.className = 'pr'; c.textContent = money(o.cents);
      b.append(n, c);
      b.addEventListener('click', () => { pick[kind] = o.id; ul.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
      li.append(b); ul.append(li);
    });
  };
  choose('size', p.sizes); choose('frame', p.frames);
  // add-ons: each one on or off
  const xl = $('p-extra');
  (p.extras || []).forEach(o => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.dataset.id = o.id; b.setAttribute('aria-pressed', 'false');
    const n = document.createElement('span'); n.className = 'nm'; n.textContent = o.name;
    const c = document.createElement('span'); c.className = 'pr'; c.textContent = '+ ' + money(o.cents, o.firm);
    b.append(n, c); li.append(b); xl.append(li);
    b.addEventListener('click', () => { const on = !pick.extras.includes(o.id); pick.extras = on ? pick.extras.concat(o.id) : pick.extras.filter(x => x !== o.id); b.setAttribute('aria-pressed', String(on)); draw(); });
  });
  xl.hidden = $('l-extra').hidden = !(p.extras || []).length;
  const add = $('p-add'), say = $('p-say');
  const draw = () => {
    const inBag = bag.get().filter(x => x.photo === name).length;
    const left = leftOf(p, t, name);
    $('p-left').textContent = left ? 'originals available ' + left + ' of ' + maxOf(p) : 'originals gone';
    $('p-total').textContent = money(lineCents(p, pick));
    // the preview: the frame colour around the photo
    mount.dataset.frame = pick.frame;
    // what each frame adds at the chosen size
    $('p-frame').querySelectorAll('button').forEach(b => { const c = frameCents(p.frames.find(f => f.id === b.dataset.id), pick.size); b.querySelector('.pr').textContent = c === 0 ? '—' : c == null ? 'tbd' : '+ ' + money(c); });
    // the photo stays at its largest whatever size is picked (Logan, 2026-12-09); only the frame shows
    add.disabled = left - inBag <= 0;
    add.textContent = !left ? 'sold out' : left - inBag <= 0 ? 'all left are in your bag' : 'add to bag';
  };
  add.addEventListener('click', () => {
    const b = bag.get(); b.push({ photo: name, size: pick.size, frame: pick.frame, extras: pick.extras.slice() }); bag.set(b);
    say.innerHTML = ''; say.append('in your bag. '); const a = document.createElement('a'); a.href = 'bag.html'; a.className = 'go'; a.textContent = 'check out'; say.append(a);
    draw();
  });
  draw();
})();

// ---- bag.html: the bag, then checkout -----------------------------------------------------------------------------
const bagEl = $('bag');
if (bagEl) (async () => {
  const [p, t, ok] = await Promise.all([prices(), taken(), printable()]);
  // drop anything no longer on sale, and anything over what is left of its edition
  const fix = () => {
    const seen = {};
    const b = bag.get().filter(it => ok.includes(it.photo) && p.sizes.some(s => s.id === it.size) && p.frames.some(f => f.id === it.frame) && (it.extras || []).every(id => (p.extras || []).some(e => e.id === id))
      && (seen[it.photo] = (seen[it.photo] || 0) + 1) <= leftOf(p, t, it.photo));
    bag.set(b); return b;
  };
  const list = $('b-list'), form = $('checkout'), status = $('b-status'), send = $('b-send');
  const draw = () => {
    const b = fix();
    list.innerHTML = '';
    b.forEach((it, i) => {
      const li = document.createElement('li');
      const a = document.createElement('a'); a.href = 'print.html?p=' + encodeURIComponent(it.photo); a.className = 'nm'; a.textContent = describe(it.photo);
      const d = document.createElement('span'); d.className = 'sub'; d.textContent = spec(p, it);
      const left = leftOf(p, t, it.photo);
      const o = document.createElement('span'); o.className = 'sub left'; o.textContent = 'originals available ' + left + ' of ' + maxOf(p);
      const c = document.createElement('span'); c.className = 'pr'; c.textContent = money(lineCents(p, it));
      const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = 'remove'; x.setAttribute('aria-label', 'remove ' + describe(it.photo));
      x.addEventListener('click', () => { const nb = bag.get(); nb.splice(i, 1); bag.set(nb); draw(); });
      li.append(a, c, d, x, o); list.append(li);
    });
    $('b-empty').hidden = !!b.length;
    const lines = b.map(it => lineCents(p, it));
    const sub = lines.some(c => c == null) ? null : lines.reduce((s, c) => s + c, 0);
    const ship = b.length ? p.shipping_cents : 0;
    rows($('b-sum'), [['prints', String(b.length)], ['subtotal', b.length ? money(sub) : '—'], ['shipping', b.length ? money(ship) : '—'],
      ['total', b.length ? money(sub == null || ship == null ? null : sub + ship) : '—']]);
    const priced = b.length && sub != null && ship != null && !p.estimate;
    send.textContent = priced ? 'pay' : 'send order';
    $('b-how').textContent = !b.length ? '' : priced ? 'you pay by card on the next page (stripe). apple pay and google pay work too.'
      : p.estimate && sub != null ? 'prices are estimates. send the order, she holds your editions and writes with the final price and a payment link.'
      : 'prices are being set. send the order and she holds your editions and writes with the price and a payment link.';
    form.classList.toggle('off', !b.length);
    send.disabled = !b.length;
  };
  draw();

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const b = bag.get(), f = form.elements;
    const ship = { street: f.street.value.trim(), city: f.city.value.trim(), state: f.state.value.trim(), zip: f.zip.value.trim(), country: f.country.value };
    const order = { items: b, name: f.name.value.trim(), email: f.email.value.trim(), ship, website: f.website.value,
      address: [ship.street, ship.city, [ship.state, ship.zip].filter(Boolean).join(' ')].filter(Boolean).join(', '), country: f.country.selectedOptions[0].textContent };
    if (!b.length) return;
    if (!order.name) { status.textContent = 'a name for the parcel.'; return f.name.focus(); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(order.email)) { status.textContent = 'an email, for the receipt.'; return f.email.focus(); }
    if (ship.street.length < 4) { status.textContent = 'where it goes: street and number.'; return f.street.focus(); }
    if (!ship.city) { status.textContent = 'and the city.'; return f.city.focus(); }
    if (!ship.zip && ship.country !== '') { status.textContent = 'and the zip.'; return f.zip.focus(); }
    send.disabled = true; status.textContent = 'sending…';
    const keep = (ref, out) => {
      try { sessionStorage.setItem('ct-order', JSON.stringify({ ref, name: order.name, address: order.address, country: order.country,
        items: (out && out.items) || b.map(it => Object.assign({ cents: lineCents(p, it) }, it)), total_cents: out ? out.total_cents : null, by: out ? 'site' : 'email' })); } catch (er) {}
    };
    try {
      const r = await fetch(PRINT_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(order) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) { if (r.status >= 500 || r.status === 404) throw new Error(); status.textContent = out.error || 'it did not send.'; send.disabled = false; takenP = null; return; }
      keep(out.ref, out); bag.set([]);
      location.href = out.url || 'order.html?ref=' + encodeURIComponent(out.ref);
    } catch (er) {
      // the function is not live: the order goes by email instead, from the visitor's own email app
      const ref = 'pr-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), x => '23456789abcdefghjkmnpqrstuvwxyz'[x % 31]).join('');
      const body = ['ref: ' + ref, ''].concat(b.map(it => describe(it.photo) + ' (' + it.photo + ') · ' + spec(p, it) + ' · ' + money(lineCents(p, it))),
        ['', 'name: ' + order.name, 'email: ' + order.email, 'ship to: ' + order.address + ', ' + order.country]).join('\n');
      keep(ref, null); bag.set([]);
      location.href = 'mailto:' + PRINT_EMAIL + '?subject=' + encodeURIComponent('prints order ' + ref) + '&body=' + encodeURIComponent(body);
      setTimeout(() => { location.href = 'order.html?ref=' + ref; }, 600);
    }
  });
})();

// ---- order.html?ref=<ref>: the confirmation ------------------------------------------------------------------------
const orderEl = $('order');
if (orderEl) (async () => {
  const ref = (new URLSearchParams(location.search).get('ref') || '').toLowerCase();
  const p = await prices();
  let o = null; try { o = JSON.parse(sessionStorage.getItem('ct-order') || 'null'); } catch (e) {}
  if (!o || o.ref !== ref) o = { ref, items: [] };
  if (!/^pr-[a-z0-9]{5}$/.test(ref)) { $('o-head').textContent = 'no order here.'; $('o-what').innerHTML = '<a class="go" href="prints.html">see the prints</a>'; return; }
  // the order as the crm has it: paid or not, and the edition number each print got
  let live = null;
  if (o.by !== 'email') try { const r = await fetch(PRINT_URL + '?ref=' + encodeURIComponent(ref)); if (r.ok) live = await r.json(); } catch (e) {}
  const items = live && live.items ? live.items : o.items;
  const st = live ? live.status : '';
  const paid = ['paid', 'at lab', 'printed', 'shipped', 'delivered'].includes(st);
  const HEAD = { 'paid': 'paid. she has it.', 'at lab': 'at the lab. coming off the negative.', 'printed': 'printed and signed.', 'shipped': 'on its way.', 'delivered': 'delivered.' };
  $('o-head').textContent = HEAD[st] || (o.by === 'email' ? 'sent from your email app.' : 'ordered. she has it.');
  const ul = $('o-items'); ul.innerHTML = '';
  items.forEach(it => {
    const li = document.createElement('li');
    const a = document.createElement('span'); a.className = 'nm'; a.textContent = describe(it.photo);
    const e = document.createElement('span'); e.className = 'pr'; e.textContent = it.edition ? it.edition + ' of ' + maxOf(p) : '— of ' + maxOf(p);
    const d = document.createElement('span'); d.className = 'sub'; d.textContent = spec(p, it);
    li.append(a, e, d); ul.append(li);
  });
  const total = live ? live.total_cents : o.total_cents;
  rows($('o-sum'), [['to', o.name || '—'], ['ship to', o.address ? o.address + (o.country ? ', ' + o.country : '') : '—'], ['total', total != null ? money(total) : 'she will write with the price'],
    ['paid', paid ? 'yes' : 'not yet']]);
  // once shipped: the carrier and a tracking link (aftership's page when it is set up, else the carrier's)
  if (live && live.tracking_url) {
    const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'), a = document.createElement('a');
    dt.textContent = 'track'; a.href = live.tracking_url; a.target = '_blank'; a.rel = 'noopener'; a.className = 'go';
    a.textContent = [live.carrier, live.tracking_no].filter(Boolean).join(' ') || 'track it'; dd.append(a); d.append(dt, dd); $('o-sum').append(d);
  }
  $('o-ref').textContent = ref;
  $('o-next').textContent = st === 'shipped' ? 'signed, certificate on the back, on its way.' : st === 'delivered' ? 'keep the certificate with the print.' : paid ? 'she prints it, signs it, and the certificate goes on the back. she writes when it ships.'
    : o.by === 'email' ? 'if your email app did not open, write to ' + PRINT_EMAIL + ' with the ref.'
    : 'your editions are held. she writes with the price and a payment link.';
})();
