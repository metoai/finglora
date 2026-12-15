-- Upgrade admin catalog RPCs for higher limits, partial updates, bulk deletes, and Explore search.

CREATE OR REPLACE FUNCTION public.admin_list_sets(
  p_category text DEFAULT NULL::text,
  p_search text DEFAULT NULL::text,
  p_admin_secret text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_sets jsonb;
begin
  if not private.verify_admin_access(p_admin_secret) then
    raise exception 'Unauthorized admin access' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(to_jsonb(s) order by s.is_curated desc, s.created_at desc), '[]'::jsonb)
  into v_sets
  from (
    select *
    from public.nail_sets ns
    where (
      p_category is null
      or p_category = ''
      or p_category = 'all'
      or (p_category = 'curated' and ns.is_curated = true)
      or (p_category = 'user' and ns.is_curated = false)
      or (p_category not in ('curated', 'user') and ns.category = p_category)
    )
      and (
        p_search is null
        or p_search = ''
        or ns.title ilike '%' || p_search || '%'
        or ns.passport_code ilike '%' || p_search || '%'
        or ns.category ilike '%' || p_search || '%'
      )
    order by ns.is_curated desc, ns.created_at desc
    limit 1000
  ) s;

  return v_sets;
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_upsert_set(
  p_id text DEFAULT NULL::text,
  p_title text DEFAULT NULL::text,
  p_category text DEFAULT 'glazed'::text,
  p_photo_url text DEFAULT NULL::text,
  p_passport_code text DEFAULT NULL::text,
  p_is_curated boolean DEFAULT true,
  p_likes_count integer DEFAULT 150,
  p_nails jsonb DEFAULT '{}'::jsonb,
  p_admin_secret text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  v_row nail_sets%ROWTYPE;
  v_code text;
BEGIN
  IF NOT private.verify_admin_access(p_admin_secret) THEN
    RAISE EXCEPTION 'Unauthorized admin access' USING ERRCODE = '42501';
  END IF;

  v_code := COALESCE(NULLIF(p_passport_code, ''), 'FGL-' || floor(1000 + random() * 9000)::int::text);

  IF p_id IS NOT NULL AND p_id <> '' THEN
    UPDATE public.nail_sets
    SET
      title = COALESCE(NULLIF(p_title, ''), title),
      subtitle = COALESCE(NULLIF(p_title, ''), subtitle),
      category = COALESCE(NULLIF(p_category, ''), category),
      photo_url = COALESCE(NULLIF(p_photo_url, ''), photo_url),
      passport_code = COALESCE(NULLIF(p_passport_code, ''), passport_code),
      is_curated = COALESCE(p_is_curated, is_curated),
      likes_count = COALESCE(p_likes_count, likes_count),
      nails = COALESCE(NULLIF(p_nails, '{}'::jsonb), nails),
      updated_at = NOW()
    WHERE id = p_id
    RETURNING * INTO v_row;
  ELSE
    INSERT INTO public.nail_sets (
      title,
      subtitle,
      category,
      photo_url,
      passport_code,
      is_curated,
      is_public,
      likes_count,
      chair_minutes,
      nails
    )
    VALUES (
      p_title,
      COALESCE(p_title, ''),
      COALESCE(NULLIF(p_category, ''), 'glazed'),
      p_photo_url,
      v_code,
      COALESCE(p_is_curated, true),
      true,
      COALESCE(p_likes_count, 150),
      60,
      COALESCE(p_nails, '{}'::jsonb)
    )
    RETURNING * INTO v_row;
  END IF;

  RETURN to_jsonb(v_row);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_set(
  p_id text,
  p_admin_secret text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  v_photo_url text;
BEGIN
  IF NOT private.verify_admin_access(p_admin_secret) THEN
    RAISE EXCEPTION 'Unauthorized admin access' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.nail_sets
  WHERE id = p_id
  RETURNING photo_url INTO v_photo_url;

  RETURN jsonb_build_object('success', v_photo_url IS NOT NULL, 'photo_url', v_photo_url);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_delete_sets(
  p_ids text[],
  p_admin_secret text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private', 'pg_temp'
AS $function$
DECLARE
  v_urls text[];
  v_count integer;
BEGIN
  IF NOT private.verify_admin_access(p_admin_secret) THEN
    RAISE EXCEPTION 'Unauthorized admin access' USING ERRCODE = '42501';
  END IF;

  WITH deleted AS (
    DELETE FROM public.nail_sets
    WHERE id = ANY(p_ids)
    RETURNING photo_url
  )
  SELECT coalesce(array_agg(photo_url), '{}'::text[]), count(*)::int
  INTO v_urls, v_count
  FROM deleted;

  RETURN jsonb_build_object('success', true, 'deleted_count', v_count, 'photo_urls', to_jsonb(v_urls));
END;
$function$;

REVOKE EXECUTE ON FUNCTION
  public.admin_list_sets(text, text, text),
  public.admin_upsert_set(text, text, text, text, text, boolean, integer, jsonb, text),
  public.admin_delete_set(text, text),
  public.admin_delete_sets(text[], text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.admin_list_sets(text, text, text),
  public.admin_upsert_set(text, text, text, text, text, boolean, integer, jsonb, text),
  public.admin_delete_set(text, text),
  public.admin_delete_sets(text[], text)
TO service_role;
