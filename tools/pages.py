#!/usr/bin/env python3
"""Writes the written pages of www.claire-tian.com: about, stories (one page per roll), and film (how a film
session works, the sessions and fees, and the film faq). Run from the repo folder:  python3 tools/pages.py

The pages are plain static html, so search engines read every word and every alt text without running a script.
Edit the words here, run this script, and commit the html it writes along with this file.

Claire's own words: anything only Claire can say (her story, her turnaround times, her client quotes) is a TODO
below. A TODO shows on the page as a dashed box marked "for claire", and a page with any TODO left in it is kept out
of search (robots noindex) and out of sitemap.xml until it is filled. Fill a TODO by replacing TODO("...") with
plain text, then run this script again.

Facts used here come only from the site itself: photos/details.json (date, place, camera, film), photos/alt.json
(what is in each frame), the sessions and fees in book.js, the booking fee in pay.html, and the prints rules in
terms.html. Places that are not in photos/details.json are not named, even where the photo looks like one.
"""
import html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://www.claire-tian.com'
CSS_V = 67
JS_V = '1'
TODAY = '2026-12-13'


class TODO(str):
    """words only claire can give. shown as a dashed "for claire" box; keeps the page out of search."""


def esc(s):
    return html.escape(str(s), quote=True)


def text(s):
    """a paragraph's words, or a TODO box"""
    if isinstance(s, TODO):
        return '<span class="todo"><span class="todo-k">for claire:</span> ' + esc(s) + '</span>'
    return esc(s)


def load(name):
    with open(os.path.join(ROOT, name)) as f:
        return json.load(f)


DETAILS = load('photos/details.json')
ALT = load('photos/alt.json')
SIZES = load('photos/sizes.json')
SAME = load('photos/same.json')


def set_of(name):
    return re.sub(r'[-_]\d+$', '', name.rsplit('.', 1)[0])


def facts_of(name):
    f = dict(DETAILS.get(set_of(name), {}))
    f.update(DETAILS.get(name, {}))
    return f


def short(name):
    return ALT.get(name, name).split(',')[0]


