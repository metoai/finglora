-- Membership flags describe accounts. Every successful preview spends one credit.
create or replace function public.consume_tryon_credit()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  balance integer;
  member boolean;
begin
  if account_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform set_config('finglora.allow_billing_update', 'true', true);

  update public.profiles as profile
  set credits = profile.credits - 1, updated_at = now()
  where profile.id = account_id and profile.credits > 0
  returning profile.credits, profile.is_pro into balance, member;

  if found then
    return jsonb_build_object('allowed', true, 'credits', balance, 'is_pro', coalesce(member, false));
  end if;

  select profile.is_pro into member from public.profiles as profile where profile.id = account_id;
  return jsonb_build_object('allowed', false, 'credits', 0, 'is_pro', coalesce(member, false));
end;
$$;

revoke all on function public.consume_tryon_credit() from public, anon;
grant execute on function public.consume_tryon_credit() to authenticated;
