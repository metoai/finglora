-- Allow multiple free guest try-ons per visitor (default 3) while keeping daily global budget and lease safety.
ALTER TABLE private.guest_tryon_reservations
  ADD COLUMN IF NOT EXISTS used_count integer NOT NULL DEFAULT 0;

UPDATE private.guest_tryon_reservations
SET used_count = 1
WHERE consumed = true AND used_count = 0;

DROP FUNCTION IF EXISTS public.check_guest_tryon_availability(uuid, integer);
DROP FUNCTION IF EXISTS public.reserve_guest_tryon(uuid, uuid, text, integer);

CREATE OR REPLACE FUNCTION public.check_guest_tryon_availability(
  p_guest_id uuid,
  p_daily_limit integer,
  p_max_per_guest integer DEFAULT 3
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  now_at timestamptz := clock_timestamp();
  utc_day date := (now_at AT TIME ZONE 'UTC')::date;
BEGIN
  IF p_daily_limit IS NULL OR p_daily_limit NOT BETWEEN 1 AND 10000 THEN
    RAISE EXCEPTION 'Invalid daily limit';
  END IF;
  IF p_max_per_guest IS NULL OR p_max_per_guest NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid per-guest limit';
  END IF;

  IF p_guest_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM private.guest_tryon_reservations
    WHERE guest_id = p_guest_id
      AND used_count >= p_max_per_guest
      AND expires_at > now_at
  ) THEN
    RETURN 'used';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM private.guest_tryon_daily_budget
    WHERE day = utc_day
      AND generations >= p_daily_limit
  ) THEN
    RETURN 'daily_limit';
  END IF;

  RETURN 'available';
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_guest_tryon(
  p_guest_id uuid,
  p_lease_id uuid,
  p_token_hash text,
  p_daily_limit integer,
  p_max_per_guest integer DEFAULT 3
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  now_at timestamptz := clock_timestamp();
  utc_day date := (now_at AT TIME ZONE 'UTC')::date;
BEGIN
  IF p_guest_id IS NULL OR p_lease_id IS NULL OR p_token_hash IS NULL OR p_token_hash !~ '^[a-f0-9]{64}$'
     OR p_daily_limit IS NULL OR p_daily_limit NOT BETWEEN 1 AND 10000
     OR p_max_per_guest IS NULL OR p_max_per_guest NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid guest reservation';
  END IF;

  IF random() < 0.05 THEN
    DELETE FROM private.guest_tryon_reservations WHERE expires_at <= now_at;
    DELETE FROM private.guest_tryon_challenges WHERE expires_at <= now_at;
    DELETE FROM private.guest_tryon_daily_budget WHERE day < utc_day - 7;
  END IF;

  INSERT INTO private.guest_tryon_challenges VALUES (p_token_hash, now_at + interval '6 minutes')
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN 'challenge_used'; END IF;

  INSERT INTO private.guest_tryon_reservations AS reservation
    (guest_id, lease_id, expires_at, consumed, used_count)
  VALUES (p_guest_id, p_lease_id, now_at + interval '2 minutes', false, 0)
  ON CONFLICT (guest_id) DO UPDATE
  SET lease_id = excluded.lease_id,
      expires_at = excluded.expires_at,
      consumed = false,
      used_count = CASE
        WHEN reservation.expires_at <= now_at THEN 0
        ELSE reservation.used_count
      END
  WHERE reservation.expires_at <= now_at
     OR (reservation.consumed = true AND reservation.used_count < p_max_per_guest);

  IF NOT FOUND THEN
    IF EXISTS (
      SELECT 1 FROM private.guest_tryon_reservations
      WHERE guest_id = p_guest_id AND used_count >= p_max_per_guest AND expires_at > now_at
    ) THEN
      RETURN 'used';
    END IF;
    RETURN 'busy';
  END IF;

  INSERT INTO private.guest_tryon_daily_budget AS budget VALUES (utc_day, 1)
  ON CONFLICT (day) DO UPDATE SET generations = budget.generations + 1
  WHERE budget.generations < p_daily_limit;
  IF NOT FOUND THEN
    UPDATE private.guest_tryon_reservations
    SET consumed = true,
        expires_at = CASE WHEN used_count > 0 THEN now_at + interval '30 days' ELSE now_at - interval '1 second' END
    WHERE guest_id = p_guest_id AND lease_id = p_lease_id AND NOT consumed;
    DELETE FROM private.guest_tryon_reservations
    WHERE guest_id = p_guest_id AND lease_id = p_lease_id AND used_count = 0;
    RETURN 'daily_limit';
  END IF;

  RETURN 'reserved';
END;
$$;

CREATE OR REPLACE FUNCTION public.finish_guest_tryon(
  p_guest_id uuid,
  p_lease_id uuid,
  p_success boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_success THEN
    UPDATE private.guest_tryon_reservations
    SET used_count = used_count + 1,
        expires_at = clock_timestamp() + interval '30 days',
        consumed = true
    WHERE guest_id = p_guest_id
      AND lease_id = p_lease_id
      AND NOT consumed
      AND expires_at > clock_timestamp();
  ELSE
    UPDATE private.guest_tryon_reservations
    SET consumed = true,
        expires_at = clock_timestamp() + interval '30 days'
    WHERE guest_id = p_guest_id
      AND lease_id = p_lease_id
      AND NOT consumed
      AND used_count > 0;

    IF NOT FOUND THEN
      DELETE FROM private.guest_tryon_reservations
      WHERE guest_id = p_guest_id
        AND lease_id = p_lease_id
        AND NOT consumed
        AND used_count = 0;
    END IF;
  END IF;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.check_guest_tryon_availability(uuid, integer, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_guest_tryon(uuid, uuid, text, integer, integer) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.finish_guest_tryon(uuid, uuid, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_guest_tryon_availability(uuid, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_guest_tryon(uuid, uuid, text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.finish_guest_tryon(uuid, uuid, boolean) TO service_role;
