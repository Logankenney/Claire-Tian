document.getElementById('yr').textContent = new Date().getFullYear();

// let a normal mouse wheel move the photo dump strip sideways on desktop
// (nothing on the site scrolls down, so the wheel has nothing else to do)
// /index (see index.html): the same file as home, drawn as every photo instead of three
const ALL = document.documentElement.classList.contains('all');
const reel = ALL ? null : document.getElementById('work');
const strip = document.querySelector('.reel');

// the film strip edge on photo dump (35mm sprocket holes along the top and bottom, styles.css) is off for now (Logan,
// 2026-12-15: "hide the photo strip effect for now, keep the code but turn it off"). to show it again, set
// SHOW_FILM_STRIP to true: it puts the class "film" on the photo dump page, which turns the holes on.
const SHOW_FILM_STRIP = false;
if (SHOW_FILM_STRIP && document.body.classList.contains('dump')) document.body.classList.add('film');
if (strip && !strip.classList.contains('still')) strip.addEventListener('wheel', e => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { strip.scrollLeft += e.deltaY; e.preventDefault(); }
}, { passive: false });

// ---- photographs -------------------------------------------------------------------------------
// The photos are listed in photos.json, which tools/photos.py writes (see photos/README.md).
// If that list can't be read, the folder listing is asked of GitHub instead.
// If neither can be read, or the folder is empty, the grey stand-in frames stay.
const REPO = 'Logankenney/Claire-Tian';
const HOME = 3;         // how many the home page shows