# ---- the stories: one page per roll ---------------------------------------------------------------------------------
# frames are listed in the order they show. only film photos (not "digital" in photos/details.json), and never a copy
# of another frame (photos/same.json).
STORIES = [
    {
        'slug': 'tokyo-on-film',
        'title': 'tokyo on film',
        'place': 'tokyo',
        'when': 'october 2026',
        'date': '2026-10-20',
        'camera': 'nikon fg',
        'film': 'kodak portra 400, harman phoenix',
        'frames': ['2026-10-20-tokyo-on-film-03.webp', '2026-10-20-tokyo-on-film-05.webp',
                   '2026-10-20-tokyo-on-film-04.webp', '2026-10-20-tokyo-on-film-06.webp',
                   '2026-10-20-tokyo-on-film-08.webp'],
        'lede': 'five frames from tokyo, october 2026, on a nikon fg. the daylight frames are on kodak portra 400; '
                'the dusk and night frames, and the pagoda at senso-ji, are on harman phoenix, which runs warm and red and leaves '
                'the grain in.',
        'note': TODO('two or three lines on this roll: what you went looking for in tokyo, and one moment you remember '
                     'from behind the camera.'),
        'description': 'tokyo on film: an old shopfront, a crosswalk at dusk, station stairs at night and the pagoda at senso-ji, '
                       'shot on 35mm with a nikon fg on kodak portra 400 and harman phoenix by claire tian.',
    },
    {
        'slug': 'prague-on-film',
        'title': 'prague on film',
        'place': 'prague',
        'when': 'august 2026',
        'date': '2026-08-30',
        'camera': 'nikon fg',
        'film': 'kodak portra 400',
        'frames': ['2026-08-30-prague-on-film-1.webp', '2026-08-30-prague-on-film-2.webp'],
        'lede': 'two frames from prague, august 2026, on a nikon fg and kodak portra 400: the rooftops below the '
                'castle at the end of the day, and the strahov library under its painted ceiling.',
        'note': TODO('a few lines on prague: why these two frames made the cut.'),
        'description': 'prague on film: the castle and st. vitus cathedral above red rooftops, and a baroque library '
                       'hall at strahov, shot on 35mm kodak portra 400 with a nikon fg by claire tian.',
    },
    {
        'slug': 'portugal-on-film',
        'title': 'sintra on film',
        'place': 'sintra, portugal',
        'when': 'july 2026',
        'date': '2026-07-02',
        'camera': 'nikon fe',
        'film': 'kodak portra 400',
        'frames': ['2026-07-02-enchanted-in-portugal-03.webp', '2026-07-02-enchanted-in-portugal-02.webp',
                   '2026-07-02-enchanted-in-portugal-14.webp', '2026-07-02-enchanted-in-portugal-15.webp',
                   '2026-07-02-enchanted-in-portugal-16.webp'],
        'lede': 'five frames from sintra, portugal, july 2026, on a nikon fe and kodak portra 400: gardens, moss and stone, '
                'a passage through the rocks, and fog over the atlantic.',
        'note': TODO('a few lines on this trip, and the name of the gardens if you want it on the page.'),
        'description': 'sintra, portugal on film: tiled garden walls, mossy stone, a rock passage and sea fog over the '
                       'atlantic, shot on 35mm kodak portra 400 with a nikon fe by claire tian.',
    },
    {
        'slug': 'cayman-islands-wedding-on-film',
        'title': 'a wedding in the cayman islands, on film',
        'place': 'cayman islands',
        'when': 'october 2026',
        'date': '2026-10-10',
        'camera': 'nikon fm',
        'film': 'kodak t-max 100 (black and white)',
        'frames': ['2026-10-10-caymans-wedding-04.webp', '2026-10-10-caymans-wedding-02.webp'],
        'lede': 'two frames from a wedding in the cayman islands, october 2026, on a nikon fm and kodak t-max 100, '
                'a fine-grained black and white film: the garden before, and the dancing after dark.',
        'note': TODO('a few lines on shooting this wedding on black and white film, and whether the couple are happy '
                     'to be named or quoted.'),
        'description': 'a destination wedding in the cayman islands on 35mm black and white film: kodak t-max 100 '
                       'and a nikon fm. film wedding photography by claire tian, new york city.',
        'wedding': True,
    },
    {
        'slug': 'lima-and-beyond-on-film',
        'title': 'lima and beyond, on film',
        'place': 'lima, shanghai, vienna and japan',
        'when': 'added december 2026',
        'date': '2026-12-13',
        'camera': TODO('which camera or cameras'),
        'film': '35mm film',
        'frames': ['2026-12-13-on-film-01.webp', '2026-12-13-on-film-05.webp', '2026-12-13-on-film-06.webp',
                   '2026-12-13-on-film-07.webp', '2026-12-13-on-film-09.webp', '2026-12-13-on-film-08.webp',
                   '2026-12-13-on-film-04.webp', '2026-12-13-on-film-02.webp', '2026-12-13-on-film-03.webp',
                   '2026-12-13-on-film-12.webp', '2026-12-13-on-film-10.webp', '2026-12-13-on-film-11.webp',
                   '2026-12-13-on-film-13.webp', '2026-12-13-on-film-14.webp', '2026-12-13-on-film-15.webp',
                   '2026-12-13-on-film-17.webp'],
        'lede': 'sixteen frames on 35mm: the pier at miraflores, the beach and a street cook in lima, a candy shop in shanghai, a '
                'market in vienna, and night festivals and train windows in japan.',
        'note': TODO('when these were shot, which film stocks, and where the red-brick street frame was taken.'),
        'description': 'lima, shanghai, vienna and japan on 35mm film: the miraflores pier at dusk, a street cook, a fish market, '
                       'festivals at night and a train window, by claire tian, film photographer in new york city.',
    },
]


