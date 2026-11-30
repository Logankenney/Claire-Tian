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
