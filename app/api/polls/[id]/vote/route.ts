import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await getSupabaseServerClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from('nail_polls')
    .select('id, votes_a, votes_b')
    .eq('id', id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
  }
  return NextResponse.json({ votesA: data.votes_a, votesB: data.votes_b });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const choice = body?.choice;

    if (choice !== 'A' && choice !== 'B') {
      return NextResponse.json({ error: 'Choice must be A or B' }, { status: 400 });
    }

    const supabase = await getSupabaseServerClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc('vote_nail_poll', {
      p_poll_id: id,
      p_choice: choice,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
    }

    return NextResponse.json({ votesA: row.votes_a, votesB: row.votes_b });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to cast vote' },
      { status: 500 }
    );
  }
}
