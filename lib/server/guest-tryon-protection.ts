import { createHash } from 'node:crypto';
import { callSupabaseServerRpc } from '@/lib/server/admin-auth';

const TEST_SECRET_KEY = '1x0000000000000000000000000000000AA';
const ACTION = 'guest_tryon';

export function guestTurnstileConfig() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (siteKey && secret && (process.env.NODE_ENV !== 'production' || !/^\dx0{6}/.test(siteKey) && !/^\dx0{6}/.test(secret))) {
    return { siteKey, secret, test: process.env.NODE_ENV !== 'production' && secret === TEST_SECRET_KEY };
  }
  return null;
}

export async function verifyGuestChallenge(token: string, request: Request): Promise<boolean> {
  const config = guestTurnstileConfig();
  if (!config || !token || token.length > 2048) return false;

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

async function callGuestRpc(name: string, payload: Record<string, string | number | boolean>) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) throw new Error('Guest quota backend is unconfigured');
  const response = await callSupabaseServerRpc(name, payload, 3000);
  if (!response.ok) throw new Error(`Guest quota backend returned ${response.status}`);
  return response.json();
}

export async function reserveGuestTryOn(id: string, leaseId: string, token: string): Promise<GuestReservation> {
  const dailyLimit = Number(process.env.GUEST_TRYON_DAILY_LIMIT ?? '100');
  // The explicitly configured Cloudflare test widget emits the same dummy token every time.
  const tokenIdentity = guestTurnstileConfig()?.test && token === 'XXXX.DUMMY.TOKEN.XXXX' ? leaseId : token;
  const result = await callGuestRpc('reserve_guest_tryon', {
    p_guest_id: id,
    p_lease_id: leaseId,
    p_token_hash: createHash('sha256').update(tokenIdentity).digest('hex'),
    p_daily_limit: Number.isInteger(dailyLimit) && dailyLimit >= 1 && dailyLimit <= 10000 ? dailyLimit : 100,
  });
  if (result === 'reserved' || result === 'used' || result === 'busy' || result === 'daily_limit' || result === 'challenge_used') return result;
  throw new Error('Unexpected guest reservation response');
}

export async function finishGuestTryOn(id: string, leaseId: string, success: boolean): Promise<boolean> {
  return (await callGuestRpc('finish_guest_tryon', {
    p_guest_id: id,
    p_lease_id: leaseId,
    p_success: success,
  })) === true;
}
