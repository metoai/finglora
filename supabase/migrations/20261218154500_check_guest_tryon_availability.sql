create or replace function public.check_guest_tryon_availability(p_guest_id uuid, p_daily_limit integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  now_at timestamptz := clock_timestamp();
  utc_day date := (now_at at time zone 'UTC')::date;
begin
  if p_daily_limit is null or p_daily_limit not between 1 and 10000 then
    raise exception 'Invalid daily limit';
  end if;

  if p_guest_id is not null and exists (
    select 1
    from private.guest_tryon_reservations
    where guest_id = p_guest_id
      and consumed = true
      and expires_at > now_at
  ) then
    return 'used';
  end if;

  if exists (
    select 1
    from private.guest_tryon_daily_budget
    where day = utc_day
      and generations >= p_daily_limit
  ) then
    return 'daily_limit';
  end if;

  return 'available';
end;
$$;

revoke all on function public.check_guest_tryon_availability(uuid, integer) from public, anon, authenticated;
grant execute on function public.check_guest_tryon_availability(uuid, integer) to service_role;
