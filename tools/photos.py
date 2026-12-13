#!/usr/bin/env python3
"""Get photos ready for the site: high-resolution WebP copies, lighter sizes of each, and the lists the pages read.

Run from the repo folder after adding photographs to photos/:

    python3 tools/photos.py

Each .jpg, .jpeg or .png in photos/ gets a high-resolution WebP copy next to it (the original's full size, up
to 2400 pixels on the long side, for sharp photos on high-density screens and on a photo's own page), plus
lighter copies 400, 600, 800, 1000 and 1200 pixels wide in photos/w400/ to photos/w1200/ (only the widths smaller than
the original). The pages ask the browser to fetch the smallest copy that is sharp on the screen in use, so a
phone or an ordinary screen loads a fraction of the bytes. The original moves to photos/originals/,
photos.json is written with every WebP in photos/, sorted by name, and photos/sizes.json records each
photo's pixel size and its lighter widths. photos/details.json (the date, location, camera and film shown on a photo's own page) gets an
entry for every new set of photos, with the date read from the file name and the rest left empty to fill in;
nothing already written there is changed. photos/same.json lists every photo that is the same picture as another
one under a different name (for example a still from a reel that matches a photo), so the pages never show one
picture twice. photos/apart.json lists photos that must not be neighbours because they show the same people; it is
made from photos/people.json, a private hand-written list that is never committed. Needs Pillow (python3 -m pip install pillow). Running it again changes nothing that is done.

    python3 tools/photos.py --rebuild

makes every WebP copy (and every lighter size) again from photos/originals/, for when the size or quality below
changes.
"""
import itertools
import json
import pathlib
import re
import sys

from PIL import Image, ImageFilter, ImageOps

LONG_SIDE = 2400   # a frame is up to 84% of the window's height; on a 2x screen that is about 2400 pixels
QUALITY = 80       # high-resolution copy: no visible loss next to the original
WIDTHS = (400, 600, 800, 1000, 1200)   # lighter copies for the browser to pick from (srcset), each at most this wide
SMALL_QUALITY = 72  # downscaled copies hide compression well; film grain stays
ROOT = pathlib.Path(__file__).resolve().parent.parent
PHOTOS = ROOT / 'photos'
ORIGINALS = PHOTOS / 'originals'


def convert(src: pathlib.Path, keep: bool = False) -> pathlib.Path:
    out = PHOTOS / (src.stem + '.webp')
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode not in ('RGB', 'L'):
            im = im.convert('RGB')
        im.thumbnail((LONG_SIDE, LONG_SIDE), Image.LANCZOS)
        im.save(out, 'WEBP', quality=QUALITY, method=6)
        for w in WIDTHS:
            if w >= im.width:
                continue
            small = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            folder = PHOTOS / f'w{w}'
            folder.mkdir(exist_ok=True)
            small.save(folder / out.name, 'WEBP', quality=SMALL_QUALITY, method=6)
    if not keep:
        ORIGINALS.mkdir(exist_ok=True)
        src.rename(ORIGINALS / src.name)
    return out


# ---- the same picture under two names ---------------------------------------------------------
# Two files count as the same picture when they match both in their broad light and dark (LOOK) and in their
# fine detail (DETAIL), allowing for one being a slightly tighter or shifted crop of the other. Checked on the
# photos here on 2026-12-01: the 19 reel stills that repeat a photo score at least 0.77 and 0.56. the closest
# different pictures score 0.91 and 0.41 (a flat sea and a flat sky) or 0.65 and 0.71 (two scans off the same
# roll of film), so both tests are needed.
LOOK, DETAIL = 0.72, 0.50
SMALL = (32, 48)


def _unit(values):
    m = sum(values) / len(values)
    v = [x - m for x in values]
    n = sum(x * x for x in v) ** 0.5 or 1.0
    return [x / n for x in v]


def _views(path: pathlib.Path):
    """The whole picture and a few tighter crops of it, each as (broad, detail) vectors."""
    with Image.open(path) as im:
        im = im.convert('L')
        w, h = im.size
        out = []
        for scale in (1.0, 0.92, 0.85, 0.78):
            spots = [(0.5, 0.5)] if scale == 1.0 else [(fx, fy) for fx in (0, .5, 1) for fy in (0, .5, 1)]
            for fx, fy in spots:
                cw, ch = w * scale, h * scale
                x, y = (w - cw) * fx, (h - ch) * fy
                small = im.crop((int(x), int(y), int(x + cw), int(y + ch))).resize(SMALL, Image.BILINEAR)
                broad = list(small.tobytes())
                soft = list(small.filter(ImageFilter.GaussianBlur(3)).tobytes())
                out.append((_unit(broad), _unit([a - b for a, b in zip(broad, soft)])))
        return out


def _match(a, b) -> bool:
    dot = lambda u, v: sum(x * y for x, y in zip(u, v))
    for whole, crops in ((a[0], b), (b[0], a)):
        for crop in crops:
            if dot(whole[0], crop[0]) >= LOOK and dot(whole[1], crop[1]) >= DETAIL:
                return True
    return False


