// pages.js: on every page. the year in the footer where site.js is not loaded, a mouse wheel that moves the written
// pages (about, stories, film) sideways, and the "roll of the month" newsletter note.
(() => {
  const yr = document.getElementById('yr');
  if (yr && !yr.textContent) yr.textContent = new Date().getFullYear();

  // the written pages run sideways like the rest of the site: a normal mouse wheel moves them sideways
  const strip = document.querySelector('.strip');
  if (strip) strip.addEventListener('wheel', e => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { strip.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });

  // ---- roll of the month: the newsletter note --------------------------------------------------------------------
  // shows once per browser, a few seconds after the first page loads. not a pop-over: nothing behind it is covered or
  // locked, it never takes the keyboard focus, and "no thanks", the close mark or the escape key put it away for good.
  // joining uses the same email link as the join page (auth.js): the person confirms from their inbox, and the words
  // they saw are kept with their yes (WORDING). the choice is remembered as "ct-news" (docs/cookies-register.json).
  // not shown on the join, legal, pay and crm pages, to someone already signed in, or with ?nonews.
  const KEY = 'ct-news';
  const DELAY = 2500;
  const WORDING = 'roll of the month: one email a month with a roll of film, the story behind it, and dates as they open.';
  const SKIP = /\/(account|legal|privacy|pay|order|bag|crm|certificate)\.html$/;
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return 'off'; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  if (/[?&]nonews\b/.test(location.search)) set('no');
  if (/[?&]news\b/.test(location.search)) { try { localStorage.removeItem(KEY); } catch (e) {} }   // preview it again
  if (get() || SKIP.test(location.pathname)) return;
  try { if (localStorage.getItem('ct-auth')) return; } catch (e) { return; }

  const box = document.createElement('section');
  box.className = 'news'; box.hidden = true;
  box.setAttribute('aria-labelledby', 'news-h');
  box.innerHTML = `
    <button type="button" class="news-x" aria-label="close">&#215;</button>
    <h2 id="news-h">roll of the month</h2>
    <p id="news-what">one email a month: a roll of film, the story behind it, and dates as they open.</p>
    <form id="news-form" novalidate>
      <label for="news-email">your email</label>
      <input id="news-email" type="email" autocomplete="email" inputmode="email" spellcheck="false" required>
      <div class="news-go"><button type="submit">join</button> <button type="button" class="news-no">no thanks</button></div>
      <p class="news-small">we email you a link to confirm. stop any time. <a href="/legal.html">terms</a></p>
      <p class="news-status" role="status" aria-live="polite"></p>
    </form>`;
  document.body.append(box);
  const $ = s => box.querySelector(s);
  const close = v => { set(v); box.classList.remove('on'); setTimeout(() => { box.hidden = true; }, 300); };
  $('.news-x').addEventListener('click', () => close('no'));
  $('.news-no').addEventListener('click', () => close('no'));
  box.addEventListener('keydown', e => { if (e.key === 'Escape') close('no'); });
  $('#news-form').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#news-email').value.trim().toLowerCase();
    const say = t => { $('.news-status').textContent = t; };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('that is not an email address.'); $('#news-email').focus(); return; }
    if (!window.ctAuth) { location.href = '/account.html'; return; }
    const parts = e.target.querySelectorAll('button, input'); parts.forEach(el => { el.disabled = true; });
    say('sending...');
    try {
      try { sessionStorage.setItem('ct-join-mk', '1'); } catch (er) {}
      await window.ctAuth.sendCode(email, { marketing: true, wording: WORDING, from: 'news:' + location.pathname,
                                            redirect: location.origin + '/account.html' });
      set('joined');
      const done = document.createElement('p'); done.className = 'news-done'; done.setAttribute('role', 'status');
      done.textContent = 'check ' + email + ' and click the link to confirm. that is all.';
      $('#news-form').replaceChildren(done);
      setTimeout(() => close('joined'), 6000);
    } catch (er) {
      parts.forEach(el => { el.disabled = false; });
      say(er.status === 429 ? 'too many tries. wait a minute and try again.' : String(er.message || 'that did not send. try the join page.'));
    }
  });
  setTimeout(() => {
    box.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('on')));
  }, DELAY);
})();
