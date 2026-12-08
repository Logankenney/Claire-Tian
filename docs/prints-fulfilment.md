# prints fulfilment: the interface for the jarvis printing and shipping departments

Logan, 2026-12-08: Jarvis gets two departments, **Printing** and **Shipping**, that run a print order from paid to
delivered. They talk to one edge function, `fulfil` (`supabase/functions/fulfil/index.ts`), over https with
`authorization: Bearer <FULFIL_TOKEN>`. Nothing here is live until the secrets below are set and Logan says go.

    base: https://sunvqcispixmiapylcuo.supabase.co/functions/v1/fulfil

## the stages

    held / requested ─(stripe, or claire's payment link)─▶ paid
    paid ──to_lab──▶ at lab ──printed──▶ printed ──label──▶ shipped ──(aftership hook)──▶ delivered

## printing department

1. `GET ?queue=printing`: orders that are `paid` (to send to the lab) or `at lab` (waiting for the prints to come back).
   each order has `ref`, `name`, `items` (photo, edition, size, frame, cert_no) and its dates.
2. `POST {"action":"to_lab","ref":"pr-xxxxx"}`: sends the job to the lab (`LAB_EMAIL` and/or `LAB_WEBHOOK_URL`).
   the job lists, per print: the photo, its edition (n/10), size, frame and its certificate link. the lab prints from
   the original negative (resin produced) and frames it. the answer carries the job, for the jarvis log.
3. when the prints are back, claire signs each one and fixes its certificate of authenticity to the back
   (`certificate.html`, 4 by 6 in, removable). only then:
   `POST {"action":"printed","ref":"pr-xxxxx","signed":true,"certificate":true}`. the call is refused without both.

## shipping department

1. `GET ?queue=shipping`: orders that are `printed`, with the buyer's address (`ship`).
2. `POST {"action":"rates","ref":"pr-xxxxx"}`: shippo rates, cheapest first. the parcel is estimated from the largest
   print and whether it is framed; pass `"parcel": {"length","width","height","distance_unit":"in","weight","mass_unit":"lb"}`
   with real measurements when known.
3. `POST {"action":"label","ref":"pr-xxxxx","rate":"<rate id>"}`: buys the label (answer has `label_url`, a pdf), makes
   the aftership tracking, emails the buyer their tracking link, and marks the order `shipped`. buying a label spends
   money: jarvis asks before doing it, until Logan says otherwise.
4. delivery: aftership's webhook (`?hook=aftership`) marks the order `delivered`. without aftership:
   `POST {"action":"delivered","ref":"pr-xxxxx"}`.

## following one order

`GET ?ref=pr-xxxxx`: `{ ref, status, carrier, tracking_number, tracking_url, lab_at, printed_at, shipped_at, delivered_at, items }`.
`status` (here and on every queue item) is one of the literal strings `held`, `requested`, `paid`, `at lab`, `printed`,
`shipped`, `delivered`, `cancelled`, `expired`.

## errors

every refusal is json `{ "error": "..." }`: 401 no token, 404 no such order, 409 wrong stage (the message says which),
400 missing input, 502 shippo or aftership refused, 503 no lab set up.

## secrets (supabase > edge functions > secrets)

`FULFIL_TOKEN`, `SHIPPO_API_KEY`, `SHIP_FROM` (return address as json), `AFTERSHIP_API_KEY`, `AFTERSHIP_WEBHOOK_SECRET`,
`AFTERSHIP_TRACK_PAGE` (optional), `LAB_NAME`, `LAB_EMAIL`, `LAB_WEBHOOK_URL` (optional; a lab api such as print.com would be
wired here), plus `RESEND_API_KEY` and `PRINT_FROM`. none of them go in this repo.
