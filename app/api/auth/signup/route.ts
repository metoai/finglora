import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/server/admin-auth';
import { checkDistributedRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';

const EMAIL_RE = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const body = (await readBoundedJson(req, 4096).catch(() => null)) as {
    email?: unknown;
    password?: unknown;
    name?: unknown;
  } | null;

  const rawEmail = typeof body?.email === 'string' ? body.email : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const rawName = typeof body?.name === 'string' ? body.name : '';

  const cleanEmail = rawEmail.trim().toLowerCase();
  if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }
  if (password.length < 8 || password.length > 128) {
    return NextResponse.json({ error: 'Password must be between 8 and 128 characters long.' }, { status: 400 });
  }

  const cleanName =
    rawName.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 100) || cleanEmail.split('@')[0] || 'Client';

  const supabaseAdmin = getSupabaseServiceClient();
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: 'Instant signup is unavailable right now.', fallbackToClientSignup: true },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(req);
  const ipRate = await checkDistributedRateLimit(`auth:signup:ip:${clientIp}`, 5, 24 * 60 * 60 * 1000);
  if (!ipRate.allowed) {
    return NextResponse.json(
      { error: 'Too many accounts created from this network today. Please sign in or try again later.' },
      { status: 429, headers: { 'Retry-After': String(ipRate.retryAfterSec) } }
    );
  }

  const emailRate = await checkDistributedRateLimit(`auth:signup:email:${cleanEmail}`, 5, 15 * 60 * 1000);
  if (!emailRate.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts for this email. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(emailRate.retryAfterSec) } }
    );
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: cleanEmail,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: cleanName,
    },
  });

  if (error) {
    const code = (error as { code?: string }).code || '';
    const msg = error.message || '';
    if (code === 'email_exists' || /already.*registered|already.*exists/i.test(msg)) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in instead.' },
        { status: 409 }
      );
    }
    if (/password/i.test(msg)) {
      return NextResponse.json({ error: 'Please choose a stronger password (at least 8 characters).' }, { status: 400 });
    }
    console.error('[Finglora auth/signup] createUser failed:', code || msg);
    return NextResponse.json({ error: 'Could not create your account right now. Please try again.' }, { status: 500 });
  }

  if (!data?.user?.id) {
    return NextResponse.json({ error: 'Could not finish creating your account.' }, { status: 500 });
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
