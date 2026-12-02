-- The test billing route only calls this function against a staging database.
create table if not exists private.dodo_test_credit_grants (
  payment_id text primary key,
  user_id uuid not null,
  credits integer not null check (credits between 1 and 300),
  created_at timestamptz not null default now()
);

alter table private.dodo_test_credit_grants enable row level security;
revoke all on private.dodo_test_credit_grants from public, anon, authenticated;

create or replace function public.grant_dodo_test_credits(p_payment_id text, p_user_id uuid, p_credits integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into private.dodo_test_credit_grants(payment_id, user_id, credits)
  values (p_payment_id, p_user_id, p_credits)
  on conflict (payment_id) do nothing;
  if not found then
    return false;
  end if;

  perform set_config('finglora.allow_billing_update', 'true', true);
  update public.profiles
  set credits = coalesce(credits, 0) + p_credits, updated_at = now()
  where id = p_user_id;
  if not found then
    raise exception 'Account profile is unavailable' using errcode = '23503';
  end if;

  return true;
end;
$$;

grant usage on schema private to service_role;
grant insert on private.dodo_test_credit_grants to service_role;
grant select (payment_id) on private.dodo_test_credit_grants to service_role;
grant select (id, credits), update (credits, updated_at) on public.profiles to service_role;
drop policy if exists dodo_test_credit_grants_service_insert on private.dodo_test_credit_grants;
create policy dodo_test_credit_grants_service_insert on private.dodo_test_credit_grants
  for insert to service_role with check (true);
revoke all on function public.grant_dodo_test_credits(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.grant_dodo_test_credits(text, uuid, integer) to service_role;