def same_pictures(names):
    """{copy: original} for every file that repeats another. The original is the one that is not a reel still,
    then the one whose name sorts first."""
    views = {n: _views(PHOTOS / n) for n in names}
    group = {n: n for n in names}
    find = lambda n: n if group[n] == n else find(group[n])
    for a, b in itertools.combinations(names, 2):
        if find(a) != find(b) and _match(views[a], views[b]):
            group[find(b)] = find(a)
    sets = {}
    for n in names:
        sets.setdefault(find(n), []).append(n)
    same = {}
    for members in sets.values():
        if len(members) > 1:
            keep = sorted(members, key=lambda n: ('-reel-' in n, n))[0]
            same.update({n: keep for n in sorted(members) if n != keep})
    return same


def main() -> int:
    if not PHOTOS.is_dir():
        print('no photos/ folder', file=sys.stderr)
        return 1
    if '--rebuild' in sys.argv[1:] and ORIGINALS.is_dir():
        for src in sorted(ORIGINALS.iterdir()):
            if src.is_file() and src.suffix.lower() in ('.jpg', '.jpeg', '.png'):
                out = convert(src, keep=True)
                print(f'{src.name} -> {out.name} ({out.stat().st_size // 1024} KB)')
    for src in sorted(PHOTOS.iterdir()):
        if src.is_file() and src.suffix.lower() in ('.jpg', '.jpeg', '.png'):
            out = convert(src)
            print(f'{src.name} -> {out.name} ({out.stat().st_size // 1024} KB)')
    names = sorted(p.name for p in PHOTOS.glob('*.webp'))
    (ROOT / 'photos.json').write_text(json.dumps(names, indent=1) + '\n')
    print(f'photos.json: {len(names)} photos')
    # sizes.json: each photo's pixel size and the lighter widths made for it, so the pages can offer the browser
    # every size (srcset) and reserve the frame before the photo arrives
    sizes = {}
    for name in names:
        with Image.open(PHOTOS / name) as im:
            w, h = im.size
        sizes[name] = {'w': w, 'h': h, 'widths': [x for x in WIDTHS if (PHOTOS / f'w{x}' / name).exists()]}
    (PHOTOS / 'sizes.json').write_text('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in sizes.items()) + '\n}\n')
    print(f'sizes.json: {len(sizes)} photos')
    same = same_pictures(names)
    # photos/keep.json: photos the check above wrongly takes for a repeat (checked by eye). each one shows. a real
    # repeat never goes in it: the site never shows one picture twice (Logan, 2026-12-13).
    kpath = PHOTOS / 'keep.json'
    keep = set(json.loads(kpath.read_text())) if kpath.exists() else set()
    same = {c: o for c, o in same.items() if c not in keep}
    (PHOTOS / 'same.json').write_text('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(same.items())) + '\n}\n' if same else '{}\n')
    for copy, keep in sorted(same.items()):
        print(f'same picture: {copy} = {keep} (only {keep} shows)')
    print(f'same.json: {len(same)} repeats, {len(names) - len(same)} different pictures')
    # who is in a photo is private: photos/people.json is written by hand, is never committed (.gitignore) and is
    # not on the site. from it comes photos/apart.json, which the pages read: only groups of file names that must
    # not be neighbours, with no word on who is in them. without people.json here, apart.json is left as it is.
    ppath = PHOTOS / 'people.json'
    if ppath.exists():
        people = json.loads(ppath.read_text())
        stem = lambda n: re.sub(r'[-_]\d+$', '', pathlib.Path(n).stem)
        for key in people:
            if key not in names and key not in {stem(n) for n in names}:
                print(f'people.json: {key} is not a photo or a set here', file=sys.stderr)
        groups = {}
        for n in names:
            label = str(people.get(n) or people.get(stem(n)) or '').strip().lower()
            if label and n not in same:
                groups.setdefault(label, []).append(n)
        apart = sorted(sorted(g) for g in groups.values() if len(g) > 1)
        (PHOTOS / 'apart.json').write_text(json.dumps(apart, indent=1) + '\n')
        print(f'apart.json: {len(groups)} groups of people in people.json, {len(apart)} with more than one photo to keep apart')
    else:
        print('apart.json: left as it is (no photos/people.json here)')
    # details.json: one entry per set (the file name without its number), for the photo pages
    path = PHOTOS / 'details.json'
    details = json.loads(path.read_text()) if path.exists() else {}
    added = 0
    for name in names:
        key = re.sub(r'[-_]\d+$', '', pathlib.Path(name).stem)
        if key in details or name in details:
            continue
        m = re.match(r'(\d{4})[-_.]?(\d{2})[-_.]?(\d{2})', key)
        details[key] = {'date': '.'.join(m.groups()) if m else '', 'location': '', 'camera': '', 'film': ''}
        added += 1
    if added:
        path.write_text('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in details.items()) + '\n}\n')
    print(f'details.json: {len(details)} entries, {added} added')
    return 0


if __name__ == '__main__':
    sys.exit(main())
