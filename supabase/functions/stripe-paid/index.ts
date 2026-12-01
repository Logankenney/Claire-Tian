// "stripe-paid": stripe calls this when a booking fee is paid through a payment link (pay.html adds the booking's
// ref as client_reference_id). it marks the booking "fee paid" in the crm.
//
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (from the webhook endpoint in the stripe dashboard,
// event checkout.session.completed). Deploy: supabase functions deploy stripe-paid --no-verify-jwt
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { httpClient: Stripe.createFetchHttpClient() });

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature");
  if (!sig) return new Response("no signature", { status: 400 });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), sig, Deno.env.get("STRIPE_WEBHOOK_SECRET") ?? "",
      undefined, Stripe.createSubtleCryptoProvider());
  } catch (e) { return new Response("bad signature: " + (e as Error).message, { status: 400 }); }

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const ref = (s.client_reference_id || "").toLowerCase();
    if (/^ct-[a-z0-9]{5}$/.test(ref) && s.payment_status === "paid") {
      const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
      const { data: b } = await db.from("bookings").update({ status: "fee paid", paid_at: new Date().toISOString(), paid_cents: s.amount_total, payment: s.id })
        .eq("ref", ref).eq("status", "requested").select("member_id, ref").maybeSingle();
      if (b?.member_id) await db.from("member_events").insert({ member_id: b.member_id, event: "booking", detail: b.ref + ": fee paid" });
    }
  }
  return new Response("ok");
});
