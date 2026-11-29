// book (book.html): a rolling wheel of services in one frame, the form for the chosen one in the frame beside it.
// The site has no server, so "send" opens the visitor's own email app with the booking filled in.
// (Later this can write to the crm instead; see crm/schema.sql.)
const BOOK_EMAIL = "hello@claire-tian.com";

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

  const form = document.getElementById('book');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const status = document.getElementById('book-status');
    const f = form.elements, email = f.you.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { status.textContent = 'an email, so she can say no.'; f.you.focus(); return; }
    const s = SERVICES[at];
    const body = ['what: ' + s.name, 'when: ' + (when ? say(when) : 'whenever'), 'where: ' + (f.where.value.trim() || '?'), 'email: ' + email].join('\n');
    location.href = 'mailto:' + BOOK_EMAIL + '?subject=' + encodeURIComponent('book: ' + s.name) + '&body=' + encodeURIComponent(body);
    status.textContent = 'your email app should open. if it does not, write to ' + BOOK_EMAIL + '.';
  });
}
