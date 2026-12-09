-- prints orders from bag.html (Logan, 2026-12-08): limited editions, at most 10 prints of each picture, every size
-- and frame counted together. Run once in the Supabase SQL editor, after crm/schema.sql (it uses crm_is_staff()).
-- Rows are written only by the "print" and "stripe-paid" edge functions (service role). Nobody can read or write
-- these tables with the publishable key; staff and admin read them in the crm through crm_prints().
--
-- The edition cap is kept by the database, not the page: prints_claim() takes a lock per picture, numbers each new
-- print with the lowest free edition number 1..10, and refuses when none is free. A unique index on (photo, edition)
-- for live prints makes a double sale impossible even if two orders land at once.

create table if not exists public.print_orders (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,                                      -- the code the buyer sees, e.g. pr-7k3m9
  at timestamptz not null default now(),
  name text not null,
  email text not null,
  address text not null,
  country text not null default 'united states',
  ship jsonb,                                                    -- {street, city, state, zip, country (iso code)} for the label
  address_checked boolean,                                       -- shippo said the address is deliverable (null: not checked)
  status text not null default 'held'
    check (status in ('held', 'requested', 'paid', 'at lab', 'printed', 'shipped', 'delivered', 'cancelled', 'expired')),
  -- held: waiting for stripe (30 min), then expired. requested: a price was not set, claire sends a payment link.
  -- then fulfilment (supabase/functions/fulfil, run by the jarvis printing and shipping departments):
  -- paid → at lab (the print job went to the lab) → printed (back, signed, certificate on) → shipped (label bought,
  -- tracking made) → delivered (aftership says so).
  total_cents int,                                               -- null while a price is not set
  paid_at timestamptz,
  paid_cents int,
  payment text,                                                  -- stripe checkout session id
  emailed boolean not null default false,
  lab text,                                                      -- which lab has the job, and its job id if it gave one
  lab_at timestamptz,
  printed_at timestamptz,
  carrier text,
  tracking_no text,
  tracking_url text,
  label_url text,                                                -- shippo label pdf (staff only, never shown to the buyer)
  ship_cents int,                                                -- what the label cost
  shipped_at timestamptz,
  delivered_at timestamptz,
  note text
);
create table if not exists public.print_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.print_orders(id) on delete cascade,
  photo text not null,                                           -- the file name in photos/
  edition int not null check (edition between 1 and 10),
  size text not null,
  frame text not null,
  extras jsonb not null default '[]'::jsonb,                    -- add-ons, e.g. ["resin"] (the resin negative)
  cents int,
  cert_no text not null unique,                                  -- printed on the certificate of authenticity
  live boolean not null default true                             -- false once its order is cancelled or expired
);
create unique index if not exists print_items_edition_idx on public.print_items (photo, edition) where live;
create index if not exists print_orders_at_idx on public.print_orders (at desc);
alter table public.print_orders enable row level security;
alter table public.print_items enable row level security;
revoke all on table public.print_orders, public.print_items from anon, authenticated;

-- give back the editions of unpaid stripe checkouts older than 35 minutes (stripe's own session lasts 30)
create or replace function public.prints_release() returns void
language sql security definer set search_path = public as $$
  with gone as (update print_orders set status = 'expired' where status = 'held' and at < now() - interval '35 minutes' returning id)
  update print_items set live = false where order_id in (select id from gone);
$$;

-- how many of each picture are taken: {"<photo>": n}
create or replace function public.prints_taken() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(photo, n), '{}'::jsonb) from (
    select i.photo, count(*) n from print_items i join print_orders o on o.id = i.order_id
    where i.live and (o.status <> 'held' or o.at >= now() - interval '35 minutes') group by i.photo) t;
$$;

-- place an order. p_items: [{photo, size, frame, cents}]. answers the items with their edition numbers.
create or replace function public.prints_claim(p_ref text, p_name text, p_email text, p_address text, p_country text,
  p_status text, p_total int, p_items jsonb, p_ship jsonb default null, p_checked boolean default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o print_orders; it jsonb; ph text; n int; k int := 0; out jsonb := '[]'::jsonb;
begin
  perform prints_release();
  for ph in select distinct x->>'photo' from jsonb_array_elements(p_items) x order by 1 loop
    perform pg_advisory_xact_lock(hashtext('print:' || ph));
  end loop;
  insert into print_orders(ref, name, email, address, country, status, total_cents, ship, address_checked)
    values (p_ref, p_name, p_email, p_address, p_country, p_status, p_total, p_ship, p_checked) returning * into o;
  for it in select * from jsonb_array_elements(p_items) loop
    k := k + 1;
    select min(e) into n from generate_series(1, 10) e
      where not exists (select 1 from print_items i where i.photo = it->>'photo' and i.edition = e and i.live);
    if n is null then raise exception 'sold out: %', it->>'photo' using errcode = 'P0001'; end if;
    insert into print_items(order_id, photo, edition, size, frame, extras, cents, cert_no)
      values (o.id, it->>'photo', n, it->>'size', it->>'frame', coalesce(it->'extras', '[]'::jsonb), (it->>'cents')::int, upper(p_ref) || '-' || k);
    out := out || jsonb_build_object('photo', it->>'photo', 'edition', n, 'size', it->>'size', 'frame', it->>'frame', 'extras', coalesce(it->'extras', '[]'::jsonb),
      'cents', (it->>'cents')::int, 'cert_no', upper(p_ref) || '-' || k);
  end loop;
  return jsonb_build_object('id', o.id, 'items', out);
end $$;

-- every order with its prints, newest first, for the crm
create or replace function public.crm_prints() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not crm_is_staff() then raise exception 'no access' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(o) || jsonb_build_object('items',
    (select jsonb_agg(to_jsonb(i) order by i.cert_no) from print_items i where i.order_id = o.id)) order by o.at desc) from print_orders o), '[]'::jsonb);
end $$;

-- change an order's status or note (staff and admin). cancelling gives its editions back.
create or replace function public.crm_print_update(p_id uuid, p_patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare o print_orders;
begin
  if not crm_is_staff() then raise exception 'no access' using errcode = '42501'; end if;
  update print_orders set
    status = coalesce(case when p_patch ? 'status' then p_patch->>'status' end, status),
    note = case when p_patch ? 'note' then nullif(left(trim(p_patch->>'note'), 4000), '') else note end
  where id = p_id returning * into o;
  if not found then raise exception 'no such order'; end if;
  update print_items set live = o.status not in ('cancelled', 'expired') where order_id = o.id;
end $$;

revoke all on function public.prints_release(), public.prints_taken(),
  public.prints_claim(text, text, text, text, text, text, int, jsonb, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.crm_prints(), public.crm_print_update(uuid, jsonb) from public, anon;
grant execute on function public.crm_prints(), public.crm_print_update(uuid, jsonb) to authenticated;
