-- Comprehensive Security, Migration Sync & Scalability Hardening

-- 1. Enable RLS on private.app_secrets and tighten admin verification
alter table private.app_secrets enable row level security;

create or replace function private.verify_admin_access(p_admin_secret text default '')
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_expected text;
  v_a bytea;
  v_b bytea;
  v_diff integer := 0;
  v_i integer;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' then
    return true;
  end if;

  select s.value into v_expected from private.app_secrets s where s.key = 'admin_rpc_secret';
  if v_expected is not null and nullif(p_admin_secret, '') is not null then
    v_a := extensions.digest(p_admin_secret, 'sha256');
    v_b := extensions.digest(v_expected, 'sha256');
    if octet_length(v_a) = 32 and octet_length(v_b) = 32 then
      for v_i in 0..31 loop
        v_diff := v_diff | (get_byte(v_a, v_i) # get_byte(v_b, v_i));
      end loop;
      if v_diff = 0 then
        return true;
      end if;
    end if;
  end if;

  if auth.uid() is not null
     and coalesce((auth.jwt() ->> 'email_verified')::boolean, false) = true
     and lower(coalesce(auth.jwt() ->> 'email', '')) = 'alazartesema1@gmail.com' then
    return true;
  end if;

  return false;
end;
$$;
revoke all on function private.verify_admin_access(text) from public, anon, authenticated;

-- 2. Neutralize and revoke legacy unauthenticated SECURITY DEFINER admin RPC overloads
create or replace function public.admin_get_user_try_ons(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Unauthorized admin access' using errcode = '42501';
end;
$$;
revoke all on function public.admin_get_user_try_ons(uuid) from public, anon, authenticated;

create or replace function public.admin_update_profile(
  target_user_id uuid,
  new_is_pro boolean,
  new_credits integer,
  new_shape text default null,
  new_length text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Unauthorized admin access' using errcode = '42501';
end;
$$;
revoke all on function public.admin_update_profile(uuid, boolean, integer, text, text) from public, anon, authenticated;

-- 3. Tighten table privileges and profile policies
revoke all on table public.profiles, public.try_on_history, public.user_favorites, public.ai_creations, public.nail_sets, public.nail_polls from public, anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, insert, delete on table public.try_on_history to authenticated;
grant select, insert, delete on table public.user_favorites to authenticated;
grant select, insert on table public.ai_creations to authenticated;
grant select on table public.nail_sets to anon, authenticated;
grant insert, update, delete on table public.nail_sets to authenticated;

drop policy if exists "Require authenticated role on profiles" on public.profiles;
create policy "Require authenticated role on profiles"
  on public.profiles as restrictive for all to public
  using ((select auth.role()) = 'authenticated')
  with check ((select auth.role()) = 'authenticated');

-- Prevent future base64 data URLs from being written directly into nail_sets.photo_url
alter table public.nail_sets drop constraint if exists nail_sets_photo_url_max_length;
alter table public.nail_sets
  add constraint nail_sets_photo_url_max_length
  check (char_length(photo_url) <= 4096) not valid;

-- 4. Support messages table & RPCs
create table if not exists private.support_messages (
  id bigint generated always as identity primary key,
  email text not null check (char_length(email) between 3 and 254),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table private.support_messages enable row level security;
revoke all on private.support_messages from public, anon, authenticated;

create or replace function public.support_submit_message(p_admin_secret text, p_email text, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized support access' using errcode = '42501';
  end if;

  insert into private.support_messages (email, message)
  values (btrim(p_email), btrim(p_message));
end;
$$;

create or replace function public.admin_list_support_messages(p_admin_secret text, p_before bigint default null)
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
grant execute on function public.support_submit_message(text, text, text) to anon, service_role;
grant execute on function public.admin_list_support_messages(text, bigint) to anon, service_role;

-- 5. Lock down nail_polls & expose safe poll RPCs
drop policy if exists "Block direct client poll reads" on public.nail_polls;
create policy "Block direct client poll reads"
  on public.nail_polls as restrictive for select to public
  using (false);

drop policy if exists "Block direct client poll inserts" on public.nail_polls;
create policy "Block direct client poll inserts"
  on public.nail_polls as restrictive for insert to public
  with check (false);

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
grant execute on function public.get_nail_poll(text, boolean) to anon, authenticated, service_role;

create or replace function public.create_nail_poll(
  p_admin_secret text,
  p_id text,
  p_user_id uuid,
  p_image_a_url text,
  p_image_b_url text,
  p_title_a text,
  p_title_b text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized poll creation' using errcode = '42501';
  end if;

  if p_id !~ '^[a-z0-9]{8}$'
     or char_length(coalesce(p_image_a_url, '')) not between 1 and 1048576
     or char_length(coalesce(p_image_b_url, '')) not between 1 and 1048576
     or char_length(coalesce(p_title_a, '')) not between 1 and 80
     or char_length(coalesce(p_title_b, '')) not between 1 and 80 then
    raise exception 'Invalid poll payload' using errcode = '22023';
  end if;

  insert into public.nail_polls (id, user_id, image_a_url, image_b_url, title_a, title_b)
  values (p_id, p_user_id, p_image_a_url, p_image_b_url, p_title_a, p_title_b);
end;
$$;

revoke execute on function public.create_nail_poll(text, text, uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_nail_poll(text, text, uuid, text, text, text, text) to anon, service_role;

create or replace function public.vote_nail_poll(p_poll_id text, p_choice text)
returns table(votes_a integer, votes_b integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Unauthorized direct poll vote' using errcode = '42501';
end;
$$;
revoke all on function public.vote_nail_poll(text, text) from public, anon, authenticated;

create or replace function public.server_vote_nail_poll(p_poll_id text, p_choice text, p_admin_secret text)
returns table(votes_a integer, votes_b integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized poll vote' using errcode = '42501';
  end if;

  if p_choice not in ('A', 'B') or p_poll_id !~ '^[a-zA-Z0-9]{8}$' then
    return;
  end if;

  return query
    update public.nail_polls as poll
    set votes_a = poll.votes_a + (p_choice = 'A')::integer,
        votes_b = poll.votes_b + (p_choice = 'B')::integer
    where poll.id = p_poll_id
    returning poll.votes_a, poll.votes_b;
end;
$$;

revoke execute on function public.server_vote_nail_poll(text, text, text) from public, anon, authenticated;
grant execute on function public.server_vote_nail_poll(text, text, text) to anon, service_role;

-- 6. Finite credit deduction + server-only refund for failed AI runs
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
grant execute on function public.consume_tryon_credit() to authenticated, service_role;

create or replace function public.admin_refund_tryon_credit(p_user_id uuid, p_admin_secret text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  balance integer;
  member boolean;
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized credit refund' using errcode = '42501';
  end if;

  perform set_config('finglora.allow_billing_update', 'true', true);

  update public.profiles as profile
  set credits = greatest(0, coalesce(profile.credits, 0)) + 1,
      updated_at = now()
  where profile.id = p_user_id
  returning profile.credits, profile.is_pro into balance, member;

  if not found then
    return jsonb_build_object('refunded', false, 'credits', 0, 'is_pro', false);
  end if;

  return jsonb_build_object('refunded', true, 'credits', balance, 'is_pro', coalesce(member, false));
end;
$$;

revoke execute on function public.admin_refund_tryon_credit(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_refund_tryon_credit(uuid, text) to anon, service_role;

-- 7. Distributed rate limiter in private schema
create table if not exists private.rate_limit_buckets (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);

create index if not exists idx_rate_limit_buckets_reset_at on private.rate_limit_buckets (reset_at);
alter table private.rate_limit_buckets enable row level security;
revoke all on private.rate_limit_buckets from public, anon, authenticated;

create or replace function public.check_server_rate_limit(
  p_admin_secret text,
  p_key text,
  p_max integer,
  p_window_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_count integer;
  v_reset_at timestamptz;
  v_retry integer;
begin
  if private.verify_admin_access(p_admin_secret) is not true or nullif(p_admin_secret, '') is null then
    raise exception 'Unauthorized rate limit access' using errcode = '42501';
  end if;

  if p_key is null or char_length(p_key) = 0 or char_length(p_key) > 256 or p_max < 1 or p_window_ms < 1000 then
    return jsonb_build_object('allowed', false, 'retry_after_sec', 60);
  end if;

  if random() < 0.02 then
    delete from private.rate_limit_buckets
    where ctid in (
      select ctid from private.rate_limit_buckets
      where reset_at <= v_now
      limit 250
    );
  end if;

  insert into private.rate_limit_buckets as bucket (key, count, reset_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_ms::double precision / 1000.0))
  on conflict (key) do update set
    count = case
      when bucket.reset_at <= v_now then 1
      else least(bucket.count + 1, p_max + 1)
    end,
    reset_at = case
      when bucket.reset_at <= v_now then v_now + make_interval(secs => p_window_ms::double precision / 1000.0)
      else bucket.reset_at
    end
  returning count, reset_at into v_count, v_reset_at;

  v_retry := greatest(1, ceil(extract(epoch from (v_reset_at - v_now)))::integer);
  return jsonb_build_object('allowed', v_count <= p_max, 'retry_after_sec', v_retry);
end;
$$;

revoke execute on function public.check_server_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_server_rate_limit(text, text, integer, integer) to anon, service_role;

-- 8. Bounded admin queries & paged variants
create or replace function public.admin_list_profiles(p_admin_secret text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  result_list jsonb;
begin
  if not private.verify_admin_access(p_admin_secret) then
    raise exception 'Unauthorized admin access' using errcode = '42501';
  end if;

  with paged as (
    select p.*
    from public.profiles p
    order by p.created_at desc
    limit 250
  ),
  set_counts as (
    select s.user_id, count(*)::integer as cnt
    from public.nail_sets s
    where s.user_id in (select id from paged)
    group by s.user_id
  )
  select coalesce(jsonb_agg(
    to_jsonb(p) || jsonb_build_object('setsCount', coalesce(sc.cnt, 0))
    order by p.created_at desc
  ), '[]'::jsonb)
  into result_list
  from paged p
  left join set_counts sc on sc.user_id = p.id;

  return result_list;
end;
$$;

create or replace function public.admin_list_profiles_paged(
  p_admin_secret text default '',
  p_limit integer default 250,
  p_offset integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 250), 1), 1000);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  result_list jsonb;
begin
  if not private.verify_admin_access(p_admin_secret) then
    raise exception 'Unauthorized admin access' using errcode = '42501';
  end if;

  with paged as (
    select p.*
    from public.profiles p
    order by p.created_at desc
    limit v_limit offset v_offset
  ),
  set_counts as (
    select s.user_id, count(*)::integer as cnt
    from public.nail_sets s
    where s.user_id in (select id from paged)
    group by s.user_id
  )
  select coalesce(jsonb_agg(
    to_jsonb(p) || jsonb_build_object('setsCount', coalesce(sc.cnt, 0))
    order by p.created_at desc
  ), '[]'::jsonb)
  into result_list
  from paged p
  left join set_counts sc on sc.user_id = p.id;

  return result_list;
end;
$$;

create or replace function public.admin_list_sets(
  p_category text default null,
  p_search text default null,
  p_admin_secret text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sets jsonb;
begin
  if not private.verify_admin_access(p_admin_secret) then
    raise exception 'Unauthorized admin access' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc), '[]'::jsonb)
  into v_sets
  from (
    select *
    from public.nail_sets ns
    where (p_category is null or p_category = '' or p_category = 'all' or ns.category = p_category)
      and (p_search is null or p_search = '' or ns.title ilike '%' || p_search || '%')
    order by ns.created_at desc
    limit 250
  ) s;

  return v_sets;
end;
$$;

create or replace function public.admin_get_user_detail(
  p_user_id uuid,
  p_admin_secret text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_sets jsonb;
  v_sets_count integer;
  v_try_ons jsonb;
  v_try_ons_count integer;
  v_favorites jsonb;
  v_favorites_count integer;
begin
  if not private.verify_admin_access(p_admin_secret) then
    raise exception 'Unauthorized admin access' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles where id = p_user_id;
  if not found then
    return jsonb_build_object('success', false, 'error', 'User not found');
  end if;

  select count(*)::integer into v_sets_count from public.nail_sets s where s.user_id = p_user_id;
  select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at desc), '[]'::jsonb)
  into v_sets
  from (
    select * from public.nail_sets s where s.user_id = p_user_id order by s.created_at desc limit 100
  ) s;

  select count(*)::integer into v_try_ons_count from public.try_on_history t where t.user_id = p_user_id;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]'::jsonb)
  into v_try_ons
  from (
    select * from public.try_on_history t where t.user_id = p_user_id order by t.created_at desc limit 100
  ) t;

  select count(*)::integer into v_favorites_count from public.user_favorites f where f.user_id = p_user_id;
  select coalesce(jsonb_agg(jsonb_build_object('set_id', f.set_id, 'created_at', f.created_at)), '[]'::jsonb)
  into v_favorites
  from (
    select set_id, created_at from public.user_favorites f where f.user_id = p_user_id order by created_at desc limit 100
  ) f;

  return jsonb_build_object(
    'success', true,
    'user', to_jsonb(v_profile) || jsonb_build_object(
      'setsCount', v_sets_count,
      'sets', v_sets,
      'tryOnsCount', v_try_ons_count,
      'tryOns', v_try_ons,
      'favoritesCount', v_favorites_count,
      'favorites', v_favorites
    )
  );
end;
$$;

revoke execute on function public.admin_list_profiles(text) from public, authenticated;
grant execute on function public.admin_list_profiles(text) to anon, service_role;

revoke execute on function public.admin_list_profiles_paged(text, integer, integer) from public, authenticated;
grant execute on function public.admin_list_profiles_paged(text, integer, integer) to anon, service_role;

revoke execute on function public.admin_list_sets(text, text, text) from public, authenticated;
grant execute on function public.admin_list_sets(text, text, text) to anon, service_role;

revoke execute on function public.admin_get_user_detail(uuid, text) from public, authenticated;
grant execute on function public.admin_get_user_detail(uuid, text) to anon, service_role;

revoke execute on function public.admin_get_stats(text) from public, authenticated;
grant execute on function public.admin_get_stats(text) to anon, service_role;

revoke execute on function public.admin_get_user_try_ons(uuid, text) from public, authenticated;
grant execute on function public.admin_get_user_try_ons(uuid, text) to anon, service_role;

revoke execute on function public.admin_update_profile(uuid, boolean, integer, text, text, text) from public, authenticated;
grant execute on function public.admin_update_profile(uuid, boolean, integer, text, text, text) to anon, service_role;

revoke execute on function public.admin_upsert_set(text, text, text, text, text, boolean, integer, jsonb, text) from public, authenticated;
grant execute on function public.admin_upsert_set(text, text, text, text, text, boolean, integer, jsonb, text) to anon, service_role;

revoke execute on function public.admin_delete_set(text, text) from public, authenticated;
grant execute on function public.admin_delete_set(text, text) to anon, service_role;

-- 9. Performance indexes
create index if not exists idx_nail_polls_user_id on public.nail_polls (user_id);
create index if not exists idx_dodo_sandbox_payments_account_id on private.dodo_sandbox_payments (account_id);
create index if not exists idx_profiles_created_at on public.profiles (created_at desc);

-- 10. Storage bucket limits, MIME allowlists & restrictive owner-scoped RLS
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id in ('user-hands', 'designs');

drop policy if exists "Block client uploads to designs" on storage.objects;
create policy "Block client uploads to designs"
  on storage.objects as restrictive for insert to public
  with check (bucket_id <> 'designs');

drop policy if exists "Block anonymous hand-inspo-photos uploads" on storage.objects;
create policy "Block anonymous hand-inspo-photos uploads"
  on storage.objects as restrictive for insert to public
  with check (
    bucket_id <> 'hand-inspo-photos'
    or ((select auth.role()) = 'authenticated' and (storage.foldername(name))[1] = (select auth.uid()::text))
  );

drop policy if exists "Restrict private storage listing to owner" on storage.objects;
create policy "Restrict private storage listing to owner"
  on storage.objects as restrictive for select to public
  using (
    bucket_id = 'designs'
    or ((select auth.role()) = 'authenticated' and (storage.foldername(name))[1] = (select auth.uid()::text))
  );

drop policy if exists "Authenticated users can update own avatars" on storage.objects;
create policy "Authenticated users can update own avatars"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Authenticated users can delete own avatars" on storage.objects;
create policy "Authenticated users can delete own avatars"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Authenticated users can delete own try-on-captures" on storage.objects;
create policy "Authenticated users can delete own try-on-captures"
  on storage.objects for delete to authenticated
  using (bucket_id = 'try-on-captures' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Authenticated users can upload own hand-inspo-photos" on storage.objects;
create policy "Authenticated users can upload own hand-inspo-photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'hand-inspo-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Authenticated users can update own hand-inspo-photos" on storage.objects;
create policy "Authenticated users can update own hand-inspo-photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'hand-inspo-photos' and (storage.foldername(name))[1] = (select auth.uid()::text))
  with check (bucket_id = 'hand-inspo-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

drop policy if exists "Authenticated users can delete own hand-inspo-photos" on storage.objects;
create policy "Authenticated users can delete own hand-inspo-photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'hand-inspo-photos' and (storage.foldername(name))[1] = (select auth.uid()::text));
