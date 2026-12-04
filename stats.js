// visitor log. counts visits so claire can see what people look at. browser storage and the one cookie:
// docs/cookies-register.json. see legal.html.
// visit any page with ?notrack to stop counting this browser (for logan and claire), ?track to start again.
// the visitor cookie (Logan 2026-12-03, "Add the visitor cookie"): a random number in "ct-visitor", set only after the
// visitor presses "allow this time" (a session cookie, gone when the browser closes) or "always allow" (kept 390 days) on
// the cookie note. choosing neither sets none. the choice is kept as "ct-consent" (sessionStorage for this time,
// localStorage for always or removed) and can be changed from any element with data-cookie-choice ("cookie" at the foot
// of every page, and the privacy and legal pages), which also offers "remove the cookie" while one is set.
// browsers that send global privacy control, or that opened ?notrack, are not counted and never see the note.
// when the visitor has joined and is signed in (auth.js), each counted page view is also added to their account
// (link_visit, crm/schema.sql), so the crm shows what members look at. signed-out visitors are not linked to anyone.
(() => {
  const END = 'https://sunvqcispixmiapylcuo.supabase.co/functions/v1/hit';
  const q = new URLSearchParams(location.search);
  let off = false;
  try {
    if (q.has('notrack')) localStorage.setItem('ct-notrack', '1');
    if (q.has('track')) localStorage.removeItem('ct-notrack');
    if (localStorage.getItem('ct-notrack')) off = true;
  } catch (e) {}
  if (navigator.globalPrivacyControl) off = true;   // browsers that send a "do not sell or share" signal are not counted

  // the visitor cookie: a random number, nothing about the visitor, kept until the browser closes or 390 days
  const CHOICE = 'ct-consent';
  const readCookie = () => (document.cookie.match(/(?:^|;\s*)ct-visitor=([0-9a-f]{20})/) || [])[1] || '';
  // "always allow" keeps it 390 days; "allow this time" makes it a session cookie, gone when the browser closes
  const setCookie = (id, keep) => { document.cookie = 'ct-visitor=' + id + (keep ? '; Max-Age=33696000' : '') + '; Path=/; SameSite=Lax; Secure'; };
  const dropCookie = () => { document.cookie = 'ct-visitor=; Max-Age=0; Path=/; SameSite=Lax; Secure'; };
  // "yes" (always allow) and "no" (cookie removed) live in localStorage; "once" (allow this time) in sessionStorage,
  // so the note asks again on the next visit
  // (a session cookie already set in another tab counts as "once" too, so a new tab doesn't ask again)
  const choice = () => { try { return localStorage.getItem(CHOICE) || sessionStorage.getItem(CHOICE) || (readCookie() ? 'once' : ''); } catch (e) { return 'no'; } };
  const keepChoice = pick => { try {
    if (pick === 'once') { sessionStorage.setItem(CHOICE, 'once'); localStorage.removeItem(CHOICE); }
    else { localStorage.setItem(CHOICE, pick); sessionStorage.removeItem(CHOICE); }
  } catch (e) {} };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');
  let vid = '', vnew = '';
  const useCookie = keep => {
    vid = readCookie();
    if (vid) { vnew = '0'; if (keep) setCookie(vid, true); return; }    // this time -> always: same number, now kept
    vid = newId(); vnew = '1'; setCookie(vid, keep);
    if (readCookie() !== vid) { vid = ''; vnew = ''; }      // the browser refused it
  };

  // the note that asks. Logan 2026-12-04: "Allow cookies is the only text to be presented, instead of more show
  // "terms" show options only for "allow this time" or "always allow"". so the note is the two words and two equal
  // choices under a perforation, nothing else. a visitor who chooses neither gets no cookie and is asked on the next
  // page. "cookie" at the foot of every page (and the privacy and legal pages) opens it again; when a cookie is set
  // it also offers "remove the cookie", so the legal page's promise that it can be refused at any time stays true.
  // it is the first thing in the page, so the keyboard reaches it first; the choice made is read out by screen readers
  // from a hidden status line. styled in styles.css (.cookie-note).
  let note = null, said = null;
  const say = text => {
    if (!said) { said = document.createElement('p'); said.className = 'sr-only'; said.setAttribute('role', 'status'); document.body.prepend(said); }
    said.textContent = ''; setTimeout(() => { said.textContent = text; }, 50);
  };
  const closeNote = () => {
    if (!note) return;
    const had = note.contains(document.activeElement);
    note.remove(); note = null;
    if (had) { const f = document.querySelector('.foot [data-cookie-choice]'); if (f) f.focus(); }
  };
  const ask = (onPick, again) => {
    if (note) note.remove();
    if (!said) say('');
    note = document.createElement('section');
    note.className = 'cookie-note';
    note.setAttribute('aria-labelledby', 'cookie-note-h');
    note.setAttribute('data-nosnippet', '');
    note.innerHTML = off
      ? '<h2 id="cookie-note-h">cookies are off</h2><p>counting is off in this browser, so no cookie is set.</p>' +
        '<p class="pick one"><button type="button" data-pick="ok">ok</button></p>'
      : '<h2 id="cookie-note-h">allow cookies</h2>' +
        '<p class="pick"><button type="button" data-pick="once">allow this time</button><button type="button" data-pick="yes">always allow</button></p>' +
        (again && readCookie() ? '<p class="pick one"><button type="button" data-pick="no">remove the cookie</button></p>' : '');
    note.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button[data-pick]');
      if (!b) return;
      const pick = b.dataset.pick;
      closeNote();
      if (pick === 'ok') return;
      keepChoice(pick);
      onPick(pick);
      say(pick === 'once' ? 'cookies allowed this time.' : pick === 'yes' ? 'cookies always allowed.' : 'cookie removed.');
    });
    document.body.prepend(note);
  };
  let picked = () => {}, opened = () => {};
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-cookie-choice]');
    if (!t) return;
    e.preventDefault();
    ask(p => picked(p), true);
    opened(t.closest('.foot') ? 'footer' : 'privacy page');
    const first = note && note.querySelector('.pick button');
    if (first) first.focus();
  });

  if (off) return;
  if (!/claire-tian\.com$/.test(location.hostname)) return;
  if (choice() === 'yes' || choice() === 'once') {   // allowed before: use the cookie; if it is gone (expired, closed or cleared), ask again
    vid = readCookie(); vnew = vid ? '0' : '';
    if (!vid) try { localStorage.removeItem(CHOICE); sessionStorage.removeItem(CHOICE); } catch (e) {}
  } else if (choice() === 'no') dropCookie();

  const file = location.pathname.split('/').pop() || 'index.html';
  const page = document.title.startsWith('nothing') ? '404'
    : ({ 'index.html': 'home', 'recent.html': 'photo dump', 'contact.html': 'contact', 'photo.html': 'photo', 'privacy.html': 'privacy', 'legal.html': 'legal' }[file] || file);
  let ref = '';
  try { const r = new URL(document.referrer); if (r.hostname !== location.hostname) ref = r.hostname; } catch (e) {}
  const base = {
    page, path: page === 'photo' ? 'photo:' + (q.get('p') || '') : location.pathname,
    ref, us: q.get('utm_source') || '', um: q.get('utm_medium') || '', uc: q.get('utm_campaign') || '',
    sw: screen.width, sh: screen.height, lang: navigator.language || '',
    tz: (Intl.DateTimeFormat().resolvedOptions().timeZone) || '',
    sid: Math.random().toString(36).slice(2, 12)
  };
  const send = extra => {
    const body = JSON.stringify(Object.assign({}, base, vid ? { vid, vnew } : {}, extra));
    if (!(navigator.sendBeacon && navigator.sendBeacon(END, body))) fetch(END, { method: 'POST', body, keepalive: true, mode: 'no-cors' }).catch(() => {});
  };

  const t0 = Date.now();
  const view = () => {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    send({ kind: 'view', load: nav ? Math.round(nav.loadEventEnd || nav.domContentLoadedEventEnd) : '' });
  };
  if (document.readyState === 'complete') setTimeout(view, 0); else addEventListener('load', () => setTimeout(view, 0));
  opened = where => send({ kind: 'event', event: 'cookie_open', label: where });
  picked = pick => {
    if (pick === 'yes' || pick === 'once') { useCookie(pick === 'yes'); if (vid) send({ kind: 'event', event: 'cookie_allow', label: pick === 'yes' ? 'always' : 'this time' }); }
    else { dropCookie(); vid = ''; vnew = ''; send({ kind: 'event', event: 'cookie_decline' }); }
  };
  if (!choice()) { if (document.body) ask(picked); else addEventListener('DOMContentLoaded', () => ask(picked)); }
  if (window.ctAuth && ctAuth.signedIn()) setTimeout(() => ctAuth.rpc('link_visit', { p_session: base.sid, p_page: page }).catch(() => {}), 1500);

  // how far the sideways strip was scrolled, in percent
  let scroll = 0;
  const strip = document.getElementById('work');
  if (strip) strip.addEventListener('scroll', () => {
    const max = strip.scrollWidth - strip.clientWidth;
    if (max > 0) scroll = Math.max(scroll, Math.round(100 * strip.scrollLeft / max));
  }, { passive: true });

  let left = false;
  const leave = () => { if (left) return; left = true; send({ kind: 'leave', sec: Math.round((Date.now() - t0) / 1000), scroll: strip ? scroll : '' }); };
  addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a');
    if (!a) return;
    if (a.classList.contains('ig')) send({ kind: 'event', event: 'ig_click' });
    else if (/photo\.html\?p=/.test(a.getAttribute('href') || '')) send({ kind: 'event', event: 'photo_open', label: new URL(a.href).searchParams.get('p') });
  });
  const form = document.getElementById('idea');
  if (form) form.addEventListener('submit', () => { if (form.elements.idea.value.trim()) send({ kind: 'event', event: 'contact_send' }); });
})();
