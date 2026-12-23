import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { FREE_SIGNUP_CREDITS } from '@/lib/credit-pricing';
import { checkDistributedRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { attachGuestTryOnCookie, canSignGuestTryOn, isLocalUnlimitedTryOn, MAX_GUEST_FREE_TRYONS, readGuestTryOnSession } from '@/lib/server/guest-quota';
import {
  checkGuestTryOnAvailability,
  createServerGuestChallengeToken,
  guestTurnstileConfig,
  hasGuestQuotaBackend,
} from '@/lib/server/guest-tryon-protection';
import { getVerifiedRequestUser } from '@/lib/server/admin-auth';

export async function POST(request: Request) {
  if (!isAllowedBrowserOrigin(request, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  if (isLocalUnlimitedTryOn(request)) return NextResponse.json({ localUnlimited: true });

  const user = await getVerifiedRequestUser();
  if (user && !user.is_anonymous) return NextResponse.json({ signedIn: true });

  const current = readGuestTryOnSession(request);
  if ((current?.used ?? 0) >= MAX_GUEST_FREE_TRYONS) {
    return NextResponse.json(
      {
        error: `Sorry, you’ve used your ${MAX_GUEST_FREE_TRYONS} free previews. Sign up for a free account to get ${FREE_SIGNUP_CREDITS} free try-ons!`,
        paywall: true,
        isGuestFirstTry: true,
        credits: 0,
      },
      { status: 402 }
    );
  }

  if (!canSignGuestTryOn() || !hasGuestQuotaBackend()) {
    return NextResponse.json({ error: 'Free previews are temporarily unavailable. Try again soon.' }, { status: 503 });
  }

  const clientIp = getClientIp(request);
  const ipRate = await checkDistributedRateLimit(`guest-session:ip:${clientIp}`, 15, 15 * 60 * 1000);
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: 'Too many recent attempts. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(ipRate.retryAfterSec) } }
    );
  }

  const guestId = current?.id || randomUUID();
  const availability = await checkGuestTryOnAvailability(current?.id).catch(() => 'available' as const);
  if (availability === 'used') {
    return NextResponse.json(
      {
        error: `Sorry, you’ve used your ${MAX_GUEST_FREE_TRYONS} free previews. Sign up for a free account to get ${FREE_SIGNUP_CREDITS} free try-ons!`,
        paywall: true,
        isGuestFirstTry: true,
        credits: 0,
      },
      { status: 402 }
    );
  }
  if (availability === 'daily_limit') {
    return NextResponse.json(
      {
        error: `Sorry, there are no free guest previews left today. Sign up for a free account to get ${FREE_SIGNUP_CREDITS} free try-ons!`,
        paywall: true,
        isGuestFirstTry: true,
        guestDailyLimitReached: true,
      },
      { status: 429 }
    );
  }

  const config = guestTurnstileConfig();
  const payload = config
    ? { mode: 'turnstile', siteKey: config.siteKey, action: 'guest_tryon' }
    : { mode: 'server', guestChallengeToken: createServerGuestChallengeToken(guestId) };

  const response = NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
  if (!current?.id) attachGuestTryOnCookie(response, 0, guestId);
  return response;
}
