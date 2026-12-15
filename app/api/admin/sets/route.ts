import { NextRequest, NextResponse } from 'next/server';
import {
  callSupabaseServerRpc,
  extractDesignsBucketPath,
  getAdminRpcSecret,
  getSupabaseServiceClient,
  verifyAdminRequest,
} from '@/lib/server/admin-auth';
import { isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';
import { createPassportCode } from '@/utils/passport-code';
import type { Finger, NailFinish, NailShape } from '@/types/nail';
import type { Database, Json } from '@/types/database.types';

const FINGERS: Finger[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const VALID_SHAPES = new Set<NailShape>(['almond', 'coffin', 'oval', 'square', 'stiletto']);
const VALID_FINISHES = new Set<NailFinish>(['glossy', 'matte', 'chrome', 'glitter']);

function sanitizeShape(val: unknown): NailShape {
  return typeof val === 'string' && VALID_SHAPES.has(val as NailShape)
    ? (val as NailShape)
    : 'almond';
}

function sanitizeFinish(val: unknown): NailFinish {
  return typeof val === 'string' && VALID_FINISHES.has(val as NailFinish)
    ? (val as NailFinish)
    : 'glossy';
}

function isValidPhotoUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildDefaultNails(title: string, shape: NailShape, finish: NailFinish): Record<string, unknown> {
  const nails: Record<string, unknown> = {};
  for (const finger of FINGERS) {
    nails[finger] = {
      finger,
      title,
      baseColor: '#F4EAE6',
      accentColor: '#FFFFFF',
      pattern: finish === 'chrome' ? 'chrome' : finish === 'glitter' ? 'glitter' : 'solid',
      shape,
      length: shape === 'oval' || shape === 'square' ? 'short' : 'medium',
      finish,
      clientNote: `${title} editorial finish on ${shape} nails`,
      status: 'detected',
    };
  }
  return nails;
}

function mergeNailsShapeFinish(
  existingNails: unknown,
  title: string,
  shape?: NailShape,
  finish?: NailFinish
): Record<string, unknown> {
  if (
    !existingNails ||
    typeof existingNails !== 'object' ||
    Array.isArray(existingNails) ||
    Object.keys(existingNails).length === 0
  ) {
    return buildDefaultNails(title, shape || 'almond', finish || 'glossy');
  }

  const next: Record<string, unknown> = { ...(existingNails as Record<string, unknown>) };
  for (const finger of FINGERS) {
    const current = next[finger];
    if (current && typeof current === 'object' && !Array.isArray(current)) {
      next[finger] = {
        ...(current as Record<string, unknown>),
        ...(shape ? { shape } : {}),
        ...(finish ? { finish } : {}),
      };
    }
  }
  return next;
}

async function cleanupOrphanedDesigns(
  supabase: NonNullable<ReturnType<typeof getSupabaseServiceClient>>,
  candidateUrls: (string | null | undefined)[]
) {
  const uniqueUrls = Array.from(
    new Set(
      candidateUrls
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter((u) => extractDesignsBucketPath(u) !== null)
    )
  );
  if (uniqueUrls.length === 0) return;

  const { data: stillReferenced } = await supabase
    .from('nail_sets')
    .select('photo_url')
    .in('photo_url', uniqueUrls);

  const activeSet = new Set((stillReferenced || []).map((row) => row.photo_url));
  const pathsToDelete = uniqueUrls
    .filter((url) => !activeSet.has(url))
    .map((url) => extractDesignsBucketPath(url))
    .filter((path): path is string => Boolean(path));

  if (pathsToDelete.length > 0) {
    await supabase.storage.from('designs').remove(pathsToDelete).catch(() => {});
  }
}

// List all manicure sets with optional search & category/scope filter
export async function GET(req: NextRequest) {
  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category')?.trim() || '';
    const search = searchParams.get('search')?.trim().slice(0, 120) || '';

    const supabase = getSupabaseServiceClient();
    if (supabase) {
      let query = supabase
        .from('nail_sets')
        .select(
          'id,user_id,passport_code,title,category,subtitle,photo_url,likes_count,is_curated,is_public,nails,created_at,updated_at'
        )
        .order('is_curated', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1000);

      if (category === 'curated') {
        query = query.eq('is_curated', true);
      } else if (category === 'user') {
        query = query.eq('is_curated', false);
      } else if (category && category !== 'all') {
        query = query.eq('category', category);
      }

      if (search) {
        const escaped = search.replace(/[%_,]/g, ' ').trim();
        if (escaped) {
          query = query.or(
            `title.ilike.%${escaped}%,passport_code.ilike.%${escaped}%,category.ilike.%${escaped}%`
          );
        }
      }

      const { data, error } = await query;
      if (error) {
        return NextResponse.json({ error: 'Failed to fetch nail sets' }, { status: 503 });
      }

      return NextResponse.json(
        { success: true, sets: data || [] },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    const rpcRes = await callSupabaseServerRpc('admin_list_sets', {
      p_category: category || null,
      p_search: search || null,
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

    const body = (await readBoundedJson(req, 64 * 1024).catch(() => null)) as {
      id?: unknown;
      title?: unknown;
      category?: unknown;
      photoUrl?: unknown;
      passportCode?: unknown;
      isCurated?: unknown;
      likesCount?: unknown;
      shape?: unknown;
      finish?: unknown;
      nails?: unknown;
    } | null;

    const id = typeof body?.id === 'string' && body.id.trim() ? body.id.trim().slice(0, 80) : null;
    const title = typeof body?.title === 'string' ? body.title.trim().slice(0, 120) : '';
    const category =
      typeof body?.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 60)
        : 'glazed';
    const photoUrl = typeof body?.photoUrl === 'string' ? body.photoUrl.trim().slice(0, 2048) : '';
    const rawPassportCode =
      typeof body?.passportCode === 'string' && body.passportCode.trim()
        ? body.passportCode.trim().toUpperCase().slice(0, 32)
        : '';
    const isCurated = body?.isCurated !== undefined ? Boolean(body.isCurated) : true;
    const likesCount =
      typeof body?.likesCount === 'number' && Number.isInteger(body.likesCount) && body.likesCount >= 0
        ? body.likesCount
        : 150;
    const hasCustomShape = body?.shape !== undefined;
    const hasCustomFinish = body?.finish !== undefined;
    const shape = sanitizeShape(body?.shape);
    const finish = sanitizeFinish(body?.finish);
    const providedNails =
      body?.nails &&
      typeof body.nails === 'object' &&
      !Array.isArray(body.nails) &&
      Object.keys(body.nails).length > 0
        ? (body.nails as Record<string, unknown>)
        : null;

    if (!title || !isValidPhotoUrl(photoUrl)) {
      return NextResponse.json(
        { error: 'Valid title and image URL are required' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();
    if (supabase) {
      if (id) {
        const { data: existing, error: fetchError } = await supabase
          .from('nail_sets')
          .select('id,passport_code,nails')
          .eq('id', id)
          .maybeSingle();

        if (fetchError || !existing) {
          return NextResponse.json({ error: 'Nail set not found' }, { status: 404 });
        }

        const nextNails =
          providedNails ||
          (hasCustomShape || hasCustomFinish
            ? mergeNailsShapeFinish(
                existing.nails,
                title,
                hasCustomShape ? shape : undefined,
                hasCustomFinish ? finish : undefined
              )
            : (existing.nails as Record<string, unknown>));

        const updatePayload: Database['public']['Tables']['nail_sets']['Update'] = {
          title,
          subtitle: title,
          category,
          photo_url: photoUrl,
          passport_code: rawPassportCode || existing.passport_code,
          is_curated: isCurated,
          likes_count: likesCount,
          nails: nextNails as Json,
          updated_at: new Date().toISOString(),
        };

        const { data: updated, error: updateError } = await supabase
          .from('nail_sets')
          .update(updatePayload)
          .eq('id', id)
          .select('*')
          .single();

        if (updateError) {
          return NextResponse.json({ error: 'Failed to update nail set' }, { status: 503 });
        }
        return NextResponse.json({ success: true, set: updated });
      }

      const nextNails = providedNails || buildDefaultNails(title, shape, finish);
      const insertPayload: Database['public']['Tables']['nail_sets']['Insert'] = {
        title,
        subtitle: title,
        category,
        photo_url: photoUrl,
        passport_code: rawPassportCode || createPassportCode(),
        is_curated: isCurated,
        is_public: true,
        likes_count: likesCount,
        chair_minutes: 60,
        nails: nextNails as Json,
      };

      const { data: inserted, error: insertError } = await supabase
        .from('nail_sets')
        .insert(insertPayload)
        .select('*')
        .single();

      if (insertError) {
        return NextResponse.json({ error: 'Failed to create nail set' }, { status: 503 });
      }
      return NextResponse.json({ success: true, set: inserted });
    }

    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    const nailsPayload = providedNails || (id ? {} : buildDefaultNails(title, shape, finish));
    const rpcRes = await callSupabaseServerRpc('admin_upsert_set', {
      p_id: id,
      p_title: title,
      p_category: category,
      p_photo_url: photoUrl,
      p_passport_code: rawPassportCode || createPassportCode(),
      p_is_curated: isCurated,
      p_likes_count: likesCount,
      p_nails: nailsPayload,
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

// Partial update (toggle curated visibility, quick category/title updates)
export async function PATCH(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = getSupabaseServiceClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Service database key is not configured' }, { status: 503 });
    }

    const body = (await readBoundedJson(req, 32 * 1024).catch(() => null)) as {
      id?: unknown;
      title?: unknown;
      category?: unknown;
      photoUrl?: unknown;
      passportCode?: unknown;
      isCurated?: unknown;
      isPublic?: unknown;
      likesCount?: unknown;
    } | null;

    const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 80) : '';
    if (!id) {
      return NextResponse.json({ error: 'Valid set id is required' }, { status: 400 });
    }

    const patch: Database['public']['Tables']['nail_sets']['Update'] = {
      updated_at: new Date().toISOString(),
    };

    if (typeof body?.title === 'string' && body.title.trim()) {
      const cleanTitle = body.title.trim().slice(0, 120);
      patch.title = cleanTitle;
      patch.subtitle = cleanTitle;
    }
    if (typeof body?.category === 'string' && body.category.trim()) {
      patch.category = body.category.trim().slice(0, 60);
    }
    if (typeof body?.photoUrl === 'string' && isValidPhotoUrl(body.photoUrl.trim())) {
      patch.photo_url = body.photoUrl.trim().slice(0, 2048);
    }
    if (typeof body?.passportCode === 'string' && body.passportCode.trim()) {
      patch.passport_code = body.passportCode.trim().toUpperCase().slice(0, 32);
    }
    if (body?.isCurated !== undefined) {
      patch.is_curated = Boolean(body.isCurated);
    }
    if (body?.isPublic !== undefined) {
      patch.is_public = Boolean(body.isPublic);
    }
    if (typeof body?.likesCount === 'number' && Number.isInteger(body.likesCount) && body.likesCount >= 0) {
      patch.likes_count = body.likesCount;
    }

    const { data, error } = await supabase
      .from('nail_sets')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json({ error: 'Failed to update manicure set' }, { status: 503 });
    }

    return NextResponse.json({ success: true, set: data });
  } catch {
    return NextResponse.json({ error: 'Failed to update manicure set' }, { status: 500 });
  }
}

// Delete single (?id=...) or multiple ({ ids: [...] }) sets and clean orphaned designs storage files
export async function DELETE(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const singleId = searchParams.get('id')?.trim();
    const body = singleId
      ? null
      : ((await readBoundedJson(req, 32 * 1024).catch(() => null)) as { ids?: unknown } | null);

    const ids: string[] = singleId
      ? [singleId]
      : Array.isArray(body?.ids)
        ? body.ids
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim().slice(0, 80))
            .slice(0, 250)
        : [];

    if (ids.length === 0 || ids.some((item) => item.length > 80)) {
      return NextResponse.json({ error: 'At least one valid id is required' }, { status: 400 });
    }

    const supabase = getSupabaseServiceClient();
    if (supabase) {
      const { data: deletedRows, error } = await supabase
        .from('nail_sets')
        .delete()
        .in('id', ids)
        .select('id,photo_url');

      if (error) {
        return NextResponse.json({ error: 'Failed to delete sets' }, { status: 503 });
      }

      await cleanupOrphanedDesigns(
        supabase,
        (deletedRows || []).map((row) => row.photo_url)
      );

      return NextResponse.json({
        success: true,
        deletedCount: deletedRows?.length || 0,
        message: 'Deleted successfully',
      });
    }

    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    for (const id of ids) {
      const rpcRes = await callSupabaseServerRpc('admin_delete_set', {
        p_id: id,
        p_admin_secret: adminSecret,
      });
      if (!rpcRes.ok) {
        return NextResponse.json({ error: 'Failed to delete set' }, { status: 503 });
      }
    }

    return NextResponse.json({
      success: true,
      deletedCount: ids.length,
      message: 'Set deleted successfully',
    });
  } catch {
    return NextResponse.json({ error: 'Failed to delete set' }, { status: 500 });
  }
}
