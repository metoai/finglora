-- The public voting link only needs to read poll options and update aggregate counters.
create table if not exists public.nail_polls (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  image_a_url text not null,
  image_b_url text not null,
  title_a text not null,
  title_b text not null,
  votes_a integer not null default 0 check (votes_a >= 0),
  votes_b integer not null default 0 check (votes_b >= 0),
  created_at timestamptz not null default now()
);

alter table public.nail_polls enable row level security;
revoke select, insert, update, delete, truncate on public.nail_polls from public, anon, authenticated;
grant insert (id, user_id, image_a_url, image_b_url, title_a, title_b)
  on public.nail_polls to anon, authenticated;

drop policy if exists "Visitors can create polls as themselves" on public.nail_polls;
create policy "Visitors can create polls as themselves"
  on public.nail_polls as restrictive for insert to anon, authenticated
  with check (
    user_id is not distinct from (select auth.uid())
    and id ~ '^[a-z0-9]{8}$'
    and char_length(image_a_url) between 1 and 1048576
    and char_length(image_b_url) between 1 and 1048576
    and char_length(title_a) between 1 and 80
    and char_length(title_b) between 1 and 80
  );

drop policy if exists "Visitors can submit poll options" on public.nail_polls;
create policy "Visitors can submit poll options"
  on public.nail_polls for insert to anon, authenticated with check (true);

create or replace function public.get_nail_poll(p_poll_id text, p_include_images boolean default true)
returns table(id text, image_a_url text, image_b_url text, title_a text, title_b text, votes_a integer, votes_b integer)
language sql
stable
security definer
set search_path = ''
as $$
  select poll.id::text,
    case when p_include_images then poll.image_a_url::text end,
    case when p_include_images then poll.image_b_url::text end,
    poll.title_a::text, poll.title_b::text, poll.votes_a::integer, poll.votes_b::integer
  from public.nail_polls as poll
  where poll.id = p_poll_id;
$$;

revoke execute on function public.get_nail_poll(text, boolean) from public;
grant execute on function public.get_nail_poll(text, boolean) to anon, authenticated;

-- Preserve a matching implementation on projects where polls were provisioned manually.
do $migration$
begin
  if to_regprocedure('public.vote_nail_poll(text,text)') is null then
    execute $function$
      create function public.vote_nail_poll(p_poll_id text, p_choice text)
      returns table(votes_a integer, votes_b integer)
      language sql
      security definer
      set search_path = ''
      as $body$
        update public.nail_polls as poll
        set votes_a = poll.votes_a + (p_choice = 'A')::integer,
            votes_b = poll.votes_b + (p_choice = 'B')::integer
        where poll.id = p_poll_id and p_choice in ('A', 'B')
        returning poll.votes_a, poll.votes_b;
      $body$
    $function$;
  end if;
end
$migration$;

revoke execute on function public.vote_nail_poll(text, text) from public;
grant execute on function public.vote_nail_poll(text, text) to anon, authenticated;
