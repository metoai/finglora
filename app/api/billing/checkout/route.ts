import { NextResponse } from 'next/server';
import { getVerifiedRequestUser } from '@/lib/server/admin-auth';
import { checkDistributedRateLimit, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';
import { dodoTestApi, getDodoTestConfig, getDodoOffer, signPurchase } from '@/lib/server/dodo-test-billing';

export async function GET() {
  const enabled = Boolean(getDodoTestConfig());
  return NextResponse.json({ enabled }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (!isAllowedBrowserOrigin(request, true)) return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  const config = getDodoTestConfig();
  if (!config) return NextResponse.json({ error: 'Test checkout is unavailable.' }, { status: 503 });

  const user = await getVerifiedRequestUser();
  if (!user?.email) return NextResponse.json({ error: 'Sign in to open a test checkout.' }, { status: 401 });
  if (!(await checkDistributedRateLimit(`dodo-test-checkout:${user.id}`, 10, 60_000)).allowed) {
    return NextResponse.json({ error: 'Please wait before opening another checkout.' }, { status: 429 });
  }

  const body = await readBoundedJson(request, 1024).catch(() => null) as { offer?: unknown; credits?: unknown } | null;
  const offer = getDodoOffer(body?.offer, body?.credits);
  if (!offer) return NextResponse.json({ error: 'This offer is unavailable in test checkout.' }, { status: 400 });

  try {
    const response = await fetch(`${dodoTestApi}/checkouts`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        product_cart: [{ product_id: offer.productId, quantity: 1, ...(offer.custom ? { amount: offer.cents } : {}) }],
        customer: { email: user.email },
        billing_currency: 'USD',
        feature_flags: { allow_discount_code: false, allow_currency_selection: false },
        return_url: `${config.siteUrl}/profile?billing=test-return`,
        cancel_url: `${config.siteUrl}/profile`,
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
    if (!response.ok || typeof session.checkout_url !== 'string') throw new Error('Checkout rejected');
    const url = new URL(session.checkout_url);
    if (url.protocol !== 'https:' || url.hostname !== 'test.checkout.dodopayments.com' || url.username || url.password) {
      throw new Error('Unexpected checkout URL');
    }
    return NextResponse.json({ url: url.href });
  } catch {
    return NextResponse.json({ error: 'Could not open Dodo test checkout. Try again.' }, { status: 502 });
  }
}
