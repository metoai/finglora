-- Production Dodo Payments live credit delivery, idempotency ledger, and subscription status updates.
create table if not exists private.dodo_live_credit_grants (
  payment_id text primary key,
  user_id uuid not null,
  credits integer not null check (credits between 1 and 300),
  offer_id text,
  subscription_id text,
  created_at timestamptz not null default now()
);

alter table private.dodo_live_credit_grants enable row level security;
revoke all on private.dodo_live_credit_grants from public, anon, authenticated;

create or replace function public.grant_dodo_live_credits(
  p_payment_id text,
  p_user_id uuid,
  p_credits integer,
  p_offer_id text default null,
  p_subscription_id text default null,
  p_set_pro boolean default false
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into private.dodo_live_credit_grants(payment_id, user_id, credits, offer_id, subscription_id)
  values (p_payment_id, p_user_id, p_credits, p_offer_id, p_subscription_id)
  on conflict (payment_id) do nothing;

  if not found then
    return false;
  end if;

  perform set_config('finglora.allow_billing_update', 'true', true);
  update public.profiles
  set
    credits = coalesce(credits, 0) + p_credits,
    is_pro = case when coalesce(p_set_pro, false) then true else is_pro end,
    updated_at = now()
  where id = p_user_id;

  if not found then
    raise exception 'Account profile is unavailable' using errcode = '23503';
  end if;

  return true;
end;
$$;

create or replace function public.set_dodo_subscription_inactive(p_user_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform set_config('finglora.allow_billing_update', 'true', true);
  update public.profiles
  set is_pro = false, updated_at = now()
  where id = p_user_id;
  return found;
end;
$$;

grant usage on schema private to service_role;
grant insert on private.dodo_live_credit_grants to service_role;
grant select (payment_id) on private.dodo_live_credit_grants to service_role;
grant select (id, credits, is_pro), update (credits, is_pro, updated_at) on public.profiles to service_role;

drop policy if exists dodo_live_credit_grants_service_insert on private.dodo_live_credit_grants;
create policy dodo_live_credit_grants_service_insert on private.dodo_live_credit_grants
  for insert to service_role with check (true);

revoke all on function public.grant_dodo_live_credits(text, uuid, integer, text, text, boolean) from public, anon, authenticated;
grant execute on function public.grant_dodo_live_credits(text, uuid, integer, text, text, boolean) to service_role;

revoke all on function public.set_dodo_subscription_inactive(uuid) from public, anon, authenticated;
grant execute on function public.set_dodo_subscription_inactive(uuid) to service_role;
