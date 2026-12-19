import { NextRequest, NextResponse } from 'next/server';
import {
  callSupabaseServerRpc,
  getAdminRpcSecret,
  getSupabaseServiceClient,
  verifyAdminRequest,
} from '@/lib/server/admin-auth';
import { deleteCompleteUser } from '@/lib/server/admin-user-delete';
import { isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import { readBoundedJson } from '@/lib/server/read-json';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');
    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    // 1. Specific user drilldown
    if (userId) {
      if (!UUID_REGEX.test(userId)) {
        return NextResponse.json({ error: 'Invalid userId format' }, { status: 400 });
      }

      const rpcRes = await callSupabaseServerRpc('admin_get_user_detail', {
        p_user_id: userId,
        p_admin_secret: adminSecret,
      });

      if (!rpcRes.ok) {
        return NextResponse.json({ error: 'Failed to load user details' }, { status: 503 });
      }

      const rpcData = await rpcRes.json();
      if (!rpcData?.success || !rpcData?.user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }
      return NextResponse.json(
        { success: true, user: rpcData.user },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    // 2. Bounded users list
    const rawLimit = Number(searchParams.get('limit') ?? 250);
    const rawOffset = Number(searchParams.get('offset') ?? 0);
    const limit = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), 1000) : 250;
    const offset = Number.isInteger(rawOffset) ? Math.max(rawOffset, 0) : 0;

    const listRpcRes = await callSupabaseServerRpc('admin_list_profiles_paged', {
      p_admin_secret: adminSecret,
      p_limit: limit,
      p_offset: offset,
    });

    if (!listRpcRes.ok) {
      return NextResponse.json({ error: 'Failed to fetch user profiles' }, { status: 503 });
    }

    const users = await listRpcRes.json();
    return NextResponse.json(
      { success: true, users: Array.isArray(users) ? users : [] },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return NextResponse.json(
      { error: 'Failed to process user request' },
      { status: 500 }
    );
  }
}

// Update user profile properties (e.g., plan, credits)
export async function PATCH(req: NextRequest) {
  if (!isAllowedBrowserOrigin(req, true)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  try {
    const auth = await verifyAdminRequest(req);
    if (!auth.authorized) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await readBoundedJson(req, 8192).catch(() => null) as {
      userId?: unknown;
      isPro?: unknown;
      credits?: unknown;
      preferredShape?: unknown;
      preferredLength?: unknown;
    } | null;

    const userId = typeof body?.userId === 'string' ? body.userId : '';
    const isPro = body?.isPro;
    const credits = body?.credits;
    const preferredShape = typeof body?.preferredShape === 'string' ? body.preferredShape.slice(0, 48) : null;
    const preferredLength = typeof body?.preferredLength === 'string' ? body.preferredLength.slice(0, 48) : null;

    if (!userId || !UUID_REGEX.test(userId)) {
      return NextResponse.json({ error: 'Valid userId is required' }, { status: 400 });
    }

    if (credits !== undefined && (typeof credits !== 'number' || !Number.isInteger(credits) || credits < 0 || credits > 2_147_483_647)) {
      return NextResponse.json({ error: 'Credits must be a nonnegative whole number.' }, { status: 400 });
    }

    const adminSecret = getAdminRpcSecret();
    if (!adminSecret) {
      return NextResponse.json({ error: 'Admin database is not configured' }, { status: 503 });
    }

    const res = await callSupabaseServerRpc('admin_update_profile', {
      target_user_id: userId,
      new_is_pro: isPro !== undefined ? Boolean(isPro) : null,
      new_credits: credits ?? null,
      new_shape: preferredShape || null,
      new_length: preferredLength || null,
      p_admin_secret: adminSecret,
    });

    if (!res.ok) {
      return NextResponse.json({ error: 'Failed to update user profile' }, { status: 503 });
    }

    const data = await res.json();
    if (!data?.success) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, user: data.user || data });
  } catch {
    return NextResponse.json(
      { error: 'Failed to update user profile' },
      { status: 500 }
    );
  }
}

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
    const queryUserId = searchParams.get('userId')?.trim() || '';
    const body = queryUserId
      ? null
      : ((await readBoundedJson(req, 16 * 1024).catch(() => null)) as {
          userId?: unknown;
          userIds?: unknown;
        } | null);

    const rawIds: string[] = [];
    if (queryUserId) {
      rawIds.push(queryUserId);
    } else if (typeof body?.userId === 'string' && body.userId.trim()) {
      rawIds.push(body.userId.trim());
    } else if (Array.isArray(body?.userIds)) {
      for (const item of body.userIds) {
        if (typeof item === 'string' && item.trim()) {
          rawIds.push(item.trim());
        }
      }
    }

    const uniqueIds = Array.from(new Set(rawIds)).slice(0, 50);
    if (uniqueIds.length === 0 || uniqueIds.some((id) => !UUID_REGEX.test(id))) {
      return NextResponse.json(
        { error: 'At least one valid user UUID is required' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Supabase service role is not configured on the server' },
        { status: 503 }
      );
    }

    const outcomes = [];
    for (const userId of uniqueIds) {
      const outcome = await deleteCompleteUser(supabase, {
        userId,
        actorEmail: auth.email,
      });
      outcomes.push(outcome);
    }

    if (uniqueIds.length === 1) {
      const single = outcomes[0];
      if (single.status !== 'deleted') {
        return NextResponse.json(
          { error: single.error || 'Failed to delete user', status: single.status },
          { status: single.httpStatus }
        );
      }
      return NextResponse.json({
        success: true,
        deletedIds: [single.userId],
        deletedCount: 1,
        removedStorageCount: single.removedStorageCount ?? 0,
      });
    }

    const deletedIds = outcomes.filter((o) => o.status === 'deleted').map((o) => o.userId);
    const failed = outcomes.filter((o) => o.status !== 'deleted');
    const removedStorageCount = outcomes.reduce((acc, o) => acc + (o.removedStorageCount ?? 0), 0);

    if (deletedIds.length === 0) {
      return NextResponse.json(
        {
          error: failed[0]?.error || 'No users could be deleted',
          failed,
        },
        { status: failed[0]?.httpStatus || 503 }
      );
    }

    return NextResponse.json({
      success: true,
      deletedIds,
      deletedCount: deletedIds.length,
      removedStorageCount,
      failed,
    });
  } catch {
    return NextResponse.json(
      { error: 'Failed to delete user account' },
      { status: 500 }
    );
  }
}
