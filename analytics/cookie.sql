-- The visitor cookie (Logan 2026-12-03 08:22Z: "Add the visitor cookie").
-- stats.js sends "vid" (the random number in the ct-visitor cookie, 20 hex characters) and "vnew" (1 when the cookie
-- was made on this page load) only for browsers that pressed "allow" on the cookie note. record_hit keeps them in
-- hits.visitor_cookie and hits.is_new; they are deleted with the rest of the record after 400 days (purge_old_hits).
-- Run after schema.sql, then weekly.sql (which adds the "cookie" counts to weekly_report_data).
-- ip.sql's record_hit keeps these two fields too, so running it later does not drop them.
alter table public.hits add column if not exists visitor_cookie text;   -- the ct-visitor number; null when no cookie
create index if not exists hits_visitor_cookie_idx on public.hits (visitor_cookie) where visitor_cookie is not null;
comment on column public.hits.is_new is 'true when the ct-visitor cookie was made on this page load, false when it already existed, null with no cookie';

create or replace function public.record_hit(p jsonb, p_ip text, p_ua text, p_bot boolean, p_device text, p_browser text, p_os text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  d date := (now() at time zone 'America/New_York')::date;
  s text;
  vc text := case when p->>'vid' ~ '^[0-9a-f]{20}$' then p->>'vid' end;
begin
  delete from daily_salt where day < d;
  insert into daily_salt(day, salt) values (d, encode(gen_random_bytes(32), 'hex')) on conflict (day) do nothing;
  select salt into s from daily_salt where day = d;
  insert into hits(kind, event, label, page, path, referrer_host, utm_source, utm_medium, utm_campaign,
                   device, browser, os, screen_w, screen_h, lang, tz, visitor, session,
                   load_ms, seconds, scroll_pct, is_bot, visitor_cookie, is_new)
  values (
    coalesce(left(p->>'kind', 10), 'view'), left(p->>'event', 40), left(p->>'label', 120),
    coalesce(left(p->>'page', 60), 'unknown'), left(p->>'path', 200), left(p->>'ref', 120),
    left(p->>'us', 60), left(p->>'um', 60), left(p->>'uc', 80),
    p_device, p_browser, p_os,
    case when p->>'sw' ~ '^\d{1,5}$' then (p->>'sw')::int end,
    case when p->>'sh' ~ '^\d{1,5}$' then (p->>'sh')::int end,
    left(p->>'lang', 20), left(p->>'tz', 60),
    encode(digest(s || coalesce(p_ip, '') || coalesce(p_ua, ''), 'sha256'), 'hex'),
    left(p->>'sid', 40),
    case when p->>'load' ~ '^\d{1,6}$' then (p->>'load')::int end,
    case when p->>'sec' ~ '^\d{1,7}$' then (p->>'sec')::int end,
    case when p->>'scroll' ~ '^\d{1,3}$' then (p->>'scroll')::int end,
    p_bot, vc,
    case when vc is null then null when p->>'vnew' = '1' then true when p->>'vnew' = '0' then false end
  );
end $$;
revoke all on function public.record_hit(jsonb, text, text, boolean, text, text, text) from public, anon, authenticated;
