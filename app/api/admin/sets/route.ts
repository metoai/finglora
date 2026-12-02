import { NextRequest, NextResponse } from 'next/server';
import { callSupabaseServerRpc, getAdminRpcSecret, verifyAdminRequest } from '@/lib/server/admin-auth';
import { isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';
import { createPassportCode } from '@/utils/passport-code';

// List all manicure sets with optional search & category filter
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

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const search = searchParams.get('search');

    const rpcRes = await callSupabaseServerRpc('admin_list_sets', {
      p_category: category || null,
      p_search: search ? search.slice(0, 120) : null,
      p_admin_secret: adminSecret,
    });

    if (!rpcRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch nail sets' }, { status: 503 });
    }

    const sets = await rpcRes.json();
    return NextResponse.json(
      { success: true, sets: Array.isArray(sets) ? sets : [] },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'Failed to fetch nail sets' }, { status: 500 });
  }
}

// Create new manicure set or update existing
export async function POST(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    const body = await readBoundedJson(req, 64 * 1024).catch(() => null) as {
      id?: unknown;
      title?: unknown;
      category?: unknown;
      photoUrl?: unknown;
      passportCode?: unknown;
      isCurated?: unknown;
      likesCount?: unknown;
      nails?: unknown;
    } | null;

    const id = typeof body?.id === 'string' && body.id.trim() ? body.id.trim().slice(0, 80) : null;
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const category = typeof body?.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 60) : 'glazed';
    const photoUrl = typeof body?.photoUrl === 'string' ? body.photoUrl.trim().slice(0, 2048) : '';
    const passportCode = typeof body?.passportCode === 'string' && body.passportCode.trim()
      ? body.passportCode.trim().slice(0, 32)
      : createPassportCode();
    const isCurated = body?.isCurated !== undefined ? Boolean(body.isCurated) : true;
    const likesCount = typeof body?.likesCount === 'number' && Number.isInteger(body.likesCount) && body.likesCount >= 0
      ? body.likesCount
      : 150;
    const nails = body?.nails && typeof body.nails === 'object' && !Array.isArray(body.nails) ? body.nails : {};

    if (!title || !photoUrl) {
      return NextResponse.json(
        { error: 'Title and photoUrl are required' },
        { status: 400 }
      );
    }

    const rpcRes = await callSupabaseServerRpc('admin_upsert_set', {
      p_id: id,
      p_title: title,
      p_category: category,
      p_photo_url: photoUrl,
      p_passport_code: passportCode,
      p_is_curated: isCurated,
      p_likes_count: likesCount,
      p_nails: nails,
      p_admin_secret: adminSecret,
    });

    if (!rpcRes.ok) {
      return NextResponse.json({ error: 'Failed to save manicure set' }, { status: 503 });
    }

    const saved = await rpcRes.json();
    return NextResponse.json({ success: true, set: saved });
  } catch {
    return NextResponse.json({ error: 'Failed to save manicure set' }, { status: 500 });
  }
}

// Delete set
export async function DELETE(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id')?.trim();

    if (!id || id.length > 80) {
      return NextResponse.json({ error: 'Valid id parameter is required' }, { status: 400 });
    }

    const rpcRes = await callSupabaseServerRpc('admin_delete_set', {
      p_id: id,
      p_admin_secret: adminSecret,
    });

    if (!rpcRes.ok) {
      return NextResponse.json({ error: 'Failed to delete set' }, { status: 503 });
    }

    return NextResponse.json({ success: true, message: 'Set deleted successfully' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete set' }, { status: 500 });
  }
}
