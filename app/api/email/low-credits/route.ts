import { NextRequest, NextResponse } from 'next/server';
import { getResendClient, DEFAULT_SYSTEM_FROM_EMAIL, DEFAULT_REPLY_TO_EMAIL, getLowCreditsEmailHtml } from '@/lib/services/email';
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
      return NextResponse.json(
        { error: 'Email service is not configured (missing RESEND_API_KEY)' },
        { status: 503 }
      );
    }

    const body = await readBoundedJson(req, 4096).catch(() => null) as {
      email?: unknown;
      name?: unknown;
      remainingCredits?: unknown;
    } | null;

    const email = typeof body?.email === 'string' ? body.email : '';
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(cleanEmail)) {
      return NextResponse.json(
        { error: 'Valid email is required' },
        { status: 400 }
      );
    }

    const rawCredits = body?.remainingCredits;
    const credits =
      typeof rawCredits === 'number' && Number.isInteger(rawCredits) && rawCredits >= 0 && rawCredits <= 10000
        ? rawCredits
        : 1;
    const cleanName = typeof body?.name === 'string'
      ? body.name.replace(/[\r\n]/g, ' ').trim().slice(0, 120)
      : undefined;

    const adminAuth = await verifyAdminRequest(req);
    if (!adminAuth.authorized) {
      const user = await getVerifiedRequestUser();
      if (!user || user.email?.trim().toLowerCase() !== cleanEmail) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const limit = await checkDistributedRateLimit(`low-credits-email:${user.id}`, 3, 60 * 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: 'Too many reminder emails. Please try again later.' },
          { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
        );
      }
    }

    const { data, error } = await resend.emails.send({
      from: DEFAULT_SYSTEM_FROM_EMAIL,
      replyTo: DEFAULT_REPLY_TO_EMAIL,
      to: cleanEmail,
      subject: `You have ${credits} try-on credit${credits === 1 ? '' : 's'} left on Finglora`,
      html: getLowCreditsEmailHtml({
        name: cleanName,
        remainingCredits: credits,
      }),
    });

    if (error) {
      return NextResponse.json(
        { error: 'Failed to send low credits email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      id: data?.id,
      message: 'Low credits email sent successfully',
    });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
