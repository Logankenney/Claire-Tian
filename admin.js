// the /index editor (Logan, 2026-12-24: "an in web editor function attached to the /index page ... adding new pictures
// and edit inclusion on the page", behind an admin code pop-up). site.js loads this file only at /index.
//
// - /index opens blurred with the admin code pop-up. two locks open it: the code (kept here only as a slow pbkdf2 hash,
//   with a growing wait after wrong tries) and a github key on this device that github confirms can write to the site
//   (asked for once per device). then a small grey "edit" beside "ig" opens the editor. nothing can change on the
//   site without that key, so someone who reads this file still cannot change anything.
// - in the editor every photo in photos.json is drawn, also the ones that do not show, each with a line saying whether
//   it shows and why not, and a button to take it off or put it back. the choices go in photos/include.json, which
//   site.js reads: "off" = taken off by hand (the file stays), "on" = a digital photo shown anyway.
//   a repeat of another picture (photos/same.json) never shows, and the editor offers no way to show one
//   (Logan, 2026-12-13: never show duplicate pictures, ever, even under admin approval).
// - "add photos" takes pictures from this device and makes, in the browser, the same files tools/photos.py makes: a
//   webp copy at most 2400 pixels on the long side, lighter copies 400 to 1200 wide, the original kept in
//   photos/originals/, and the lines in photos.json, photos/sizes.json and photos/details.json. each new picture is
//   first compared with every photo already here, the same way tools/photos.py does; one that is the same picture as
//   another is left out.
// - "save" writes every change to the site's github repository as one commit on main, which github pages publishes in a
//   minute or two. it needs a github key (a fine-grained personal access token for this one repository with
//   "contents: read and write"), asked for once and kept only in this browser.
(() => {
  // the admin code is kept only as a slow hash (pbkdf2-sha256, 600,000 rounds, its own salt), so it cannot be read here
  // and each guess costs about a second (Logan, 2026-12-26: "make the admin lock code security higher")
  const CODE = { salt: '32d7ff8ae46337b9f48f6757b8fb8c60', rounds: 600000, hash: 'cb00849bdfda8c3652db0c5b872c0b29d901e9d9fce1c55b9c8c83a18e6e295c' };
  const TRIES_SLOT = 'ct-index-tries';
  const BRANCH = 'main';
  const KEY_SLOT = 'ct-editor-key', OPEN_SLOT = 'ct-editor-open', IN_SLOT = 'ct-index-open';
  // /index itself opens only with the admin code (Logan, 2026-12-26: "make the page only accessible via inputting the
  // admin code, make the page blurry and have the pop up come up immediately"). index.html puts the class "locked" on
  // the page before it draws, which blurs it (styles.css); the code takes it off for the rest of the tab's life.
  const root = document.documentElement;
  const locked = () => root.classList.contains('locked');
  const LONG_SIDE = 2400, QUALITY = .8, WIDTHS = [400, 600, 800, 1000, 1200], SMALL_QUALITY = .72;   // as tools/photos.py
  const every = document.getElementById('every');
  if (!every) return;

  // ---- little helpers ---------------------------------------------------------------------------------------------
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.flat().filter(x => x != null && x !== false));
    return n;
  };
  const store = {
    get: (s, k) => { try { return s.getItem(k); } catch (e) { return null; } },
    set: (s, k, v) => { try { s.setItem(k, v); } catch (e) {} },
    del: (s, k) => { try { s.removeItem(k); } catch (e) {} }
  };
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  const codeOk = async text => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(text), 'PBKDF2', false, ['deriveBits']);
    const salt = Uint8Array.from(CODE.salt.match(/../g), x => parseInt(x, 16));
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: CODE.rounds }, k, 256)) === CODE.hash;
  };
  // wrong codes: after 3 in a row this browser waits 30 seconds, then twice as long after each further miss (up to an hour)
  const tries = () => { try { return JSON.parse(localStorage.getItem(TRIES_SLOT)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } };
  const missed = () => { const t = tries(); t.n++; if (t.n >= 3) t.until = Date.now() + Math.min(3600e3, 30e3 * 2 ** (t.n - 3)); store.set(localStorage, TRIES_SLOT, JSON.stringify(t)); return t; };
  const waitText = ms => ms > 90e3 ? Math.ceil(ms / 60e3) + ' minutes' : Math.ceil(ms / 1e3) + ' seconds';
  // the second lock: this device must hold a github key that can write to the site (checked with github every time).
  // the code alone opens nothing on a device without one.
  const keyWrites = async key => {
    try {
      const r = await fetch('https://api.github.com/repos/' + REPO, { headers: { authorization: 'Bearer ' + key, accept: 'application/vnd.github+json' } });
      return r.ok && !!((await r.json()).permissions || {}).push;
    } catch (e) { return false; }
  };
  const getJson = async (path, fallback) => {
    try { const r = await fetch(path, { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch (e) {}
    return fallback;
  };
  // json written the way tools/photos.py writes it (python's json.dumps), so a later run of the script changes nothing
  const py = v => Array.isArray(v) ? '[' + v.map(py).join(', ') + ']'
    : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => py(k) + ': ' + py(x)).join(', ') + '}'
    : typeof v === 'string' ? JSON.stringify(v).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))
    : JSON.stringify(v);
  const pyLines = obj => '{\n' + Object.entries(obj).map(([k, v]) => ' ' + py(k) + ': ' + py(v)).join(',\n') + '\n}\n';
  const pyIndent = v => JSON.stringify(v, null, 1) + '\n';
  const short = name => describe(name);

  // ---- the corner link and the code pop-up -----------------------------------------------------------------------
  const corner = el('button', { class: 'ed-corner', type: 'button', 'aria-label': 'edit this page' }, 'edit');
  document.body.append(corner);

  const codeIn = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '4', 'aria-label': 'admin code' });
  const codeErr = el('p', { class: 'ed-err', hidden: true }, 'not that one.');
  const codePop = el('dialog', { class: 'ed-pop ed-code' },
    el('form', { method: 'dialog' }, el('p', {}, 'admin code'), codeIn, codeErr,
      el('button', { type: 'button', class: 'ed-x', onclick: () => codePop.close() }, 'close')));
  document.body.append(codePop);
  codePop.addEventListener('cancel', e => { if (locked()) e.preventDefault(); });   // no way round the code while locked
  codeIn.addEventListener('input', async () => {
    codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 4);
    codeErr.hidden = true;
    if (codeIn.value.length < 4) return;
    const fail = text => { codeErr.textContent = text; codeErr.hidden = false; codePop.classList.remove('ed-shake'); void codePop.offsetWidth; codePop.classList.add('ed-shake'); };
    const wait = tries().until - Date.now();
    if (wait > 0) { codeIn.value = ''; return fail('too many tries. wait ' + waitText(wait) + '.'); }
    const guess = codeIn.value; codeIn.value = ''; codeIn.disabled = true;
    let ok = false;
    try { ok = await codeOk(guess); } catch (e) { codeIn.disabled = false; return fail('this browser cannot check the code here.'); }
    codeIn.disabled = false;
    if (!ok) { const t = missed(); codeIn.focus(); return fail(t.until > Date.now() ? 'not that one. wait ' + waitText(t.until - Date.now()) + '.' : 'not that one.'); }
    store.del(localStorage, TRIES_SLOT);
    let key = store.get(localStorage, KEY_SLOT);
    codeErr.textContent = 'checking this device…'; codeErr.hidden = false;
    if (!key || !(await keyWrites(key))) {
      codePop.close();
      for (let why = key ? 'github did not accept the key on this device. paste it again.' : 'this device also needs your github key.'; ;) {
        key = await askKey(why);
        if (!key) { store.del(localStorage, KEY_SLOT); codeErr.hidden = true; codePop.showModal(); codeIn.focus(); return; }
        if (await keyWrites(key)) break;
        store.del(localStorage, KEY_SLOT); why = 'that key cannot write to the claire-tian repository.';
      }
    }
    codeErr.hidden = true;
    if (codePop.open) codePop.close();
    store.set(sessionStorage, IN_SLOT, '1');
    if (locked()) { root.classList.remove('locked'); return; }   // the page opens; "edit" then opens the editor
    store.set(sessionStorage, OPEN_SLOT, '1');
    start();
  });
  corner.addEventListener('click', () => {
    if (store.get(sessionStorage, OPEN_SLOT) || store.get(sessionStorage, IN_SLOT)) { store.set(sessionStorage, OPEN_SLOT, '1'); return start(); }
    codeErr.hidden = true; codeIn.value = ''; codePop.showModal(); codeIn.focus();
  });

  // ---- the editor ------------------------------------------------------------------------------------------------
  let base = null;           // what the site has now: names, sizes, details, same, include
  let off, on;               // the include choices being edited
  let adds = [];             // new photos waiting to be saved: { name, key, files: {path: Blob}, size, url, original }
  let newSets = {};          // details.json entries for new sets
  let busy = false;
  let pending = [];          // photos just saved, drawn from this device until github pages has them
  const figureFor = (name, info) => {
    const p = pending.find(a => a.name === name);
    if (!p) return figure(name, false, info, EVERY_SIZES);
    return el('figure', { 'data-name': name }, el('div', { class: 'frame fit' }, el('img', { src: p.url, alt: describe(name) })));
  };
  const msg = el('span', { class: 'ed-msg', 'aria-live': 'polite' });
  const count = el('span', { class: 'ed-count' });
  const saveBtn = el('button', { type: 'button', onclick: () => save() }, 'save');
  const bar = el('div', { class: 'ed-bar', role: 'toolbar', 'aria-label': 'editor' },
    el('span', {}, 'editor'), count,
    el('button', { type: 'button', onclick: () => openAdd() }, 'add photos'),
    saveBtn,
    el('button', { type: 'button', onclick: () => { if (!changes() || confirm('drop every change not saved yet?')) reset(); } }, 'undo all'),
    el('button', { type: 'button', onclick: () => lock() }, 'lock'),
    msg);

  async function load() {
    const [names, sizes, details, same, inc] = await Promise.all([
      getJson('photos.json', []), getJson('photos/sizes.json', {}), getJson('photos/details.json', {}),
      getJson('photos/same.json', {}), getJson('photos/include.json', {})]);
    base = { names: names.filter(isPhoto).sort(), sizes, details, same, off: new Set(inc.off || []), on: new Set(inc.on || []) };
  }
  function reset() {
    adds.forEach(a => URL.revokeObjectURL(a.url));
    adds = []; newSets = {};
    off = new Set(base.off); on = new Set(base.on);
    render(); say('');
  }
  const changes = () => {
    let n = adds.length;
    for (const x of off) if (!base.off.has(x)) n++;
    for (const x of base.off) if (!off.has(x)) n++;
    for (const x of on) if (!base.on.has(x)) n++;
    for (const x of base.on) if (!on.has(x)) n++;
    return n;
  };
  const say = text => { msg.textContent = text; };

  // the same rules as photoList in site.js, so what the editor says shows is what the site will show
  function status(name, all) {
    const here = new Set(all.filter(n => !off.has(n)));
    const digital = n => !SHOW_DIGITAL && !on.has(n) && isDigital(n, base.details);
    if (off.has(name)) return { shows: false, why: 'off', act: 'put back' };
    let orig = name; const seen = new Set();
    while (base.same[orig] && here.has(base.same[orig]) && !digital(base.same[orig]) && !seen.has(orig)) { seen.add(orig); orig = base.same[orig]; }
    if (orig !== name) return { shows: false, why: 'repeat of ' + short(orig) + ', never shows' };
    if (digital(name)) return { shows: false, why: 'digital, off', act: 'show' };
    return { shows: true, why: 'shows', act: 'take off' };
  }
  function toggle(name, st) {
    if (st.shows) { off.add(name); on.delete(name); }
    else if (st.why === 'off') { off.delete(name); if (!SHOW_DIGITAL && isDigital(name, base.details)) on.add(name); }
    else if (st.why.startsWith('digital')) on.add(name);
    render();
  }

  function render() {
    const all = base.names.concat(adds.map(a => a.name));
    const list = all.slice().sort().reverse();
    every.replaceChildren();
    let shown = 0;
    list.forEach(name => {
      const add = adds.find(a => a.name === name);
      let f;
      if (add) {
        f = el('figure', { 'data-name': name }, el('div', { class: 'frame fit' }, el('img', { src: add.url, alt: describe(name) })));
      } else {
        f = figureFor(name, base.sizes[name]);
      }
      const st = add ? { shows: true, why: 'new, not saved yet', act: 'remove' } : status(name, all);
      if (st.shows) shown++;
      f.classList.toggle('ed-off', !st.shows);
      const changed = add || (off.has(name) !== base.off.has(name)) || (on.has(name) !== base.on.has(name));
      f.append(el('figcaption', { class: 'ed-cap' + (changed ? ' ed-changed' : '') },
        el('span', {}, short(name) + ' · ' + st.why),
        st.act ? el('button', { type: 'button', onclick: () => add ? drop(add) : toggle(name, st) }, st.act) : null));
      every.append(f);
    });
    const n = changes();
    count.textContent = shown + ' of ' + list.length + ' show' + (n ? ' · ' + n + ' change' + (n > 1 ? 's' : '') + ' not saved' : '');
    saveBtn.disabled = !n || busy;
  }
  function drop(add) { URL.revokeObjectURL(add.url); adds = adds.filter(a => a !== add); if (!adds.some(a => a.key === add.key)) delete newSets[add.key]; render(); }

  async function start() {
    if (document.documentElement.classList.contains('editing')) return;
    document.documentElement.classList.add('editing');
    corner.hidden = true;
    document.body.append(bar);
    say('loading…');
    await load();
    reset();
  }
  function lock() {
    if (changes() && !confirm('lock the editor and drop the changes not saved?')) return;
    store.del(sessionStorage, OPEN_SLOT); store.del(sessionStorage, IN_SLOT);
    location.reload();
  }
  window.addEventListener('beforeunload', e => { if (base && changes()) { e.preventDefault(); e.returnValue = ''; } });

  // ---- adding photos ---------------------------------------------------------------------------------------------
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const fileIn = el('input', { type: 'file', multiple: true, accept: 'image/jpeg,image/png,image/webp' });
  const f = {
    date: el('input', { type: 'date', required: true }),
    set: el('input', { type: 'text', placeholder: 'on film', required: true }),
    location: el('input', { type: 'text' }), camera: el('input', { type: 'text' }), film: el('input', { type: 'text' })
  };
  const setNote = el('p', { class: 'ed-note' });
  const picks = el('ul', { class: 'ed-picks' });
  const addErr = el('p', { class: 'ed-err', hidden: true });
  const addGo = el('button', { type: 'submit' }, 'add');
  const field = (label, input) => el('label', {}, el('span', {}, label), input);
  const addPop = el('dialog', { class: 'ed-pop ed-add' },
    el('form', { method: 'dialog', onsubmit: e => { e.preventDefault(); addPhotos(); } },
      el('p', {}, 'add photos'),
      el('label', { class: 'ed-file' }, el('span', {}, 'choose pictures'), fileIn),
      picks,
      field('date', f.date), field('set', f.set), setNote,
      field('location', f.location), field('camera', f.camera), field('film', f.film),
      el('p', { class: 'ed-note' }, 'a picture that is the same as one already here is left out (if that is wrong, ask claude to check it by eye).'),
      addErr,
      el('div', { class: 'ed-row' }, addGo, el('button', { type: 'button', onclick: () => addPop.close() }, 'cancel'))));
  document.body.append(addPop);
  const setKey = () => f.date.value && slug(f.set.value) ? f.date.value + '-' + slug(f.set.value) : '';
  function showSet() {
    const key = setKey(), have = key && (base.details[key] || newSets[key]);
    ['location', 'camera', 'film'].forEach(k => { f[k].disabled = !!have; if (have) f[k].value = have[k] || ''; });
    const next = key ? nextNumber(key) : 1;
    setNote.textContent = key ? 'file names ' + key + '-' + String(next).padStart(2, '0') + '.webp and on' + (have ? '. this set has its details already.' : '.') : '';
  }
  f.date.addEventListener('input', showSet); f.set.addEventListener('input', showSet);
  fileIn.addEventListener('change', () => {
    picks.replaceChildren(...[...fileIn.files].map(file => el('li', {}, file.name)));
    addErr.hidden = true;
  });
  function openAdd() {
    if (busy) return;
    if (!f.date.value) f.date.value = today();
    fileIn.value = ''; picks.replaceChildren(); addErr.hidden = true; addGo.disabled = false;
    showSet(); addPop.showModal();
  }
  function nextNumber(key, taken = []) {
    const re = new RegExp('^' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-(\\d+)\\.[a-z]+$', 'i');
    let max = 0;
    base.names.concat(adds.map(a => a.name), taken).forEach(n => { const m = n.match(re); if (m) max = Math.max(max, +m[1]); });
    return max + 1;
  }

  async function addPhotos() {
    const files = [...fileIn.files], key = setKey();
    const fail = text => { addErr.textContent = text; addErr.hidden = false; };
    if (!files.length) return fail('choose at least one picture.');
    if (!key) return fail('give the set a date and a name.');
    addGo.disabled = true; busy = true;
    const rows = [...picks.children];
    try {
      const known = await knownViews((done, all) => { rows.forEach(r => { if (!r.dataset.state) r.dataset.note = ' · comparing ' + done + ' of ' + all; }); paint(rows); });
      const fresh = [];
      for (let i = 0; i < files.length; i++) {
        const row = rows[i]; row.dataset.note = ' · making the copies…'; paint(rows);
        try {
          const made = await makeCopies(files[i]);
          const views = viewsOf(made.gray);
          const twin = known.concat(fresh).find(k => match(views, k.views));
          if (twin) { row.dataset.state = 'out'; row.dataset.note = ' · same picture as ' + short(twin.name) + ', left out'; paint(rows); continue; }
          const n = nextNumber(key, fresh.map(x => x.name));
          const name = key + '-' + String(n).padStart(2, '0') + '.webp';
          const ext = (files[i].name.match(/\.(jpe?g|png|webp)$/i) || ['', 'jpg'])[1].toLowerCase();
          const filesOut = { ['photos/' + name]: made.full };
          made.widths.forEach(w => { filesOut['photos/w' + w + '/' + name] = made.small[w]; });
          if (files[i].size < 90e6) filesOut['photos/originals/' + name.replace(/\.webp$/, '.' + ext)] = files[i];
          const add = { name, key, files: filesOut, size: { w: made.w, h: made.h, widths: made.widths }, url: URL.createObjectURL(made.full), views };
          fresh.push({ name, views }); adds.push(add);
          row.dataset.state = 'in'; row.dataset.note = ' · ' + name; paint(rows);
        } catch (e) {
          row.dataset.state = 'out'; row.dataset.note = ' · could not read this picture'; paint(rows);
        }
      }
      if (fresh.length && !base.details[key] && !newSets[key]) {
        newSets[key] = { date: f.date.value.replace(/-/g, '.'), location: f.location.value.trim().toLowerCase(),
          camera: f.camera.value.trim().toLowerCase(), film: f.film.value.trim().toLowerCase() };
      }
      busy = false; render();
      const left = files.length - fresh.length;
      say(fresh.length + ' added, not saved yet' + (left ? ' · ' + left + ' left out' : ''));
      if (!left) addPop.close(); else addGo.disabled = false;
    } catch (e) {
      busy = false; addGo.disabled = false; fail('something went wrong: ' + (e.message || e));
    }
  }
  const paint = rows => rows.forEach((r, i) => { r.textContent = (fileIn.files[i] ? fileIn.files[i].name : '') + (r.dataset.note || ''); r.className = r.dataset.state || ''; });

  // ---- making the copies (tools/photos.py, convert) ---------------------------------------------------------------
  async function decode(file) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {}
    const img = new Image(); const url = URL.createObjectURL(file);
    try { img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // halve the picture until it is close, then one last smooth step: sharper than one big jump
  function resize(src, w, h) {
    let cur = src, cw = src.width, ch = src.height;
    while (cw / 2 >= w) {
      const c = canvas(Math.round(cw / 2), Math.round(ch / 2)), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, c.width, c.height);
      cur = c; cw = c.width; ch = c.height;
    }
    const c = canvas(w, h), x = c.getContext('2d');
    x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h);
    return c;
  }
  let wasm = null;
  async function webp(c, q) {
    const b = await new Promise(r => c.toBlob(r, 'image/webp', q));
    if (b && b.type === 'image/webp') return b;
    // safari cannot write webp from a canvas: the webp encoder from libwebp (admin/webp, apache 2.0) does it instead
    if (!wasm) wasm = import('./admin/webp/webp_enc.js').then(m => m.default({ noInitialRun: true }));
    const enc = await wasm;
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    const out = enc.encode(data.data, c.width, c.height, Object.assign({}, WEBP_DEFAULTS, { quality: Math.round(q * 100) }));
    if (!out) throw new Error('webp');
    return new Blob([out.buffer || out], { type: 'image/webp' });
  }
  const WEBP_DEFAULTS = { quality: 75, target_size: 0, target_PSNR: 0, method: 4, sns_strength: 50, filter_strength: 60,
    filter_sharpness: 0, filter_type: 1, partitions: 0, segments: 4, pass: 1, show_compressed: 0, preprocessing: 0,
    autofilter: 0, partition_limit: 0, alpha_compression: 1, alpha_filtering: 1, alpha_quality: 100, lossless: 0, exact: 0,
    image_hint: 0, emulate_jpeg_size: 0, thread_level: 0, low_memory: 0, near_lossless: 100, use_delta_palette: 0, use_sharp_yuv: 0 };
  async function makeCopies(file) {
    const src = await decode(file);
    const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
    const k = Math.min(1, LONG_SIDE / Math.max(sw, sh));
    const w = Math.round(sw * k), h = Math.round(sh * k);
    const big = k < 1 ? resize(src, w, h) : (() => { const c = canvas(w, h); c.getContext('2d').drawImage(src, 0, 0); return c; })();
    if (src.close) src.close();
    const full = await webp(big, QUALITY);
    const widths = WIDTHS.filter(x => x < w), small = {};
    for (const x of widths) small[x] = await webp(resize(big, x, Math.round(h * x / w)), SMALL_QUALITY);
    return { w, h, full, widths, small, gray: grayOf(widths.length ? resize(big, 400, Math.round(h * 400 / w)) : big) };
  }

  // ---- the same picture under two names (tools/photos.py, same_pictures) -------------------------------------------
  // two pictures are the same when they match in broad light and dark (LOOK) and in fine detail (DETAIL), allowing for
  // a slightly tighter or shifted crop. the steps follow tools/photos.py: grey, a few crops, each shrunk to 32 by 48
  // the way pillow does (a bilinear filter that widens as it shrinks), detail = the picture less a blur of radius 3.
  const LOOK = .72, DETAIL = .50, SW = 32, SH = 48;
  function grayOf(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 19595 + d[i + 1] * 38470 + d[i + 2] * 7471 + 0x8000) >> 16;
    return { w: c.width, h: c.height, g };
  }
  function weights(inSize, outSize) {
    const scale = inSize / outSize, fs = Math.max(scale, 1), support = fs, out = [];
    for (let o = 0; o < outSize; o++) {
      const center = (o + .5) * scale;
      const lo = Math.max(Math.floor(center - support + .5), 0), hi = Math.min(Math.floor(center + support + .5), inSize);
      const ws = []; let sum = 0;
      for (let x = lo; x < hi; x++) { const t = Math.abs((x - center + .5) / fs), v = t < 1 ? 1 - t : 0; ws.push(v); sum += v; }
      out.push([lo, ws.map(v => v / (sum || 1))]);
    }
    return out;
  }
  const clamp8 = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
  function shrink(src, x0, y0, cw, ch) {
    const wx = weights(cw, SW), wy = weights(ch, SH), mid = new Float32Array(SW * ch), out = new Uint8Array(SW * SH);
    for (let y = 0; y < ch; y++) {
      const row = (y0 + y) * src.w + x0;
      for (let o = 0; o < SW; o++) { const [lo, ws] = wx[o]; let s = 0; for (let k = 0; k < ws.length; k++) s += src.g[row + lo + k] * ws[k]; mid[y * SW + o] = clamp8(s); }
    }
    for (let o = 0; o < SH; o++) {
      const [lo, ws] = wy[o];
      for (let x = 0; x < SW; x++) { let s = 0; for (let k = 0; k < ws.length; k++) s += mid[(lo + k) * SW + x] * ws[k]; out[o * SW + x] = clamp8(s); }
    }
    return out;
  }
  // pillow's gaussian blur: three box blurs of a fractional radius, edges carried out
  function blur(a) {
    const passes = 3, s2 = 9 / passes, L = Math.sqrt(12 * s2 + 1), l = Math.floor((L - 1) / 2);
    const r = l + (2 * l + 1) * (l * (l + 1) - 3 * s2) / (6 * (s2 - (l + 1) * (l + 1)));
    const ri = Math.floor(r), fr = r - ri, div = 2 * r + 1;
    const box = (src, w, h, horiz) => {
      const out = new Uint8Array(src.length);
      const n = horiz ? w : h, lines = horiz ? h : w;
      for (let line = 0; line < lines; line++) {
        const at = i => horiz ? src[line * w + Math.min(Math.max(i, 0), w - 1)] : src[Math.min(Math.max(i, 0), h - 1) * w + line];
        for (let i = 0; i < n; i++) {
          let s = 0; for (let k = -ri; k <= ri; k++) s += at(i + k);
          s += (at(i - ri - 1) + at(i + ri + 1)) * fr;
          out[horiz ? line * w + i : i * w + line] = clamp8(s / div);
        }
      }
      return out;
    };
    let b = a;
    for (let p = 0; p < passes; p++) b = box(b, SW, SH, true);
    for (let p = 0; p < passes; p++) b = box(b, SW, SH, false);
    return b;
  }
  const unit = v => {
    let m = 0; for (const x of v) m += x; m /= v.length;
    const u = new Float32Array(v.length); let n = 0;
    for (let i = 0; i < v.length; i++) { u[i] = v[i] - m; n += u[i] * u[i]; }
    n = Math.sqrt(n) || 1; for (let i = 0; i < u.length; i++) u[i] /= n;
    return u;
  };
  function viewsOf(src) {
    const out = [];
    for (const scale of [1, .92, .85, .78]) {
      const spots = scale === 1 ? [[.5, .5]] : [0, .5, 1].flatMap(fx => [0, .5, 1].map(fy => [fx, fy]));
      for (const [fx, fy] of spots) {
        const cw = src.w * scale, ch = src.h * scale, x = (src.w - cw) * fx, y = (src.h - ch) * fy;
        const x0 = Math.trunc(x), y0 = Math.trunc(y), x1 = Math.trunc(x + cw), y1 = Math.trunc(y + ch);
        const small = shrink(src, x0, y0, x1 - x0, y1 - y0), soft = blur(small);
        const detail = new Float32Array(small.length); for (let i = 0; i < small.length; i++) detail[i] = small[i] - soft[i];
        out.push([unit(small), unit(detail)]);
      }
    }
    return out;
  }
  const dot = (u, v) => { let s = 0; for (let i = 0; i < u.length; i++) s += u[i] * v[i]; return s; };
  function match(a, b) {
    for (const [whole, crops] of [[a[0], b], [b[0], a]])
      for (const crop of crops) if (dot(whole[0], crop[0]) >= LOOK && dot(whole[1], crop[1]) >= DETAIL) return true;
    return false;
  }
  // every photo already here (also the ones that do not show), read from its 400 wide copy
  let knownCache = null;
  async function knownViews(progress) {
    if (knownCache) return knownCache.concat(adds.filter(a => a.views).map(a => ({ name: a.name, views: a.views })));
    const out = [];
    let done = 0;
    const one = async name => {
      const i = base.sizes[name], path = i && i.widths && i.widths.includes(400) ? 'photos/w400/' : 'photos/';
      try {
        const r = await fetch(path + encodeURIComponent(name)); if (!r.ok) throw 0;
        const bmp = await decode(await r.blob());
        const w = bmp.width > 400 ? 400 : bmp.width, h = Math.round(bmp.height * w / bmp.width);
        out.push({ name, views: viewsOf(grayOf(resize(bmp, w, h))) });
      } catch (e) {}
      progress(++done, base.names.length);
    };
    const queue = base.names.slice();
    await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) await one(queue.shift()); }));
    knownCache = out;
    return out;
  }
  window.ctEditorCheck = { viewsOf, grayOf, match, resize, decode };   // for testing the check against same.json

  // ---- saving: one commit on main through the github api -----------------------------------------------------------
  const keyIn = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'github key' });
  const keyErr = el('p', { class: 'ed-err', hidden: true });
  let keyDone = null;
  const keyPop = el('dialog', { class: 'ed-pop ed-key' },
    el('form', { method: 'dialog', onsubmit: e => { e.preventDefault(); const v = keyIn.value.trim(); if (!v) return; store.set(localStorage, KEY_SLOT, v); keyPop.close(); keyDone && keyDone(v); } },
      el('p', {}, 'github key'),
      el('p', { class: 'ed-note' }, 'saving writes to the site on github, once, as you. make a ',
        el('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener' }, 'fine-grained token'),
        ' for the claire-tian repository only, with contents: read and write, and paste it here. it stays in this browser.'),
      keyIn, keyErr,
      el('div', { class: 'ed-row' }, el('button', { type: 'submit' }, 'keep'), el('button', { type: 'button', onclick: () => { keyPop.close(); keyDone && keyDone(null); } }, 'cancel'))));
  document.body.append(keyPop);
  keyPop.addEventListener('cancel', e => { e.preventDefault(); keyPop.close(); keyDone && keyDone(null); });
  const askKey = why => new Promise(res => { keyDone = res; keyIn.value = ''; keyErr.textContent = why || ''; keyErr.hidden = !why; keyPop.showModal(); keyIn.focus(); });

  async function gh(key, path, method = 'GET', body) {
    const r = await fetch('https://api.github.com/repos/' + REPO + path, { method,
      headers: { authorization: 'Bearer ' + key, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404 && method === 'GET') return null;
    if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch (e) {} const err = new Error(m || 'github said ' + r.status); err.status = r.status; throw err; }
    return r.json();
  }
  const fromB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const toB64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
  async function remoteJson(key, path, ref, fallback) {
    const r = await gh(key, '/contents/' + path + '?ref=' + ref);
    return r && r.content ? JSON.parse(fromB64(r.content)) : fallback;
  }

  async function save() {
    if (busy || !changes()) return;
    let key = store.get(localStorage, KEY_SLOT) || await askKey();
    if (!key) return;
    busy = true; saveBtn.disabled = true;
    try {
      for (let attempt = 0; ; attempt++) {
        try { await commit(key); break; }
        catch (e) {
          if (e.status === 401 || e.status === 403) {
            store.del(localStorage, KEY_SLOT);
            key = await askKey(e.status === 401 ? 'github did not take that key.' : 'that key cannot write to the claire-tian repository.');
            if (!key) throw new Error('not saved');
            continue;
          }
          if ((e.status === 409 || e.status === 422) && attempt < 2) continue;   // someone else saved first: start again from theirs
          throw e;
        }
      }
    } catch (e) {
      say('not saved: ' + String(e.message || e).toLowerCase());
    } finally { busy = false; render(); }
  }

  async function commit(key) {
    say('saving…');
    const head = (await gh(key, '/git/ref/heads/' + BRANCH)).object.sha;
    const tree = (await gh(key, '/git/commits/' + head)).tree.sha;
    // the lists as they are on github right now, so a save never undoes what was saved elsewhere in the meantime
    const [names, sizes, details, inc] = await Promise.all([
      remoteJson(key, 'photos.json', head, []), remoteJson(key, 'photos/sizes.json', head, {}),
      remoteJson(key, 'photos/details.json', head, {}), remoteJson(key, 'photos/include.json', head, {})]);
    // a new photo whose name was taken in the meantime moves to the next free number in its set
    const taken = new Set(names);
    for (const a of adds) {
      if (!taken.has(a.name)) { taken.add(a.name); continue; }
      const re = new RegExp('^' + a.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-(\\d+)\\.');
      let n = 0; taken.forEach(x => { const m = x.match(re); if (m) n = Math.max(n, +m[1]); });
      const name = a.key + '-' + String(n + 1).padStart(2, '0') + '.webp', files = {};
      for (const [p, b] of Object.entries(a.files)) files[p.replace(a.name.replace(/\.webp$/, ''), name.replace(/\.webp$/, ''))] = b;
      a.name = name; a.files = files; taken.add(name);
    }
    const entries = [];
    let done = 0, total = adds.reduce((s, a) => s + Object.keys(a.files).length, 0);
    for (const a of adds) for (const [path, blob] of Object.entries(a.files)) {
      say('saving… sending ' + (++done) + ' of ' + total + ' files');
      const b = await gh(key, '/git/blobs', 'POST', { content: await toB64(blob), encoding: 'base64' });
      entries.push({ path, mode: '100644', type: 'blob', sha: b.sha });
    }
    const allNames = [...new Set(names.concat(adds.map(a => a.name)))].sort();
    const newSizes = {};
    allNames.forEach(n => { const a = adds.find(x => x.name === n); if (a) newSizes[n] = a.size; else if (sizes[n]) newSizes[n] = sizes[n]; });
    const newDetails = Object.assign({}, details);
    for (const [k, v] of Object.entries(newSets)) if (!newDetails[k]) newDetails[k] = v;
    // the include choices: what changed here is applied to what github has now
    const rOff = new Set(inc.off || []), rOn = new Set(inc.on || []);
    for (const x of off) if (!base.off.has(x)) rOff.add(x);
    for (const x of base.off) if (!off.has(x)) rOff.delete(x);
    for (const x of on) if (!base.on.has(x)) rOn.add(x);
    for (const x of base.on) if (!on.has(x)) rOn.delete(x);
    const text = (path, content) => entries.push({ path, mode: '100644', type: 'blob', content });
    if (adds.length) { text('photos.json', pyIndent(allNames)); text('photos/sizes.json', pyLines(newSizes)); }
    if (Object.keys(newDetails).length !== Object.keys(details).length) text('photos/details.json', pyLines(newDetails));
    text('photos/include.json', pyIndent({ off: [...rOff].sort(), on: [...rOn].sort() }));
    const parts = [];
    if (adds.length) parts.push('add ' + adds.length + ' photo' + (adds.length > 1 ? 's' : ''));
    const offN = [...off].filter(x => !base.off.has(x)).length, backN = [...base.off].filter(x => !off.has(x)).length;
    const onN = [...on].filter(x => !base.on.has(x)).length;
    if (offN) parts.push('take ' + offN + ' off'); if (backN) parts.push('put ' + backN + ' back'); if (onN) parts.push('show ' + onN + ' digital');
    const lines = adds.map(a => '+ ' + a.name).concat([...off].filter(x => !base.off.has(x)).map(x => 'off ' + x),
      [...base.off].filter(x => !off.has(x)).map(x => 'back ' + x), [...on].filter(x => !base.on.has(x)).map(x => 'on ' + x),
      [...base.on].filter(x => !on.has(x)).map(x => 'not on ' + x));
    const t = await gh(key, '/git/trees', 'POST', { base_tree: tree, tree: entries });
    const c = await gh(key, '/git/commits', 'POST', { message: '/index editor: ' + (parts.join(', ') || 'photo list') + '\n\n' + lines.join('\n'), tree: t.sha, parents: [head] });
    await gh(key, '/git/refs/heads/' + BRANCH, 'PATCH', { sha: c.sha, force: false });
    // saved: what was saved is now what the site has
    adds.forEach(a => { base.names.push(a.name); base.sizes[a.name] = a.size; });
    base.names.sort();
    Object.assign(base.details, newSets);
    knownCache = null;
    base.off = new Set(rOff); base.on = new Set(rOn); off = new Set(rOff); on = new Set(rOn);
    const keepUrls = adds; adds = []; newSets = {};
    store.del(sessionStorage, 'photo-list-v4'); store.del(sessionStorage, 'photo-sizes');
    // new photos are not on the site for a minute or two: until then the editor keeps drawing them from this device
    pending = keepUrls;
    say('saved. on the site in a minute or two.');
  }
  // in the editor a click on a photo does not open its page
  every.addEventListener('click', e => { if (document.documentElement.classList.contains('editing') && e.target.closest('a.frame')) e.preventDefault(); });

  if (locked()) { codeErr.hidden = true; codeIn.value = ''; codePop.showModal(); codeIn.focus(); }
  else if (store.get(sessionStorage, OPEN_SLOT)) start();
})();
