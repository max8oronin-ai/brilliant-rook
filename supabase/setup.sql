-- Wklej w Supabase: SQL Editor → New query → Run.
-- Jeden zapis gry na gracza. Każdy widzi i zmienia tylko swój.
create table if not exists public.saves (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (pg_column_size(data) < 2000000),
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
revoke all on public.saves from anon;
grant select, insert, update on public.saves to authenticated;

drop policy if exists "own save: read" on public.saves;
drop policy if exists "own save: insert" on public.saves;
drop policy if exists "own save: update" on public.saves;
create policy "own save: read" on public.saves for select to authenticated using ((select auth.uid()) = user_id);
create policy "own save: insert" on public.saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own save: update" on public.saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Gracz może sam usunąć swoje konto (razem z zapisem gry).
create or replace function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
