import crypto from 'crypto';
import { readFile } from 'node:fs/promises';
import path from 'path';
import sharp from 'sharp';
import { safeFetchRemoteImageBase64 } from '@/lib/server/api-guard';

interface CachedImageAsset {
  base64: string;
  mimeType: string;
  expiresAt: number;
}

const MAX_ASSET_CACHE = 64;
const MAX_CACHE_IMAGE_CHARS = 400 * 1024;
const REMOTE_CACHE_TTL_MS = 30 * 60 * 1000;

const publicAssetCache = new Map<string, CachedImageAsset>();
const remoteAssetCache = new Map<string, CachedImageAsset>();
const modelKeyCooldowns = new Map<string, { until: number; status: number }>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let preferredKeyIndex = 0;

function trimMapCache<K, V>(map: Map<K, V>, maxEntries: number) {
  if (map.size <= maxEntries) return;
  const oldestKey = map.keys().next().value;
  if (oldestKey !== undefined) map.delete(oldestKey);
}

/**
 * Resolves a static asset under /public into base64, cached in server memory for 0ms repeat reads.
 */
export async function resolveCachedPublicImageBase64(
  relUrl: string
): Promise<{ base64: string; mimeType: string } | null> {
  const cleanRel = relUrl.replace(/^\/+/, '');
  const hit = publicAssetCache.get(cleanRel);
  if (hit) {
    return { base64: hit.base64, mimeType: hit.mimeType };
  }

  try {
    const publicRoot = path.resolve(process.cwd(), 'public');
    const resolved = path.resolve(publicRoot, cleanRel);
    if (!resolved.startsWith(publicRoot + path.sep)) return null;
    const buf = await readFile(resolved);
    const mimeType = resolved.endsWith('.png')
      ? 'image/png'
      : resolved.endsWith('.webp')
      ? 'image/webp'
      : 'image/jpeg';
    const entry: CachedImageAsset = {
      base64: buf.toString('base64'),
      mimeType,
      expiresAt: Number.MAX_SAFE_INTEGER,
    };
    if (entry.base64.length <= MAX_CACHE_IMAGE_CHARS) {
      publicAssetCache.set(cleanRel, entry);
      trimMapCache(publicAssetCache, MAX_ASSET_CACHE);
    }
    return { base64: entry.base64, mimeType: entry.mimeType };
  } catch {
    return null;
  }
}

/**
 * SSRF-safe remote image fetch backed by a bounded in-memory LRU cache (30m TTL).
 */
export async function safeCachedFetchRemoteImageBase64(
  rawUrl: string
): Promise<{ base64: string; mimeType: string } | null> {
  const now = Date.now();
  const cached = remoteAssetCache.get(rawUrl);
  if (cached && cached.expiresAt > now) {
    remoteAssetCache.delete(rawUrl);
    remoteAssetCache.set(rawUrl, cached);
    return { base64: cached.base64, mimeType: cached.mimeType };
  }
  if (cached) {
    remoteAssetCache.delete(rawUrl);
  }

  return coalesceInFlight(`remote-image:${rawUrl}`, async () => {
    const fetched = await safeFetchRemoteImageBase64(rawUrl);
    if (!fetched) return null;

    if (fetched.base64.length <= MAX_CACHE_IMAGE_CHARS) {
      remoteAssetCache.set(rawUrl, {
        ...fetched,
        expiresAt: Date.now() + REMOTE_CACHE_TTL_MS,
      });
      trimMapCache(remoteAssetCache, MAX_ASSET_CACHE);
    }
    return fetched;
  });
}

/**
 * Deduplicates identical concurrent server requests so rapid double-taps share a single upstream call.
 */
export async function coalesceInFlight<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }
  const promise = fn().finally(() => {
    inFlightRequests.delete(key);
  });
  inFlightRequests.set(key, promise);
  return promise;
}

export function hashRequestSignature(parts: string[]): string {
  const h = crypto.createHash('sha256');
  for (const part of parts) {
    h.update(`${Buffer.byteLength(part)}:`);
    h.update(part);
  }
  return h.digest('hex').slice(0, 32);
}

