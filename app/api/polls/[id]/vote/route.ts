import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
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
  if (!isAllowedBrowserOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!POLL_ID_PATTERN.test(id)) return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });

  const limit = checkRateLimit(`poll-vote:${getClientIp(req)}`, 60, 60_000);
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

  try {
    const supabase = await getSupabaseServerClient();
    const { data, error } = await supabase.rpc('vote_nail_poll', { p_poll_id: id, p_choice: choice });
    if (!error) {
      const row = Array.isArray(data) ? data[0] : data;
      if (!row) return NextResponse.json({ error: 'Poll not found.' }, { status: 404 });
      return NextResponse.json({ votesA: row.votes_a, votesB: row.votes_b });
    }
  } catch {
    // Keep infrastructure details out of a public response.
  }

  return NextResponse.json({ error: 'Could not cast your vote. Please try again.' }, { status: 503 });
}
