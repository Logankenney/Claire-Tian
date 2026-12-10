# prints

limited edition prints of claire's film photographs (Logan, 2026-12-08): at most 10 prints of each picture, all
sizes and frames counted together, never more. each original print is hand signed, made from the negative (resin
produced), and carries a removable certificate of authenticity on its back.

the pages: `prints.html` (every print, with how many are left) → `print.html?p=<file>` (one print: size, frame,
price, add to bag) → `bag.html` (the bag and checkout) → stripe checkout → `order.html?ref=<pr-xxxxx>` (the
confirmation). `certificate.html` is the certificate claire prints for the back of each print; its links come in the
order email.

## prices.json

the one price list. the pages read it and so does the `print` function (supabase/functions/print), so a price is
only ever written here. amounts are in cents. `null` means not set yet: the page shows "tbd", and an order with
an unset price is sent as a request (claire answers with a payment link) instead of going to stripe.

- `sizes`: every size is 2 by 3, the shape of a 35mm negative, so a print is never cropped.
- `frames`: "no frame" costs nothing extra; the others add their price to the size, one price per size.
- `estimate`: true while the prices are estimates (2026-12-08). every price shows with a ~ and every order goes in as a
  request; nothing is charged. set it to false once Logan confirms the prices, and checkout goes to stripe.
- `shipping_cents`: once per order.
- `show`: the prints `prints.html` shows, in this order (Logan, 2026-12-10). the countdown (bottom right, on every prints page) always
  counts only the prints this page shows: each one's edition (10 unless noted otherwise) added up, and how many are left. a print
  left off still has its own `print.html?p=<file>` page. take the list out to show every print again.
- `leave_out`: sets (file name without its number) or single files that are never sold as prints.
- only film photos are prints: a photo whose film or camera is "digital" in `photos/details.json` is left out,
  and so is every copy listed in `photos/same.json`.

## editions.json

only used while the `print` function is not live: `{"<file name>": <prints sold>}`. once it is live, the count comes
from the crm (`crm/prints.sql`), where an edition number is taken the moment an order is placed and given back if
the stripe checkout runs out (30 minutes) unpaid.
