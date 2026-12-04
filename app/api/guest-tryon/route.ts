import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { attachGuestTryOnCookie, canSignGuestTryOn, isLocalUnlimitedTryOn, MAX_GUEST_FREE_TRYONS, readGuestTryOnSession } from '@/lib/server/guest-quota';
import { guestTurnstileConfig } from '@/lib/server/guest-tryon-protection';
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
    return NextResponse.json({ error: 'Your free preview has been used.', paywall: true, isGuestFirstTry: true, credits: 0 }, { status: 402 });
  }
  const config = guestTurnstileConfig();
  if (!config || !canSignGuestTryOn() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return NextResponse.json({ error: 'Free previews are temporarily unavailable. Try again soon.' }, { status: 503 });
  }
  const response = NextResponse.json({ siteKey: config.siteKey, action: 'guest_tryon' }, { headers: { 'Cache-Control': 'no-store' } });
  if (!current?.id) attachGuestTryOnCookie(response, 0, randomUUID());
  return response;
}
