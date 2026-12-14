import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server/admin-auth';
import { DEFAULT_FROM_EMAIL, DEFAULT_SYSTEM_FROM_EMAIL } from '@/lib/services/email';

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resendKey = process.env.RESEND_API_KEY;
    const currentFromEmail = DEFAULT_FROM_EMAIL;

    // Fetch verified domains from Resend
    let domains: unknown[] = [];
    if (resendKey) {
      try {
        const res = await fetch('https://api.resend.com/domains', {
          headers: { Authorization: `Bearer ${resendKey}` },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const d = await res.json();
          domains = d.data || [];
        }
      } catch {
        // ignore
      }
    }

    return NextResponse.json({
      success: true,
      emailConfig: {
        currentFromEmail,
        systemFromEmail: DEFAULT_SYSTEM_FROM_EMAIL,
        isConfigured: !!resendKey,
        domains,
        apiKeys: [],
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json(
      { error: 'Failed to inspect email configuration' },
      { status: 500 }
    );
  }
}
