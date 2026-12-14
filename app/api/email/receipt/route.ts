import { NextRequest, NextResponse } from 'next/server';
import { getResendClient, DEFAULT_SYSTEM_FROM_EMAIL, DEFAULT_REPLY_TO_EMAIL, getSubscriptionReceiptEmailHtml } from '@/lib/services/email';
import { verifyAdminRequest } from '@/lib/server/admin-auth';
import { isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';

export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  try {
    const adminAuth = await verifyAdminRequest(req);
    if (!adminAuth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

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
      planName?: unknown;
      amountPaid?: unknown;
      period?: unknown;
    } | null;

    const cleanEmail = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const cleanPlanName = typeof body?.planName === 'string'
      ? body.planName.replace(/[\r\n]/g, ' ').trim().slice(0, 80)
      : '';
    const cleanAmount = typeof body?.amountPaid === 'string' ? body.amountPaid.trim().slice(0, 40) : '';
    const cleanName = typeof body?.name === 'string' ? body.name.trim().slice(0, 120) : undefined;
    const cleanPeriod = typeof body?.period === 'string' && body.period.trim()
      ? body.period.trim().slice(0, 80)
      : 'Billed monthly';

    if (!cleanEmail || cleanEmail.length > 254 || !/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(cleanEmail) || !cleanPlanName || !cleanAmount) {
      return NextResponse.json(
        { error: 'Valid email, planName, and amountPaid are required' },
        { status: 400 }
      );
    }

    const { data, error } = await resend.emails.send({
      from: DEFAULT_SYSTEM_FROM_EMAIL,
      replyTo: DEFAULT_REPLY_TO_EMAIL,
      to: cleanEmail,
      subject: `Finglora Subscription Receipt: ${cleanPlanName}`,
      html: getSubscriptionReceiptEmailHtml({
        name: cleanName,
        planName: cleanPlanName,
        amountPaid: cleanAmount,
        period: cleanPeriod,
      }),
    });

    if (error) {
      return NextResponse.json(
        { error: 'Failed to send receipt email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      id: data?.id,
      message: 'Pro receipt email sent successfully',
    });
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
