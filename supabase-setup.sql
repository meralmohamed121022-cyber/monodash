-- ==========================================================
-- MonoDash: Pharmacy Visits Tracking (Supabase SQL Editor)
-- Run this once in your Supabase project SQL Editor
-- ==========================================================

create table if not exists public.site_visits (
  id bigserial primary key,
  session_id text not null,
  pharmacy_code text,
  host text not null,
  page_path text not null default '/',
  device_type text default 'unknown',
  visited_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists idx_site_visits_visited_at on public.site_visits (visited_at desc);
create index if not exists idx_site_visits_last_seen on public.site_visits (last_seen_at desc);
create index if not exists idx_site_visits_pharmacy on public.site_visits (pharmacy_code);
create index if not exists idx_site_visits_session on public.site_visits (session_id);

alter table public.site_visits enable row level security;

-- Allow the site tracker to insert new visits and update its own heartbeat
create policy "Allow anon insert site_visits"
  on public.site_visits for insert
  to anon with check (true);

create policy "Allow anon update own heartbeat"
  on public.site_visits for update
  to anon using (true) with check (true);

-- Allow reading visits summary for MonoDash dashboard
create policy "Allow read site_visits"
  on public.site_visits for select
  to anon using (true);

-- Fast summary RPC for TODAY starting at Saudi Arabia midnight (00:00 Asia/Riyadh)
create or replace function public.get_pharmacy_visits_24h(hours_back int default 24)
returns table (
  pharmacy_code text,
  visits_count bigint,
  last_seen_at timestamptz,
  last_host text,
  last_path text,
  is_online boolean
) language sql stable as $$
  select
    coalesce(nullif(trim(pharmacy_code), ''), 'غير مسجّل / زائر') as pharmacy_code,
    count(*) as visits_count,
    max(last_seen_at) as last_seen_at,
    (array_agg(host order by last_seen_at desc))[1] as last_host,
    (array_agg(page_path order by last_seen_at desc))[1] as last_path,
    (max(last_seen_at) >= now() - interval '2 minutes') as is_online
  from public.site_visits
  where last_seen_at >= (date_trunc('day', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh')
  group by 1
  order by max(last_seen_at) desc;
$$;
