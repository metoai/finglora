import { randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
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

export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden origin.' }, { status: 403 });
  }

  const limit = checkRateLimit(`poll-create:${getClientIp(req)}`, 20, 15 * 60 * 1000);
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

  try {
    const supabase = await getSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    for (let attempt = 0; attempt < 2; attempt++) {
      const id = generateShortId();
      const { error } = await supabase.from('nail_polls').insert({
        id,
        user_id: user?.id ?? null,
        image_a_url: imageAUrl,
        image_b_url: imageBUrl,
        title_a: pollTitle(titleA, 'Option A'),
        title_b: pollTitle(titleB, 'Option B'),
      });

      if (!error) return NextResponse.json({ id, path: `/poll/${id}` });
      if (error.code !== '23505') break;
    }
  } catch {
    // Keep infrastructure details out of a public response.
  }

  return NextResponse.json({ error: 'Could not create the poll. Please try again.' }, { status: 503 });
}
