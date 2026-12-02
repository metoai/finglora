import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/server/admin-auth';
import { callSupportRpc } from '@/lib/server/support';

export async function GET(request: NextRequest) {
  const { authorized } = await verifyAdminRequest(request);
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const before = request.nextUrl.searchParams.get('before');
  if (before !== null && (!/^[1-9][0-9]{0,18}$/.test(before) ||
      (before.length === 19 && before > '9223372036854775807'))) {
    return NextResponse.json({ error: 'Invalid support inbox cursor.' }, { status: 400 });
  }

  try {
    const response = await callSupportRpc('admin_list_support_messages', { p_before: before });
    if (response.ok) {
      const rows: { id: string }[] = await response.json();
      const messages = rows.slice(0, 25);
      return NextResponse.json(
        { messages, nextCursor: rows.length > 25 ? messages[24].id : null },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }
    console.error('Support inbox fetch failed', response.status);
  } catch (error) {
    console.error('Support inbox fetch failed', error instanceof Error ? error.name : 'Unknown error');
  }

  return NextResponse.json({ error: 'Could not load support messages.' }, { status: 503 });
}