# ---- the film page: how it works, the sessions, the faq -------------------------------------------------------------
# the sessions and fees are the ones in book.js (SERVICES); keep the two in step.
SESSIONS = [
    ('photo walk', 'photo-walk', [('time', '90 min'), ('film', '1 roll, yours'), ('people', 'small group'), ('fee', '45 each')]),
    ('mini', 'mini', [('time', '30 min'), ('film', '1 roll'), ('scans', '10–12'), ('fee', '150')]),
    ('half day', 'half-day', [('time', '1 hour'), ('film', '2 rolls'), ('scans', '25–35'), ('fee', '350')]),
    ('all day', 'all-day', [('time', '6 hours'), ('film', '8 rolls'), ('what', 'an ordinary day'), ('fee', '1,200')]),
    ('a walk in the park', 'a-walk-in-the-park', [('time', '2 hours'), ('film', '4 rolls'), ('fee', '950')]),
    ('wedding', 'wedding', [('time', '6–8 hours'), ('film', '15–20 rolls'), ('fee', 'from 3,500')]),
    ('headshot and half shoot', 'headshot-and-half-shoot', [('time', 'half / full day'), ('fee', 'from 800 + licence')]),
    ('something special', 'something-special', [('what', 'something special'), ('fee', 'tbd')]),
]

# the process really is a sequence, so it is numbered
STEPS = [
    ('pick a session', 'on the bookings page, roll the wheel to the session you want and see what it includes.'),
    ('pick a date and send', 'choose a day on the calendar, say where, and leave your email. holidays are off.'),
    ('hold it with the booking fee', 'a $150 booking fee holds your request while claire decides. it is refundable '
                                     'if claire does not confirm the booking.'),
    ('the shoot', TODO('what a session is like on the day: how long before you relax, what to wear, what you do and '
                       'what claire does.')),
    ('developing and scanning', TODO('who develops and scans the film, and how long it takes from the shoot to your '
                                     'scans.')),
    ('your photos', TODO('how the scans reach the client (a gallery link, a download), and whether prints or the '
                         'negatives can come too.')),
]

# answered: written from what the site already says, or true of film for everyone. TODO: only claire can answer.
FAQ = [
    ('why shoot film?',
     'film records light on silver and dye, not on a sensor. highlights fade softly instead of clipping, skin '
     'takes on colour that is hard to fake later, and the grain is part of the picture. a roll holds about 36 '
     'frames, so every frame is chosen: no one looks at a screen between shots, and people stop performing for it.'),
    ('film or digital: which is better?',
     'neither, for everyone. digital is instant and limitless. film is slower and fixed: you wait for the scans, '
     'and you get fewer frames. what you get back is a look that comes from the material itself, made once, in '
     'camera.'),
    ('which films does claire use?',
     'mostly 35mm. kodak portra 400 for colour, known for natural skin tones and soft contrast. kodak t-max 100 '
     'for black and white, a fine-grained film used here for a wedding. harman phoenix for some night and dusk '
     'frames in tokyo: a newer colour film that runs warm and red, with strong grain.'),
    ('how many photos do i get?',
     'it depends on the session and the light. a mini is one roll and about 10 to 12 scans. a half day is two '
     'rolls and about 25 to 35 scans. a wedding runs 15 to 20 rolls.'),
    ('how long until i see my photos?',
     TODO('the usual time from the shoot to the scans, and how long a wedding takes.')),
    ('what does it cost?',
     'a photo walk is 45 each, a mini 150, a half day 350, a walk in the park 950, all day 1,200, and a wedding '
     'from 3,500. a headshot and half shoot starts at 800 plus a licence. the fee for each is on the bookings '
     'page.'),
    ('how does the booking fee work?',
     'sending a booking takes you to a $150 booking fee, which holds your request while claire decides. if claire '
     'does not confirm the booking, it is refunded. for a photo walk or a mini, the whole price is paid then.'),
    ('can i buy prints?',
     'yes. prints are numbered editions of 10, made to order. see the prints page.'),
    ('do you travel?',
     TODO('whether you shoot outside new york city, and how travel is charged.')),
    ('are the photos edited?',
     TODO('what happens to a scan before it reaches the client: colour, dust, cropping, or nothing.')),
    ('what if it rains?',
     TODO('what happens to an outdoor session if the weather turns.')),
]

