# photos

Drop photographs in this folder, then run `python3 tools/photos.py` from the repo folder (or ask Claude to). It
makes a high-resolution WebP copy of each new photo (at most 2400 pixels on the long side, never larger than the
original), lighter copies 400, 600, 800, 1000 and 1200 pixels wide in `photos/w400/` to `photos/w1200/`, moves the
original to `photos/originals/`, and rewrites `photos.json` (the list the pages read) and `photos/sizes.json` (each
photo's size and which lighter copies it has). The browser picks the lightest copy that is sharp on the screen in
use; a high-density screen or a photo's own page gets the high-resolution one. A photo that is not in `photos.json`
does not show. To redo every copy from the originals, run `python3 tools/photos.py --rebuild`.

- Use `.jpg`, `.jpeg`, `.png` or `.webp`. Any size; the script shrinks it.
- Every frame on the site is portrait (2 by 3). A landscape or square photo is cropped to its middle, so portrait originals look best.
- **home** picks three from this folder in a new random order every time the page loads, and does not scroll.
- **home** and **photo dump** show photos the same way: same size and shape, same gap, same black and white, and no caption under them.
- Photos show in black and white. With the mouse over one, it fades to its original colour and fades back when the mouse leaves, so keep the colour in the files you add.
- **photo dump** shows the twenty newest, judged by file name. Name files so newer ones sort later, for example `2026-11-03-subway.jpg`.
- The file name, without the date and extension, is used as the photo's description for screen readers.

Until this folder has photos, the pages show grey stand-in frames.

## a page for each photo

A click on a photo on **photo dump** opens its own page (`photo.html?p=<file name>`): the photo in full colour, with four
lines: date, location, camera and film. Photos on **home** do not open anything.
Those come from `photos/details.json`. An entry is named for a set of photos (the file name without its number, for
example `2026-10-20-tokyo-on-film`), and covers every photo in that set. To give one photo its own details, add an
entry named for that exact file (for example `2026-10-20-tokyo-on-film-08.webp`); what it says wins over the set.

    "2026-10-20-tokyo-on-film": {"date": "2026.10.20", "location": "tokyo", "camera": "", "film": ""}

Anything left empty shows as a dash. `tools/photos.py` adds an entry for each new set, with the date from the file
name, and never changes what is already written.

## the same picture never shows twice

`tools/photos.py` compares every photo with every other and writes `photos/same.json`: each file that is the same
picture as another one under a different name (a tighter or shifted crop counts), with the one that shows. A copy
is left out of home and photo dump whenever its original is there, so a page never shows one picture twice. The
original is the one that is not a reel still. The copy's file stays, so its own page still opens.

## the same people never sit side by side

two photos of the same people may be on one page, but never next to each other (Logan, 2026-12-01). on home and
photo dump the next photo without those people is moved in between.

who is in a photo is private and is not kept here or on the site. the list (`photos/people.json`: file name or set,
then a short label) is written by hand, stays out of the repo (`.gitignore`) and is kept with the project's private
files. with that file in place, `tools/photos.py` writes `photos/apart.json`, the only thing the pages read: groups of
file names that must not be neighbours, with no word on who is in them. a photo with no people needs no entry.

## people

people appear only in candid or unposed photographs. no posed portraits: nobody looking into the lens, arranged for the picture. if a photo is unclear, leave it out and ask.

## digital photos are hidden for now

(Logan, 2026-12-13) a photo whose camera or film in `details.json` says "digital" does not show on home, photo dump or
prints, and its own page shows the "not here" note. it is also left out of `sitemap.xml`. the files and their details
stay here. today that is portugal 04 to 13, the portugal and tokyo reel stills and the yokohama ferris wheel (`tokyo-on-film-02`). to show
them again, set `SHOW_DIGITAL` to `true` in `site.js` and put their lines back in `sitemap.xml`.

## stills from reels

files named `...-reel-NN` are full frames taken from Claire's instagram reels (2026-11-26), cropped to 2 by 3. none has
text in it (titles, captions, signs or watermarks), and none is a posed portrait.

## approved exceptions

on 2026-12-13 Logan approved all 18 photos in the `2026-12-13-on-film` set for the photo dump, with the rules on
text and portrait frames waived for that set, under his standing approval that every face, image and likeness is
Claire Tian's and approved for use.

**duplicates are never shown, approval or not** (Logan, 2026-12-13). `2026-12-13-on-film-16` and `-18` repeat
`2026-10-20-tokyo-on-film-06` and `-04`, so only the tokyo photos show. `photos/keep.json` is only for photos the
check wrongly takes for a repeat, after checking them by eye (`2026-12-13-on-film-15`, a train window, is not
`2026-07-02-enchanted-in-portugal-16`, a sea view).

## the editor on /index

(Logan, 2026-12-24) www.claire-tian.com/index has a small grey "edit" beside "ig". it asks for the admin code, then
shows every photo in `photos.json`, also the ones that do not show, each with a line saying whether it shows and why
not, and a button to take it off, put it back, or show a digital one anyway. those choices go in `photos/include.json`
(`"off"`: taken off by hand, the file stays; `"on"`: a digital photo shown anyway), which home, photo dump, /index and
the photo pages read. a repeat of another picture (`same.json`) never shows, and the editor has no way to show one.

"add photos" makes, in the browser, the same files `tools/photos.py` makes (the 2400 webp, the 400 to 1200 copies, the
original in `photos/originals/`, and the lines in `photos.json`, `photos/sizes.json` and `photos/details.json`), named
`<date>-<set>-NN.webp`. each new picture is first compared with every photo here the same way `tools/photos.py` does
(checked 2026-12-24: the browser finds exactly the pairs in `same.json`, plus the one `keep.json` clears); one that is
the same picture as another is left out. who is in a photo (`people.json`) is not set from the editor.

"save" writes everything as one commit on `main` through the github api, with a fine-grained github token for this
repository (contents: read and write) that is pasted in once and kept only in that browser. the admin code only opens
the editor screen; without the token nothing can be saved. the code is kept in `admin.js` as a sha-256 hash.
