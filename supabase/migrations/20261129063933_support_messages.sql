create table private.support_messages (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 3 and 254),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table private.support_messages enable row level security;
revoke all on private.support_messages from public, anon, authenticated;

create function public.support_submit_message(p_admin_secret text, p_email text, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.verify_admin_access(p_admin_secret) is not true then
    raise exception 'Unauthorized support access' using errcode = '42501';
  end if;

  insert into private.support_messages (email, message)
  values (btrim(p_email), btrim(p_message));
end;
$$;

create function public.admin_list_support_messages(p_admin_secret text, p_before bigint default null)
returns table(id text, email text, message text, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.verify_admin_access(p_admin_secret) is not true then
    raise exception 'Unauthorized support access' using errcode = '42501';
  end if;

  return query
    select item.id::text, item.email, item.message, item.created_at
    from private.support_messages as item
    where p_before is null or item.id < p_before
    order by item.id desc
    limit 26;
end;
$$;

revoke execute on function public.support_submit_message(text, text, text) from public, anon, authenticated;
revoke execute on function public.admin_list_support_messages(text, bigint) from public, anon, authenticated;
grant execute on function public.support_submit_message(text, text, text) to anon;
grant execute on function public.admin_list_support_messages(text, bigint) to anon;
