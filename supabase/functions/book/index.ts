// "book": book.html posts here when someone presses send.
// 1. checks the booking, 2. saves it to the crm (public.bookings, crm/bookings.sql), 3. emails claire,
// 4. answers with the booking's ref and fee so the site can open the payment page (pay.html).
//
// Secrets (Supabase > Edge Functions > Secrets). None of them are in the public repo:
//   BOOKING_NOTIFY_TO   where the booking email goes (claire's inbox)
//   RESEND_API_KEY      resend.com key that sends it
//   BOOKING_FROM        optional, default "claire tian <bookings@claire-tian.com>" (the domain must be verified in resend)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// Deploy: supabase functions deploy book --no-verify-jwt   (visitors are not signed in)
import { createClient } from "npm:@supabase/supabase-js@2";

// the booking fee: a flat $150, refundable if not confirmed by claire tian (Logan, 2026-11-29).
// a service that costs less than that (the photo walk, $45) is paid in full at booking instead.
// keep in step with FEE and FULL in pay.js.
const FEE = 15000;
const FULL: Record<string, number> = { "photo walk": 4500 };   // services whose whole price is under the fee
// the price shown for each service on the wheel; keep in step with SERVICES in book.js
const PRICES: Record<string, string> = {
  "photo walk": "45 each", "mini": "150", "half day": "350", "all day": "1,200",
  "a walk in the park": "950", "wedding": "from 3,500", "headshot and half shoot": "from 800 + licence", "something special": "tbd",
};

const ORIGINS = ["https://www.claire-tian.com", "https://claire-tian.com", "http://localhost:8765"];
const cors = (origin: string | null) => ({
  "access-control-allow-origin": origin && ORIGINS.includes(origin) ? origin : ORIGINS[0],
  "access-control-allow-headers": "content-type, apikey, authorization",
  "access-control-allow-methods": "POST, OPTIONS",
  "vary": "origin",
});
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const newRef = () => "ct-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => "23456789abcdefghjkmnpqrstuvwxyz"[b % 31]).join("");

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  const out = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...h, "content-type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { headers: h });
  if (req.method !== "POST") return out(405, { error: "post only" });

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return out(400, { error: "bad request" }); }
  if (b.website) return out(200, { ref: "ct-00000", fee_cents: null });            // the hidden field only robots fill in

  const email = clip(b.email, 200).toLowerCase();
  const service = clip(b.service, 40);
  const day = clip(b.day, 10);
  const place = clip(b.place, 300);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return out(400, { error: "an email, so she can say no." });
  if (!(service in PRICES)) return out(400, { error: "pick a service." });
  if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return out(400, { error: "that date is wrong." });
  if (day && new Date(day + "T00:00:00Z").getTime() <= Date.now() - 86400000) return out(400, { error: "that date has gone." });
  const lat = Number(b.lat), lng = Number(b.lng);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // no more than 5 requests a day from one email
  const { count } = await db.from("bookings").select("id", { count: "exact", head: true })
    .ilike("email", email).gte("at", new Date(Date.now() - 86400000).toISOString());
  if ((count ?? 0) >= 5) return out(429, { error: "that is enough for today." });

  const { data: member } = await db.from("members").select("id, stage").ilike("email", email).maybeSingle();
  const price = PRICES[service], fee = Math.min(FEE, FULL[service] ?? FEE);
  const row = {
    ref: newRef(), email, service, price, fee_cents: fee, day: day || null,
    place: place || null, place_id: clip(b.place_id, 300) || null,
    lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null,
    member_id: member?.id ?? null,
  };
  const { data: saved, error } = await db.from("bookings").insert(row).select("id, ref").single();
  if (error) { console.error(error); return out(500, { error: "it did not save. try again, or write to hello@claire-tian.com." }); }

  if (member) {
    await db.from("member_events").insert({ member_id: member.id, event: "booking", detail: saved.ref + ": " + service });
    if (member.stage === "new") await db.from("members").update({ stage: "talking" }).eq("id", member.id);
  }

  // email claire
  const to = Deno.env.get("BOOKING_NOTIFY_TO"), key = Deno.env.get("RESEND_API_KEY");
  if (to && key) {
    const when = day ? new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).toLowerCase() : "whenever";
    const map = row.lat != null ? `https://www.google.com/maps/search/?api=1&query=${row.lat},${row.lng}` + (row.place_id && !row.place_id.startsWith("osm:") ? `&query_place_id=${encodeURIComponent(row.place_id)}` : "") : "";
    const lines: [string, string][] = [["ref", saved.ref], ["what", service + " · " + price], ["when", when], ["where", place || "?"], ["email", email],
      [fee < FEE || service === "mini" ? "paid in full" : "booking fee", "$" + (fee / 100).toFixed(0) + " (not paid yet)"], ["member", member ? "yes" : "no"]];
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("BOOKING_FROM") || "claire tian <bookings@claire-tian.com>",
        to: [to], reply_to: email,
        subject: `book: ${service} · ${when} (${saved.ref})`,
        text: lines.map(([k, v]) => k + ": " + v).join("\n") + (map ? "\nmap: " + map : "") + "\n\nreply to this email to answer them. it is in the crm under bookings.",
        html: `<div style="font-family:ui-monospace,Menlo,monospace;font-size:13px;line-height:1.7">` +
          lines.map(([k, v]) => `<div><span style="color:#8f897b">${esc(k)}</span> ${esc(v)}</div>`).join("") +
          (map ? `<div><a href="${esc(map)}">map</a></div>` : "") +
          `<p style="color:#8f897b">reply to this email to answer them. it is in the crm under bookings.</p></div>`,
      }),
    });
    if (r.ok) await db.from("bookings").update({ emailed: true }).eq("id", saved.id);
    else console.error("resend", r.status, await r.text());
  }

  return out(200, { ref: saved.ref, fee_cents: fee });
});
