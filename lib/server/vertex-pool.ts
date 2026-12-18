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

function readRetryAfterMs(value: string | null, defaultMs = 20_000): number {
  if (!value) return defaultMs;
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.min(60_000, Math.max(1000, ms)) : defaultMs;
}

const contentBlockedReasons = new Set([
  'SAFETY', 'IMAGE_SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'IMAGE_PROHIBITED_CONTENT',
  'SPII', 'RECITATION', 'IMAGE_RECITATION',
]);

export function getAiCandidateKeys(): string[] {
  const vertexPrimary = process.env.GEMINI_API_KEY?.trim();
  const vertexSecondary = process.env.VERTEX_API_KEY_2?.trim();
  const vertexFallback = process.env.GEMINI_FALLBACK_KEY?.trim();
  const openRouter = process.env.OPENROUTER_API_KEY?.trim();
  const openRouterFirst = process.env.AI_PRIMARY_PROVIDER?.trim().toLowerCase() === 'openrouter';
  const ordered = openRouterFirst
    ? [openRouter, vertexPrimary, vertexSecondary, vertexFallback]
    : [vertexPrimary, vertexSecondary, vertexFallback, openRouter];
  return [...new Set(ordered.filter((key): key is string => Boolean(key)))];
}

function isOpenRouterKey(key: string): boolean {
  return key.startsWith('sk-or-');
}

async function classifyOpenRouterError(
  res: Response,
  isImage: boolean
): Promise<{ status: number; retryAfter: string | null; blocked?: boolean; cooldownAllModels?: boolean }> {
  const retryAfter = res.headers.get('retry-after');
  const errText = await res.text().catch(() => '');
  if (isImage && /safety|moderated|content policy|prohibited/i.test(errText)) {
    return { status: 422, retryAfter, blocked: true };
  }
  if (res.status === 402) {
    let limitSource: string | undefined;
    try {
      const parsed = JSON.parse(errText) as { error?: { metadata?: { limit_source?: string } } };
      limitSource = parsed?.error?.metadata?.limit_source;
    } catch {
      // Fall back to string matching if non-JSON error body is returned
    }
    const isTransientHold =
      limitSource === 'openrouter_in_flight_budget' || /in_flight_budget/i.test(errText);
    return {
      status: 429,
      retryAfter: isTransientHold ? retryAfter || '3' : '60',
      cooldownAllModels: !isTransientHold,
    };
  }
  return { status: res.status, retryAfter };
}

function convertGeminiSchemaToJsonSchema(schema: unknown): unknown {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return schema;
  const src = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) {
    if (k === 'type' && typeof v === 'string') {
      out.type = v.toLowerCase();
    } else if (k === 'properties' && v && typeof v === 'object') {
      const props: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, unknown>)) {
        props[pk] = convertGeminiSchemaToJsonSchema(pv);
      }
      out.properties = props;
    } else if (k === 'items') {
      out.items = convertGeminiSchemaToJsonSchema(v);
    } else {
      out[k] = v;
    }
  }
  if (out.type === 'object' && out.additionalProperties === undefined) {
    out.additionalProperties = false;
  }
  return out;
}

type GeminiLikePart = { text?: string; inlineData?: { mimeType?: string; data?: string } };
type GeminiLikeBody = {
  contents?: Array<{ role?: string; parts?: GeminiLikePart[] }>;
  generationConfig?: {
    responseModalities?: string[];
    imageConfig?: { aspectRatio?: string };
    temperature?: number;
    maxOutputTokens?: number;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
  };
};

