// book (book.html): a rolling wheel of services in one frame, the form for the chosen one in the frame beside it.
// "send" posts the booking to the "book" function (supabase/functions/book): it saves it to the crm and emails claire.
// then the visitor goes on to pay.html to pay the booking fee. claire's own inbox is a secret on the server, never here.
const BOOK_EMAIL = "hello@claire-tian.com";                                     // shown only if sending fails
const BOOK_URL = "https://sunvqcispixmiapylcuo.supabase.co/functions/v1/book";
// google maps browser key for the address search (maps javascript api + places api (new)), limited in google cloud
// to www.claire-tian.com/*. a browser key is public by design. empty: "where" is a plain text line.
const MAPS_KEY = "";

// the services and what each includes. prices are the business plan's (legal pack rev b, schedules s1 to s4)
const SERVICES = [
  { name: 'photo walk', tag: 'entry', log: [['time', '90 min'], ['film', '1 roll, yours'], ['people', 'small group'], ['fee', '45 each']] },
  { name: 'mini',       tag: 'entry', log: [['time', '20 min'], ['film', '1 roll'], ['scans', '10–12'], ['fee', '150']] },
  { name: 'short',      log: [['time', '1 hour'], ['film', '2 rolls'], ['scans', '25–35'], ['fee', '350']] },
  { name: 'full',       log: [['time', '2.5 hours'], ['film', '4 rolls'], ['scans', '50–70'], ['fee', '550']] },
  { name: 'a day',      log: [['time', '6 hours'], ['film', '8 rolls'], ['what', 'an ordinary day'], ['fee', '1,200']] },
  { name: 'city hall',  log: [['time', '2 hours'], ['film', '4 rolls'], ['fee', '950']] },
  { name: 'wedding',    log: [['time', '6–8 hours'], ['film', '15–20 rolls'], ['fee', 'from 3,500']] },
  { name: 'brand',      log: [['time', 'half / full day'], ['fee', 'from 800 + licence']] },
  { name: 'something else', log: [['what', 'tell her'], ['fee', '?']] },
];

