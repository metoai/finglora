import { NextRequest, NextResponse } from 'next/server';
import {
  callSupabaseServerRpc,
  getAdminRpcSecret,
  getSupabaseRpcCredentials,
  readPollOwnerIds,
} from '@/lib/server/admin-auth';
import { checkDistributedRateLimit, getClientIp } from '@/lib/server/api-guard';
import { POLL_ID_PATTERN } from '@/lib/server/read-poll';
import { getSupabaseServerClient } from '@/lib/supabase/server';

type RouteContext = { params: Promise<{ id: string }> };

interface OwnerPollRow {
  id: string;
  user_id: string | null;
  image_a_url: string;
  image_b_url: string;
  title_a: string;
  title_b: string;
  votes_a: number;
  votes_b: number;
  created_at: string;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!POLL_ID_PATTERN.test(id)) {
    return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });
  }

  const limit = await checkDistributedRateLimit(`poll-results:${getClientIp(req)}`, 60, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const adminSecret = getAdminRpcSecret();
  if (!getSupabaseRpcCredentials() || !adminSecret) {
    return NextResponse.json({ error: 'Poll results are temporarily unavailable.' }, { status: 503 });
  }

  try {
    const rpcRes = await callSupabaseServerRpc('get_owner_nail_poll', {
      p_admin_secret: adminSecret,
      p_poll_id: id,
    });
    if (!rpcRes.ok) {
      return NextResponse.json({ error: 'Poll results are temporarily unavailable.' }, { status: 503 });
    }

    const rows = await rpcRes.json().catch(() => null) as OwnerPollRow[] | null;
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row) {
      return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });
    }

    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    const cookieIds = readPollOwnerIds(req);

    if (row.user_id) {
      if (!user) {
        return NextResponse.json({ error: 'Sign in to view your poll results.' }, { status: 401 });
      }
      if (user.id !== row.user_id) {
        return NextResponse.json({ error: 'Only the poll creator can view results.' }, { status: 403 });
      }
    } else if (!cookieIds.includes(id)) {
      return NextResponse.json({ error: 'Only the poll creator can view results.' }, { status: 403 });
    }

    return NextResponse.json(
      {
        id: row.id,
        path: `/poll/${row.id}`,
        titleA: row.title_a,
        titleB: row.title_b,
        imageAUrl: row.image_a_url,
        imageBUrl: row.image_b_url,
        votesA: typeof row.votes_a === 'number' ? row.votes_a : 0,
        votesB: typeof row.votes_b === 'number' ? row.votes_b : 0,
        createdAt: row.created_at,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'Poll results are temporarily unavailable.' }, { status: 503 });
  }
}
