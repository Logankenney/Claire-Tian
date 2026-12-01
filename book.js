// book (book.html): a rolling wheel of services in one frame, the form for the chosen one in the frame beside it.
// "send" posts the booking to the "book" function (supabase/functions/book): it saves it to the crm and emails claire.
// then the visitor goes on to pay.html to pay the booking fee. claire's own inbox is a secret on the server, never here.
const BOOK_EMAIL = "hello@claire-tian.com";                                     // shown only if sending fails
const BOOK_URL = "https://sunvqcispixmiapylcuo.supabase.co/functions/v1/book";
// google maps browser key for the address search (maps javascript api + places api (new)), limited in google cloud
// to www.claire-tian.com/*. a browser key is public by design. empty: the search uses openstreetmap (photon) instead.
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

  // pick a date: a month calendar. past days, today and holidays can't be picked.
  // holidays: us federal holidays (on the day and the day off when one falls on a weekend), plus christmas eve,
  // new year's eve, easter sunday and the day after thanksgiving. keep in step with supabase/functions/book/index.ts.
  const grid = document.getElementById('cal-grid'), monthEl = document.getElementById('cal-month'), picked = document.getElementById('cal-picked');
  const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  const DAYS = ['m','t','w','t','f','s','s'];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let view = new Date(today.getFullYear(), today.getMonth(), 1), when = null;
  const say = d => ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'][d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  const key = d => d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  const nth = (y, m, wd, n) => { const d = new Date(y, m, 1); d.setDate(1 + (wd - d.getDay() + 7) % 7 + (n - 1) * 7); return d; };   // n-th weekday of a month
  const lastWd = (y, m, wd) => { const d = new Date(y, m + 1, 0); d.setDate(d.getDate() - (d.getDay() - wd + 7) % 7); return d; };
  const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); };
  const holidayCache = {};
  const holidays = y => {
    if (holidayCache[y]) return holidayCache[y];
    const h = {}, add = (d, name) => { h[key(d)] = h[key(d)] || name; };
    const fixed = (m, day, name) => {                                              // the day, and the weekday off when it falls on a weekend
      const d = new Date(y, m, day); add(d, name);
      if (d.getDay() === 6) add(new Date(y, m, day - 1), name + ' (observed)');
      if (d.getDay() === 0) add(new Date(y, m, day + 1), name + ' (observed)');
    };
    fixed(0, 1, "new year's day"); fixed(5, 19, 'juneteenth'); fixed(6, 4, 'independence day'); fixed(10, 11, 'veterans day'); fixed(11, 25, 'christmas');
    add(new Date(y, 11, 24), 'christmas eve'); add(new Date(y, 11, 31), "new year's eve");
    if (new Date(y + 1, 0, 1).getDay() === 6) add(new Date(y, 11, 31), "new year's day (observed)");
    add(nth(y, 0, 1, 3), 'martin luther king jr. day'); add(nth(y, 1, 1, 3), "presidents' day"); add(lastWd(y, 4, 1), 'memorial day');
    add(nth(y, 8, 1, 1), 'labor day'); add(nth(y, 9, 1, 2), 'columbus day');
    const tg = nth(y, 10, 4, 4); add(tg, 'thanksgiving'); add(new Date(y, 10, tg.getDate() + 1), 'day after thanksgiving');
    add(easter(y), 'easter');
    return (holidayCache[y] = h);
  };
  const holiday = d => holidays(d.getFullYear())[key(d)];
  const draw = () => {
    monthEl.textContent = MONTHS[view.getMonth()] + ' ' + view.getFullYear();
    document.getElementById('cal-prev').disabled = view <= new Date(today.getFullYear(), today.getMonth(), 1);
    grid.innerHTML = '';
    DAYS.forEach(d => { const h = document.createElement('span'); h.className = 'cal-h'; h.textContent = d; h.setAttribute('aria-hidden', 'true'); grid.append(h); });
    const lead = (view.getDay() + 6) % 7, last = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    for (let i = 0; i < lead; i++) grid.append(document.createElement('span'));
    for (let n = 1; n <= last; n++) {
      const d = new Date(view.getFullYear(), view.getMonth(), n), b = document.createElement('button'), hol = holiday(d);
      b.type = 'button'; b.textContent = n; b.setAttribute('aria-label', say(d) + (hol ? ', ' + hol + ', closed' : ''));
      if (d <= today) b.disabled = true;
      if (hol) { b.disabled = true; b.classList.add('hol'); b.title = hol; }
      if (when && +d === +when) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); }
      b.addEventListener('click', () => { when = d; picked.textContent = say(d); document.getElementById('book-status').textContent = ''; draw(); grid.querySelector('.on')?.focus(); });
      grid.append(b);
    }
  };
  document.getElementById('cal-prev').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); draw(); });
  document.getElementById('cal-next').addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); draw(); });
  draw();

  // "pick a date" turns the frame over to the details (calendar, address, email) in the same place; back turns it back
  const services = document.getElementById('services'), details = document.getElementById('details');
  const opener = document.getElementById('open-details'), back = document.getElementById('back');
  opener.addEventListener('click', () => {
    services.hidden = true; details.hidden = false; opener.setAttribute('aria-expanded', 'true');
    const first = grid.querySelector('.on') || grid.querySelector('button:not(:disabled)'); if (first) first.focus({ preventScroll: true });
  });
  back.addEventListener('click', () => {
    details.hidden = true; services.hidden = false; opener.setAttribute('aria-expanded', 'false'); opener.focus({ preventScroll: true });
  });

  // where: an exact, checked address. the visitor types, picks one of the suggested addresses, and that pick is what is
  // sent (with its map point). google places once MAPS_KEY is set; until then openstreetmap (photon, no key needed).
  // our own list under the line, so it looks like the rest of the page.
  const where = document.getElementById('where'), wl = document.getElementById('where-list'), by = document.getElementById('where-by');
  let place = null, hits = [], hi = -1, timer = 0, seq = 0, down = false;   // down: the search service failed; typed text is taken as is
  const closeList = () => { wl.hidden = true; wl.innerHTML = ''; hits = []; hi = -1; where.setAttribute('aria-expanded', 'false'); where.removeAttribute('aria-activedescendant'); };

  // google: suggestions from places api (new); the pick is looked up for its full address and map point
  let gplaces = null, token = null;
  const google_ = {
    ready: () => {
      if (gplaces) return Promise.resolve(gplaces);
      return new Promise((ok, no) => {
        window.ctMaps = () => google.maps.importLibrary('places').then(lib => { gplaces = lib; ok(lib); }, no);
        const sc = document.createElement('script');
        sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(MAPS_KEY) + '&loading=async&callback=ctMaps';
        sc.async = true; sc.onerror = no; document.head.append(sc);
      });
    },
    find: async q => {
      const lib = await google_.ready();
      token = token || new lib.AutocompleteSessionToken();
      const r = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: token, includedRegionCodes: ['us'] });
      return r.suggestions.filter(x => x.placePrediction).slice(0, 4).map(x => ({ text: x.placePrediction.text.toString(), pred: x.placePrediction }));
    },
    pick: async h => {
      const pl = h.pred.toPlace(); await pl.fetchFields({ fields: ['formattedAddress', 'location'] }); token = null;
      return { place: pl.formattedAddress, place_id: pl.id, lat: pl.location.lat(), lng: pl.location.lng() };
    },
    credit: 'powered by google',
  };
  // openstreetmap: photon (photon.komoot.io), free and keyless, us addresses only
  const osm = {
    ready: () => Promise.resolve(),
    find: async q => {
      const r = await fetch('https://photon.komoot.io/api/?limit=6&lang=en&bbox=-171,18,-66,72&q=' + encodeURIComponent(q));
      if (!r.ok) throw new Error('address search ' + r.status);
      const seen = new Set();
      return (await r.json()).features.filter(f => (f.properties.countrycode || '').toUpperCase() === 'US').map(f => {
        const p = f.properties, line = [p.housenumber && p.street ? p.housenumber + ' ' + p.street : (p.street || ''), p.name && p.name !== p.street ? p.name : '']
          .filter(Boolean);
        const text = [line.reverse().join(', '), p.city || p.district || p.county, [p.state, p.postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
        return { text, place: text + ', usa', place_id: 'osm:' + (p.osm_type || '') + (p.osm_id || ''), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
      }).filter(h => h.text && !seen.has(h.text) && seen.add(h.text)).slice(0, 4);
    },
    pick: async h => ({ place: h.place, place_id: h.place_id, lat: h.lat, lng: h.lng }),
    credit: '© openstreetmap',
  };
  const maps = MAPS_KEY ? google_ : osm;
  by.textContent = maps.credit;

  const choose = async k => {
    const h = hits[k]; if (!h) return;
    closeList(); where.value = h.text.toLowerCase();
    try { place = await maps.pick(h); where.value = place.place.toLowerCase(); }
    catch (e) { place = null; }
    by.textContent = place ? 'checked' : maps.credit;
    if (place) document.getElementById('book-status').textContent = '';
  };
  const suggest = async () => {
    const q = where.value.trim(), n = ++seq;
    if (q.length < 4) return closeList();
    try {
      const found = await maps.find(q);
      if (n !== seq) return;                                   // a newer search has started
      hits = found; hi = -1; wl.innerHTML = '';
      hits.forEach((h, k) => {
        const li = document.createElement('li'); li.id = 'where-' + k; li.setAttribute('role', 'option'); li.textContent = h.text;
        li.addEventListener('mousedown', e => { e.preventDefault(); choose(k); });
        wl.append(li);
      });
      if (!hits.length) wl.innerHTML = '<li class="none" aria-disabled="true">no address like that. try the street and number.</li>';
      wl.hidden = false; where.setAttribute('aria-expanded', 'true');
    } catch (e) { if (n === seq) { down = true; by.textContent = ''; } closeList(); }
  };
  where.addEventListener('input', () => { place = null; by.textContent = maps.credit; clearTimeout(timer); timer = setTimeout(suggest, 300); });
  where.addEventListener('keydown', e => {
    if (wl.hidden || !hits.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      [...wl.children].forEach((li, k) => li.classList.toggle('on', k === hi)); where.setAttribute('aria-activedescendant', 'where-' + hi);
    }
    if (e.key === 'Enter') { e.preventDefault(); choose(hi >= 0 ? hi : 0); }
    if (e.key === 'Escape') closeList();
  });
  where.addEventListener('blur', () => setTimeout(closeList, 120));

  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const form = document.getElementById('book');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const status = document.getElementById('book-status'), send = document.getElementById('book-send');
    const f = form.elements, email = f.you.value.trim();
    if (!when) { status.textContent = 'pick a date first.'; return; }
    if (!place && down && where.value.trim().length > 3) place = { place: where.value.trim() };
    if (!place) { status.textContent = where.value.trim() ? 'pick your address from the list, so it is exact.' : 'where. type an address and pick it from the list.'; where.focus(); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { status.textContent = 'an email, so she can say no.'; f.you.focus(); return; }
    const s = SERVICES[at];
    const booking = Object.assign({ service: s.name, day: iso(when), email, place: place.place, website: f.website.value }, place || {});
    send.disabled = true; status.textContent = 'sending...';
    try {
      const r = await fetch(BOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(booking) });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error || 'it did not send.');
      // the payment page reads the booking from here; nothing personal goes in the address bar but the ref
      try { sessionStorage.setItem('ct-booking', JSON.stringify(Object.assign({ ref: out.ref, fee_cents: out.fee_cents, price: (s.log.find(([k]) => k === 'fee') || [, ''])[1], when: say(when) }, booking))); } catch (er) {}
      location.href = 'pay.html?ref=' + encodeURIComponent(out.ref);
    } catch (er) {
      send.disabled = false;
      status.textContent = (er.message && er.message !== 'Failed to fetch' ? er.message : 'it did not send.') + ' or write to ' + BOOK_EMAIL + '.';
    }
  });
}