const wheel = document.getElementById('wheel');
if (wheel) {
  const num = document.getElementById('num'), log = document.getElementById('log');
  const chosen = document.getElementById('chosen');
  const items = SERVICES.map((s, i) => {
    const li = document.createElement('li');
    li.textContent = s.name; li.id = 'svc-' + i; li.setAttribute('role', 'option');
    li.addEventListener('click', () => go(i));
    wheel.append(li); return li;
  });
  let at = -1;
  const row = () => items[0].offsetHeight;
  const go = (i, smooth = true) => wheel.scrollTo({ top: i * row(), behavior: smooth ? 'smooth' : 'auto' });
  const pad = n => String(n).padStart(2, '0');
  const pick = i => {
    if (i === at) return; at = i;
    const s = SERVICES[i];
    items.forEach((li, k) => li.setAttribute('aria-selected', k === i));
    wheel.setAttribute('aria-activedescendant', 'svc-' + i);
    num.textContent = pad(i + 1) + ' / ' + pad(SERVICES.length) + (s.tag ? ' / ' + s.tag : '');
    log.innerHTML = '';
    s.log.forEach(([k, v]) => {
      const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = k; dd.textContent = v; d.append(dt, dd); log.append(d);
    });
    chosen.textContent = s.name;
  };
  // the drum: every name tilts away from the middle and fades, like a dial
  const turn = () => {
    const mid = wheel.scrollTop / row();
    items.forEach((li, k) => {
      const d = k - mid, a = Math.max(-80, Math.min(80, d * 22));
      li.style.transform = 'rotateX(' + (-a) + 'deg)';
      li.style.opacity = Math.max(0.12, 1 - Math.abs(d) * 0.3);
    });
    pick(Math.max(0, Math.min(SERVICES.length - 1, Math.round(mid))));
  };
  wheel.addEventListener('scroll', () => requestAnimationFrame(turn), { passive: true });
  wheel.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); go(Math.min(SERVICES.length - 1, at + 1)); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); go(Math.max(0, at - 1)); }
  });
  // a link can name a service: book.html#full
  const want = SERVICES.findIndex(s => s.name.replace(/ /g, '-') === decodeURIComponent(location.hash.slice(1)));
  requestAnimationFrame(() => { go(want >= 0 ? want : 3, false); turn(); });

  // when: a small month calendar. past days and today can't be picked; "whenever" clears the date.
  const grid = document.getElementById('cal-grid'), monthEl = document.getElementById('cal-month');
  const picked = document.getElementById('cal-picked'), any = document.getElementById('cal-any');
  const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  const DAYS = ['m','t','w','t','f','s','s'];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let view = new Date(today.getFullYear(), today.getMonth(), 1), when = null, whenever = false;
  const say = d => ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  const draw = () => {
    monthEl.textContent = MONTHS[view.getMonth()] + ' ' + view.getFullYear();
    document.getElementById('cal-prev').disabled = view <= new Date(today.getFullYear(), today.getMonth(), 1);
    grid.innerHTML = '';
    DAYS.forEach(d => { const h = document.createElement('span'); h.className = 'cal-h'; h.textContent = d; h.setAttribute('aria-hidden', 'true'); grid.append(h); });
    const lead = (view.getDay() + 6) % 7, last = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    for (let i = 0; i < lead; i++) grid.append(document.createElement('span'));
    for (let n = 1; n <= last; n++) {
      const d = new Date(view.getFullYear(), view.getMonth(), n), b = document.createElement('button');
      b.type = 'button'; b.textContent = n; b.setAttribute('aria-label', say(d));
      if (d <= today) b.disabled = true;
      if (when && +d === +when) { b.className = 'on'; b.setAttribute('aria-pressed', 'true'); }
      b.addEventListener('click', () => { when = d; whenever = false; any.setAttribute('aria-pressed', 'false'); picked.textContent = say(d); draw(); });
      grid.append(b);
    }
  };
  document.getElementById('cal-prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); draw(); });
  document.getElementById('cal-next').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); draw(); });
  any.addEventListener('click', () => { whenever = !whenever; when = whenever ? null : when; any.setAttribute('aria-pressed', whenever); picked.textContent = whenever ? 'whenever' : 'no date yet'; draw(); });
  draw();

  // where: google places address search, our own list under the line (no google box), so it looks like the rest
  const where = document.getElementById('where'), wl = document.getElementById('where-list');
  let place = null, token = null, hits = [], hi = -1, timer = 0;
  const closeList = () => { wl.hidden = true; wl.innerHTML = ''; hits = []; hi = -1; where.setAttribute('aria-expanded', 'false'); };
  const choose = async k => {
    const p = hits[k] && hits[k].placePrediction; if (!p) return;
    closeList(); where.value = p.text.toString();
    try {
      const pl = p.toPlace(); await pl.fetchFields({ fields: ['formattedAddress', 'location'] });
      place = { place: pl.formattedAddress, place_id: pl.id, lat: pl.location.lat(), lng: pl.location.lng() };
      where.value = pl.formattedAddress.toLowerCase();
    } catch (e) { place = null; }
    token = null;
  };
  const suggest = async () => {
    const q = where.value.trim(); place = null;
    if (q.length < 3 || !window.google || !google.maps.places) return closeList();
    token = token || new google.maps.places.AutocompleteSessionToken();
    try {
      const r = await google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: token, includedRegionCodes: ['us'] });
      if (where.value.trim() !== q) return;
      hits = r.suggestions.filter(x => x.placePrediction).slice(0, 4); hi = -1;
      wl.innerHTML = '';
      hits.forEach((x, k) => {
        const li = document.createElement('li'); li.id = 'where-' + k; li.setAttribute('role', 'option');
        li.textContent = x.placePrediction.text.toString();
        li.addEventListener('mousedown', e => { e.preventDefault(); choose(k); });
        wl.append(li);
      });
      wl.hidden = !hits.length; where.setAttribute('aria-expanded', hits.length ? 'true' : 'false');
    } catch (e) { closeList(); }
  };
  if (MAPS_KEY) {
    window.ctMaps = () => { document.getElementById('where-by').hidden = false; };
    const sc = document.createElement('script');
    sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(MAPS_KEY) + '&libraries=places&loading=async&callback=ctMaps';
    sc.async = true; document.head.append(sc);
    where.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(suggest, 180); });
    where.addEventListener('keydown', e => {
      if (wl.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
        [...wl.children].forEach((li, k) => li.classList.toggle('on', k === hi)); where.setAttribute('aria-activedescendant', 'where-' + hi);
      }
      if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); choose(hi); }
      if (e.key === 'Escape') closeList();
    });
    where.addEventListener('blur', () => setTimeout(closeList, 120));
  } else where.placeholder = 'an address, or nyc, roughly';

  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const form = document.getElementById('book');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const status = document.getElementById('book-status'), send = document.getElementById('book-send');
    const f = form.elements, email = f.you.value.trim();
    if (!when && !whenever) { status.textContent = 'pick a day, or whenever.'; return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { status.textContent = 'an email, so she can say no.'; f.you.focus(); return; }
    const s = SERVICES[at];
    const booking = Object.assign({ service: s.name, day: when ? iso(when) : '', email, place: f.where.value.trim(), website: f.website.value }, place || {});
    send.disabled = true; status.textContent = 'sending...';
    try {
      const r = await fetch(BOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(booking) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error || 'it did not send.');
      // the payment page reads the booking from here; nothing personal goes in the address bar but the ref
      try { sessionStorage.setItem('ct-booking', JSON.stringify(Object.assign({ ref: out.ref, fee_cents: out.fee_cents, price: (s.log.find(([k]) => k === 'fee') || [, ''])[1], when: when ? say(when) : 'whenever' }, booking))); } catch (er) {}
      location.href = 'pay.html?ref=' + encodeURIComponent(out.ref);
    } catch (er) {
      send.disabled = false;
      status.textContent = (er.message && er.message !== 'Failed to fetch' ? er.message : 'it did not send.') + ' or write to ' + BOOK_EMAIL + '.';
    }
  });
}
