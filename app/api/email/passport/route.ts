import { NextRequest, NextResponse } from 'next/server';
import { getResendClient, DEFAULT_FROM_EMAIL, DEFAULT_REPLY_TO_EMAIL, getPassportEmailHtml } from '@/lib/services/email';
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
      console.warn('[Resend Passport Email]: RESEND_API_KEY is not configured on this environment');
      return NextResponse.json(
        { error: 'Email service is not configured (missing RESEND_API_KEY)' },
        { status: 503 }
      );
    }

    const adminAuth = await verifyAdminRequest(req);
    if (!adminAuth.authorized) {
      const user = await getVerifiedRequestUser();
      if (!user) {
        return NextResponse.json({ error: 'Please sign in to email design recipes' }, { status: 401 });
      }

      const limit = await checkDistributedRateLimit(`passport-email:${user.id}`, 5, 15 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: 'Too many recipe emails. Please try again later.' },
          { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
        );
      }
    }

    const body = await readBoundedJson(req, 8192).catch(() => null) as Record<string, unknown> | null;
    const { email, name, passportCode, designName, shape, length, colors, imageUrl } = body ?? {};

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanCode = typeof passportCode === 'string' ? passportCode.trim() : '';
    if (cleanEmail.length > 254 || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(cleanEmail) ||
        !cleanCode || cleanCode.length > 80 || /[\r\n]/.test(cleanCode)) {
      return NextResponse.json(
        { error: 'Enter a valid email and recipe code.' },
        { status: 400 }
      );
    }

    const cleanName = typeof designName === 'string'
      ? designName.replace(/[\r\n]/g, ' ').trim().slice(0, 120)
      : '';

    const { data, error } = await resend.emails.send({
      from: DEFAULT_FROM_EMAIL,
      replyTo: DEFAULT_REPLY_TO_EMAIL,
      to: cleanEmail,
      subject: `Your Finglora Design Recipe — ${cleanCode} (${cleanName || 'Bespoke Look'})`,
      html: getPassportEmailHtml({
        recipientName: typeof name === 'string' ? name.slice(0, 120) : undefined,
        passportCode: cleanCode,
        designName: cleanName || 'Custom Manicure Recipe',
        shape: typeof shape === 'string' ? shape.slice(0, 60) : 'Almond',
        length: typeof length === 'string' ? length.slice(0, 60) : 'Medium',
        colors: Array.isArray(colors) ? colors.filter((color) => typeof color === 'string') : undefined,
        imageUrl: typeof imageUrl === 'string' ? imageUrl : undefined,
      }),
    });

    if (error) {
      console.warn('[Resend Passport Email Error]:', error);
      return NextResponse.json(
        { error: error.message || 'Failed to send passport email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      id: data?.id,
      message: 'Passport email sent successfully',
    });
  } catch (err: any) {
    console.error('[API Email Error]:', err);
    return NextResponse.json(
      { error: err.message || 'Internal server error sending email' },
      { status: 500 }
    );
  }
}
