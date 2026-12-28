-- À exécuter une fois dans Supabase : SQL Editor > New query > Run.
-- Un snapshot JSON par utilisateur, protégé par Row Level Security.

create table if not exists public.snapshots (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.snapshots enable row level security;

drop policy if exists "snapshots_select_own" on public.snapshots;
create policy "snapshots_select_own" on public.snapshots
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "snapshots_insert_own" on public.snapshots;
create policy "snapshots_insert_own" on public.snapshots
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "snapshots_update_own" on public.snapshots;
create policy "snapshots_update_own" on public.snapshots
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "snapshots_delete_own" on public.snapshots;
create policy "snapshots_delete_own" on public.snapshots
  for delete to authenticated using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.snapshots to authenticated;
