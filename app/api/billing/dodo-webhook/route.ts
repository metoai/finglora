import { NextResponse } from 'next/server';
import { dodoTestApi, getDodoTestConfig, isDodoWebhook, readPurchase } from '@/lib/server/dodo-test-billing';
import { readBoundedText } from '@/lib/server/read-json';

type Payment = {
  payment_id?: string;
  status?: string;
  currency?: string;
  total_amount?: number;
  tax?: number | null;
  metadata?: unknown;
  subscription_id?: string | null;
  subscription_ids?: string[];
  charge_type?: string | null;
  service_periods?: Array<{ subscription_id: string; proration_factor: string }>;
  product_cart?: Array<{ product_id: string; quantity: number }>;
};

export async function POST(request: Request) {
  const config = getDodoTestConfig();
  if (!config) return NextResponse.json({ error: 'Test billing is unavailable.' }, { status: 503 });
  let raw: string;
  try {
    raw = await readBoundedText(request, 262144);
  } catch (error) {
    return NextResponse.json({ error: 'Invalid webhook body.' }, { status: error instanceof RangeError ? 413 : 400 });
  }
  if (!isDodoWebhook(request.headers, raw, config.webhookKey)) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
  }

  let event: { type?: string; business_id?: string; data?: Payment };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid event.' }, { status: 400 });
  }
  if (event?.business_id !== config.businessId) return NextResponse.json({ error: 'Unknown business.' }, { status: 403 });
  if (event.type !== 'payment.succeeded') return NextResponse.json({ ignored: true });
  const payment = event.data;
  if (!payment || payment.status !== 'succeeded' || !/^pay_[a-z0-9]+$/i.test(payment.payment_id ?? '')) {
    return NextResponse.json({ error: 'Invalid payment.' }, { status: 400 });
  }

  try {
    let purchase = readPurchase(config.purchaseSigningKey, payment.metadata);
    const subscriptionId = payment.subscription_id || payment.subscription_ids?.[0];
    if (subscriptionId) {
      if (!/^sub_[a-z0-9]+$/i.test(subscriptionId) || (payment.subscription_ids?.length ?? 1) > 1) {
        return NextResponse.json({ ignored: true });
      }
      if (payment.charge_type !== 'new' && payment.charge_type !== 'renewal') return NextResponse.json({ ignored: true });
      if (!payment.service_periods?.some((period) => period.subscription_id === subscriptionId && Number(period.proration_factor) === 1)) {
        return NextResponse.json({ ignored: true });
      }
      const response = await fetch(`${dodoTestApi}/subscriptions/${subscriptionId}`, {
        headers: { Authorization: `Bearer ${config.apiKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Subscription unavailable');
      const subscription = await response.json();
      purchase = readPurchase(config.purchaseSigningKey, subscription.metadata) || purchase;
      if (!purchase?.offer.monthly || purchase.offer.productId !== subscription.product_id) {
        return NextResponse.json({ ignored: true });
      }
    } else if (
      !purchase || purchase.offer.monthly || payment.product_cart?.length !== 1 ||
      payment.product_cart[0].product_id !== purchase.offer.productId || payment.product_cart[0].quantity !== 1
    ) {
      return NextResponse.json({ ignored: true });
    }

    if (payment.currency !== 'USD' || (payment.total_amount ?? 0) - (payment.tax ?? 0) !== purchase.offer.cents) {
      return NextResponse.json({ error: 'Payment amount does not match the offer.' }, { status: 422 });
    }

    const reply = await fetch(`${config.supabaseUrl}/rest/v1/rpc/grant_dodo_test_credits`, {
      method: 'POST',
      headers: { apikey: config.serviceKey, Authorization: `Bearer ${config.serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_payment_id: payment.payment_id, p_user_id: purchase.userId, p_credits: purchase.offer.credits }),
      signal: AbortSignal.timeout(8000),
    });
    if (!reply.ok) throw new Error('Credit grant unavailable');
    return NextResponse.json({ granted: await reply.json() });
  } catch {
    console.warn('Dodo test payment could not be processed:', payment.payment_id);
    return NextResponse.json({ error: 'Credit delivery will be retried.' }, { status: 503 });
  }
}
