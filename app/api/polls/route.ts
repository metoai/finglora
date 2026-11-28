import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase/server';

function generateShortId(len = 8): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { imageAUrl, imageBUrl, titleA, titleB } = body as {
      imageAUrl?: string;
      imageBUrl?: string;
      titleA?: string;
      titleB?: string;
    };

    if (!imageAUrl || !imageBUrl) {
      return NextResponse.json({ error: 'Both imageAUrl and imageBUrl are required.' }, { status: 400 });
    }

    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const id = generateShortId(8);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any).from('nail_polls').insert({
      id,
      user_id: user?.id ?? null,
      image_a_url: imageAUrl,
      image_b_url: imageBUrl,
      title_a: (titleA || 'Option A').slice(0, 80),
      title_b: (titleB || 'Option B').slice(0, 80),
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ id, path: `/poll/${id}` });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create poll' },
      { status: 500 }
    );
  }
}