const isPhoto = name => /\.(jpe?g|png|webp)$/i.test(name);
// digital photos are hidden for now (Logan, 2026-12-13: "hide all digital photos from the site for now"): a photo whose
// camera or film in photos/details.json says "digital" is left off home, photo dump and prints, and its own page shows
// the "not here" note. the files and their details stay. to show them again, set SHOW_DIGITAL to true.
const SHOW_DIGITAL = false;
const setOf = name => name.replace(/\.[^.]+$/, '').replace(/[-_]\d+$/, '');
const isDigital = (name, details) => {
  const f = Object.assign({}, details[setOf(name)], details[name]);
  return /digital/.test(String(f.film || '') + ' ' + String(f.camera || ''));
};
// the /index editor (admin.js, Logan 2026-12-24): photos/include.json holds the choices made there. "off" is a photo
// taken off the site by hand (its file stays); "on" is a digital photo shown anyway. a repeat of another picture
// (same.json) never shows, whatever this file says.
async function photoInclude() {
  try { const r = await fetch('photos/include.json', { cache: 'no-cache' }); if (r.ok) { const j = await r.json(); return { off: new Set(j.off || []), on: new Set(j.on || []) }; } } catch (e) {}
  return { off: new Set(), on: new Set() };
}
async function photoDetails() {
  try { const r = await fetch('photos/details.json', { cache: 'no-cache' }); if (r.ok) return await r.json(); } catch (e) {}
  return {};
}
// rule: one picture never shows twice on a page. photos/same.json (written by tools/photos.py) names every file that
// is the same picture as another under a different name, for example a still from a reel that repeats a photo.
// such a copy is left out whenever its original is in the list, so the home wheel and photo dump only ever draw
// different pictures. a name listed twice is also kept once.
async function photoList() {
  try {
    const cached = sessionStorage.getItem('photo-list-v4');
    if (cached) return JSON.parse(cached);
  } catch (e) {}
  let names = [];
  try {
    const r = await fetch('photos.json', { cache: 'no-cache' });
    if (r.ok) names = (await r.json()).filter(isPhoto).sort();
  } catch (e) {}
  if (!names.length) try {
    const r = await fetch('https://api.github.com/repos/' + REPO + '/contents/photos');
    if (r.ok) names = (await r.json()).filter(f => f.type === 'file' && isPhoto(f.name)).map(f => f.name).sort();
  } catch (e) {}
  const inc = await photoInclude();
  names = names.filter(n => !inc.off.has(n));
  if (!SHOW_DIGITAL && names.length) { const details = await photoDetails(); names = names.filter(n => inc.on.has(n) || !isDigital(n, details)); }
  let same = {};
  try { const r = await fetch('photos/same.json', { cache: 'no-cache' }); if (r.ok) same = await r.json(); } catch (e) {}
  const here = new Set(names);
  const original = name => { const seen = new Set(); while (same[name] && here.has(same[name]) && !seen.has(name)) { seen.add(name); name = same[name]; } return name; };
  names = [...here].filter(name => original(name) === name);
  if (names.length) try { sessionStorage.setItem('photo-list-v4', JSON.stringify(names)); } catch (e) {}
  return names;
}
// rule: two photos of the same people never sit side by side (Logan, 2026-12-01). they may share a page.
// photos/apart.json (written by tools/photos.py) lists groups of file names that must not be neighbours. it says
// nothing about who is in them: that list is kept off the site. a photo in no group has nobody to keep apart from.
async function peopleIn() {
  let groups = [];
  try { const r = await fetch('photos/apart.json', { cache: 'no-cache' }); if (r.ok) groups = await r.json(); } catch (e) {}
  const of = {};
  if (Array.isArray(groups)) groups.forEach((g, i) => Array.isArray(g) && g.forEach(name => { of[name] = 'g' + i; }));
  return name => of[name] || '';
}
// keeps the order given, except where two neighbours show the same people: then the next photo that does not is
// brought forward between them. when every photo left shows the same people, they stay neighbours.
const apart = (list, who) => {
  const left = list.slice(), out = [];
  while (left.length) {
    const last = out.length ? who(out[out.length - 1]) : '';
    let k = left.findIndex(x => !last || who(x) !== last);
    out.push(left.splice(k < 0 ? 0 : k, 1)[0]);
  }
  return out;
};
// alt text (photos/alt.json): what is in each film photo, the place, the film and the camera, for screen readers and
// search. a photo not listed there falls back to its file name, as before.
let ALT = {};
const altReady = fetch('photos/alt.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(j => { ALT = j || {}; }).catch(() => {});
const altOf = name => (typeof ALT[name] === 'string' && ALT[name]) ? ALT[name] + ', film photograph by claire tian' : describe(name) + ', a film photograph by claire tian';
const shortOf = name => (typeof ALT[name] === 'string' && ALT[name]) ? ALT[name].split(',')[0] : describe(name);
const describe = name => name.replace(/\.[^.]+$/, '').replace(/^\d{4}[-_.]?\d{2}[-_.]?\d{0,2}[-_.]?/, '').replace(/[-_]+/g, ' ').trim() || 'photograph';
// photos have no caption under them (Logan, 2026-12-01): no numbers, no dates, no "35mm".
// photos/sizes.json (written by tools/photos.py): each photo's pixel size and the lighter widths made from it.
// With it, the browser is offered every size and fetches the smallest one that is sharp on the screen in use:
// the full high-resolution copy on a high-density screen or a photo's own page, a light one on an ordinary screen.
// Without it (an old cache, a failed fetch) the full copy loads, as before.
async function photoSizes() {
  try {
    const cached = sessionStorage.getItem('photo-sizes');
    if (cached) return JSON.parse(cached);
  } catch (e) {}
  let sizes = {};
  try {
    const r = await fetch('photos/sizes.json', { cache: 'no-cache' });
    if (r.ok) sizes = await r.json();
  } catch (e) {}
  if (Object.keys(sizes).length) try { sessionStorage.setItem('photo-sizes', JSON.stringify(sizes)); } catch (e) {}
  return sizes;
}
// how wide a frame is drawn, in CSS pixels (from --frame-h and --one-h in styles.css, a frame being 2 by 3)
const GRID_SIZES = '(max-width: 720px) 39vh, (max-width: 1000px) calc(46.7vw - 117px), calc(30.7vw - 77px)';
const EVERY_SIZES = '(max-width: 720px) calc(50vw - 24px), (max-width: 1000px) calc(50vw - 150px), calc(33vw - 110px)';
// photo page: the photo in its own shape, so a landscape one is drawn wider (up to the room left beside its facts)
const ONE_SIZES = '(max-width: 720px) calc(100vw - 36px), calc(100vw - 230px - 40ch)';
// photo dump: one height for every photo, so a landscape one is drawn about twice as wide as a portrait one
const DUMP_SIZES = '(max-width: 720px) calc(100vw - 36px), 60vw';
const setPhoto = (img, name, info, sizes) => {
  const file = encodeURIComponent(name);
  if (info && info.w) {
    img.width = info.w; img.height = info.h;
    if (info.widths && info.widths.length) {
      img.sizes = sizes;
      img.srcset = info.widths.map(w => 'photos/w' + w + '/' + file + ' ' + w + 'w').concat('photos/' + file + ' ' + info.w + 'w').join(', ');
    }
  }
  img.src = 'photos/' + file;
};
const figure = (name, link, info, sizes = GRID_SIZES) => {
  const f = document.createElement('figure'); f.dataset.name = name;
  // the frame is a link on home and photo dump (Logan, 2026-12-09: home photos open their page too): a click opens
  // that photo's own page, with its date, location, camera and film
  const frame = document.createElement(link ? 'a' : 'div'); frame.className = 'frame fit';
  if (link) { frame.href = 'photo.html?p=' + encodeURIComponent(name); frame.setAttribute('aria-label', 'open ' + shortOf(name)); }
  const img = new Image(); img.alt = altOf(name); img.loading = 'lazy'; img.decoding = 'async';
  setPhoto(img, name, info, sizes);
  frame.append(img);
  f.append(frame);
  return f;
};

// home: three frames, still, each a link to its photo's page, drawn from the photos folder in a new random order on every page load.
if (reel) (async () => {
  const [names, info] = await Promise.all([photoList(), photoSizes(), altReady]);
  if (names.length) {
    reel.querySelectorAll('figure').forEach(f => f.remove());
    names.forEach(name => reel.append(figure(name, true, info[name])));
  }
  let figs = [...reel.querySelectorAll('figure')];
  for (let i = figs.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [figs[i], figs[k]] = [figs[k], figs[i]]; }
  const who = await peopleIn();
  figs = apart(figs, f => who(f.dataset.name || ''));
  const per = Math.min(HOME, figs.length);
  const turn = 0;
  const show = () => {
    const start = turn * per;
    figs.forEach((_, k) => {
      const f = figs[(start + k) % figs.length];
      f.hidden = k >= per;
      reel.append(f);
    });
    reel.scrollLeft = 0;
  };
  show();
})();

// portrait and landscape photos spread through the photo dump (Logan, 2026-12-14: "mix up the photos so that the
// portrait and landscapes are better mixed", then "do not make it such an obvious repeat"): each shape keeps its
// newest-first order and gets an even share of places, then every photo is nudged a little earlier or later by an
// amount fixed by its file name, so the mix is even overall but never a regular pattern. same order on every load.
const nudge = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000 - .5; };
const mixShapes = (list, info) => {
  const wide = n => info[n] && info[n].w > info[n].h;
  const place = group => group.map((n, i) => [(i + .5 + nudge(n) * 1.5) / group.length, n]);
  return place(list.filter(wide)).concat(place(list.filter(n => !wide(n)))).sort((a, b) => a[0] - b[0]).map(x => x[1]);
};
// photo dump: every active photo, newest first, by file name (Logan, 2026-12-14: "expand carousel to show all active
// photos"; was the newest 20). it reads photoList, so copies of one picture and hidden digital photos stay out and no
// picture shows twice. neighbours with the same people are moved apart.
const recent = document.querySelector('.recent');
if (recent) (async () => {
  const [list, info, who] = await Promise.all([photoList(), photoSizes(), peopleIn(), altReady]);
  const names = apart(mixShapes(list.slice().reverse(), info), who);
  if (!names.length) return;
  recent.querySelectorAll('figure').forEach(f => f.remove());
  // each picture keeps its own shape, never cropped (Logan, 2026-12-14): the frame takes the photo's width over height,
  // so at one height a landscape photo is wider than a portrait one, as on petra-collins.com/artwork
  names.forEach(name => {
    const f = figure(name, true, info[name], DUMP_SIZES), i = info[name];
    if (i && i.w && i.h) f.querySelector('.frame').style.setProperty('--ar', (i.w / i.h).toFixed(4));
    recent.append(f);
  });
})();

