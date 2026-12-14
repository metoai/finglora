import { createHmac, timingSafeEqual } from 'node:crypto';
import { CREDIT_PACKS, MONTHLY_PLANS, customPackPrice } from '@/lib/credit-pricing';
import { getSiteUrl } from '@/lib/site';

export type DodoBillingMode = 'live' | 'test';

export interface DodoBillingConfig {
  mode: DodoBillingMode;
  apiBase: string;
  checkoutHost: string;
  rpcGrantName: 'grant_dodo_live_credits' | 'grant_dodo_test_credits';
  apiKey: string;
  webhookKey: string;
  purchaseSigningKey: string;
  businessId: string;
  serviceKey: string;
  supabaseUrl: string;
  siteUrl: string;
}

const LIVE_SUPABASE_HOST = 'xwfazcaxniogiyyaovau.supabase.co';
const LIVE_DODO_API = 'https://live.dodopayments.com';
const TEST_DODO_API = 'https://test.dodopayments.com';
const LIVE_CHECKOUT_HOST = 'checkout.dodopayments.com';
const TEST_CHECKOUT_HOST = 'test.checkout.dodopayments.com';
const USER_ID_PATTERN = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const PRODUCTION_DOMAINS = [
  'finglora.com',
  'www.finglora.com',
  'finglora.app',
  'www.finglora.app',
  'finglora.vercel.app',
];

function getLiveConfig(): DodoBillingConfig | null {
  const apiKey = process.env.DODO_API_KEY?.trim();
  const webhookKey = process.env.DODO_WEBHOOK_KEY?.trim();
  const purchaseSigningKey = process.env.DODO_PURCHASE_SIGNING_KEY?.trim();
  const businessId = process.env.DODO_BUSINESS_ID?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();

  if (
    !apiKey ||
    !apiKey.startsWith('dodo_live_') ||
    !webhookKey ||
    !purchaseSigningKey ||
    !businessId ||
    !serviceKey ||
    !supabaseUrl
  ) {
    return null;
  }

  try {
    const database = new URL(supabaseUrl);
    const site = new URL(getSiteUrl());
    if (database.protocol !== 'https:' || site.protocol !== 'https:') {
      return null;
    }
    return {
      mode: 'live',
      apiBase: LIVE_DODO_API,
      checkoutHost: LIVE_CHECKOUT_HOST,
      rpcGrantName: 'grant_dodo_live_credits',
      apiKey,
      webhookKey,
      purchaseSigningKey,
      businessId,
      serviceKey,
      supabaseUrl: database.origin,
      siteUrl: site.origin,
    };
  } catch {
    return null;
  }
}

function getTestConfig(): DodoBillingConfig | null {
  const apiKey = process.env.DODO_TEST_API_KEY?.trim();
  const webhookKey = process.env.DODO_TEST_WEBHOOK_KEY?.trim();
  const purchaseSigningKey = process.env.DODO_TEST_PURCHASE_SIGNING_KEY?.trim();
  const businessId = process.env.DODO_TEST_BUSINESS_ID?.trim();
  const serviceKey = process.env.DODO_TEST_SUPABASE_SERVICE_ROLE_KEY?.trim();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

  if (
    !apiKey ||
    !webhookKey ||
    !purchaseSigningKey ||
    !businessId ||
    !serviceKey ||
    !supabaseUrl ||
    !siteUrl
  ) {
    return null;
  }

  try {
    const database = new URL(supabaseUrl);
    const site = new URL(siteUrl);
    if (
      database.hostname === LIVE_SUPABASE_HOST ||
      PRODUCTION_DOMAINS.includes(site.hostname)
    ) {
      return null;
    }
    if (!['https:', 'http:'].includes(database.protocol) || !['https:', 'http:'].includes(site.protocol)) {
      return null;
    }
    return {
      mode: 'test',
      apiBase: TEST_DODO_API,
      checkoutHost: TEST_CHECKOUT_HOST,
      rpcGrantName: 'grant_dodo_test_credits',
      apiKey,
      webhookKey,
      purchaseSigningKey,
      businessId,
      serviceKey,
      supabaseUrl: database.origin,
      siteUrl: site.origin,
    };
  } catch {
    return null;
  }
}

/** Resolves live Dodo billing config in production or isolated sandbox config on staging. */
export function getDodoConfig(): DodoBillingConfig | null {
  return getLiveConfig() ?? getTestConfig();
}

export function getDodoOffer(mode: DodoBillingMode, id: unknown, quantity?: unknown) {
  if (typeof id !== 'string') return null;
  const custom = id === 'custom';
  const monthly = MONTHLY_PLANS.find((plan) => plan.id === id);
  const fixed = monthly || CREDIT_PACKS.find((pack) => pack.id === id);
  const credits = custom && typeof quantity === 'number' ? quantity : fixed?.credits;
  const cents = custom && credits !== undefined ? customPackPrice(credits) : fixed?.cents;
  if (credits === undefined || cents == null) return null;

  const envPrefix = mode === 'live' ? 'DODO_PRODUCT_' : 'DODO_TEST_PRODUCT_';
  const productId = process.env[envPrefix + id.toUpperCase().replaceAll('-', '_')]?.trim();
  if (!productId || !/^pdt_[a-z0-9]+$/i.test(productId)) return null;
  return { id, credits, cents, productId, custom, monthly: Boolean(monthly) };
}

function secureEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function signPurchase(
  key: string,
  userId: string,
  offer: NonNullable<ReturnType<typeof getDodoOffer>>
) {
  return createHmac('sha256', key)
    .update(JSON.stringify([userId, offer.id, offer.credits, offer.cents, offer.productId]))
    .digest('hex');
}

export function readPurchase(mode: DodoBillingMode, key: string, metadata: unknown) {
  if (!metadata || typeof metadata !== 'object') return null;
  const {
    finglora_user_id: userId,
    finglora_offer: id,
    finglora_credits: quantity,
    finglora_signature: signature,
  } = metadata as Record<string, unknown>;

  if (typeof userId !== 'string' || !USER_ID_PATTERN.test(userId) || typeof signature !== 'string') {
    return null;
  }
  const offer = getDodoOffer(mode, id, Number(quantity));
  if (!offer || !secureEqual(signature, signPurchase(key, userId, offer))) return null;
  return { userId, offer };
}

export function isDodoWebhook(headers: Headers, body: string, key: string) {
  const id = headers.get('webhook-id');
  const timestamp = headers.get('webhook-timestamp');
  const signatures = headers.get('webhook-signature');
  if (!id || !timestamp || !/^\d{1,12}$/.test(timestamp) || !signatures) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const secret = Buffer.from(key.replace(/^whsec_/, ''), 'base64');
  if (!secret.length) return false;
  const expected = createHmac('sha256', secret).update(`${id}.${timestamp}.${body}`).digest('base64');
  return signatures
    .split(/\s+/)
    .some((part) => part.startsWith('v1,') && secureEqual(part.slice(3), expected));
}

/** Builds headers for Supabase PostgREST RPCs supporting both legacy JWT and sb_secret_ service keys. */
export function buildSupabaseServiceHeaders(serviceKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
  };
  if (serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}
