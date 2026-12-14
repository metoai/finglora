import { NextRequest, NextResponse } from 'next/server';
import {
  createAdminSessionToken,
  verifyAdminMasterCredentials,
  verifyAdminRequest,
} from '@/lib/server/admin-auth';
import { checkDistributedRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    email: auth.email,
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const rate = await checkDistributedRateLimit(`admin-auth:${getClientIp(req)}`, 5, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait and try again.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
    );
  }

  try {
    const body = await readBoundedJson(req, 4096).catch(() => null) as { key?: unknown; email?: unknown } | null;
    const key = typeof body?.key === 'string' ? body.key : '';
    const email = typeof body?.email === 'string' ? body.email : '';

    // Allow either valid master key (with optional allowlisted email) OR an already-verified Supabase admin session
    let authorizedEmail = '';
    if (verifyAdminMasterCredentials(key, email)) {
      authorizedEmail = (email || '').trim().toLowerCase() || 'alazar@finglora.com';
    } else {
      const existingAuth = await verifyAdminRequest(req);
      if (existingAuth.authorized) {
        authorizedEmail = existingAuth.email;
      }
    }

    if (!authorizedEmail) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid admin credentials' },
        { status: 401 }
      );
    }

    const token = createAdminSessionToken(authorizedEmail);

    const res = NextResponse.json({
      success: true,
      email: authorizedEmail,
    });

    res.cookies.set('finglora_admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: 'Authentication failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }
  const res = NextResponse.json({ success: true });
  res.cookies.set('finglora_admin_token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
