import { randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  POLL_OWNER_COOKIE_NAME,
  callSupabaseServerRpc,
  getAdminRpcSecret,
  getSupabaseRpcCredentials,
  readPollOwnerIds,
  signPollOwnerCookie,
} from '@/lib/server/admin-auth';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { checkDistributedRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';

const ID_CHARACTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const MAX_IMAGE_URL_LENGTH = 1024 * 1024;
const MAX_REQUEST_BYTES = 2 * MAX_IMAGE_URL_LENGTH + 2048;

function generateShortId() {
  return Array.from({ length: 8 }, () => ID_CHARACTERS[randomInt(ID_CHARACTERS.length)]).join('');
}

function isShareableImage(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_IMAGE_URL_LENGTH) return false;

  if (/^data:image\/(?:png|jpe?g|webp|avif|gif);base64,[a-zA-Z0-9+/]+=*$/.test(value)) return true;
  if (value.startsWith('/assets/')) return /^\/assets\/[a-zA-Z0-9/_.%\-]+$/.test(value);

  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && value.length <= 2048;
  } catch {
    return false;
  }
}

function pollTitle(value: unknown, fallback: string) {
  return typeof value === 'string' ? value.trim().slice(0, 80) || fallback : fallback;
}

interface PollRow {
  id: string;
  title_a: string;
  title_b: string;
  votes_a: number;
  votes_b: number;
  created_at: string;
}

function mapPollRow(row: PollRow) {
  return {
    id: row.id,
    path: `/poll/${row.id}`,
    titleA: row.title_a,
    titleB: row.title_b,
    votesA: typeof row.votes_a === 'number' ? row.votes_a : 0,
    votesB: typeof row.votes_b === 'number' ? row.votes_b : 0,
    createdAt: row.created_at,
  };
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    const cookieIds = readPollOwnerIds(req);

    if (!user && cookieIds.length === 0) {
      return NextResponse.json({ polls: [] }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const rateKey = user ? `poll-list:${user.id}` : `poll-list:${getClientIp(req)}`;
    const limit = await checkDistributedRateLimit(rateKey, 60, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please wait a moment.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
      );
    }

    const adminSecret = getAdminRpcSecret();
    if (!getSupabaseRpcCredentials() || !adminSecret) {
      return NextResponse.json({ polls: [] }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const [userRes, guestRes] = await Promise.all([
      user
        ? callSupabaseServerRpc('list_user_nail_polls', {
            p_admin_secret: adminSecret,
            p_user_id: user.id,
            p_limit: 20,
          })
        : Promise.resolve(null),
      cookieIds.length > 0
        ? callSupabaseServerRpc('list_guest_nail_polls_by_ids', {
            p_admin_secret: adminSecret,
            p_poll_ids: cookieIds,
          })
        : Promise.resolve(null),
    ]);

    const byId = new Map<string, ReturnType<typeof mapPollRow>>();
    for (const res of [userRes, guestRes]) {
      if (!res?.ok) continue;
      const rows = await res.json().catch(() => null) as PollRow[] | null;
      if (!Array.isArray(rows)) continue;
      for (const row of rows) {
        if (!byId.has(row.id)) {
          byId.set(row.id, mapPollRow(row));
        }
      }
    }

    const polls = Array.from(byId.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20);

    return NextResponse.json({ polls }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ polls: [] }, { headers: { 'Cache-Control': 'private, no-store' } });
  }
}

export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const limit = await checkDistributedRateLimit(`poll-create:${getClientIp(req)}`, 20, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many polls. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } }
    );
  }

  let body: { imageAUrl?: unknown; imageBUrl?: unknown; titleA?: unknown; titleB?: unknown } | null;
  try {
    body = await readBoundedJson(req, MAX_REQUEST_BYTES) as typeof body;
  } catch (error) {
    if (error instanceof RangeError) {
      return NextResponse.json({ error: 'These images are too large for a poll.' }, { status: 413 });
    }
    return NextResponse.json({ error: 'Invalid poll details.' }, { status: 400 });
  }

  const { imageAUrl, imageBUrl, titleA, titleB } = body ?? {};
  if (!isShareableImage(imageAUrl) || !isShareableImage(imageBUrl)) {
    return NextResponse.json({ error: 'Choose two shareable images to create a poll.' }, { status: 400 });
  }

  const adminSecret = getAdminRpcSecret();
  if (!getSupabaseRpcCredentials() || !adminSecret) {
    return NextResponse.json({ error: 'Could not create the poll. Please try again.' }, { status: 503 });
  }

  const cleanTitleA = pollTitle(titleA, 'Option A');
  const cleanTitleB = pollTitle(titleB, 'Option B');

  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    for (let attempt = 0; attempt < 2; attempt++) {
      const id = generateShortId();
      const response = await callSupabaseServerRpc('create_nail_poll', {
        p_admin_secret: adminSecret,
        p_id: id,
        p_user_id: user?.id ?? null,
        p_image_a_url: imageAUrl,
        p_image_b_url: imageBUrl,
        p_title_a: cleanTitleA,
        p_title_b: cleanTitleB,
      });

      if (response.ok) {
        const res = NextResponse.json({
          id,
          path: `/poll/${id}`,
          titleA: cleanTitleA,
          titleB: cleanTitleB,
          votesA: 0,
          votesB: 0,
          createdAt: new Date().toISOString(),
        });
        const existingOwnedIds = readPollOwnerIds(req);
        res.cookies.set(POLL_OWNER_COOKIE_NAME, signPollOwnerCookie([id, ...existingOwnedIds]), {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 60 * 60 * 24 * 30,
        });
        return res;
      }
      const errText = await response.text().catch(() => '');
      if (!errText.includes('23505')) break;
    }
  } catch {
    // Keep infrastructure details out of a public response.
  }

  return NextResponse.json({ error: 'Could not create the poll. Please try again.' }, { status: 503 });
}
