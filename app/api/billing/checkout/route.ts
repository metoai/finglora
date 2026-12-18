import { NextResponse } from 'next/server';
import { getVerifiedRequestUser } from '@/lib/server/admin-auth';
import { checkDistributedRateLimit, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';
import { getDodoConfig, getDodoOffer, signPurchase } from '@/lib/server/dodo-billing';
import { captureServerEvent } from '@/lib/server/posthog';
import { logToPostHog } from '@/lib/server/posthog-logs';

export async function GET() {
  const config = getDodoConfig();
  return NextResponse.json(
    { enabled: Boolean(config), mode: config?.mode ?? null },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  if (!isAllowedBrowserOrigin(request, true)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }
  const config = getDodoConfig();
  if (!config) {
    return NextResponse.json({ error: 'Online checkout is unavailable.' }, { status: 503 });
  }

  const user = await getVerifiedRequestUser();
  if (!user?.email) {
    return NextResponse.json({ error: 'Sign in to continue to checkout.' }, { status: 401 });
  }
  if (!(await checkDistributedRateLimit(`dodo-checkout:${user.id}`, 10, 60_000)).allowed) {
    return NextResponse.json({ error: 'Please wait before opening another checkout.' }, { status: 429 });
  }

  const body = (await readBoundedJson(request, 1024).catch(() => null)) as {
    offer?: unknown;
    credits?: unknown;
  } | null;
  const offer = getDodoOffer(config.mode, body?.offer, body?.credits);
  if (!offer) {
    return NextResponse.json({ error: 'This offer is currently unavailable.' }, { status: 400 });
  }

  try {
    const response = await fetch(`${config.apiBase}/checkouts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        product_cart: [
          {
            product_id: offer.productId,
            quantity: 1,
            ...(offer.custom ? { amount: offer.cents } : {}),
          },
        ],
        customer: { email: user.email },
        billing_currency: 'USD',
        feature_flags: { allow_discount_code: false, allow_currency_selection: false },
        return_url: `${config.siteUrl}/profile?billing=${config.mode === 'live' ? 'return' : 'test-return'}`,
        cancel_url: `${config.siteUrl}/pricing`,
        metadata: {
          finglora_user_id: user.id,
          finglora_offer: offer.id,
          finglora_credits: String(offer.credits),
          finglora_signature: signPurchase(config.purchaseSigningKey, user.id, offer),
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });

    const session = await response.json();
    if (!response.ok || typeof session.checkout_url !== 'string') {
      throw new Error('Checkout rejected');
    }
    const url = new URL(session.checkout_url);
    if (url.protocol !== 'https:' || url.hostname !== config.checkoutHost || url.username || url.password) {
      throw new Error('Unexpected checkout URL');
    }
    await captureServerEvent({
      distinctId: user.id,
      event: 'checkout_started',
      properties: {
        offer_id: offer.id,
        credits: offer.credits,
        amount_cents: offer.cents,
        is_subscription: Boolean(offer.monthly),
        billing_mode: config.mode,
      },
    });
    logToPostHog('info', 'Dodo checkout session created', { offer_id: offer.id, billing_mode: config.mode });
    return NextResponse.json({ url: url.href });
  } catch {
    logToPostHog('warn', 'Dodo checkout could not be opened');
    return NextResponse.json({ error: 'Could not open Dodo checkout. Try again.' }, { status: 502 });
  }
}