QUOTES = TODO('two or three short quotes from clients, with their first name and the kind of session. only with '
              'their permission.')

ABOUT = {
    'lede': 'claire tian is a film photographer in new york city. she photographs people, weddings and travel on '
            '35mm film.',
    'story': [
        TODO('in your own words: how you started shooting film, and what you look for in a frame.'),
        TODO('what a session with you is like, for someone who has never been photographed on film.'),
        TODO('anything you want people to know about you outside photography, if anything.'),
    ],
    'facts': [('based in', 'new york city'), ('shoots on', '35mm film'), ('cameras', 'nikon fe, nikon fg, nikon fm'),
              ('films', 'portra 400, t-max 100, harman phoenix'), ('for', 'portraits, weddings, photo walks, travel')],
    'photo': '2026-10-10-caymans-wedding-02.webp',
}


# ---- page parts ---------------------------------------------------------------------------------------------------
def has_todo(*vals):
    for v in vals:
        if isinstance(v, TODO):
            return True
        if isinstance(v, (list, tuple)):
            if has_todo(*v):
                return True
        if isinstance(v, dict):
            if has_todo(*v.values()):
                return True
    return False


def head(title, description, path, jsonld, noindex, image=None):
    url = SITE + path
    img = image or SITE + '/og-image.jpg'
    robots = '<meta name="robots" content="noindex, follow">\n' if noindex else ''
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<!-- written by tools/pages.py: edit the words there and run it again, not here -->
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
{robots}<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="claire tian">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(description)}">
<meta name="twitter:image" content="{img}">
<script type="application/ld+json">{json.dumps(jsonld, ensure_ascii=False)}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css?v={CSS_V}">
</head>
'''


NAV = [('/photodump', 'photo dump'), ('/stories.html', 'stories'), ('/book.html', 'bookings'),
       ('/about.html', 'about'), ('/contact.html', 'contact')]


def side(here):
    links = '\n'.join(f'      <a href="{h}"{" aria-current=\"page\"" if h == here else ""}>{t}</a>' for h, t in NAV)
    return f'''<body class="pages">
  <aside class="side">
    <p class="name"><a href="/">claire tian</a></p>
    <nav aria-label="Main">
{links}
    </nav>
    <div class="foot">© <span id="yr"></span> claire tian.<br>all rights reserved.<br><a class="pv" href="/terms.html">terms</a> <a class="pv acct" href="/account.html">join</a></div>
  </aside>
  <a class="ig" href="https://www.instagram.com/clairetianofficial/" target="_blank" rel="noopener" aria-label="claire tian on instagram">ig</a>
