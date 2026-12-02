import { NextResponse } from 'next/server';
import { checkDistributedRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { callSupportRpc } from '@/lib/server/support';
import { readBoundedJson } from '@/lib/server/read-json';

export async function POST(request: Request) {
  if (!isAllowedBrowserOrigin(request, true)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const body = await readBoundedJson(request, 16 * 1024).catch(() => null) as { email?: unknown; message?: unknown } | null;
  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Enter a valid reply email.' }, { status: 400 });
  }
  if (!message || message.length > 2000) {
    return NextResponse.json({ error: 'Write a message up to 2,000 characters.' }, { status: 400 });
  }

  const rateLimit = await checkDistributedRateLimit(`support:${getClientIp(request)}`, 5, 15 * 60 * 1000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many messages. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(rateLimit.retryAfterSec) } }
    );
  }

  try {
    const response = await callSupportRpc('support_submit_message', { p_email: email, p_message: message });
    if (response.ok) return NextResponse.json({ success: true }, { status: 201 });
    console.error('Support message insert failed', response.status);
  } catch (error) {
    console.error('Support message insert failed', error instanceof Error ? error.name : 'Unknown error');
  }

  return NextResponse.json({ error: 'Could not send your message. Please try again.' }, { status: 503 });
}
