-- Lock server-only SECURITY DEFINER RPCs strictly to service_role (clears Supabase 0028 warnings).
-- Requires SUPABASE_SERVICE_ROLE_KEY in the Next.js server environment (used by callSupabaseServerRpc).

REVOKE EXECUTE ON FUNCTION
  public.admin_delete_set(text, text),
  public.admin_get_stats(text),
  public.admin_get_user_detail(uuid, text),
  public.admin_get_user_try_ons(uuid, text),
  public.admin_list_profiles(text),
  public.admin_list_profiles_paged(text, integer, integer),
  public.admin_list_sets(text, text, text),
  public.admin_list_support_messages(text, bigint),
  public.admin_refund_tryon_credit(uuid, text),
  public.admin_update_profile(uuid, boolean, integer, text, text, text),
  public.admin_upsert_set(text, text, text, text, text, boolean, integer, jsonb, text),
  public.check_server_rate_limit(text, text, integer, integer),
  public.create_nail_poll(text, text, uuid, text, text, text, text),
  public.get_nail_poll(text, boolean),
  public.server_vote_nail_poll(text, text, text),
  public.support_submit_message(text, text, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.admin_delete_set(text, text),
  public.admin_get_stats(text),
  public.admin_get_user_detail(uuid, text),
  public.admin_get_user_try_ons(uuid, text),
  public.admin_list_profiles(text),
  public.admin_list_profiles_paged(text, integer, integer),
  public.admin_list_sets(text, text, text),
  public.admin_list_support_messages(text, bigint),
  public.admin_refund_tryon_credit(uuid, text),
  public.admin_update_profile(uuid, boolean, integer, text, text, text),
  public.admin_upsert_set(text, text, text, text, text, boolean, integer, jsonb, text),
  public.check_server_rate_limit(text, text, integer, integer),
  public.create_nail_poll(text, text, uuid, text, text, text, text),
  public.get_nail_poll(text, boolean),
  public.server_vote_nail_poll(text, text, text),
  public.support_submit_message(text, text, text)
TO service_role;