'''


FOOT = f'''
<script src="/auth.js?v=1"></script>
<script src="/pages.js?v={JS_V}"></script>
<script src="/stats.js?v=7" defer></script>
</body>
</html>
'''

PERSON = {'@type': 'Person', '@id': SITE + '/#claire', 'name': 'Claire Tian', 'url': SITE + '/'}


def srcset(name):
    info = SIZES.get(name) or {}
    f = name
    parts = ['/photos/w%d/%s %dw' % (w, f, w) for w in info.get('widths', [])]
    if info.get('w'):
        parts.append('/photos/%s %dw' % (f, info['w']))
    wh = f' width="{info["w"]}" height="{info["h"]}"' if info.get('w') else ''
    return (', '.join(parts), wh)


def frame(name, n=None, stock=None, first=False):
    ss, wh = srcset(name)
    alt = ALT.get(name, short(name)) + ', film photograph by claire tian'
    edge = ''
    if n is not None:
        edge = f'<span class="edge" aria-hidden="true">{esc(stock or "35mm")} &#9656; {n:02d}</span>'
    load = 'eager' if first else 'lazy'
    return f'''    <figure class="shot">
      {edge}
      <a class="frame fit" href="/photo.html?p={esc(name)}" aria-label="open {esc(short(name))}"><img src="/photos/{esc(name)}" srcset="{ss}" sizes="(max-width: 720px) 39vh, calc(30.7vw - 77px)"{wh} alt="{esc(alt)}" loading="{load}" decoding="async"></a>
      <figcaption>{esc(short(name))}</figcaption>
    </figure>'''


def stock_of(name):
    film = str(facts_of(name).get('film', '')).strip()
    return film or '35mm'


def facts_dl(rows):
    out = ['      <dl class="facts">']
    for k, v in rows:
        out.append(f'        <div><dt>{esc(k)}</dt><dd>{text(v)}</dd></div>')
    out.append('      </dl>')
    return '\n'.join(out)


def write(path, body):
    full = os.path.join(ROOT, path.lstrip('/'))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, 'w') as f:
        f.write(body)
    return full


# ---- the pages ----------------------------------------------------------------------------------------------------
def story_page(s, i):
    path = f'/stories/{s["slug"]}.html'
    nxt = STORIES[(i + 1) % len(STORIES)]
    noindex = has_todo(s['note'], s['camera'])
    title = f'{s["title"]} · claire tian, film photographer'
    cover = SITE + '/photos/' + s['frames'][0]
    gallery = {
        '@context': 'https://schema.org',
        '@graph': [
            {'@type': 'ImageGallery', '@id': SITE + path + '#gallery', 'name': s['title'], 'url': SITE + path,
             'description': s['description'], 'author': PERSON, 'inLanguage': 'en',
             'contentLocation': {'@type': 'Place', 'name': s['place']},
             'associatedMedia': [
                 {'@type': 'ImageObject', 'contentUrl': SITE + '/photos/' + f, 'description': ALT.get(f, short(f)),
                  'creator': PERSON, 'copyrightHolder': PERSON, 'creditText': 'claire tian',
                  'copyrightNotice': '© claire tian, all rights reserved',
                  'contentLocation': {'@type': 'Place', 'name': str(facts_of(f).get('location') or s['place'])}}
                 for f in s['frames']]},
            {'@type': 'BreadcrumbList', 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'claire tian', 'item': SITE + '/'},
                {'@type': 'ListItem', 'position': 2, 'name': 'stories', 'item': SITE + '/stories.html'},
                {'@type': 'ListItem', 'position': 3, 'name': s['title'], 'item': SITE + path}]},
        ]}
    intro = f'''    <section class="col lead">
      <h1>{esc(s["title"])}</h1>
      <p>{text(s["lede"])}</p>
      <p>{text(s["note"])}</p>
{facts_dl([("when", s["when"]), ("where", s["place"]), ("camera", s["camera"]), ("film", s["film"]), ("frames", str(len(s["frames"])))])}
      <p class="links"><a class="go" href="/book.html">book a film session</a> <a class="go" href="/film.html">how film works</a></p>
    </section>'''
    frames = '\n'.join(frame(f, k + 1, stock_of(f), k < 2) for k, f in enumerate(s['frames']))
    end = f'''    <section class="col end">
      <p class="k">next roll</p>
      <p><a class="go" href="/stories/{nxt["slug"]}.html">{esc(nxt["title"])}</a></p>
      <p class="k">or</p>
      <p><a class="go" href="/stories.html">every story</a></p>
      <p><a class="go" href="/book.html">{"book your wedding on film" if s.get("wedding") else "book a film session in new york"}</a></p>
    </section>'''
    body = (head(title, s['description'], path, gallery, noindex, cover) + side('/stories.html') +
            f'''
  <main class="strip roll" tabindex="0" aria-label="{esc(s["title"])}, scroll sideways">
{intro}
{frames}
{end}
  </main>
