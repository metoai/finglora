import { NextRequest, NextResponse } from 'next/server';
import { getResendClient, DEFAULT_FROM_EMAIL, DEFAULT_REPLY_TO_EMAIL, getWelcomeEmailHtml } from '@/lib/services/email';
import { getVerifiedRequestUser, verifyAdminRequest } from '@/lib/server/admin-auth';
import { checkDistributedRateLimit, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';

export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  try {
    const resend = getResendClient();
    if (!resend) {
      console.warn('[Resend Email]: RESEND_API_KEY is not configured on this environment');
      return NextResponse.json(
        { error: 'Email service is not configured (missing RESEND_API_KEY)' },
        { status: 503 }
      );
    }

    const body = await readBoundedJson(req, 4096).catch(() => null) as { email?: unknown; name?: unknown } | null;
    const email = typeof body?.email === 'string' ? body.email : '';
    const name = typeof body?.name === 'string' ? body.name : '';

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: 'Valid email address is required' }, { status: 400 });
    }

    const adminAuth = await verifyAdminRequest(req);
    if (!adminAuth.authorized) {
      const user = await getVerifiedRequestUser();
      if (!user || user.email?.trim().toLowerCase() !== cleanEmail) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const limit = await checkDistributedRateLimit(`welcome-email:${user.id}`, 3, 60 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: 'Please wait before requesting another welcome email.' },
          { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
        );
      }
    }

    const cleanName = name.replace(/[\r\n]/g, ' ').trim().slice(0, 120) || 'Manicure Enthusiast';

    const { data, error } = await resend.emails.send({
      from: DEFAULT_FROM_EMAIL,
      replyTo: DEFAULT_REPLY_TO_EMAIL,
      to: cleanEmail,
      subject: `Welcome to Finglora - Your 10 free try-on credits`,
      html: getWelcomeEmailHtml(cleanName),
    });

    if (error) {
      console.warn('[Resend Email Error]:', error);
      return NextResponse.json(
        { error: 'Failed to send welcome email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      id: data?.id,
      message: 'Welcome email sent successfully',
    });
  } catch (err) {
    console.error('[API Email Error]:', err);
    return NextResponse.json(
      { error: 'Internal server error sending email' },
      { status: 500 }
    );
  }
}
