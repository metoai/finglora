import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { callSupabaseServerRpc, getAdminRpcSecret, getSupabaseRpcCredentials } from '@/lib/server/admin-auth';
import { getGuestSigningSecret, MAX_GUEST_FREE_TRYONS } from '@/lib/server/guest-quota';

const TEST_SECRET_KEY = '1x0000000000000000000000000000000AA';
const ACTION = 'guest_tryon';
const SERVER_TOKEN_TTL_MS = 6 * 60 * 1000;

export function getGuestDailyLimit(): number {
  const dailyLimit = Number(process.env.GUEST_TRYON_DAILY_LIMIT ?? '10');
  return Number.isInteger(dailyLimit) && dailyLimit >= 1 && dailyLimit <= 10000 ? dailyLimit : 10;
}

export function guestTurnstileConfig() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (siteKey && secret && (process.env.NODE_ENV !== 'production' || !/^\dx0{6}/.test(siteKey) && !/^\dx0{6}/.test(secret))) {
    return { siteKey, secret, test: process.env.NODE_ENV !== 'production' && secret === TEST_SECRET_KEY };
  }
  return null;
}

export function hasGuestQuotaBackend(): boolean {
  return Boolean(
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    (getSupabaseRpcCredentials() && getAdminRpcSecret())
  );
}

function timingSafeMatch(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

export function createServerGuestChallengeToken(guestId: string): string {
  const payload = {
    gid: guestId,
    nonce: randomUUID(),
    exp: Date.now() + SERVER_TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = createHmac('sha256', getGuestSigningSecret())
    .update(`chal.${payloadB64}`)
    .digest('base64url');
  return `srv.${payloadB64}.${sigB64}`;
}

function verifyServerGuestChallengeToken(token: string, expectedGuestId?: string): boolean {
  if (!expectedGuestId || !token.startsWith('srv.') || token.length > 1024) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [, payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = createHmac('sha256', getGuestSigningSecret())
    .update(`chal.${payloadB64}`)
    .digest('base64url');
  if (!timingSafeMatch(sigB64, expectedSig)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      gid?: unknown;
      nonce?: unknown;
      exp?: unknown;
    };
    return (
      typeof parsed.gid === 'string' &&
      parsed.gid === expectedGuestId &&
      typeof parsed.nonce === 'string' &&
      parsed.nonce.length >= 16 &&
      typeof parsed.exp === 'number' &&
      Number.isFinite(parsed.exp) &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export async function verifyGuestChallenge(
  token: string,
  request: Request,
  expectedGuestId?: string
): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const config = guestTurnstileConfig();
  if (!config) {
    return verifyServerGuestChallengeToken(token, expectedGuestId);
  }

  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: config.secret, response: token }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('Guest verification service unavailable');
  const verification = await response.json();
  return verification.success === true && (config.test ||
    (verification.action === ACTION && verification.hostname === new URL(request.url).hostname));
}

type GuestReservation = 'reserved' | 'used' | 'busy' | 'daily_limit' | 'challenge_used';

class GuestRpcError extends Error {
  constructor(readonly status: number) {
    super(`Guest quota backend returned ${status}`);
  }
}

async function callGuestRpc(name: string, payload: Record<string, string | number | boolean | null>) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) throw new GuestRpcError(503);
  const response = await callSupabaseServerRpc(name, payload, 3000);
  if (!response.ok) throw new GuestRpcError(response.status);
  return response.json();
}

async function callRateLimitRpc(key: string, max: number, windowMs: number): Promise<boolean> {
  const adminSecret = getAdminRpcSecret();
  if (!getSupabaseRpcCredentials() || !adminSecret) {
    throw new Error('Guest quota backend is unconfigured');
  }
  const safeWindowMs = Math.min(2_147_000_000, Math.max(1000, Math.floor(windowMs)));
  const response = await callSupabaseServerRpc(
    'check_server_rate_limit',
    {
      p_admin_secret: adminSecret,
      p_key: key.slice(0, 256),
      p_max: max,
      p_window_ms: safeWindowMs,
    },
    3000
  );
  if (!response.ok) throw new Error(`Guest quota fallback returned ${response.status}`);
  const data = (await response.json()) as { allowed?: unknown } | null;
  if (typeof data?.allowed !== 'boolean') {
    throw new Error('Unexpected guest quota fallback response');
  }
  return data.allowed;
}

export async function checkGuestTryOnAvailability(
  guestId?: string
): Promise<'available' | 'used' | 'daily_limit'> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return 'available';
  try {
    const result = await callGuestRpc('check_guest_tryon_availability', {
      p_guest_id: guestId || null,
      p_daily_limit: getGuestDailyLimit(),
      p_max_per_guest: MAX_GUEST_FREE_TRYONS,
    });
    if (result === 'used' || result === 'daily_limit' || result === 'available') return result;
  } catch (error) {
    if (error instanceof GuestRpcError && (error.status === 404 || error.status === 503)) {
      return 'available';
    }
    throw error;
  }
  return 'available';
}

export async function reserveGuestTryOn(id: string, leaseId: string, token: string): Promise<GuestReservation> {
  const dailyLimit = getGuestDailyLimit();
  const tokenIdentity = guestTurnstileConfig()?.test && token === 'XXXX.DUMMY.TOKEN.XXXX' ? leaseId : token;
  const tokenHash = createHash('sha256').update(tokenIdentity).digest('hex');

  if (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    try {
      const result = await callGuestRpc('reserve_guest_tryon', {
        p_guest_id: id,
        p_lease_id: leaseId,
        p_token_hash: tokenHash,
        p_daily_limit: dailyLimit,
        p_max_per_guest: MAX_GUEST_FREE_TRYONS,
      });
      if (result === 'reserved' || result === 'used' || result === 'busy' || result === 'daily_limit' || result === 'challenge_used') {
        return result;
      }
      throw new Error('Unexpected guest reservation response');
    } catch (error) {
      if (!(error instanceof GuestRpcError && error.status === 404)) {
        throw error;
      }
    }
  }

  // Fallback when reserve_guest_tryon migration is pending: enforce limits via check_server_rate_limit
  const tokenAllowed = await callRateLimitRpc(`guest-chal:${tokenHash}`, 1, 10 * 60 * 1000);
  if (!tokenAllowed) return 'challenge_used';

  const utcDay = new Date().toISOString().slice(0, 10);
  const dailyAllowed = await callRateLimitRpc(`guest-daily:${utcDay}`, dailyLimit, 24 * 60 * 60 * 1000);
  if (!dailyAllowed) return 'daily_limit';

  const guestAllowed = await callRateLimitRpc(
    `guest-used:${id}`,
    MAX_GUEST_FREE_TRYONS,
    14 * 24 * 60 * 60 * 1000
  );
  if (!guestAllowed) return 'used';

  return 'reserved';
}

export async function finishGuestTryOn(id: string, leaseId: string, success: boolean): Promise<boolean> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return true;
  try {
    return (await callGuestRpc('finish_guest_tryon', {
      p_guest_id: id,
      p_lease_id: leaseId,
      p_success: success,
    })) === true;
  } catch (error) {
    if (error instanceof GuestRpcError && error.status === 404) {
      return true;
    }
    throw error;
  }
}
