import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database.types';
import { callSupabaseServerRpc, getAdminRpcSecret } from '@/lib/server/admin-auth';
import { isAuthorizedAdmin } from '@/lib/services/admin';

const USER_STORAGE_BUCKETS = [
  'avatars',
  'hand-inspo-photos',
  'try-on-captures',
  'user-hands',
] as const;

type UserStorageBucket = (typeof USER_STORAGE_BUCKETS)[number];
type AllStorageBucket = UserStorageBucket | 'designs';

const STORAGE_OBJECT_PREFIXES = [
  '/storage/v1/object/public/',
  '/storage/v1/object/authenticated/',
  '/storage/v1/object/sign/',
] as const;

export interface DeleteUserOutcome {
  userId: string;
  email: string | null;
  status: 'deleted' | 'not_found' | 'protected' | 'error';
  httpStatus: number;
  error?: string;
  removedStorageCount?: number;
}

/**
 * Extracts `{ bucket, path }` from a Supabase Storage URL when the bucket matches `allowedBuckets`.
 */
export function extractStorageObjectRef(
  rawUrl: string | null | undefined,
  allowedBuckets: readonly AllStorageBucket[]
): { bucket: AllStorageBucket; path: string } | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let pathname = trimmed;
  try {
    pathname = new URL(trimmed).pathname;
  } catch {
    pathname = trimmed.split('?')[0]?.split('#')[0] || '';
  }

  for (const prefix of STORAGE_OBJECT_PREFIXES) {
    const idx = pathname.indexOf(prefix);
    if (idx === -1) continue;

    const remainder = pathname.slice(idx + prefix.length).replace(/^\/+/, '');
    const slashIdx = remainder.indexOf('/');
    if (slashIdx <= 0) return null;

    const bucket = remainder.slice(0, slashIdx) as AllStorageBucket;
    if (!allowedBuckets.includes(bucket)) return null;

    const rawPath = remainder.slice(slashIdx + 1);
    if (!rawPath) return null;

    try {
      return { bucket, path: decodeURIComponent(rawPath) };
    } catch {
      return { bucket, path: rawPath };
    }
  }

  return null;
}

/**
 * Recursively lists all object paths inside a bucket folder prefix (`${userId}`).
 */
async function listBucketFolderPaths(
  supabase: SupabaseClient<Database>,
  bucket: UserStorageBucket,
  folderPrefix: string,
  depth = 0
): Promise<string[]> {
  if (depth > 5) return [];

  const paths: string[] = [];
  let offset = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase.storage.from(bucket).list(folderPrefix, {
      limit: pageSize,
      offset,
    });

    if (error || !data || data.length === 0) break;

    for (const item of data) {
      if (!item.name || item.name === '.emptyFolderPlaceholder') continue;
      const fullPath = folderPrefix ? `${folderPrefix}/${item.name}` : item.name;

      // Supabase Storage returns virtual subdirectories with id === null and metadata === null.
      if (item.id === null && item.metadata === null) {
        const nested = await listBucketFolderPaths(supabase, bucket, fullPath, depth + 1);
        paths.push(...nested);
      } else {
        paths.push(fullPath);
      }
    }

    if (data.length < pageSize) break;
    offset += data.length;
  }

  return paths;
}

/**
 * Removes Storage objects from a bucket in chunks of 100 to respect API payload limits.
 */
async function removeBucketPaths(
  supabase: SupabaseClient<Database>,
  bucket: AllStorageBucket,
  paths: Iterable<string>
): Promise<number> {
  const uniquePaths = Array.from(new Set(paths)).filter(Boolean);
  let removedCount = 0;

  for (let i = 0; i < uniquePaths.length; i += 100) {
    const chunk = uniquePaths.slice(i, i + 100);
    const { error } = await supabase.storage.from(bucket).remove(chunk);
    if (!error) {
      removedCount += chunk.length;
    }
  }

  return removedCount;
}

