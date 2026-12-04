create or replace function public.get_owner_nail_poll(
  p_admin_secret text,
  p_poll_id text
)
returns table(
  id text,
  user_id uuid,
  image_a_url text,
  image_b_url text,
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
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized poll read' using errcode = '42501';
  end if;

  if p_poll_id !~ '^[a-zA-Z0-9]{8}$' then
    return;
  end if;

  return query
    select poll.id::text,
           poll.user_id,
           poll.image_a_url::text,
           poll.image_b_url::text,
           poll.title_a::text,
           poll.title_b::text,
           poll.votes_a::integer,
           poll.votes_b::integer,
           poll.created_at
    from public.nail_polls as poll
    where poll.id = p_poll_id;
end;
$$;

revoke execute on function public.get_owner_nail_poll(text, text) from public, anon, authenticated;
grant execute on function public.get_owner_nail_poll(text, text) to service_role;

create or replace function public.list_guest_nail_polls_by_ids(
  p_admin_secret text,
  p_poll_ids text[]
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
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized guest poll list access' using errcode = '42501';
  end if;

  if p_poll_ids is null or coalesce(array_length(p_poll_ids, 1), 0) = 0 then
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
    where poll.user_id is null
      and poll.id = any(p_poll_ids[1:20])
    order by poll.created_at desc
    limit 20;
end;
$$;

revoke execute on function public.list_guest_nail_polls_by_ids(text, text[]) from public, anon, authenticated;
grant execute on function public.list_guest_nail_polls_by_ids(text, text[]) to service_role;