/**
 * Compresses generated AI PNG/large images into crisp mozjpeg (~100-170KB vs ~2-4MB raw PNG)
 * to dramatically speed up mobile downloads while preserving nail bed & skin micro-detail.
 */
export async function optimizeGeneratedImageOutput(
  base64Data: string,
  mimeType: string
): Promise<string> {
  const fallback = `data:${mimeType || 'image/png'};base64,${base64Data}`;
  try {
    const inputBuf = Buffer.from(base64Data, 'base64');
    // Skip re-encoding if already small JPEG/WebP (< 240KB)
    if (
      inputBuf.byteLength < 240 * 1024 &&
      (mimeType === 'image/jpeg' || mimeType === 'image/webp')
    ) {
      return fallback;
    }

    const compressed = await sharp(inputBuf, { failOn: 'none', limitInputPixels: 36_000_000 })
      .rotate()
      .resize({
        width: 1280,
        height: 1280,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({
        quality: 90,
        mozjpeg: true,
        chromaSubsampling: '4:4:4',
      })
      .toBuffer();

    return `data:image/jpeg;base64,${compressed.toString('base64')}`;
  } catch {
    return fallback;
  }
}

interface VertexPart {
  thought?: boolean;
  text?: string;
  inlineData?: { mimeType?: string; data?: string };
}

interface VertexResponse {
  promptFeedback?: { blockReason?: string };
  candidates?: {
    finishReason?: string;
    content?: { parts?: VertexPart[] };
  }[];
}

export function getVertexImage(json?: VertexResponse) {
  return json?.candidates?.[0]?.content?.parts?.find(
    (part) => !part.thought && part.inlineData?.mimeType?.startsWith('image/') && part.inlineData?.data
  )?.inlineData;
}

export function getVertexText(json?: VertexResponse): string {
  return json?.candidates?.[0]?.content?.parts
    ?.filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text)
    .join('') || '';
}

export interface VertexFailoverResult {
  ok: boolean;
  status: number;
  model: string;
  json?: VertexResponse;
  error: string;
  publicError: string;
  isRateLimited: boolean;
  retryAfterSec?: number;
  attempts?: { model: string; credentialSlot: number; status: number }[];
}

function readRetryAfterMs(value: string | null): number {
  if (!value) return 5000;
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.max(1000, ms) : 5000;
}

const contentBlockedReasons = new Set([
  'SAFETY', 'IMAGE_SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'IMAGE_PROHIBITED_CONTENT',
  'SPII', 'RECITATION', 'IMAGE_RECITATION',
]);

/** Tries the preferred model first across credentials within one overall deadline. */
export async function executeVertexWithFailover({
  candidateKeys,
  candidateModels,
  body,
  bodyForModel,
  acceptResult,
  timeoutMs = 18000,
  totalTimeoutMs = timeoutMs,
  fallbackReserveMs = 0,
}: {
  candidateKeys: string[];
  candidateModels: string[];
  body?: Record<string, unknown>;
  bodyForModel?: (model: string) => Record<string, unknown>;
  acceptResult?: (json: VertexResponse) => boolean;
  timeoutMs?: number;
  totalTimeoutMs?: number;
  fallbackReserveMs?: number;
}): Promise<VertexFailoverResult> {
  const firstModel = candidateModels[0] || '';
  const attempts: NonNullable<VertexFailoverResult['attempts']> = [];
  const fail = (status: number, error: string, model = firstModel): VertexFailoverResult => ({
    ok: false,
    status,
    model,
    error,
    publicError: status === 429
      ? 'Finglora is busy right now. Please wait a few seconds and try again.'
      : status === 422
        ? 'We couldn’t use this photo. Try a different image with the nails clearly visible.'
        : 'We couldn’t finish your request. Please try again.',
    isRateLimited: status === 429,
    attempts,
  });

  if (candidateKeys.length === 0 || candidateModels.length === 0) {
    return fail(500, 'Vertex AI credentials or models not configured');
  }

  const deadline = Date.now() + totalTimeoutMs;
  const credentials = candidateKeys.map((key) => ({
    key,
    cacheKey: crypto.createHash('sha256').update(key).digest('hex'),
  }));
  const keyOrder = credentials.map((_, offset) => (preferredKeyIndex + offset) % credentials.length);
  const candidate = (model: string, keyIdx: number) => ({
    model,
    keyIdx,
    cooldownKey: `${credentials[keyIdx].cacheKey}:${model}`,
  });
  const candidates = fallbackReserveMs > 0
    ? keyOrder.flatMap((keyIdx) => candidateModels.map((model) => candidate(model, keyIdx)))
    : candidateModels.flatMap((model) => keyOrder.map((keyIdx) => candidate(model, keyIdx)));
  let lastFailure = fail(503, 'No available Vertex model');
  let earliestRetry = Number.POSITIVE_INFINITY;

  for (const [index, candidate] of candidates.entries()) {
    const { model, keyIdx, cooldownKey } = candidate;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;

    const credential = credentials[keyIdx];
    const cooldown = modelKeyCooldowns.get(cooldownKey);
    if (cooldown && cooldown.until > Date.now()) {
      if (cooldown.status === 429) earliestRetry = Math.min(earliestRetry, cooldown.until);
      continue;
    }

    const hasFallback = fallbackReserveMs > 0 && candidates.slice(index + 1).some(({ cooldownKey }) =>
      (modelKeyCooldowns.get(cooldownKey)?.until ?? 0) <= Date.now()
    );
    const attemptTimeout = hasFallback && remaining > fallbackReserveMs + 5000
      ? Math.min(timeoutMs, remaining - fallbackReserveMs)
      : Math.min(timeoutMs, remaining);

    try {
      const url = new URL(`https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': credential.key },
        body: JSON.stringify(bodyForModel ? bodyForModel(model) : body || {}),
        signal: AbortSignal.timeout(attemptTimeout),
      });
      attempts.push({ model, credentialSlot: keyIdx + 1, status: res.status });

      if (res.ok) {
        const json: VertexResponse = await res.json();
        const blockReason = json?.promptFeedback?.blockReason;
        if ((blockReason && blockReason !== 'BLOCK_REASON_UNSPECIFIED') ||
            contentBlockedReasons.has(json?.candidates?.[0]?.finishReason || '')) {
          return fail(422, 'Vertex could not use the image', model);
        }
        if (!acceptResult || acceptResult(json)) {
          preferredKeyIndex = keyIdx;
          modelKeyCooldowns.delete(cooldownKey);
          return { ok: true, status: 200, model, json, error: '', publicError: '', isRateLimited: false };
        }
        lastFailure = fail(502, 'Vertex returned an incomplete result', model);
        continue;
      }

      await res.body?.cancel();
      const cooldownMs = res.status === 429 ? readRetryAfterMs(res.headers.get('retry-after')) : res.status === 404 ? 15 * 60 * 1000 : 8000;
      const until = Date.now() + cooldownMs;
      modelKeyCooldowns.set(cooldownKey, { until, status: res.status });
      if (res.status === 429) earliestRetry = Math.min(earliestRetry, until);
      lastFailure = fail(res.status, `Vertex HTTP ${res.status}`, model);
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      if (timedOut) {
        modelKeyCooldowns.set(cooldownKey, { until: Date.now() + 15000, status: 504 });
      }
      attempts.push({ model, credentialSlot: keyIdx + 1, status: timedOut ? 504 : 502 });
      lastFailure = fail(timedOut ? 504 : 502, timedOut ? 'Vertex request timed out' : 'Vertex request failed', model);
    }
  }

  if (Number.isFinite(earliestRetry)) {
    return {
      ...fail(429, 'Vertex resource exhausted', lastFailure.model),
      retryAfterSec: Math.max(1, Math.ceil((earliestRetry - Date.now()) / 1000)),
    };
  }
  return lastFailure;
}
