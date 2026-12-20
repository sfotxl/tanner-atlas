-- Tanner Atlas v21: run once in a new Supabase project.
begin;
create table if not exists public.atlas_records (
  collection text not null check (collection in ('readDestinations','listenHistory','listenEvents','listenDestinations','playDestinations','airports','fishing','catches','fishDestinations','runDestinations','frontRunnerClubs')),
  record_key text not null,
  position integer not null check (position >= 0),
  payload jsonb not null check (jsonb_typeof(payload) in ('object','array')),
  updated_at timestamptz not null default now(),
  primary key (collection, record_key)
);
alter table public.atlas_records enable row level security;
revoke all on table public.atlas_records from public, anon, authenticated;
grant select on table public.atlas_records to anon, authenticated;
drop policy if exists atlas_public_read on public.atlas_records;
create policy atlas_public_read on public.atlas_records for select to anon, authenticated using (true);
create or replace function public.atlas_touch_record() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
revoke all on function public.atlas_touch_record() from public, anon, authenticated;
drop trigger if exists atlas_touch_record on public.atlas_records;
create trigger atlas_touch_record before update on public.atlas_records for each row execute function public.atlas_touch_record();
create or replace function public.atlas_snapshot() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_object_agg(collection, data), '{}'::jsonb)
  from (
    select collection, case when collection in ('listenHistory','listenEvents','airports','catches','frontRunnerClubs')
      then jsonb_agg(payload order by position, record_key)
      else jsonb_object_agg(record_key, payload) end as data
    from public.atlas_records group by collection
  ) as grouped;
$$;
revoke all on function public.atlas_snapshot() from public, anon, authenticated;
grant execute on function public.atlas_snapshot() to anon, authenticated;
commit;
