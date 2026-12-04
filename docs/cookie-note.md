# the cookie note, remodelled (2026-12-04)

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