async function invokeProviderAttempt({
  credentialKey,
  model,
  payload,
  timeoutMs,
}: {
  credentialKey: string;
  model: string;
  payload: Record<string, unknown>;
  timeoutMs: number;
}): Promise<{
  status: number;
  retryAfter: string | null;
  json?: VertexResponse;
  blocked?: boolean;
  cooldownAllModels?: boolean;
}> {
  if (!isOpenRouterKey(credentialKey)) {
    const url = new URL(`https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': credentialKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const retryAfter = res.headers.get('retry-after');
    if (!res.ok) {
      await res.body?.cancel();
      return { status: res.status, retryAfter };
    }
    const json: VertexResponse = await res.json();
    const blockReason = json?.promptFeedback?.blockReason;
    const blocked = Boolean(
      (blockReason && blockReason !== 'BLOCK_REASON_UNSPECIFIED') ||
      contentBlockedReasons.has(json?.candidates?.[0]?.finishReason || '')
    );
    return { status: 200, retryAfter, json, blocked };
  }

  const typed = payload as GeminiLikeBody;
  const parts = typed.contents?.[0]?.parts || [];
  const genCfg = typed.generationConfig;
  const isImageRequest = Boolean(genCfg?.responseModalities?.includes('IMAGE'));
  const openRouterModel = model.includes('/') ? model : `google/${model}`;
  const openRouterHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${credentialKey}`,
    'HTTP-Referer': 'https://finglora.com',
    'X-Title': 'Finglora',
  };

  if (isImageRequest) {
    const prompt = parts
      .map((p) => (typeof p.text === 'string' ? p.text.trim() : ''))
      .filter(Boolean)
      .join('\n\n');
    const inputReferences = parts
      .filter((p) => p.inlineData?.data)
      .map((p) => ({
        type: 'image_url',
        image_url: {
          url: `data:${p.inlineData?.mimeType || 'image/jpeg'};base64,${p.inlineData!.data}`,
        },
      }));
    const aspectRatio = genCfg?.imageConfig?.aspectRatio;
    const imageBody: Record<string, unknown> = {
      model: openRouterModel,
      prompt,
      response_format: 'b64_json',
      n: 1,
      ...(inputReferences.length > 0 ? { input_references: inputReferences } : {}),
      ...(aspectRatio ? { aspect_ratio: aspectRatio } : {}),
      ...(model !== 'gemini-2.5-flash-image' ? { resolution: '1K' } : {}),
    };
    const res = await fetch('https://openrouter.ai/api/v1/images', {
      method: 'POST',
      headers: openRouterHeaders,
      body: JSON.stringify(imageBody),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return classifyOpenRouterError(res, true);
    }
    const retryAfter = res.headers.get('retry-after');
    const raw = (await res.json()) as {
      data?: Array<{ b64_json?: string; url?: string; media_type?: string }>;
    };
    const first = raw?.data?.[0];
    let b64 = first?.b64_json;
    let mimeType = first?.media_type || 'image/png';
    if (!b64 && first?.url?.startsWith('https://')) {
      const imgRes = await fetch(first.url, { signal: AbortSignal.timeout(8000) });
      if (imgRes.ok) {
        const buf = Buffer.from(await imgRes.arrayBuffer());
        b64 = buf.toString('base64');
        mimeType = imgRes.headers.get('content-type')?.split(';')[0] || mimeType;
      }
    }
    if (!b64) return { status: 502, retryAfter };
    return {
      status: 200,
      retryAfter,
      json: {
        candidates: [{ finishReason: 'STOP', content: { parts: [{ inlineData: { mimeType, data: b64 } }] } }],
      },
    };
  }

  type OpenRouterContentPart =
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } };
  const content = parts.flatMap<OpenRouterContentPart>((p) => {
    if (typeof p.text === 'string' && p.text) return [{ type: 'text', text: p.text }];
    if (p.inlineData?.data) {
      return [{
        type: 'image_url',
        image_url: { url: `data:${p.inlineData.mimeType || 'image/jpeg'};base64,${p.inlineData.data}` },
      }];
    }
    return [];
  });
  const chatBody: Record<string, unknown> = {
    model: openRouterModel,
    messages: [{ role: 'user', content }],
    ...(typeof genCfg?.temperature === 'number' ? { temperature: genCfg.temperature } : {}),
    ...(typeof genCfg?.maxOutputTokens === 'number' ? { max_tokens: genCfg.maxOutputTokens } : {}),
  };
  if (genCfg?.responseSchema) {
    chatBody.response_format = {
      type: 'json_schema',
      json_schema: {
        name: 'manicure_extraction',
        strict: true,
        schema: convertGeminiSchemaToJsonSchema(genCfg.responseSchema),
      },
    };
  } else if (genCfg?.responseMimeType === 'application/json') {
    chatBody.response_format = { type: 'json_object' };
  }

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: openRouterHeaders,
    body: JSON.stringify(chatBody),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    return classifyOpenRouterError(res, false);
  }
  const retryAfter = res.headers.get('retry-after');
  const raw = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  };
  const msgContent = raw?.choices?.[0]?.message?.content;
  const text = typeof msgContent === 'string'
    ? msgContent
    : Array.isArray(msgContent)
      ? msgContent.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('')
      : '';
  return {
    status: 200,
    retryAfter,
    json: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] },
  };
}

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
    return fail(500, 'AI credentials or models not configured');
  }

  const deadline = Date.now() + totalTimeoutMs;
  const credentials = candidateKeys.map((key) => ({
    key,
    cacheKey: crypto.createHash('sha256').update(key).digest('hex'),
    isOpenRouter: isOpenRouterKey(key),
  }));
  // Always walk models first across strict key priority (Vertex keys -> OpenRouter) so
  // rate-limited Vertex keys jump straight to OpenRouter without falling down to slower models.
  const candidates = candidateModels.flatMap((model) =>
    credentials.map((cred, keyIdx) => ({
      model,
      keyIdx,
      cooldownKey: `${cred.cacheKey}:${model}`,
    }))
  );
  let lastFailure = fail(503, 'No available AI model');
  let earliestRetry = Number.POSITIVE_INFINITY;

  for (const [index, entry] of candidates.entries()) {
    const { model, keyIdx, cooldownKey } = entry;
    const now = Date.now();
    const remaining = deadline - now;
    if (remaining <= 0) break;

    const credential = credentials[keyIdx];
    const cooldown = modelKeyCooldowns.get(cooldownKey);
    if (cooldown && cooldown.until > now) {
      if (cooldown.status === 429) earliestRetry = Math.min(earliestRetry, cooldown.until);
      continue;
    }

    const uncooledLater = candidates.slice(index + 1).filter(
      (next) => (modelKeyCooldowns.get(next.cooldownKey)?.until ?? 0) <= now
    );
    const openRouterReserveIndex = uncooledLater.findIndex((next) => credentials[next.keyIdx].isOpenRouter);
    if (fallbackReserveMs > 0 && !credential.isOpenRouter && openRouterReserveIndex >= 0 && remaining <= fallbackReserveMs) {
      continue;
    }

    let attemptTimeout = Math.min(timeoutMs, remaining);
    if (fallbackReserveMs > 0 && !credential.isOpenRouter && uncooledLater.length > 0 && remaining > fallbackReserveMs + 4000) {
      const preReserveCount = openRouterReserveIndex >= 0 ? openRouterReserveIndex + 1 : 1;
      const slackMs = remaining - fallbackReserveMs;
      attemptTimeout = Math.min(timeoutMs, Math.max(4000, Math.floor(slackMs / preReserveCount)));
    }

    try {
      const payload = bodyForModel ? bodyForModel(model) : body || {};
      const res = await invokeProviderAttempt({
        credentialKey: credential.key,
        model,
        payload,
        timeoutMs: attemptTimeout,
      });
      attempts.push({ model, credentialSlot: keyIdx + 1, status: res.status });

      if (res.status === 200 && res.json) {
        if (res.blocked) {
          return fail(422, 'Provider could not use the image', model);
        }
        if (!acceptResult || acceptResult(res.json)) {
          modelKeyCooldowns.delete(cooldownKey);
          return { ok: true, status: 200, model, json: res.json, error: '', publicError: '', isRateLimited: false };
        }
        lastFailure = fail(502, 'Provider returned an incomplete result', model);
        continue;
      }

      if (res.blocked) {
        return fail(422, 'Provider could not use the image', model);
      }
      const isAuthRejected = res.status === 401 || res.status === 403;
      const cooldownMs = res.status === 429
        ? readRetryAfterMs(res.retryAfter, credential.isOpenRouter ? 4000 : 20_000)
        : res.status === 404 || isAuthRejected
          ? 15 * 60 * 1000
          : 8000;
      const until = Date.now() + cooldownMs;
      if (isAuthRejected || res.cooldownAllModels) {
        for (const candidateModel of candidateModels) {
          modelKeyCooldowns.set(`${credential.cacheKey}:${candidateModel}`, { until, status: res.status });
        }
      } else {
        modelKeyCooldowns.set(cooldownKey, { until, status: res.status });
      }
      if (res.status === 429) earliestRetry = Math.min(earliestRetry, until);
      lastFailure = fail(res.status, `AI provider HTTP ${res.status}`, model);
    } catch (error) {
      const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      if (timedOut) {
        modelKeyCooldowns.set(cooldownKey, { until: Date.now() + 15000, status: 504 });
      }
      attempts.push({ model, credentialSlot: keyIdx + 1, status: timedOut ? 504 : 502 });
      lastFailure = fail(timedOut ? 504 : 502, timedOut ? 'AI request timed out' : 'AI request failed', model);
    }
  }

  if (Number.isFinite(earliestRetry)) {
    return {
      ...fail(429, 'AI resource exhausted', lastFailure.model),
      retryAfterSec: Math.max(1, Math.ceil((earliestRetry - Date.now()) / 1000)),
    };
  }
  return lastFailure;
}
