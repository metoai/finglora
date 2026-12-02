import { NextRequest, NextResponse } from 'next/server';
import { getResendClient, DEFAULT_FROM_EMAIL, getSubscriptionReceiptEmailHtml } from '@/lib/services/email';
import { verifyAdminRequest } from '@/lib/server/admin-auth';
import { isAllowedBrowserOrigin } from '@/lib/server/api-guard';

export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req)) {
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

    const body = await req.json();
    const { email, name, planName, amountPaid, period } = body;

    if (!email || typeof email !== 'string' || !planName || !amountPaid) {
      return NextResponse.json(
        { error: 'Email, planName, and amountPaid are required' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await resend.emails.send({
      from: DEFAULT_FROM_EMAIL,
      to: cleanEmail,
      subject: `Finglora Subscription Receipt — ${planName}`,
      html: getSubscriptionReceiptEmailHtml({
        name,
        planName,
        amountPaid,
        period: period || 'Billed every 6 months',
      }),
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || 'Failed to send receipt email' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      id: data?.id,
      message: 'Pro receipt email sent successfully',
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
