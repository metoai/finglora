create index if not exists idx_nail_polls_user_created_at
  on public.nail_polls (user_id, created_at desc);

create or replace function public.list_user_nail_polls(
  p_admin_secret text,
  p_user_id uuid,
  p_limit integer default 20
)
returns table(
  id text,
  title_a text,
  title_b text,
  votes_a integer,
  votes_b integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized poll list access' using errcode = '42501';
  end if;

  if p_user_id is null then
    return;
  end if;

  return query
    select poll.id::text,
           poll.title_a::text,
           poll.title_b::text,
           poll.votes_a::integer,
           poll.votes_b::integer,
           poll.created_at
    from public.nail_polls as poll
    where poll.user_id = p_user_id
    order by poll.created_at desc
    limit v_limit;
end;
$$;

revoke execute on function public.list_user_nail_polls(text, uuid, integer) from public, anon, authenticated;
grant execute on function public.list_user_nail_polls(text, uuid, integer) to service_role;
