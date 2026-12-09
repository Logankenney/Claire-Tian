# booking: what runs on supabase

`book.html` → `functions/book` (saves to `public.bookings`, emails claire) → `pay.html` (booking fee, flat $150)
→ stripe payment link → `functions/stripe-paid` (marks the booking "fee paid"). claire and logan see bookings in
the crm, under "bookings".

## setup, once (nothing here is live until these are done)

1. **database**: run `crm/schema.sql` (if not yet), then `crm/bookings.sql`, in the supabase sql editor.
2. **email**: make a resend.com account, add the domain claire-tian.com (it gives dns records to add at godaddy),
   and create an api key.
3. **secrets** (supabase > edge functions > secrets). claire's inbox goes here and nowhere in this repo:
   - `BOOKING_NOTIFY_TO` = claire's inbox
   - `RESEND_API_KEY` = the resend key
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (step 5)
4. **deploy**: `supabase functions deploy book --no-verify-jwt` and `supabase functions deploy stripe-paid --no-verify-jwt`
   (project `sunvqcispixmiapylcuo`).
5. **stripe**: make two payment links, $150 ("booking fee, refundable if not confirmed by claire tian") and $45
   ("photo walk, paid in full"), and paste them in the card `link` in `pay.js`.
   add a webhook endpoint `https://sunvqcispixmiapylcuo.supabase.co/functions/v1/stripe-paid` for
   `checkout.session.completed` and put its signing secret in `STRIPE_WEBHOOK_SECRET`.
   venmo / paypal / cash app: paste the handles' links in `pay.js`; those are marked paid by hand in the crm.
6. **google maps**: in google cloud, enable "maps javascript api" and "places api (new)", make a browser key
   restricted to `https://www.claire-tian.com/*` and those two apis, and paste it as `MAPS_KEY` in `book.js`.
   until then "where" is a plain text line.

## prints

`prints.html` → `print.html` (size, frame) → `bag.html` (checkout) → `functions/print` (takes an edition number for
each print, at most 10 of a picture, saves to `public.print_orders`, emails claire with a certificate link per print)
→ stripe checkout → `functions/stripe-paid` (marks the order paid, or gives the editions back if checkout runs out)
→ `order.html` (confirmation). prices live in `prints/prices.json` only.

1. **database**: run `crm/prints.sql` in the sql editor.
2. **prices**: fill in the `null`s in `prints/prices.json` (cents). until every price is set, an order is saved as
   "requested" and claire answers with a payment link; nothing goes to stripe.
3. **deploy**: `supabase functions deploy print --no-verify-jwt` and redeploy `stripe-paid`.
4. **stripe**: add `checkout.session.expired` to the webhook's events (it already has `checkout.session.completed`).
   the shop makes its own checkout pages from the prices, so no payment links are needed for prints.
5. **email**: optional secret `PRINT_FROM` (default `prints@claire-tian.com`, on the domain verified in resend).

### fulfilment (printing and shipping)

`functions/fulfil` runs an order from paid to delivered: lab handoff, claire's signature and certificate, shippo
rates and label, aftership tracking. the jarvis printing and shipping departments call it; the interface is
`docs/prints-fulfilment.md`. setup: deploy it (`supabase functions deploy fulfil --no-verify-jwt`), set the secrets
listed there, and in aftership add a webhook to `.../functions/v1/fulfil?hook=aftership`. shippo also checks each
ship-to address at checkout once `SHIPPO_API_KEY` is set.
