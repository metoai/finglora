import { NextResponse } from 'next/server';
import {
  buildSupabaseServiceHeaders,
  getDodoConfig,
  isDodoWebhook,
  readPurchase,
} from '@/lib/server/dodo-billing';
import { readBoundedText } from '@/lib/server/read-json';

type WebhookPayment = {
  payment_id?: string;
  status?: string;
  currency?: string;
  total_amount?: number;
  tax?: number | null;
  settlement_currency?: string;
  settlement_amount?: number;
  settlement_tax?: number | null;
  metadata?: unknown;
  subscription_id?: string | null;
  subscription_ids?: string[];
  charge_type?: string | null;
  service_periods?: Array<{ subscription_id: string; proration_factor: string }>;
  product_cart?: Array<{ product_id: string; quantity: number }>;
};

/** Validates payment amounts across USD, Adaptive Currency conversions, and PPP country pricing. */
function isExpectedOfferPayment(
  payment: WebhookPayment,
  offer: { cents: number; custom: boolean; monthly: boolean }
): boolean {
  const { currency, settlement_currency: settlementCurrency, settlement_amount: settlementAmount } = payment;
  if (typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) return false;

  const netPaid = (payment.total_amount ?? 0) - (payment.tax ?? 0);
  if (!Number.isFinite(netPaid) || netPaid <= 0) return false;

  if (currency === 'USD') {
    if (offer.custom) return netPaid === offer.cents;
    const minUsdFloor = offer.monthly ? 100 : 50;
    const minPppCents = Math.max(minUsdFloor, Math.floor(offer.cents * 0.25));
    return netPaid >= minPppCents;
  }

  if (typeof settlementCurrency !== 'string' || !/^[A-Z]{3}$/.test(settlementCurrency)) {
    return false;
  }
  if (typeof settlementAmount !== 'number' || !Number.isFinite(settlementAmount) || settlementAmount <= 0) {
    return false;
  }
  if (offer.custom && settlementCurrency === 'USD') {
    return settlementAmount >= Math.floor(offer.cents * 0.55);
  }
  return true;
}

export async function POST(request: Request) {
  const config = getDodoConfig();
  if (!config) {
    return NextResponse.json({ error: 'Billing is unavailable.' }, { status: 503 });
  }

  let raw: string;
  try {
    raw = await readBoundedText(request, 262144);
  } catch (error) {
    return NextResponse.json(
      { error: 'Invalid webhook body.' },
      { status: error instanceof RangeError ? 413 : 400 }
    );
  }

  if (!isDodoWebhook(request.headers, raw, config.webhookKey)) {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
  }

  let event: { type?: string; business_id?: string; data?: WebhookPayment };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid event.' }, { status: 400 });
  }

  if (event?.business_id !== config.businessId) {
    return NextResponse.json({ error: 'Unknown business.' }, { status: 403 });
  }

  if (
    config.mode === 'live' &&
    (event.type === 'subscription.cancelled' || event.type === 'subscription.expired')
  ) {
    const subscriptionId = event.data?.subscription_id;
    if (!subscriptionId || !/^sub_[a-z0-9]+$/i.test(subscriptionId)) {
      return NextResponse.json({ ignored: true });
    }
    try {
      const response = await fetch(`${config.apiBase}/subscriptions/${subscriptionId}`, {
        headers: { Authorization: `Bearer ${config.apiKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Subscription unavailable');
      const subscription = await response.json();
      const purchase =
        readPurchase(config.mode, config.purchaseSigningKey, subscription.metadata) ||
        readPurchase(config.mode, config.purchaseSigningKey, event.data?.metadata);
      if (!purchase) return NextResponse.json({ ignored: true });

      const reply = await fetch(`${config.supabaseUrl}/rest/v1/rpc/set_dodo_subscription_inactive`, {
        method: 'POST',
        headers: buildSupabaseServiceHeaders(config.serviceKey),
        body: JSON.stringify({ p_user_id: purchase.userId }),
        signal: AbortSignal.timeout(8000),
      });
      if (!reply.ok) throw new Error('Subscription sync unavailable');
      return NextResponse.json({ updated: await reply.json() });
    } catch {
      console.warn('Dodo subscription status sync failed:', subscriptionId);
      return NextResponse.json({ error: 'Subscription update will be retried.' }, { status: 503 });
    }
  }

  if (event.type !== 'payment.succeeded') {
    return NextResponse.json({ ignored: true });
  }

  const payment = event.data;
  if (!payment || payment.status !== 'succeeded' || !/^pay_[a-z0-9]+$/i.test(payment.payment_id ?? '')) {
    return NextResponse.json({ error: 'Invalid payment.' }, { status: 400 });
  }

  try {
    let purchase = readPurchase(config.mode, config.purchaseSigningKey, payment.metadata);
    const subscriptionId = payment.subscription_id || payment.subscription_ids?.[0];
    if (subscriptionId) {
      if (!/^sub_[a-z0-9]+$/i.test(subscriptionId) || (payment.subscription_ids?.length ?? 1) > 1) {
        return NextResponse.json({ ignored: true });
      }
      if (payment.charge_type !== 'new' && payment.charge_type !== 'renewal') {
        return NextResponse.json({ ignored: true });
      }
      if (
        !payment.service_periods?.some(
          (period) => period.subscription_id === subscriptionId && Number(period.proration_factor) === 1
        )
      ) {
        return NextResponse.json({ ignored: true });
      }

      const response = await fetch(`${config.apiBase}/subscriptions/${subscriptionId}`, {
        headers: { Authorization: `Bearer ${config.apiKey}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Subscription unavailable');
      const subscription = await response.json();
      purchase = readPurchase(config.mode, config.purchaseSigningKey, subscription.metadata) || purchase;
      if (!purchase?.offer.monthly || purchase.offer.productId !== subscription.product_id) {
        return NextResponse.json({ ignored: true });
      }
    } else if (
      !purchase ||
      purchase.offer.monthly ||
      payment.product_cart?.length !== 1 ||
      payment.product_cart[0].product_id !== purchase.offer.productId ||
      payment.product_cart[0].quantity !== 1
    ) {
      return NextResponse.json({ ignored: true });
    }

    if (!isExpectedOfferPayment(payment, purchase.offer)) {
      return NextResponse.json({ error: 'Payment amount does not match the offer.' }, { status: 422 });
    }

    const rpcBody =
      config.mode === 'live'
        ? {
            p_payment_id: payment.payment_id,
            p_user_id: purchase.userId,
            p_credits: purchase.offer.credits,
            p_offer_id: purchase.offer.id,
            p_subscription_id: subscriptionId ?? null,
            p_set_pro: purchase.offer.monthly,
          }
        : {
            p_payment_id: payment.payment_id,
            p_user_id: purchase.userId,
            p_credits: purchase.offer.credits,
          };

    const reply = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${config.rpcGrantName}`, {
      method: 'POST',
      headers: buildSupabaseServiceHeaders(config.serviceKey),
      body: JSON.stringify(rpcBody),
      signal: AbortSignal.timeout(8000),
    });
    if (!reply.ok) throw new Error('Credit grant unavailable');
    return NextResponse.json({ granted: await reply.json() });
  } catch {
    console.warn('Dodo payment could not be processed:', payment.payment_id);
    return NextResponse.json({ error: 'Credit delivery will be retried.' }, { status: 503 });
  }
}
