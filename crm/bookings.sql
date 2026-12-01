-- bookings from book.html. Logan 2026-11-29: "once they hit send, email claire, add all the information to the crm
-- and take them to the next page with options on paying the non refundable booking fee".
--
-- Run once in the Supabase SQL editor, after crm/schema.sql (it uses members and crm_is_staff()).
-- Rows are written only by the "book" and "stripe-paid" edge functions (supabase/functions/), which use the
-- service role. Nobody can read or write this table with the publishable key; staff and admin read it in the
-- crm through crm_bookings() and change it through crm_booking_update().

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,                                               -- the code the client sees, e.g. ct-7k3m9
  at timestamptz not null default now(),
  email text not null,
  service text not null,                                                  -- photo walk | mini | half day | all day | ...
  price text,                                                             -- the price shown on the wheel, as text
  fee_cents int,                                                          -- the booking fee asked for (flat $150 from 2026-11-29)
  day date,                                                               -- the date picked, or null for "whenever"
  place text,                                                             -- the exact address from google places, or what they typed
  place_id text,
  lat double precision,
  lng double precision,
  status text not null default 'requested'
    check (status in ('requested', 'fee paid', 'confirmed', 'declined', 'cancelled')),
  paid_at timestamptz,
  paid_cents int,
  payment text,                                                           -- stripe checkout session id, or "venmo", "zelle"...
  member_id uuid references public.members(id) on delete set null,       -- set when the email belongs to a member
  emailed boolean not null default false,                                 -- claire was emailed
  note text
);
create index if not exists bookings_at_idx on public.bookings (at desc);
create index if not exists bookings_email_idx on public.bookings (lower(email));
alter table public.bookings enable row level security;
revoke all on table public.bookings from anon, authenticated;

-- every booking, newest first, for the crm
create or replace function public.crm_bookings() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not crm_is_staff() then raise exception 'no access' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(b) order by b.at desc) from bookings b), '[]'::jsonb);
end $$;

-- change a booking's status or note (staff and admin). confirming one moves its member to "booked".
create or replace function public.crm_booking_update(p_id uuid, p_patch jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  if not crm_is_staff() then raise exception 'no access' using errcode = '42501'; end if;
  update bookings set
    status = coalesce(case when p_patch ? 'status' then p_patch->>'status' end, status),
    note = case when p_patch ? 'note' then nullif(left(trim(p_patch->>'note'), 4000), '') else note end
  where id = p_id returning * into b;
  if not found then raise exception 'no such booking'; end if;
  if b.member_id is not null and p_patch ? 'status' then
    insert into member_events(member_id, event, detail) values (b.member_id, 'booking', b.ref || ': ' || b.status);
    if b.status = 'confirmed' then update members set stage = 'booked' where id = b.member_id and stage in ('new', 'talking'); end if;
  end if;
end $$;

revoke all on function public.crm_bookings(), public.crm_booking_update(uuid, jsonb) from public, anon;
grant execute on function public.crm_bookings(), public.crm_booking_update(uuid, jsonb) to authenticated;
