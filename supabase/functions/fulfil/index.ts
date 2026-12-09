// "fulfil": everything after a print order is paid (Logan, 2026-12-08). Run by the Jarvis "Printing" and "Shipping"
// departments (and by hand from the crm), never by visitors. The interface is written up in docs/prints-fulfilment.md.
//
//   paid ──to_lab──▶ at lab ──printed──▶ printed ──label──▶ shipped ──(aftership)──▶ delivered
//
// Calls carry  authorization: Bearer <FULFIL_TOKEN>.
//   GET  ?queue=printing           orders waiting on the lab or on claire's signature (paid, at lab)
//   GET  ?queue=shipping           orders printed and signed, waiting for a label (printed)
//   GET  ?ref=pr-xxxxx             one order: status, carrier, tracking_number, tracking_url, lab_at/printed_at/shipped_at/delivered_at
//   POST {action:"to_lab",  ref}   sends the print job to the lab (email and/or webhook), marks it "at lab"
//   POST {action:"printed", ref, signed:true, certificate:true}
//                                  claire signed every print and fixed its certificate to the back: "printed"
//   POST {action:"rates",   ref, parcel?}      shippo rates for the parcel (cheapest first)
//   POST {action:"label",   ref, rate}         buys that shippo label, makes an aftership tracking, emails the buyer
//                                              their tracking link, marks it "shipped"
//   POST {action:"delivered", ref}             by hand, if aftership is not set up
//   POST ?hook=aftership           aftership webhook (signed): marks "delivered" when the parcel arrives
//
// Secrets (Supabase > Edge Functions > Secrets), none in the repo:
//   FULFIL_TOKEN              long random string; jarvis keeps a copy
//   SHIPPO_API_KEY            shippo (rates, labels)
//   SHIP_FROM                 the studio's return address as json: {"name","street1","city","state","zip","country","phone","email"}
//   AFTERSHIP_API_KEY         aftership (tracking, delivery updates, returns)
//   AFTERSHIP_WEBHOOK_SECRET  aftership webhook signing secret
//   AFTERSHIP_TRACK_PAGE      optional, the branded tracking page, e.g. https://claire-tian.aftership.com/{n}
//   LAB_NAME, LAB_EMAIL       the fine-art lab that prints from the negative (resin produced) and frames
//   LAB_WEBHOOK_URL           optional: the job is also POSTed here as json (for a lab or print service api, e.g. print.com)
//   RESEND_API_KEY, PRINT_FROM, BOOKING_NOTIFY_TO   as for the "print" function
// Deploy: supabase functions deploy fulfil --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = (Deno.env.get("SITE_URL") || "https://www.claire-tian.com").replace(/\/$/, "");
const env = (k: string) => Deno.env.get(k) || "";
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const describe = (n: string) => n.replace(/\.[^.]+$/, "").replace(/^\d{4}[-_.]?\d{2}[-_.]?\d{0,2}[-_.]?/, "").replace(/[-_]+/g, " ").trim();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

// the parcel when none is given, by the largest print in the order. estimates: weigh the real ones and pass parcel.
// unframed prints go flat in a rigid mailer; framed ones in a box with corners and foam.
const SIZE_IN: Record<string, [number, number]> = { "8x12": [8, 12], "12x18": [12, 18], "16x24": [16, 24], "20x30": [20, 30] };
const FRAMED_LB: Record<string, number> = { "8x12": 4, "12x18": 6, "16x24": 9, "20x30": 13 };
function parcelFor(items: { size: string; frame: string }[]) {
  const big = items.slice().sort((a, b) => (SIZE_IN[b.size]?.[1] ?? 0) - (SIZE_IN[a.size]?.[1] ?? 0))[0];
  const [w, h] = SIZE_IN[big.size] ?? [12, 18];
  const framed = items.some((i) => i.frame !== "none");
  return framed
    ? { length: String(h + 8), width: String(w + 8), height: String(4 + items.length), distance_unit: "in", weight: String(items.reduce((s, i) => s + (i.frame !== "none" ? FRAMED_LB[i.size] ?? 8 : 1), 0)), mass_unit: "lb" }
    : { length: String(h + 4), width: String(w + 4), height: "1", distance_unit: "in", weight: String(1 + items.length * 0.5), mass_unit: "lb" };
}

