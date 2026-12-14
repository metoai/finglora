import { NextRequest, NextResponse } from 'next/server';
import { callSupabaseServerRpc, getAdminRpcSecret, verifyAdminRequest } from '@/lib/server/admin-auth';
import { DEFAULT_FROM_EMAIL } from '@/lib/services/email';
import { SITE_DOMAIN } from '@/lib/site';

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    const rpcRes = await callSupabaseServerRpc('admin_get_stats', {
      p_admin_secret: adminSecret,
    });

    if (!rpcRes.ok) {
      return NextResponse.json({ error: 'Failed to load admin stats' }, { status: 503 });
    }

    const s = await rpcRes.json();
    const totalUsers = s.totalUsers || 0;
    const totalSets = s.totalSets || 0;
    const curatedSets = s.curatedSets || 0;
    const customSets = s.customSets || 0;
    const totalTryOns = s.totalTryOns || 0;
    const categoryCounts: Record<string, number> = s.categoryCounts || {};
    const recentUsers: unknown[] = s.recentUsers || [];

    // Resend API domain stats
    let resendStatus = process.env.RESEND_API_KEY ? 'operational' : 'unconfigured';
    let resendDomain = SITE_DOMAIN;
    if (process.env.RESEND_API_KEY) {
      try {
        const resendRes = await fetch('https://api.resend.com/domains', {
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
          signal: AbortSignal.timeout(5000),
        });
        if (resendRes.ok) {
          const d = await resendRes.json();
          if (d?.data?.[0]) {
            resendDomain = d.data[0].name;
            resendStatus = d.data[0].status;
          }
        }
      } catch {
        resendStatus = 'active';
      }
    }

    return NextResponse.json({
      success: true,
      stats: {
        totalUsers,
        totalSets,
        curatedSets,
        customSets,
        totalTryOns,
        resend: {
          domain: resendDomain,
          status: resendStatus,
          sender: DEFAULT_FROM_EMAIL,
        },
        categoryCounts,
        recentUsers,
      },
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json(
      { error: 'Failed to fetch admin stats' },
      { status: 500 }
    );
  }
}
