-- Admin cleanup helper for private-schema records referencing a deleted user.
CREATE OR REPLACE FUNCTION public.admin_purge_user_private_data(
  p_user_id uuid,
  p_email text DEFAULT NULL::text,
  p_admin_secret text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_deleted_grants integer := 0;
  v_deleted_test_accounts integer := 0;
  v_deleted_support integer := 0;
  v_email text := lower(nullif(btrim(coalesce(p_email, '')), ''));
BEGIN
  IF NOT private.verify_admin_access(p_admin_secret) THEN
    RAISE EXCEPTION 'Unauthorized admin access' USING ERRCODE = '42501';
  END IF;

  DELETE FROM private.dodo_live_credit_grants WHERE user_id = p_user_id;
  GET DIAGNOSTICS v_deleted_grants = ROW_COUNT;

  DELETE FROM private.tryon_test_accounts WHERE user_id = p_user_id;
  GET DIAGNOSTICS v_deleted_test_accounts = ROW_COUNT;

  IF v_email IS NOT NULL THEN
    DELETE FROM private.support_messages WHERE lower(email) = v_email;
    GET DIAGNOSTICS v_deleted_support = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'deletedGrants', v_deleted_grants,
    'deletedTestAccounts', v_deleted_test_accounts,
    'deletedSupportMessages', v_deleted_support
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_purge_user_private_data(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_purge_user_private_data(uuid, text, text) TO service_role;
