create schema if not exists private;

create table private.tryon_test_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table private.tryon_test_accounts enable row level security;
revoke all on private.tryon_test_accounts from public, anon, authenticated;

create function public.get_tryon_credit_access()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'credits', coalesce(profile.credits, 0),
    'is_pro', coalesce(profile.is_pro, false),
    'unlimited_test', exists (
      select 1 from private.tryon_test_accounts as tester where tester.user_id = profile.id
    )
  )
  from public.profiles as profile
  where profile.id = (select auth.uid());
$$;

revoke all on function public.get_tryon_credit_access() from public, anon;
grant execute on function public.get_tryon_credit_access() to authenticated;