const shippo = async (path: string, body?: unknown) => {
  const r = await fetch("https://api.goshippo.com" + path, { method: body ? "POST" : "GET",
    headers: { authorization: "ShippoToken " + env("SHIPPO_API_KEY"), "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json(); if (!r.ok) throw new Error("shippo " + r.status + ": " + JSON.stringify(j).slice(0, 300)); return j;
};
const mail = async (to: string, subject: string, text: string, html: string, reply_to?: string) => {
  if (!env("RESEND_API_KEY") || !to) return false;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env("RESEND_API_KEY"), "content-type": "application/json" },
    body: JSON.stringify({ from: env("PRINT_FROM") || "claire tian <prints@claire-tian.com>", to: [to], subject, text, html, ...(reply_to ? { reply_to } : {}) }) });
  if (!r.ok) console.error("resend", r.status, await r.text()); return r.ok;
};
const hmacOk = async (body: string, sig: string, secret: string) => {
  if (!sig || !secret) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)))));
  return mac.length === sig.length && mac.split("").every((c, i) => c === sig[i]);
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const order = async (ref: string) => {
    const { data: o } = await db.from("print_orders").select("*").eq("ref", String(ref || "").toLowerCase()).maybeSingle();
    if (!o) return null;
    const { data: items } = await db.from("print_items").select("photo, edition, size, frame, extras, cert_no").eq("order_id", o.id).eq("live", true).order("cert_no");
    return { ...o, items: items ?? [] };
  };
  const set = (id: string, patch: Record<string, unknown>) => db.from("print_orders").update(patch).eq("id", id);

  // aftership tells us a parcel arrived
  if (url.searchParams.get("hook") === "aftership") {
    const body = await req.text();
    if (!(await hmacOk(body, req.headers.get("aftership-hmac-sha256") || "", env("AFTERSHIP_WEBHOOK_SECRET")))) return json(401, { error: "bad signature" });
    const t = JSON.parse(body)?.msg ?? {};
    if (t.tag === "Delivered" && t.tracking_number) await db.from("print_orders").update({ status: "delivered", delivered_at: new Date().toISOString() })
      .eq("tracking_no", t.tracking_number).eq("status", "shipped");
    return json(200, { ok: true });
  }

  if (!env("FULFIL_TOKEN") || req.headers.get("authorization") !== "Bearer " + env("FULFIL_TOKEN")) return json(401, { error: "no" });

  if (req.method === "GET" && url.searchParams.get("ref")) {
    // one order, to follow a parcel after the label
    const o = await order(url.searchParams.get("ref")!);
    if (!o) return json(404, { error: "no such order" });
    return json(200, { ref: o.ref, status: o.status, carrier: o.carrier, tracking_number: o.tracking_no, tracking_url: o.tracking_url,
      lab_at: o.lab_at, printed_at: o.printed_at, shipped_at: o.shipped_at, delivered_at: o.delivered_at, items: o.items });
  }
  if (req.method === "GET") {
    const q = url.searchParams.get("queue");
    const st = q === "printing" ? ["paid", "at lab"] : q === "shipping" ? ["printed"] : null;
    if (!st) return json(400, { error: "queue=printing or queue=shipping" });
    const { data } = await db.from("print_orders").select("ref").in("status", st).order("at");
    return json(200, { queue: q, orders: await Promise.all((data ?? []).map((o) => order(o.ref))) });
  }

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(400, { error: "bad request" }); }
  const o = await order(String(b.ref || ""));
  if (!o) return json(404, { error: "no such order" });
  const at = new Date().toISOString();
  const day = at.slice(0, 10).replace(/-/g, ".");
  const cert = (i: { cert_no: string; photo: string; edition: number; size: string; frame: string }) =>
    SITE + "/certificate.html?" + new URLSearchParams({ c: i.cert_no, p: i.photo, e: String(i.edition), of: "10", s: i.size, f: i.frame, d: day });

  try {
    switch (b.action) {
      case "to_lab": {
        if (o.status !== "paid") return json(409, { error: "only a paid order goes to the lab (it is " + o.status + ")" });
        // the job: one line per print. the lab prints from the original negative (resin produced) and frames it;
        // claire signs each print and fixes its certificate when it comes back.
        const job = { ref: o.ref, items: o.items.map((i: any) => ({ photo: i.photo, scan: SITE + "/photos/" + encodeURIComponent(i.photo), negative: describe(i.photo),
          edition: i.edition + "/10", size: i.size, frame: i.frame, extras: i.extras ?? [], certificate: cert(i) })), note: "made from the original negative, resin produced. leave the back clear for the certificate." };
        let sent = false;
        if (env("LAB_WEBHOOK_URL")) { const r = await fetch(env("LAB_WEBHOOK_URL"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(job) }); sent = r.ok; }
        const lines = job.items.map((i: any) => `${i.negative} · ${i.edition} · ${i.size} · ${i.frame}` + (i.extras.length ? " · + " + i.extras.join(", ") : ""));
        if (env("LAB_EMAIL")) sent = (await mail(env("LAB_EMAIL"), `print job ${o.ref} (${o.items.length})`, lines.join("\n") + "\n\n" + job.note,
          `<div style="font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.7">${lines.map((l: string) => `<div>${esc(l)}</div>`).join("")}<p>${esc(job.note)}</p></div>`, env("BOOKING_NOTIFY_TO"))) || sent;
        if (!sent) return json(503, { error: "no lab set up (LAB_EMAIL or LAB_WEBHOOK_URL)", job });
        await set(o.id, { status: "at lab", lab: env("LAB_NAME") || env("LAB_EMAIL") || "lab", lab_at: at });
        return json(200, { ref: o.ref, status: "at lab", job });
      }
      case "printed": {
        if (!["paid", "at lab"].includes(o.status)) return json(409, { error: "it is " + o.status });
        if (b.signed !== true || b.certificate !== true) return json(400, { error: "only once every print is hand signed and has its certificate on the back (signed:true, certificate:true)" });
        await set(o.id, { status: "printed", printed_at: at });
        return json(200, { ref: o.ref, status: "printed", certificates: o.items.map(cert) });
      }
      case "rates": {
        if (!o.ship?.country) return json(400, { error: "no structured address on this order; claire arranges it by hand" });
        const s = await shippo("/shipments/", { address_from: JSON.parse(env("SHIP_FROM") || "{}"),
          address_to: { name: o.name, street1: o.ship.street, city: o.ship.city, state: o.ship.state, zip: o.ship.zip, country: o.ship.country, email: o.email },
          parcels: [b.parcel ?? parcelFor(o.items)], async: false });
        const rates = (s.rates ?? []).map((r: any) => ({ rate: r.object_id, carrier: r.provider, service: r.servicelevel?.name, cents: Math.round(Number(r.amount) * 100), currency: r.currency, days: r.estimated_days }))
          .sort((a: any, z: any) => a.cents - z.cents);
        return json(200, { ref: o.ref, parcel: b.parcel ?? parcelFor(o.items), rates });
      }
      case "label": {
        if (o.status !== "printed") return json(409, { error: "a label only once it is printed and signed (it is " + o.status + ")" });
        const rate = await shippo("/rates/" + encodeURIComponent(String(b.rate || "")));
        const t = await shippo("/transactions/", { rate: rate.object_id, label_file_type: "PDF", async: false });
        if (t.status !== "SUCCESS") return json(502, { error: "shippo did not make the label", messages: t.messages });
        let track = t.tracking_url_provider || "";
        if (env("AFTERSHIP_API_KEY")) {
          const r = await fetch("https://api.aftership.com/tracking/2024-10/trackings", { method: "POST",
            headers: { "as-api-key": env("AFTERSHIP_API_KEY"), "content-type": "application/json" },
            body: JSON.stringify({ tracking_number: t.tracking_number, order_id: o.ref, title: "claire tian prints " + o.ref, emails: [o.email], customer_name: o.name }) });
          if (!r.ok) console.error("aftership", r.status, await r.text());
          if (env("AFTERSHIP_TRACK_PAGE")) track = env("AFTERSHIP_TRACK_PAGE").replace("{n}", encodeURIComponent(t.tracking_number));
        }
        await set(o.id, { status: "shipped", shipped_at: at, carrier: String(rate.provider || "").toLowerCase(), tracking_no: t.tracking_number,
          tracking_url: track || null, label_url: t.label_url, ship_cents: Math.round(Number(rate.amount) * 100) });
        const page = SITE + "/order.html?ref=" + o.ref;
        await mail(o.email, "your prints are on their way (" + o.ref + ")",
          `signed, certificate on the back, on their way.\n\n${String(rate.provider || "").toLowerCase()} ${t.tracking_number}\n${track || page}\n\nyour order: ${page}`,
          `<div style="font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.7"><p>signed, certificate on the back, on their way.</p><p>${esc(String(rate.provider || "").toLowerCase())} ${esc(t.tracking_number)}<br><a href="${esc(track || page)}">track it</a></p><p><a href="${esc(page)}">your order</a></p></div>`);
        return json(200, { ref: o.ref, status: "shipped", label_url: t.label_url, tracking_no: t.tracking_number, tracking_url: track });
      }
      case "delivered": {
        if (o.status !== "shipped") return json(409, { error: "it is " + o.status });
        await set(o.id, { status: "delivered", delivered_at: at });
        return json(200, { ref: o.ref, status: "delivered" });
      }
      default: return json(400, { error: "action: to_lab, printed, rates, label or delivered" });
    }
  } catch (e) { console.error(e); return json(502, { error: (e as Error).message }); }
});
