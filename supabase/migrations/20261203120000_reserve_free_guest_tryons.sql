create schema if not exists private;

create table private.guest_tryon_reservations (
  guest_id uuid primary key,
  lease_id uuid not null,
  expires_at timestamptz not null,
  consumed boolean not null default false
);
create index guest_tryon_reservations_expiry_idx on private.guest_tryon_reservations (expires_at);

create table private.guest_tryon_challenges (
  token_hash text primary key,
  expires_at timestamptz not null
);
create index guest_tryon_challenges_expiry_idx on private.guest_tryon_challenges (expires_at);

create table private.guest_tryon_daily_budget (
  day date primary key,
  generations integer not null
);

alter table private.guest_tryon_reservations enable row level security;
alter table private.guest_tryon_challenges enable row level security;
alter table private.guest_tryon_daily_budget enable row level security;
revoke all on private.guest_tryon_reservations, private.guest_tryon_challenges, private.guest_tryon_daily_budget
  from public, anon, authenticated;

create function public.reserve_guest_tryon(p_guest_id uuid, p_lease_id uuid, p_token_hash text, p_daily_limit integer)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  now_at timestamptz := clock_timestamp();
  utc_day date := (now_at at time zone 'UTC')::date;
begin
  if p_guest_id is null or p_lease_id is null or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$'
     or p_daily_limit is null or p_daily_limit not between 1 and 10000 then
    raise exception 'Invalid guest reservation';
  end if;

  if random() < 0.05 then
    delete from private.guest_tryon_reservations where expires_at <= now_at;
    delete from private.guest_tryon_challenges where expires_at <= now_at;
    delete from private.guest_tryon_daily_budget where day < utc_day - 7;
  end if;

  insert into private.guest_tryon_challenges values (p_token_hash, now_at + interval '6 minutes')
  on conflict do nothing;
  if not found then return 'challenge_used'; end if;

  insert into private.guest_tryon_reservations as reservation
    (guest_id, lease_id, expires_at)
  values (p_guest_id, p_lease_id, now_at + interval '2 minutes')
  on conflict (guest_id) do update
  set lease_id = excluded.lease_id, expires_at = excluded.expires_at, consumed = false
  where reservation.expires_at <= now_at;

  if not found then
    if exists (select 1 from private.guest_tryon_reservations where guest_id = p_guest_id and consumed) then
      return 'used';
    end if;
    return 'busy';
  end if;

  insert into private.guest_tryon_daily_budget as budget values (utc_day, 1)
  on conflict (day) do update set generations = budget.generations + 1
  where budget.generations < p_daily_limit;
  if not found then
    delete from private.guest_tryon_reservations where guest_id = p_guest_id and lease_id = p_lease_id;
    return 'daily_limit';
  end if;

  return 'reserved';
end;
$$;

create function public.finish_guest_tryon(p_guest_id uuid, p_lease_id uuid, p_success boolean)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if p_success then
    update private.guest_tryon_reservations
    set expires_at = case when consumed then expires_at else clock_timestamp() + interval '30 days' end,
        consumed = true
    where guest_id = p_guest_id and lease_id = p_lease_id and expires_at > clock_timestamp();
  else
    delete from private.guest_tryon_reservations
    where guest_id = p_guest_id and lease_id = p_lease_id and not consumed;
  end if;
  return found;
end;
$$;

revoke all on function public.reserve_guest_tryon(uuid, uuid, text, integer) from public, anon, authenticated;
revoke all on function public.finish_guest_tryon(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.reserve_guest_tryon(uuid, uuid, text, integer) to service_role;
grant execute on function public.finish_guest_tryon(uuid, uuid, boolean) to service_role;
