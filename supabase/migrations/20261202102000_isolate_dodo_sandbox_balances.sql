-- Sandbox accounts have no link to customer authentication or profiles.
create table private.dodo_sandbox_accounts (
  id uuid primary key,
  label text not null unique,
  credits integer not null default 10 check (credits >= 0)
);

create table private.dodo_sandbox_payments (
  payment_id text primary key check (payment_id ~ '^pay_[A-Za-z0-9]+$'),
  account_id uuid not null references private.dodo_sandbox_accounts(id),
  credits integer not null check (credits between 1 and 300),
  amount_usd_cents integer not null check (amount_usd_cents >= 399),
  created_at timestamptz not null default now()
);

alter table private.dodo_sandbox_accounts enable row level security;
alter table private.dodo_sandbox_payments enable row level security;
revoke all on private.dodo_sandbox_accounts, private.dodo_sandbox_payments from public, anon, authenticated, service_role;

create function private.grant_dodo_sandbox_credits(
  p_payment_id text,
  p_account_id uuid,
  p_credits integer,
  p_amount_usd_cents integer
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into private.dodo_sandbox_payments(payment_id, account_id, credits, amount_usd_cents)
  values (p_payment_id, p_account_id, p_credits, p_amount_usd_cents)
  on conflict (payment_id) do nothing;

  if not found then
    return false;
  end if;

  update private.dodo_sandbox_accounts
  set credits = credits + p_credits
  where id = p_account_id;

  return true;
end;
$$;

revoke all on function private.grant_dodo_sandbox_credits(text, uuid, integer, integer)
  from public, anon, authenticated, service_role;