function isAuthUserNotFoundError(err: { status?: number; message?: string; code?: string } | null | undefined): boolean {
  if (!err) return false;
  if (err.status === 404 || err.code === 'user_not_found') return true;
  return /not\s*found/i.test(err.message || '');
}

/**
 * Deletes a user completely across Supabase Auth (`auth.users`), public/private DB tables, and Storage buckets.
 * Preserves any curated Explore designs and blocks deleting allowlisted admin accounts.
 */
export async function deleteCompleteUser(
  supabase: SupabaseClient<Database>,
  params: {
    userId: string;
    actorEmail?: string | null;
  }
): Promise<DeleteUserOutcome> {
  const { userId, actorEmail } = params;

  const [{ data: authResult, error: authLookupErr }, { data: profileRow, error: profileErr }] =
    await Promise.all([
      supabase.auth.admin.getUserById(userId),
      supabase
        .from('profiles')
        .select('id, email, avatar_url, custom_hand_url')
        .eq('id', userId)
        .maybeSingle(),
    ]);

  if (profileErr) {
    return {
      userId,
      email: null,
      status: 'error',
      httpStatus: 503,
      error: 'Failed to inspect user profile before deletion',
    };
  }

  const authUser = authResult?.user ?? null;
  if (authLookupErr && !isAuthUserNotFoundError(authLookupErr)) {
    return {
      userId,
      email: profileRow?.email ?? null,
      status: 'error',
      httpStatus: 503,
      error: authLookupErr.message || 'Failed to inspect Supabase Auth user',
    };
  }

  if (!authUser && !profileRow) {
    return {
      userId,
      email: null,
      status: 'not_found',
      httpStatus: 404,
      error: 'User not found',
    };
  }

  const emailCandidates = [authUser?.email, profileRow?.email]
    .map((val) => (typeof val === 'string' ? val.trim().toLowerCase() : ''))
    .filter(Boolean);
  const primaryEmail = emailCandidates[0] || null;
  const normalizedActor = typeof actorEmail === 'string' ? actorEmail.trim().toLowerCase() : '';

  if (
    emailCandidates.some((candidate) => isAuthorizedAdmin(candidate)) ||
    (normalizedActor && emailCandidates.includes(normalizedActor))
  ) {
    return {
      userId,
      email: primaryEmail,
      status: 'protected',
      httpStatus: 403,
      error: 'Protected administrator account cannot be deleted',
    };
  }

  // Collect pre-delete records because nail_polls uses ON DELETE SET NULL on user_id
  // and designs URLs need post-delete reference checks before file removal.
  const [
    { data: tryOnRows },
    { data: setRows },
    { data: pollRows },
    ...scannedBucketPaths
  ] = await Promise.all([
    supabase.from('try_on_history').select('image_url').eq('user_id', userId),
    supabase.from('nail_sets').select('id, photo_url, is_curated').eq('user_id', userId),
    supabase.from('nail_polls').select('id, image_a_url, image_b_url').eq('user_id', userId),
    ...USER_STORAGE_BUCKETS.map((bucket) => listBucketFolderPaths(supabase, bucket, userId)),
  ]);

  const bucketTargets = new Map<UserStorageBucket, Set<string>>();
  USER_STORAGE_BUCKETS.forEach((bucket, idx) => {
    bucketTargets.set(bucket, new Set(scannedBucketPaths[idx] || []));
  });

  const nonCuratedDesignUrls = new Set<string>();
  const urlCandidates: (string | null | undefined)[] = [
    profileRow?.avatar_url,
    profileRow?.custom_hand_url,
    ...(tryOnRows || []).map((row) => row.image_url),
    ...(pollRows || []).flatMap((row) => [row.image_a_url, row.image_b_url]),
  ];

  for (const row of setRows || []) {
    if (!row.is_curated && row.photo_url) {
      urlCandidates.push(row.photo_url);
      if (extractStorageObjectRef(row.photo_url, ['designs'])) {
        nonCuratedDesignUrls.add(row.photo_url.trim());
      }
    }
  }

  for (const rawUrl of urlCandidates) {
    const ref = extractStorageObjectRef(rawUrl, USER_STORAGE_BUCKETS);
    // Restrict URL-based bucket cleanup to this user's directory so guest/shared assets are never touched.
    if (ref && ref.bucket !== 'designs' && ref.path.startsWith(`${userId}/`)) {
      bucketTargets.get(ref.bucket)?.add(ref.path);
    }
  }

  // Ensure curated Explore sets can never cascade-delete even if their user_id happened to match.
  const curatedIds = (setRows || []).filter((row) => row.is_curated).map((row) => row.id);
  if (curatedIds.length > 0) {
    const { error: detachErr } = await supabase
      .from('nail_sets')
      .update({ user_id: null })
      .in('id', curatedIds);

    if (detachErr) {
      return {
        userId,
        email: primaryEmail,
        status: 'error',
        httpStatus: 503,
        error: 'Failed to preserve curated designs before deleting user',
      };
    }
  }

  // Delete from Supabase Auth first (hard delete) so Postgres cascades core tables atomically.
  // If Auth deletion fails, nothing destructive has happened yet.
  if (authUser) {
    const { error: authDeleteErr } = await supabase.auth.admin.deleteUser(userId, false);
    if (authDeleteErr && !isAuthUserNotFoundError(authDeleteErr)) {
      return {
        userId,
        email: primaryEmail,
        status: 'error',
        httpStatus: 503,
        error: authDeleteErr.message || 'Failed to delete user from Supabase Auth',
      };
    }
  }

  // Explicit DB sweep for tables using ON DELETE SET NULL (nail_polls) and any orphan rows.
  const pollIds = (pollRows || []).map((row) => row.id).filter(Boolean);
  await Promise.all([
    pollIds.length > 0
      ? supabase.from('nail_polls').delete().in('id', pollIds)
      : supabase.from('nail_polls').delete().eq('user_id', userId),
    supabase.from('user_favorites').delete().eq('user_id', userId),
    supabase.from('try_on_history').delete().eq('user_id', userId),
    supabase.from('ai_creations').delete().eq('user_id', userId),
    supabase.from('nail_sets').delete().eq('user_id', userId).eq('is_curated', false),
    supabase.from('profiles').delete().eq('id', userId),
  ]);

  // Best-effort cleanup of optional private-schema audit rows if the RPC migration is deployed.
  const adminSecret = getAdminRpcSecret();
  if (adminSecret) {
    await callSupabaseServerRpc('admin_purge_user_private_data', {
      p_user_id: userId,
      p_email: primaryEmail || '',
      p_admin_secret: adminSecret,
    }).catch(() => null);
  }

  let removedStorageCount = 0;
  for (const [bucket, pathSet] of bucketTargets.entries()) {
    if (pathSet.size > 0) {
      removedStorageCount += await removeBucketPaths(supabase, bucket, pathSet);
    }
  }

  // Delete unreferenced `designs/` photos only if no remaining set uses them.
  if (nonCuratedDesignUrls.size > 0) {
    const candidateUrls = Array.from(nonCuratedDesignUrls);
    const { data: stillUsed } = await supabase
      .from('nail_sets')
      .select('photo_url')
      .in('photo_url', candidateUrls);

    const activeSet = new Set((stillUsed || []).map((row) => row.photo_url));
    const orphanedDesignPaths = candidateUrls
      .filter((url) => !activeSet.has(url))
      .map((url) => extractStorageObjectRef(url, ['designs'])?.path)
      .filter((path): path is string => Boolean(path));

    if (orphanedDesignPaths.length > 0) {
      removedStorageCount += await removeBucketPaths(supabase, 'designs', orphanedDesignPaths);
    }
  }

  return {
    userId,
    email: primaryEmail,
    status: 'deleted',
    httpStatus: 200,
    removedStorageCount,
  };
}
