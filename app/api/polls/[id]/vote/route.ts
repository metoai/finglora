import { NextRequest, NextResponse } from 'next/server';
import {
  callSupabaseServerRpc,
  getAdminRpcSecret,
  getSupabaseRpcCredentials,
} from '@/lib/server/admin-auth';
import { checkDistributedRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';
import { POLL_ID_PATTERN, readPoll } from '@/lib/server/read-poll';

type RouteContext = { params: Promise<{ id: string }> };
export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  try {
    const data = await readPoll(id, false);
    if (!data) return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });
    return NextResponse.json({ votesA: data.votes_a, votesB: data.votes_b });
  } catch {
    return NextResponse.json({ error: 'Poll results are temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(req: NextRequest, context: RouteContext) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!POLL_ID_PATTERN.test(id)) return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });

  const clientIp = getClientIp(req);
  const [globalLimit, perPollLimit] = await Promise.all([
    checkDistributedRateLimit(`poll-vote:${clientIp}`, 60, 60_000),
    checkDistributedRateLimit(`poll-vote:${id}:${clientIp}`, 3, 60 * 60_000),
  ]);
  const limit = !globalLimit.allowed ? globalLimit : perPollLimit;
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many votes. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  const body = await readBoundedJson(req, 1024).catch(() => null) as { choice?: unknown } | null;
  const choice = body?.choice;
  if (choice !== 'A' && choice !== 'B') {
    return NextResponse.json({ error: 'Choice must be A or B.' }, { status: 400 });
  }

  const adminSecret = getAdminRpcSecret();
  if (!getSupabaseRpcCredentials() || !adminSecret) {
    return NextResponse.json({ error: 'Could not cast your vote. Please try again.' }, { status: 503 });
  }

  try {
    const response = await callSupabaseServerRpc('server_vote_nail_poll', {
      p_poll_id: id,
      p_choice: choice,
      p_admin_secret: adminSecret,
    });

    if (response.ok) {
      const data = await response.json();
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });
      return NextResponse.json({ votesA: row.votes_a, votesB: row.votes_b });
    }
  } catch {
    // Keep infrastructure details out of a public response.
  }

  return NextResponse.json({ error: 'Could not cast your vote. Please try again.' }, { status: 503 });
}
