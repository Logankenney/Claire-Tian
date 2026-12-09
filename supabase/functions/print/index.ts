// "print": the prints shop (prints.html, print.html, bag.html, order.html). Logan, 2026-12-08.
//   GET                 → { taken: { "<photo>": n } }   how many of each picture are gone (paid, or held for checkout)
//   GET ?ref=pr-xxxxx   → { status, total_cents, items: [{ photo, edition, size, frame }] }   for the confirmation page
//   POST { items: [{ photo, size, frame }], name, email, address, country }
//        → checks every print is a real film photo still on sale, takes an edition number for each (crm/prints.sql,
//          at most 10 of a picture), emails claire with a certificate link per print, and answers { ref, url, items,
//          total_cents }. url is a stripe checkout page when every price is set and stripe is set up; otherwise null,
//          the order is saved as "requested" and claire writes back with a payment link.
// Prices are read from prints/prices.json on the site, the same file the pages read, so they are written only there.
//
// Secrets (Supabase > Edge Functions > Secrets), none in the repo:
//   BOOKING_NOTIFY_TO  claire's inbox (the same one bookings go to)
//   RESEND_API_KEY     resend.com key
//   PRINT_FROM         optional, default "claire tian <prints@claire-tian.com>"
//   STRIPE_SECRET_KEY  stripe key (already set for stripe-paid)
//   SITE_URL           optional, default https://www.claire-tian.com
//   SHIPPO_API_KEY     optional: checks the ship-to address at checkout (shippo address validation)
// Deploy: supabase functions deploy print --no-verify-jwt   (buyers are not signed in)
import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = (Deno.env.get("SITE_URL") || "https://www.claire-tian.com").replace(/\/$/, "");
const ORIGINS = ["https://www.claire-tian.com", "https://claire-tian.com", "http://localhost:8765"];
const cors = (origin: string | null) => ({
  "access-control-allow-origin": origin && ORIGINS.includes(origin) ? origin : ORIGINS[0],
  "access-control-allow-headers": "content-type, apikey, authorization",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "vary": "origin",
});
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const newRef = () => "pr-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => "23456789abcdefghjkmnpqrstuvwxyz"[b % 31]).join("");
const describe = (n: string) => n.replace(/\.[^.]+$/, "").replace(/^\d{4}[-_.]?\d{2}[-_.]?\d{0,2}[-_.]?/, "").replace(/[-_]+/g, " ").trim();
const setOf = (n: string) => n.replace(/\.[^.]+$/, "").replace(/[-_]\d+$/, "");
const money = (c: number | null) => c == null ? "tbd" : "$" + (c / 100).toFixed(c % 100 ? 2 : 0);

type Opt = { id: string; name: string; cents: number | null | Record<string, number> };
type Prices = { estimate?: boolean; extras?: Opt[]; edition: number; currency: string; sizes: Opt[]; frames: Opt[]; shipping_cents: number | null; leave_out: string[] };
const site = async (path: string) => { const r = await fetch(SITE + "/" + path, { headers: { "cache-control": "no-cache" } }); if (!r.ok) throw new Error(path + " " + r.status); return r.json(); };