''' + FOOT)
    return path, write(path, body), noindex


def stories_index():
    path = '/stories.html'
    title = 'stories · claire tian, film photographer in new york city'
    desc = ('stories on film by claire tian: tokyo, prague, portugal, lima and a wedding in the cayman islands, '
            'each roll with its camera and film stock.')
    ld = {'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'stories', 'url': SITE + path,
          'description': desc, 'author': PERSON,
          'hasPart': [{'@type': 'ImageGallery', 'name': s['title'], 'url': SITE + f'/stories/{s["slug"]}.html'}
                      for s in STORIES]}
    items = []
    for k, s in enumerate(STORIES):
        f = s['frames'][0]
        ss, wh = srcset(f)
        alt = ALT.get(f, short(f)) + ', film photograph by claire tian'
        items.append(f'''    <figure class="shot">
      <span class="edge" aria-hidden="true">{esc(s["when"])} &#9656; {len(s["frames"])} frames</span>
      <a class="frame fit" href="/stories/{s["slug"]}.html"><img src="/photos/{esc(f)}" srcset="{ss}" sizes="(max-width: 720px) 39vh, calc(30.7vw - 77px)"{wh} alt="{esc(alt)}" loading="{"eager" if k < 3 else "lazy"}" decoding="async"></a>
      <figcaption><a href="/stories/{s["slug"]}.html">{esc(s["title"])}</a></figcaption>
    </figure>''')
    body = (head(title, desc, path, ld, False) + side('/stories.html') + f'''
  <main class="strip roll" tabindex="0" aria-label="stories, scroll sideways">
    <section class="col lead">
      <h1>stories</h1>
      <p>one page for each roll: where it was shot, on which camera and which film, frame by frame.</p>
    </section>
{chr(10).join(items)}
  </main>
''' + FOOT)
    return path, write(path, body), False


def about_page():
    path = '/about.html'
    noindex = has_todo(ABOUT['story'])
    title = 'about claire tian · film photographer in new york city'
    desc = ('about claire tian, a film photographer in new york city: people, weddings and travel on 35mm film, '
            'on nikon cameras with kodak portra 400, t-max 100 and harman phoenix.')
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'AboutPage', 'url': SITE + path, 'name': 'about claire tian', 'about': {'@id': SITE + '/#claire'}},
        {'@type': 'Person', '@id': SITE + '/#claire', 'name': 'Claire Tian', 'url': SITE + '/',
         'jobTitle': 'Film photographer', 'homeLocation': {'@type': 'City', 'name': 'New York City'},
         'knowsAbout': ['film photography', '35mm film', 'wedding photography', 'portrait sessions',
                        'Kodak Portra 400', 'Kodak T-Max 100', 'Harman Phoenix'],
         'sameAs': ['https://www.instagram.com/clairetianofficial/']}]}
    story = '\n'.join(f'      <p>{text(p)}</p>' for p in ABOUT['story'])
    body = (head(title, desc, path, ld, noindex) + side('/about.html') + f'''
  <main class="strip about" tabindex="0" aria-label="about claire tian, scroll sideways">
{frame(ABOUT["photo"], first=True)}
    <section class="col lead">
      <h1>about claire tian</h1>
      <p>{text(ABOUT["lede"])}</p>
{story}
    </section>
    <section class="col">
{facts_dl(ABOUT["facts"])}
      <p class="links"><a class="go" href="/stories.html">see the stories</a> <a class="go" href="/film.html">how a film session works</a> <a class="go" href="/book.html">book</a></p>
    </section>
  </main>
