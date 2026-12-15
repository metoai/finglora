import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { ADMIN_EMAILS } from '@/lib/services/admin';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database.types';

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Ephemeral fallback ensures no predictable static secret is ever hardcoded in source.
// In production / .env.local set ADMIN_SESSION_SECRET so tokens survive server restarts.
const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSigningSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_RPC_SECRET ||
    process.env.ADMIN_SECRET_KEY ||
    EPHEMERAL_FALLBACK_SECRET
  );
}

export function getAdminRpcSecret(): string {
  return process.env.ADMIN_RPC_SECRET || '';
}

export function getSupabaseRpcCredentials(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) return null;
  return { url, key };
}

export function getSupabaseServiceClient(): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient<Database>(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function extractDesignsBucketPath(photoUrl?: string | null): string | null {
  if (!photoUrl) return null;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()?.replace(/\/+$/, '');
  const marker = '/storage/v1/object/public/designs/';
  const idx = photoUrl.indexOf(marker);
  if (idx === -1) return null;
  if (supabaseUrl && !photoUrl.startsWith(supabaseUrl)) return null;
  const rawPath = photoUrl.slice(idx + marker.length).split('?')[0];
  return rawPath ? decodeURIComponent(rawPath) : null;
}

/**
 * Calls a Supabase PostgREST RPC from server code, preferring SUPABASE_SERVICE_ROLE_KEY
 * when configured (both legacy JWT and modern `sb_secret_*` formats).
 */
export function callSupabaseServerRpc(
  fnName: string,
  body: Record<string, unknown>,
  timeoutMs = 8000
): Promise<Response> {
  const creds = getSupabaseRpcCredentials();
  if (!creds) {
    return Promise.reject(new Error('Supabase RPC credentials are not configured'));
  }

  const headers: Record<string, string> = {
    apikey: creds.key,
    'Content-Type': 'application/json',
  };
  if (creds.key.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${creds.key}`;
  }

  return fetch(`${creds.url}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });
}

function timingSafeEqualsText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyAdminMasterCredentials(key?: string | null, email?: string | null): boolean {
  const expectedKey = process.env.ADMIN_SECRET_KEY;
  if (!expectedKey || !key) return false;

  if (!timingSafeEqualsText(key, expectedKey)) {
    return false;
  }

  // If an email is supplied, it must be an explicitly allowlisted admin email.
  if (email && email.trim().length > 0) {
    const cleanEmail = email.trim().toLowerCase();
    return ADMIN_EMAILS.includes(cleanEmail);
  }

  return true;
}

export interface AdminTokenPayload {
  role: 'admin';
  email: string;
  iat: number;
  exp: number;
}

export function createAdminSessionToken(email: string): string {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    role: 'admin',
    email: email.trim().toLowerCase(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyAdminSessionToken(token?: string | null): AdminTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeEqualsText(sigB64, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (parsed.role !== 'admin' || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    if (!parsed.email || typeof parsed.email !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(
  req: NextRequest
): Promise<{ authorized: true; email: string } | { authorized: false }> {
  // 1. Check HMAC-signed httpOnly cookie or Bearer token
  const cookieToken = req.cookies.get('finglora_admin_token')?.value;
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  const tokenPayload = verifyAdminSessionToken(cookieToken || bearerToken);
  if (tokenPayload) {
    return { authorized: true, email: tokenPayload.email };
  }

  // 2. Also allow a live, email-confirmed Supabase Auth session for explicitly allowlisted admins
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (
      !error &&
      user?.email &&
      user.email_confirmed_at &&
      ADMIN_EMAILS.includes(user.email.trim().toLowerCase())
    ) {
      return { authorized: true, email: user.email.trim().toLowerCase() };
    }
  } catch {
    // ignore auth lookup errors and fail closed
  }

  return { authorized: false };
}

export async function getVerifiedRequestUser() {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return null;
    return user;
  } catch {
    return null;
  }
}

export const POLL_OWNER_COOKIE_NAME = 'finglora_poll_owner';
const POLL_ID_RE = /^[a-zA-Z0-9]{8}$/;

export function signPollOwnerCookie(pollIds: string[]): string {
  const uniqueIds = Array.from(
    new Set(pollIds.filter((id) => POLL_ID_RE.test(id)))
  ).slice(0, 20);
  const payloadB64 = Buffer.from(
    JSON.stringify({ kind: 'poll_owner', ids: uniqueIds }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`poll_owner:${payloadB64}`)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function readPollOwnerIds(req: NextRequest): string[] {
  const token = req.cookies.get(POLL_OWNER_COOKIE_NAME)?.value;
  if (!token || typeof token !== 'string') return [];

  const parts = token.split('.');
  if (parts.length !== 2) return [];
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return [];

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningSecret())
    .update(`poll_owner:${payloadB64}`)
    .digest('base64url');
  if (!timingSafeEqualsText(sigB64, expectedSig)) return [];

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      kind?: unknown;
      ids?: unknown;
    };
    if (parsed?.kind !== 'poll_owner' || !Array.isArray(parsed.ids)) return [];
    return parsed.ids.filter((id): id is string => typeof id === 'string' && POLL_ID_RE.test(id)).slice(0, 20);
  } catch {
    return [];
  }
}
