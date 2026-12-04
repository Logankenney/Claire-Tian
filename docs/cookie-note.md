# the cookie note, remodelled (2026-12-04)

## Logan's revision (2026-12-04 10:40Z)

"Allow cookies is the only text to be presented, instead of more show "terms" show options only for "allow this time"
or "always allow"". So the note is now the heading "allow cookies" and two equal halves, "allow this time" (a session
cookie, gone when the browser closes; the choice is kept for the tab in sessionStorage) and "always allow" (390 days,
as before). No description, no link, no "no cookie" button. Choosing neither sets no cookie, and the note asks again on
the next page. "cookie" at the foot of every page reopens it, and while a cookie is set it adds "remove the cookie", so
the legal page's "change your mind at any time" stays true. The choice made is read out from a hidden status line; there
is no visible receipt. `cookie_allow` events now carry a label, "this time" or "always"; `cookie_decline` is only sent
by "remove the cookie".

What this gives up, against the sources below: the EU taskforce and the GOV.UK pattern both expect a refuse choice on
the first layer, and Google's EU prompt has one. Points 1, 5 and 6 below are superseded by this revision; the rest
(equal halves, targets, first in the page, footer "cookie", data-nosnippet) still hold.

## the first pass (09:40Z)

Logan, 2026-12-04: "i want to remodel the cookie acceptance - scrape the most relevant and highly accessed site for guidance".
The visitor cookie itself (PR 62, 63) is unchanged: same `ct-visitor` cookie, same `ct-consent` values (`yes` / `no`),
same `cookie_allow` / `cookie_decline` events, so the weekly report's cookie counts read the same.

## what was read (public pages only, 2026-12-04)

| source | why it counts | what it does |
| --- | --- | --- |
| Google Search and YouTube (no. 1 and 2 by visits, Similarweb Aug 2026) | the most visited consent prompt in the world | one screen, "Reject all" and "Accept all" as equal buttons, "More options" behind them; one click either way. Changed in 2022 on the French regulator's direction. |
| Instagram / Facebook (no. 4 and 3) | where Claire's visitors go next (the "ig" link) | a consent prompt with finer choices and what each is for, plus a settings menu to review or change them at any time (Meta, Sept 2021). |
| Squarespace | the platform most portfolio photographers build on | the banner takes the site's own fonts and colours; Accept, Decline and Manage can each be shown; Decline or Manage reopens the choice later. |
| GOV.UK design system cookie banner | the most tested accessible pattern (UK government, heavy traffic, published research) | a region with a heading; choice-specific labels ("Accept analytics cookies" / "Reject analytics cookies"); equal buttons; after a choice, a confirmation that takes focus and is announced; not sticky; never shown again once chosen. |
| EU regulators' cookie banner taskforce report (EDPB, Jan 2023) | what is judged unfair | no refuse option on the first layer, pre-ticked boxes, a refuse choice shown only as a weak text link, misleading colour or contrast, and no easy way to withdraw are all problems; withdrawing should be as easy as agreeing. |

Google's and Instagram's prompts are shown by location; this browser is in the US and was shown neither, so they were
read from the companies' own published descriptions, not screenshots.

## what the old note already did well

- two choices of the same weight, nothing pre-chosen, no cookie until "allow"
- honest one-line purpose, a link to the full notice, GPC and ?notrack never asked
- framed like a print, in the site's paper and ink

## what changed, and which source it comes from

1. **labels say what they do**: "allow the cookie" / "no cookie" (GOV.UK). A screen reader listing buttons heard "allow" with no object before.
2. **a heading and a name**: the slip opens "one cookie" in the tracked type of the name and the booking cards, and the region is named by it (GOV.UK).
3. **first in the page**: the note is put at the top of `<body>`, so the keyboard reaches it before the menu instead of after every link (GOV.UK). It stays pinned in its corner above "ig" because every page here is a fixed, sideways layout with no top of page to sit in; on a phone it is the full width above "privacy" and "ig", as before.
4. **equal halves, bigger targets**: the choices are now two halves of the stub under a dashed perforation, the same size, line and hover (ink fill), at least 32px tall (WCAG 2.2 target size, the taskforce's equal-prominence point). The perforation is the one decorative move: an order stub torn off at a film lab.
5. **a receipt**: after a choice the stub says "noted: cookie allowed." or "noted: no cookie." and where to change it, as a status that screen readers read out and that takes focus if the choice was made from the keyboard (GOV.UK). It goes after 9 seconds, with "ok", or with Escape; focus then lands on "cookie" in the footer.
6. **withdraw from every page**: "cookie" now sits beside "privacy" at the foot of every page (bottom left on phones), as easy to reach as the note was (taskforce, Squarespace, Instagram's settings). The privacy and legal page buttons still work.
7. **readable grey**: the note's small grey is #6b6558, 4.75:1 on the paper. The site's own `--muted` (#8f897b) is 2.85:1, under the 4.5:1 that WCAG asks for small text; it is left alone everywhere else because it is part of the site's look.
8. **kept out of search snippets**: `data-nosnippet` on the note, so Google never quotes it as a page description (GOV.UK).
9. **text at 11px** like the rest of the site (was 10px).

## not taken

- "More options" / "Manage" second layers: there is one cookie, so a settings panel would be empty ceremony.
- a full-width bar or a page-blocking wall: they cover the photographs, which are the whole site.
- re-asking every year (GOV.UK's default): a "no" is kept until the visitor changes it; a "yes" is asked again when the cookie expires after 13 months, as before.

## Counting who opens the note (Logan, 4 Dec 10:41Z)

Logan asked to "track all ip's that click to open". Pressing "cookie" in the footer (or the button on the privacy page) now sends a `cookie_open` event, labelled with where it was pressed. It is a visit record like every other click, so it carries whatever the `hit` function stores for a visit. The Friday report counts these as "opened". The legal page lists opening the cookie note among the recorded clicks.

The live `hits` table has no `ip` column yet (checked 4 Dec): `analytics/ip.sql` has not been run and the `hit` function that stores the address is not deployed. Until both are done, no visit, this one included, keeps an ip address, though the legal page already says it does.