''' + FOOT)
    return path, write(path, body), noindex


def film_page():
    path = '/film.html'
    noindex = has_todo([t for _, t in STEPS], [a for _, a in FAQ], QUOTES)
    title = 'film photography sessions in new york city: how it works · claire tian'
    desc = ('how a film photography session with claire tian works in new york city: sessions and fees, the '
            'booking fee, developing and scans, and why film. film portraits, minis, photo walks and weddings.')
    answered = [(q, a) for q, a in FAQ if not isinstance(a, TODO)]
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'FAQPage', 'url': SITE + path,
         'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}}
                        for q, a in answered]},
        {'@type': 'ProfessionalService', '@id': SITE + '/#studio', 'name': 'claire tian · film photographer',
         'url': SITE + '/', 'areaServed': {'@type': 'City', 'name': 'New York City'}, 'founder': {'@id': SITE + '/#claire'},
         'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'film sessions', 'itemListElement': [
             {'@type': 'Offer', 'name': n, 'url': SITE + '/book.html#' + slug, 'priceCurrency': 'USD',
              **({'price': re.sub(r'\D', '', dict(rows)['fee'])} if re.fullmatch(r'[\d,]+( each)?', dict(rows).get('fee', '')) else {}),
              'itemOffered': {'@type': 'Service', 'name': 'film photography: ' + n}}
             for n, slug, rows in SESSIONS]}}]}
    steps = '\n'.join(f'        <li><span class="k">{esc(t)}</span> {text(d)}</li>' for t, d in STEPS)
    sess = [f'      <h3><a href="/book.html#{slug}">{esc(n)}</a></h3>\n' + facts_dl(rows) for n, slug, rows in SESSIONS]
    half = (len(sess) + 1) // 2
    sessions = '\n'.join(sess[:half]) + '\n    </section>\n    <section class="col">\n' + '\n'.join(sess[half:])
    # the faq in columns of about 650 characters, so each column fits the height of the strip
    cols, cur, n = [], [], 0
    for q, a in FAQ:
        size = len(q) + len(a)
        if cur and n + size > 650:
            cols.append(cur); cur, n = [], 0
        cur.append(f'      <h3>{esc(q)}</h3>\n      <p>{text(a)}</p>'); n += size
    if cur:
        cols.append(cur)
    faq = '\n    </section>\n    <section class="col faq">\n'.join('\n'.join(c) for c in cols)
    body = (head(title, desc, path, ld, noindex) + side('/book.html') + f'''
  <main class="strip film" tabindex="0" aria-label="how a film session works, scroll sideways">
    <section class="col lead">
      <h1>film sessions in new york: how it works</h1>
      <p>every session is shot on film and scanned after. it takes longer than digital, and that is most of the point.</p>
      <h2>the process</h2>
      <ol class="steps">
{steps}
      </ol>
    </section>
    <section class="col">
      <h2>sessions and fees</h2>
{sessions}
      <p class="links"><a class="go" href="/book.html">book a session</a></p>
    </section>
    <section class="col faq">
      <h2>questions about film</h2>
{faq}
    </section>
    <section class="col end">
      <h2>from clients</h2>
      <p>{text(QUOTES)}</p>
      <p><a class="go" href="/book.html">book a film session</a></p>
      <p><a class="go" href="/stories.html">see the stories</a></p>
    </section>
  </main>
''' + FOOT)
    return path, write(path, body), noindex


def sitemap(pages):
    """adds the new pages to sitemap.xml (and takes out any that still wait on claire's words)"""
    p = os.path.join(ROOT, 'sitemap.xml')
    with open(p) as f:
        xml = f.read()
    for path, _, noindex in pages:
        loc = SITE + path
        block = re.compile(r'\s*<url>\s*<loc>' + re.escape(loc) + r'</loc>.*?</url>', re.S)
        xml = block.sub('', xml)
        if noindex:
            continue
        imgs = ''
        if path.startswith('/stories/'):
            s = next(s for s in STORIES if path.endswith(s['slug'] + '.html'))
            imgs = ''.join(f'\n    <image:image><image:loc>{SITE}/photos/{f}</image:loc></image:image>' for f in s['frames'])
        xml = xml.replace('</urlset>', f'  <url>\n    <loc>{loc}</loc>\n    <lastmod>{TODAY}</lastmod>{imgs}\n  </url>\n</urlset>')
    with open(p, 'w') as f:
        f.write(xml)


if __name__ == '__main__':
    out = [story_page(s, i) for i, s in enumerate(STORIES)]
    out += [stories_index(), about_page(), film_page()]
    sitemap(out)
    for path, _, noindex in out:
        print(('waits on claire (noindex)  ' if noindex else 'in search                  ') + path)
