import { createHmac, timingSafeEqual } from 'node:crypto';
import { CREDIT_PACKS, MONTHLY_PLANS, customPackPrice } from '@/lib/credit-pricing';

const liveSupabaseHost = 'xwfazcaxniogiyyaovau.supabase.co';
export const dodoTestApi = 'https://test.dodopayments.com';
const userIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function getDodoTestConfig() {
  const apiKey = process.env.DODO_TEST_API_KEY;
  const webhookKey = process.env.DODO_TEST_WEBHOOK_KEY;
  const purchaseSigningKey = process.env.DODO_TEST_PURCHASE_SIGNING_KEY;
  const businessId = process.env.DODO_TEST_BUSINESS_ID;
  const serviceKey = process.env.DODO_TEST_SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!apiKey || !webhookKey || !purchaseSigningKey || !businessId || !serviceKey || !supabaseUrl || !siteUrl) return null;

  try {
    const database = new URL(supabaseUrl);
    const site = new URL(siteUrl);
    if (database.hostname === liveSupabaseHost || ['finglora.com', 'www.finglora.com', 'finglora.app', 'www.finglora.app', 'finglora.vercel.app'].includes(site.hostname)) {
      return null;
    }
    if (!['https:', 'http:'].includes(database.protocol) || !['https:', 'http:'].includes(site.protocol)) return null;
    return { apiKey, webhookKey, purchaseSigningKey, businessId, serviceKey, supabaseUrl: database.origin, siteUrl: site.origin };
  } catch {
    return null;
  }
}

export function getDodoOffer(id: unknown, quantity?: unknown) {
  if (typeof id !== 'string') return null;
  const custom = id === 'custom';
  const monthly = MONTHLY_PLANS.find((plan) => plan.id === id);
  const fixed = monthly || CREDIT_PACKS.find((pack) => pack.id === id);
  const credits = custom && typeof quantity === 'number' ? quantity : fixed?.credits;
  const cents = custom && credits !== undefined ? customPackPrice(credits) : fixed?.cents;
  if (credits === undefined || cents == null) return null;

  const productId = process.env['DODO_TEST_PRODUCT_' + id.toUpperCase().replaceAll('-', '_')];
  if (!productId || !/^pdt_[a-z0-9]+$/i.test(productId)) return null;
  return { id, credits, cents, productId, custom, monthly: Boolean(monthly) };
}

function secureEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function signPurchase(key: string, userId: string, offer: NonNullable<ReturnType<typeof getDodoOffer>>) {
  return createHmac('sha256', key)
    .update(JSON.stringify([userId, offer.id, offer.credits, offer.cents, offer.productId]))
    .digest('hex');
}

export function readPurchase(key: string, metadata: unknown) {
  if (!metadata || typeof metadata !== 'object') return null;
  const { finglora_user_id: userId, finglora_offer: id, finglora_credits: quantity, finglora_signature: signature } =
    metadata as Record<string, unknown>;

  if (typeof userId !== 'string' || !userIdPattern.test(userId) || typeof signature !== 'string') return null;
  const offer = getDodoOffer(id, Number(quantity));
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
  return signatures.split(/\s+/).some((part) => part.startsWith('v1,') && secureEqual(part.slice(3), expected));
}
