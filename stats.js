// visitor log. counts visits so claire can see what people look at. browser storage and the one cookie:
// docs/cookies-register.json. see legal.html.
// visit any page with ?notrack to stop counting this browser (for logan and claire), ?track to start again.
// the visitor cookie (Logan 2026-12-03, "Add the visitor cookie"): a random number in "ct-visitor", set only after the
// visitor presses "allow" on the cookie note, so returning visitors can be counted. "no cookie" sets none. the choice is
// kept in localStorage "ct-consent" and can be changed from any element with data-cookie-choice (privacy and legal pages).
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

  // the visitor cookie: a random number, nothing about the visitor, kept 390 days from when it was first allowed
  const CHOICE = 'ct-consent';
  const readCookie = () => (document.cookie.match(/(?:^|;\s*)ct-visitor=([0-9a-f]{20})/) || [])[1] || '';
  const setCookie = id => { document.cookie = 'ct-visitor=' + id + '; Max-Age=33696000; Path=/; SameSite=Lax; Secure'; };
  const dropCookie = () => { document.cookie = 'ct-visitor=; Max-Age=0; Path=/; SameSite=Lax; Secure'; };
  const choice = () => { try { return localStorage.getItem(CHOICE) || ''; } catch (e) { return 'no'; } };
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => b.toString(16).padStart(2, '0')).join('');
  let vid = '', vnew = '';
  const useCookie = () => {
    vid = readCookie();
    if (vid) { vnew = '0'; return; }
    vid = newId(); vnew = '1'; setCookie(vid);
    if (readCookie() !== vid) { vid = ''; vnew = ''; }      // the browser refused it
  };

  // the note that asks. built here so every page has it; styled in styles.css (.cookie-note)
  let note = null;
  const ask = (onPick) => {
    if (note) note.remove();
    note = document.createElement('section');
    note.className = 'cookie-note';
    note.setAttribute('role', 'region');
    note.setAttribute('aria-label', 'cookie choice');
    note.innerHTML = off
      ? '<p>counting is off in this browser, so no cookie is set.</p><p class="pick"><button type="button" data-pick="ok">ok</button></p>'
      : '<p>one cookie? it lets claire see when your browser comes back. a random number, nothing about you, kept 13 months.' +
        ' <a href="legal.html#choices">privacy</a></p>' +
        '<p class="pick"><button type="button" data-pick="yes">allow</button><button type="button" data-pick="no">no cookie</button></p>';
    note.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('button[data-pick]');
      if (!b) return;
      const pick = b.dataset.pick;
      note.remove(); note = null;
      if (pick === 'ok') return;
      try { localStorage.setItem(CHOICE, pick); } catch (er) {}
      onPick(pick);
    });
    document.body.appendChild(note);
  };
  let picked = () => {};
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-cookie-choice]');
    if (!t) return;
    e.preventDefault();
    ask(p => picked(p));
    const first = note && note.querySelector('button');
    if (first) first.focus();
  });

  if (off) return;
  if (!/claire-tian\.com$/.test(location.hostname)) return;
  if (choice() === 'yes') {                       // allowed before: use the cookie; if it is gone (expired or cleared), ask again
    vid = readCookie(); vnew = vid ? '0' : '';
    if (!vid) try { localStorage.removeItem(CHOICE); } catch (e) {}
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
  picked = pick => {
    if (pick === 'yes') { useCookie(); if (vid) send({ kind: 'event', event: 'cookie_allow' }); }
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
