import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { GUEST_FREE_CREDITS } from '@/lib/credit-pricing';

export const GUEST_TRYON_COOKIE_NAME = 'fgl_guest_tryon';
export const MAX_GUEST_FREE_TRYONS = GUEST_FREE_CREDITS;
const GUEST_COOKIE_TTL_SEC = 30 * 24 * 60 * 60; // 30 days

const EPHEMERAL_GUEST_SECRET = crypto.randomBytes(32).toString('hex');

export function getGuestSigningSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_RPC_SECRET ||
    process.env.ADMIN_SECRET_KEY ||
    EPHEMERAL_GUEST_SECRET
  );
}

interface GuestQuotaPayload {
  used: number;
  iat: number;
  id?: string;
}

function timingSafeEqualsText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const k = pair.slice(0, idx).trim();
    if (k === name) {
      try { return decodeURIComponent(pair.slice(idx + 1).trim()); }
      catch { return null; }
    }
  }
  return null;
}

/**
 * Reads and verifies the HMAC-signed guest try-on quota cookie from a Request.
 * Invalid or tampered cookies are ignored gracefully unless missing (returns used: 0).
 */
export function readGuestTryOnSession(req: Request): GuestQuotaPayload | null {
  const raw = parseCookieHeader(req.headers.get('cookie'), GUEST_TRYON_COOKIE_NAME);
  if (!raw || raw.length > 1024) return null;

  const parts = raw.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getGuestSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeEqualsText(sigB64, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as GuestQuotaPayload;
    if (Number.isInteger(parsed.used) && parsed.used >= 0 && Number.isFinite(parsed.iat)
        && parsed.iat <= Date.now() && parsed.iat >= Date.now() - GUEST_COOKIE_TTL_SEC * 1000) {
      return parsed;
    }
  } catch {
    // ignore malformed cookie
  }
  return null;
}

export function canSignGuestTryOn(): boolean {
  return process.env.NODE_ENV !== 'production' ||
    Boolean(process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_RPC_SECRET || process.env.ADMIN_SECRET_KEY);
}

export function isLocalUnlimitedTryOn(request: Request): boolean {
  if (process.env.NODE_ENV !== 'development' || process.env.FINGLORA_LOCAL_UNLIMITED_TRYON !== '1') return false;
  const loopback = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
  const origin = request.headers.get('origin');
  const forwardedHost = request.headers.get('x-forwarded-host');
  return loopback.test(new URL(request.url).host)
    && loopback.test(request.headers.get('host') ?? '')
    && (!origin || loopback.test(new URL(origin).host))
    && (!forwardedHost || loopback.test(forwardedHost))
    && !request.headers.get('x-vercel-forwarded-for')
    && !request.headers.get('cf-connecting-ip');
}

/**
 * Signs a new guest quota token and attaches it as an HttpOnly cookie on the NextResponse.
 */
export function attachGuestTryOnCookie(res: NextResponse, usedCount: number, id: string): void {
  const payload: GuestQuotaPayload = {
    used: Math.max(0, Math.floor(usedCount)),
    iat: Date.now(),
    id,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getGuestSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  res.cookies.set(GUEST_TRYON_COOKIE_NAME, `${payloadB64}.${sig}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: GUEST_COOKIE_TTL_SEC,
  });
}
