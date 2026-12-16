# Claire-Tian

A development project starting with a website, expanding into social media management, and eventually supporting a multi-model processing system.

## Website

A plain static site served by GitHub Pages at https://www.claire-tian.com. There is no build step: what is in `main` is what is served.

| File | What it is |
|---|---|
| `index.html` | Home page: the two lines of copy and three frames, shrunk to fit; it does not scroll or change |
| `photodump.html` | Photo dump, served at www.claire-tian.com/photodump (`recent.html` now only redirects there so old links work), newest first, in the same sideways strip, with the short about copy |
| `contact.html` | The contact address and the "i have an idea" box |
| `styles.css` | All styling: light, black and white, lowercase |
| `site.js` | Loads the photos listed in `photos.json` in a new random order on each page load, sideways scrolling |
| `photos/` | The photographs, as high-resolution WebP copies with lighter copies in `photos/w400/` to `photos/w1200/` for the browser to pick from; originals in `photos/originals/` (see `photos/README.md`) |
| `about.html`, `stories.html`, `stories/`, `film.html` | The written pages: about Claire, one story page per roll (frames, camera, film, alt text), and how a film session works with the sessions, fees and film FAQ. Written by `tools/pages.py`: edit the words there and run it. Words only Claire can give show as dashed "for claire" boxes, and a page with any left is kept out of search and `sitemap.xml` |
| `photos/alt.json` | Alt text for each film photograph (what is in it, the place, the film, the camera), used by `site.js` and the story pages |
| `pages.js` | On every page: the "roll of the month" newsletter note (once per browser, `ct-news`), and sideways scrolling for the written pages |
| `photos.json` | The list of photos the pages show, written by `tools/photos.py` |
| `tools/photos.py` | Makes the WebP copies of new photos and rewrites `photos.json` and `photos/sizes.json` |
| `booking.js` | The contact address (`CONTACT_EMAIL`, one line) and the idea box |
| `CNAME` | The domain GitHub Pages serves |
| `stats.js` | The visitor log: sends each page view, time on page, sideways scroll and clicks (photos, ig, send) to the Supabase function `hit`. One cookie (`ct-visitor`, a random number) only after the visitor allows it with the switch on the privacy or legal page (no pop-up), to count returning visitors; the choice is kept in `ct-consent` and can be changed from the privacy and legal pages. Browser storage is listed in `docs/cookies-register.json` |
| `privacy.html` | One line on the visitor log and a "privacy" link to `legal.html`; linked as "privacy" under the footer (bottom left on phones) |
| `legal.html` | The full legal and privacy page (privacy notice and terms of use). Reached only from the link on `privacy.html`: not in the menu or footer, `noindex` |
| `analytics/` | The Supabase side: `schema.sql` (table and `record_hit`), `weekly.sql` (`weekly_report_data`), `hit/index.ts` (the edge function), `ip.sql` (ip addresses, country and network, `weekly_access_data`, the ML visitor code) |
| `tools/weekly_report.py` | Writes the Friday site report (status board, issues with sub-tasks, priority emails, agent processes, traffic, visitor access by ip address, cookies register check, SEO, competition) from `weekly_report_data` + `weekly_access_data` JSON |
| `account.html`, `account.js`, `auth.js` | "join" (bottom of every page): sign in with an email link or code, optional marketing tick box, delete my account. See `crm/README.md` |
| `crm.html`, `crm.css`, `crm.js`, `crm/` | The CRM for Claire and Logan (not linked, `noindex`): members, stages, access levels, consents, notes, pages seen, CSV export. See `crm/README.md` |
| `mac/` | The Claire Tian CRM Mac app, built on GitHub's Mac machines (`.github/workflows/mac-app.yml`). See `mac/README.md` |
| `docs/cookies-register.json` | The cookies register: every cookie and browser storage item the site sets and every outside service a page load reaches; the weekly report flags anything in the code that is not listed |

To preview, run `python3 -m http.server` in this folder and open http://localhost:8000.

**Still placeholder:** the grey frames on the home and photo dump pages, until `photos/` has photographs in it. The contact address `hello@claire-tian.com` is real and forwards to Claire.

**Booking:** the contact page has one prompt, "i have an idea", and one text box. The site has no server, so sending opens the visitor's email app with the idea filled in. A form service or a scheduling embed can replace it later.

**Deploying:** Settings > Pages > "Deploy from a branch", branch `main`, folder `/ (root)`. Every merge to `main` then publishes on its own.

**What is published:** everything in `main` except the files listed under `exclude` in `_config.yml` (this README, `docs/`, `tools/`, `analytics/`, `photos/originals/`, `photos/README.md`, `crm/`, `mac/` and `supabase/`), which stay in the repo but are not on the live site. GitHub Pages runs a Jekyll build to apply that list; no page has front matter, so every other file is published byte for byte. To publish everything again, delete `_config.yml` and add back an empty `.nojekyll` file.

**Colour:** photographs are shown black and white by one line at the top of `styles.css` (`--photo`). Change it to `--photo: none;` to show them in colour.

**Visitor log and weekly report:** every page loads `stats.js`, which posts to the Supabase project `claire-tian-analytics`. Visit any page with `?notrack` to stop counting your own browser (`?track` to start again). Every Friday at 8 AM Eastern a scheduled Claude task reads the week's numbers, runs `tools/weekly_report.py`, files the report in Jarvis Document Control (projects/Claire-Tian/Reports/<date>), logs the week's visitor metadata to the Jarvis ML dataset `claire_tian_visitors` (ip addresses only as a one-way code), and emails a link to it.

**Turning on ip addresses (once, after this is merged):** run `analytics/ip.sql` in the Supabase SQL editor, then redeploy the `hit` function from `analytics/hit/index.ts`. For country and network, make a free ipinfo.io account and add its token as the secret `IPINFO_TOKEN` (Supabase > Edge Functions > Secrets).