// /index (Logan, 2026-12-13): every photo the site shows, large, newest first, each a link to its own page. it reads the
// same list as home and photo dump (photoList), so whatever is hidden there (copies of one picture, digital photos)
// is hidden here too, and no picture shows twice. neighbours with the same people are moved apart, as everywhere.
const every = ALL && document.getElementById('every');
if (every) (async () => {
  const [list, info, who] = await Promise.all([photoList(), photoSizes(), peopleIn(), altReady]);
  apart(list.slice().reverse(), who).forEach(name => every.append(figure(name, true, info[name], EVERY_SIZES)));
})();
// the editor for /index (Logan, 2026-12-24): a small "edit" in the corner asks for the admin code, then lets photos be
// added and taken off or put back. it loads only at /index, never on home.
if (ALL) { const s = document.createElement('script'); s.src = 'admin.js?v=1'; document.body.append(s); }

// one photograph: photo.html?p=<file name>. its details are read from photos/details.json, where an entry is
// named for one file, or for a whole set (the file name without its number). what is not written there stays a dash.
const single = document.querySelector('.one');
if (single) (async () => {
  const q = new URLSearchParams(location.search);
  const name = q.get('p') || '';
  const miss = () => { single.querySelector('.single').hidden = true; single.querySelector('.gone').hidden = false; };
  if (!/^[\w.-]+$/.test(name) || !isPhoto(name)) return miss();
  const img = single.querySelector('img');
  await altReady;
  img.onerror = miss; img.alt = altOf(name);
  const info = (await photoSizes())[name];
  // the photo keeps its own shape and colour, never cropped (Logan, 2026-12-14: "display the image in its original
  // format and orientation"): the frame takes the photo's width over height, as on photo dump
  if (info && info.w && info.h) {
    single.querySelector('.frame').style.setProperty('--ar', (info.w / info.h).toFixed(4));
    document.body.style.setProperty('--ar', (info.w / info.h).toFixed(4));   // the menu lines up with the photo's top (styles.css)
  }
  setPhoto(img, name, info, ONE_SIZES);
  document.title = shortOf(name) + ' · claire tian';
  const md = document.querySelector('meta[name=description]'); if (md && ALT[name]) md.content = altOf(name) + '.';
  // "close" goes back to where the photo was opened from, or home when the page was opened directly
  single.querySelector('.close').addEventListener('click', e => {
    let here = false; try { here = new URL(document.referrer).origin === location.origin; } catch (err) {}
    if (here && history.length > 1) { e.preventDefault(); history.back(); }
  });
  const all = await photoDetails();
  const inc = await photoInclude();
  if (inc.off.has(name) || (!SHOW_DIGITAL && !inc.on.has(name) && isDigital(name, all))) return miss();
  const facts = Object.assign({}, all[setOf(name)], all[name]);
  single.querySelectorAll('dd[data-k]').forEach(dd => { const v = String(facts[dd.dataset.k] || '').trim(); if (v) dd.textContent = v; });
})();
