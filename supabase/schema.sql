-- À exécuter une fois dans Supabase : SQL Editor > New query > Run.
-- Un snapshot JSON par utilisateur, protégé par Row Level Security.

create table if not exists public.snapshots (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.snapshots enable row level security;

create policy "snapshots_select_own" on public.snapshots
  for select using (auth.uid() = user_id);

create policy "snapshots_insert_own" on public.snapshots
  for insert with check (auth.uid() = user_id);

create policy "snapshots_update_own" on public.snapshots
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "snapshots_delete_own" on public.snapshots
  for delete using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.snapshots to authenticated;
