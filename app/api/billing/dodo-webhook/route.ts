import { NextResponse } from 'next/server';
import {
  buildSupabaseServiceHeaders,
  getDodoConfig,
  isDodoWebhook,
  readPurchase,
} from '@/lib/server/dodo-billing';
import { readBoundedText } from '@/lib/server/read-json';
import { captureServerEvent } from '@/lib/server/posthog';
import { logToPostHog } from '@/lib/server/posthog-logs';

type WebhookPayment = {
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
      await captureServerEvent({
        distinctId: purchase.userId,
        event: 'subscription_ended',
        properties: { reason: event.type, offer_id: purchase.offer.id, billing_mode: config.mode },
      });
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

    if (payment.currency !== 'USD' || (payment.total_amount ?? 0) - (payment.tax ?? 0) !== purchase.offer.cents) {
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
    await captureServerEvent({
      distinctId: purchase.userId,
      event: 'purchase_completed',
      properties: {
        offer_id: purchase.offer.id,
        credits: purchase.offer.credits,
        amount_cents: purchase.offer.cents,
        currency: payment.currency,
        is_subscription: Boolean(purchase.offer.monthly),
        is_renewal: payment.charge_type === 'renewal',
        billing_mode: config.mode,
      },
    });
    logToPostHog('info', 'Dodo payment credits granted', {
      offer_id: purchase.offer.id,
      billing_mode: config.mode,
      is_renewal: payment.charge_type === 'renewal',
    });
    return NextResponse.json({ granted: await reply.json() });
  } catch {
    console.warn('Dodo payment could not be processed:', payment.payment_id);
    logToPostHog('error', 'Dodo payment could not be processed', { billing_mode: config.mode });
    return NextResponse.json({ error: 'Credit delivery will be retried.' }, { status: 503 });
  }
}
