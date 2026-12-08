// "stripe-paid": stripe calls this when a booking fee is paid through a payment link (pay.html adds the booking's
// ref as client_reference_id). it marks the booking "fee paid" in the crm.
// prints (supabase/functions/print): a paid checkout marks the print order "paid"; one that runs out unpaid
// (checkout.session.expired) gives its edition numbers back.
//
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET (from the webhook endpoint in the stripe dashboard,
// events checkout.session.completed and checkout.session.expired). Deploy: supabase functions deploy stripe-paid --no-verify-jwt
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

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.expired") {
    const s = event.data.object as Stripe.Checkout.Session;
    const ref = (s.client_reference_id || "").toLowerCase();
    if (/^pr-[a-z0-9]{5}$/.test(ref)) {
      const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
      if (event.type === "checkout.session.completed" && s.payment_status === "paid") {
        // paid, even if the hold had lapsed: the editions are taken back if still free (the unique index refuses a clash)
        const { data: o } = await db.from("print_orders").update({ status: "paid", paid_at: new Date().toISOString(), paid_cents: s.amount_total, payment: s.id })
          .eq("ref", ref).in("status", ["held", "expired", "requested"]).select("id").maybeSingle();
        if (o) { const { error } = await db.from("print_items").update({ live: true }).eq("order_id", o.id); if (error) console.error("paid after its editions were resold", ref, error); }
      } else if (event.type === "checkout.session.expired") {
        const { data: o } = await db.from("print_orders").update({ status: "expired" }).eq("ref", ref).eq("status", "held").select("id").maybeSingle();
        if (o) await db.from("print_items").update({ live: false }).eq("order_id", o.id);
      }
      return new Response("ok");
    }
    if (event.type !== "checkout.session.completed") return new Response("ok");
    if (/^ct-[a-z0-9]{5}$/.test(ref) && s.payment_status === "paid") {
      const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
      const { data: b } = await db.from("bookings").update({ status: "fee paid", paid_at: new Date().toISOString(), paid_cents: s.amount_total, payment: s.id })
        .eq("ref", ref).eq("status", "requested").select("member_id, ref").maybeSingle();
      if (b?.member_id) await db.from("member_events").insert({ member_id: b.member_id, event: "booking", detail: b.ref + ": fee paid" });
    }
  }
  return new Response("ok");
});
