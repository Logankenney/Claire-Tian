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
- **photo dump** shows the ten newest, judged by file name. Name files so newer ones sort later, for example `2026-11-03-subway.jpg`.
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

## people

people appear only in candid or unposed photographs. no posed portraits: nobody looking into the lens, arranged for the picture. if a photo is unclear, leave it out and ask.

## stills from reels

files named `...-reel-NN` are full frames taken from Claire's instagram reels (2026-11-26), cropped to 2 by 3. none has
text in it (titles, captions, signs or watermarks), and none is a posed portrait.