// the prints on sale: the same rule as printable() in prints.js
async function onSale(p: Prices): Promise<Set<string>> {
  const [list, same, details] = await Promise.all([site("photos.json"), site("photos/same.json").catch(() => ({})), site("photos/details.json").catch(() => ({}))]);
  const here = new Set<string>(list);
  return new Set((list as string[]).filter((n) => {
    if (same[n] && here.has(same[n])) return false;
    if ((p.leave_out || []).some((x) => x === n || x === setOf(n))) return false;
    const f = Object.assign({}, details[setOf(n)], details[n]);
    return !/digital/.test(String(f.film || "") + " " + String(f.camera || ""));
  }));
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...h, "content-type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  if (req.method === "GET") {
    const ref = (new URL(req.url).searchParams.get("ref") || "").toLowerCase();
    if (!ref) { const { data } = await db.rpc("prints_taken"); return out(200, { taken: data ?? {} }); }
    if (!/^pr-[a-z0-9]{5}$/.test(ref)) return out(400, { error: "no such order" });
    const { data: o } = await db.from("print_orders").select("id, status, total_cents, carrier, tracking_no, tracking_url").eq("ref", ref).maybeSingle();
    if (!o) return out(404, { error: "no such order" });
    const { data: items } = await db.from("print_items").select("photo, edition, size, frame, extras, cents").eq("order_id", o.id).order("cert_no");
    return out(200, { status: o.status, total_cents: o.total_cents, carrier: o.carrier, tracking_no: o.tracking_no, tracking_url: o.tracking_url, items });
  }
  if (req.method !== "POST") return out(405, { error: "get or post" });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return out(400, { error: "bad request" }); }
  if (b.website) return out(200, { ref: "pr-00000", url: null, items: [], total_cents: null });   // robots only

  const name = clip(b.name, 120), email = clip(b.email, 200).toLowerCase(), address = clip(b.address, 400), country = clip(b.country, 80) || "united states";
  const sh = (b.ship && typeof b.ship === "object" ? b.ship : {}) as Record<string, unknown>;
  const ship = { street: clip(sh.street, 200), city: clip(sh.city, 100), state: clip(sh.state, 60), zip: clip(sh.zip, 20), country: clip(sh.country, 2).toUpperCase() };
  if (!name) return out(400, { error: "a name for the parcel." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return out(400, { error: "an email, for the receipt." });
  if (address.length < 8) return out(400, { error: "where it goes. street, city, zip." });
  // shippo checks the address can take a parcel (only when SHIPPO_API_KEY is set; a country outside the list is left to claire)
  let checked: boolean | null = null;
  const sk = Deno.env.get("SHIPPO_API_KEY");
  if (sk && ship.country) {
    try {
      const r = await fetch("https://api.goshippo.com/addresses/", { method: "POST", headers: { authorization: "ShippoToken " + sk, "content-type": "application/json" },
        body: JSON.stringify({ name, street1: ship.street, city: ship.city, state: ship.state, zip: ship.zip, country: ship.country, email, validate: true }) });
      const a = await r.json();
      checked = !!a?.validation_results?.is_valid;
      if (r.ok && !checked) return out(400, { error: "that address does not check out. look at the street, city and zip." });
    } catch (e) { console.error("shippo", e); }
  }
  const raw = Array.isArray(b.items) ? b.items.slice(0, 20) : [];
  if (!raw.length) return out(400, { error: "the bag is empty." });

  let p: Prices, sale: Set<string>;
  try { p = await site("prints/prices.json"); sale = await onSale(p); } catch (e) { console.error(e); return out(503, { error: "the shop is resting. try again soon." }); }
  const items = [];
  for (const it of raw as Record<string, unknown>[]) {
    const photo = clip(it.photo, 120), s = p.sizes.find((x) => x.id === it.size), f = p.frames.find((x) => x.id === it.frame);
    if (!sale.has(photo) || !s || !f) return out(400, { error: "something in the bag is not for sale. take it out and try again." });
    const fc = f.cents == null ? null : typeof f.cents === "object" ? (f.cents[s.id] ?? null) : f.cents;
    // add-ons (prices.json "extras"), e.g. the resin negative
    const ex = [...new Set((Array.isArray(it.extras) ? it.extras : []).map((x) => clip(x, 20)))];
    const xs = ex.map((id) => (p.extras || []).find((e) => e.id === id));
    if (xs.some((x) => !x)) return out(400, { error: "something in the bag is not for sale. take it out and try again." });
    const xc = xs.reduce((sum: number | null, x) => sum == null || typeof x!.cents !== "number" ? null : sum + (x!.cents as number), 0);
    items.push({ photo, size: s.id, frame: f.id, extras: ex, cents: typeof s.cents === "number" && fc != null && xc != null ? s.cents + fc + xc : null });
  }

  // no more than 3 orders a day from one email
  const { count } = await db.from("print_orders").select("id", { count: "exact", head: true }).ilike("email", email)
    .gte("at", new Date(Date.now() - 86400000).toISOString()).neq("status", "expired");
  if ((count ?? 0) >= 3) return out(429, { error: "that is enough for today. write to hello@claire-tian.com." });

  // estimated prices (prices.json "estimate": true) are never charged: the order goes in as a request
  const priced = !p.estimate && items.every((i) => i.cents != null) && p.shipping_cents != null;
  const total = priced ? items.reduce((s, i) => s + (i.cents as number), 0) + (p.shipping_cents as number) : null;
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  const toStripe = priced && !!key;
  const ref = newRef();
  const { data: claim, error } = await db.rpc("prints_claim", { p_ref: ref, p_name: name, p_email: email, p_address: address, p_country: country,
    p_status: toStripe ? "held" : "requested", p_total: total, p_items: items, p_ship: ship, p_checked: checked });
  if (error) {
    const m = /sold out: (.+)/.exec(error.message);
    if (m) return out(409, { error: describe(m[1]) + " just sold out. take it out of the bag." });
    console.error(error); return out(500, { error: "it did not save. try again, or write to hello@claire-tian.com." });
  }
  const got = claim.items as { photo: string; edition: number; size: string; frame: string; extras: string[]; cents: number | null; cert_no: string }[];
  const addOns = (i: { extras: string[] }) => (i.extras || []).map((id) => nm(p.extras || [], id)).map((n) => " · " + n).join("");
  const nm = (list: Opt[], id: string) => (list.find((x) => x.id === id) || { name: id }).name;

  // stripe checkout: one line per print, plus shipping. the order ref rides along so stripe-paid can mark it paid
  let url: string | null = null;
  if (toStripe) {
    const stripe = new Stripe(key!, { httpClient: Stripe.createFetchHttpClient() });
    try {
      const s = await stripe.checkout.sessions.create({
        mode: "payment", client_reference_id: ref, customer_email: email,
        expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
        line_items: got.map((i) => ({ quantity: 1, price_data: { currency: p.currency, unit_amount: i.cents!,
          product_data: { name: describe(i.photo) + ", print " + i.edition + " of " + p.edition, description: nm(p.sizes, i.size) + " · " + nm(p.frames, i.frame) + addOns(i) + " · hand signed, with certificate of authenticity" } } }))
          .concat(p.shipping_cents ? [{ quantity: 1, price_data: { currency: p.currency, unit_amount: p.shipping_cents, product_data: { name: "shipping", description: "tracked" } } }] : []),
        success_url: SITE + "/order.html?ref=" + ref, cancel_url: SITE + "/bag.html",
        metadata: { kind: "prints", ref },
      });
      url = s.url;
      await db.from("print_orders").update({ payment: s.id }).eq("ref", ref);
    } catch (e) {
      console.error("stripe", e);
      await db.from("print_orders").update({ status: "requested" }).eq("ref", ref);
    }
  }

  // email claire: each print with its edition and a link to its certificate of authenticity
  const to = Deno.env.get("BOOKING_NOTIFY_TO"), rk = Deno.env.get("RESEND_API_KEY");
  if (to && rk) {
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, ".");
    const cert = (i: typeof got[number]) => SITE + "/certificate.html?" + new URLSearchParams({ c: i.cert_no, p: i.photo, e: String(i.edition), of: String(p.edition), s: i.size, f: i.frame, d: day });
    const head: [string, string][] = [["ref", ref], ["name", name], ["email", email], ["ship to", address + ", " + country], ["total", total != null ? money(total) : p.estimate ? "estimate only, send the final price" : "tbd"],
      ["pay", url ? "stripe checkout, waiting (30 min)" : "not paid yet: send them a payment link"]];
    const lines = got.map((i) => `${describe(i.photo)} · ${i.edition}/${p.edition} · ${nm(p.sizes, i.size)} · ${nm(p.frames, i.frame)}${addOns(i)} · ${money(i.cents)}`);
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { authorization: "Bearer " + rk, "content-type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("PRINT_FROM") || "claire tian <prints@claire-tian.com>", to: [to], reply_to: email,
        subject: `prints: ${got.length} print${got.length > 1 ? "s" : ""} (${ref})`,
        text: head.map(([k, v]) => k + ": " + v).join("\n") + "\n\n" + got.map((i, k) => lines[k] + "\ncertificate: " + cert(i)).join("\n\n") + "\n\nit is in the crm under prints.",
        html: `<div style="font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.7">` +
          head.map(([k, v]) => `<div><span style="color:#8f897b">${esc(k)}</span> ${esc(v)}</div>`).join("") +
          got.map((i, k) => `<p>${esc(lines[k])}<br><a href="${esc(cert(i))}">certificate ${esc(i.cert_no)}</a></p>`).join("") +
          `<p style="color:#8f897b">it is in the crm under prints.</p></div>`,
      }),
    });
    if (r.ok) await db.from("print_orders").update({ emailed: true }).eq("ref", ref);
    else console.error("resend", r.status, await r.text());
  }

  return out(200, { ref, url, total_cents: total, items: got.map(({ photo, edition, size, frame, extras, cents }) => ({ photo, edition, size, frame, extras, cents })) });
});
