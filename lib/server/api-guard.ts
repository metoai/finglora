import { lookup } from 'node:dns/promises';
import type { IncomingMessage } from 'node:http';
import { get } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { NextRequest } from 'next/server';
import {
  callSupabaseServerRpc,
  getAdminRpcSecret,
  getSupabaseRpcCredentials,
} from '@/lib/server/admin-auth';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();
const MAX_RATE_LIMIT_KEYS = 4096;
const RATE_LIMIT_SWEEP_INTERVAL_MS = 10_000;
let nextRateLimitSweepAt = 0;

/**
 * Fixed-window LRU rate limiter per server instance (used directly or as fallback
 * when distributed rate limiting is unavailable).
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS && now >= nextRateLimitSweepAt) {
    nextRateLimitSweepAt = now + RATE_LIMIT_SWEEP_INTERVAL_MS;
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.resetAt <= now) rateLimitStore.delete(k);
    }
  }

  const existing = rateLimitStore.get(key);
  if (!existing || existing.resetAt <= now) {
    if (existing) {
      rateLimitStore.delete(key);
    } else if (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
      // Sweep expired entries immediately before evicting the oldest entry so new users are never globally locked out.
      for (const [k, v] of rateLimitStore.entries()) {
        if (v.resetAt <= now) rateLimitStore.delete(k);
      }
      if (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
        const oldestKey = rateLimitStore.keys().next().value;
        if (oldestKey !== undefined) rateLimitStore.delete(oldestKey);
      }
    }
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  // Refresh LRU recency
  rateLimitStore.delete(key);
  rateLimitStore.set(key, existing);

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/**
 * Distributed fixed-window rate limiter backed by Supabase Postgres (`check_server_rate_limit`),
 * falling back cleanly to the bounded per-instance LRU store if RPC is unconfigured or transient.
 */
export async function checkDistributedRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const adminSecret = getAdminRpcSecret();

  if (getSupabaseRpcCredentials() && adminSecret) {
    try {
      const response = await callSupabaseServerRpc(
        'check_server_rate_limit',
        {
          p_admin_secret: adminSecret,
          p_key: key.slice(0, 256),
          p_max: Math.max(1, Math.floor(maxRequests)),
          p_window_ms: Math.max(1000, Math.floor(windowMs)),
        },
        1800
      );

      if (response.ok) {
        const data = await response.json() as { allowed?: unknown; retry_after_sec?: unknown } | null;
        if (typeof data?.allowed === 'boolean') {
          return {
            allowed: data.allowed,
            retryAfterSec: typeof data.retry_after_sec === 'number' && data.retry_after_sec > 0
              ? data.retry_after_sec
              : Math.ceil(windowMs / 1000),
          };
        }
      }
    } catch {
      // Fall back to in-memory LRU limiter if DB is momentarily slow or unreachable
    }
  }

  return checkRateLimit(key, maxRequests, windowMs);
}

export function getClientIp(req: NextRequest | Request): string {
  const vercelIp = req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  if (vercelIp && isIP(vercelIp)) return vercelIp;

  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp && isIP(cfIp)) return cfIp;

  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp && isIP(realIp)) return realIp;

  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const parts = fwd.split(',').map((part) => part.trim()).filter(Boolean);
    const trustedHop = parts[parts.length - 1];
    if (trustedHop && isIP(trustedHop)) return trustedHop;
  }

  return 'unknown';
}

/**
 * Checks that browser requests originate from our own site (blocks cross-origin API leeching).
 * When `requireBrowserHeaders` is true, non-browser callers omitting both Origin and Sec-Fetch-Site are rejected.
 */
export function isAllowedBrowserOrigin(
  req: NextRequest | Request,
  requireBrowserHeaders = false
): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');
  const host = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || req.headers.get('host');

  if (requireBrowserHeaders && !origin && secFetchSite !== 'same-origin') {
    if (!referer) return false;
  }

  const checkSourceHost = (rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
      if (host && parsed.host !== host) return false;
      return true;
    } catch {
      return false;
    }
  };

  if (origin && !checkSourceHost(origin)) {
    return false;
  }

  if (!origin && referer && !checkSourceHost(referer)) {
    return false;
  }

  return true;
}

const nonPublicIPv4 = new BlockList();
for (const [base, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) {
  nonPublicIPv4.addSubnet(base, prefix);
}
const publicIPv6 = new BlockList();
publicIPv6.addSubnet('2000::', 3, 'ipv6');
const nonPublicIPv6 = new BlockList();
nonPublicIPv6.addSubnet('2001::', 23, 'ipv6');
nonPublicIPv6.addSubnet('2001:db8::', 32, 'ipv6');
nonPublicIPv6.addSubnet('2002::', 16, 'ipv6');
nonPublicIPv6.addSubnet('3fff::', 20, 'ipv6');

// Check DNS answers in the connection's lookup so the socket uses those same addresses.
const lookupPublicAddress: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { all: true, family: options.family })
    .then((addresses) => {
      const allowed = addresses.filter(({ address, family }) => family === 4
        ? !nonPublicIPv4.check(address)
        : publicIPv6.check(address, 'ipv6') && !nonPublicIPv6.check(address, 'ipv6'));
      if (!allowed.length) {
        callback(new Error('Image host has no public address'), '');
      } else if (options.all) {
        callback(null, allowed);
      } else {
        callback(null, allowed[0].address, allowed[0].family);
      }
    })
    .catch((error: NodeJS.ErrnoException) => callback(error, ''));
};

// Download public HTTPS images without redirects, stopping as soon as an image exceeds the limit.
export async function safeFetchRemoteImageBase64(
  rawUrl: string,
  maxBytes = 8 * 1024 * 1024
): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        isIP(url.hostname) || url.hostname.startsWith('[') || !url.hostname.includes('.')) {
      return null;
    }

    const response = await new Promise<IncomingMessage>((resolve, reject) => {
      const request = get(url, {
        agent: false,
        lookup: lookupPublicAddress,
        signal: AbortSignal.timeout(7000),
      }, resolve);
      request.once('error', reject);
    });

    const contentType = response.headers['content-type']?.split(';')[0].trim() || '';
    const contentLength = Number(response.headers['content-length'] || 0);
    if (response.statusCode !== 200 || !contentType.startsWith('image/') || contentLength > maxBytes) {
      response.destroy();
      return null;
    }

    const chunks: Buffer[] = [];
    let length = 0;
    for await (const chunk of response) {
      const bytes = Buffer.from(chunk);
      length += bytes.length;
      if (length > maxBytes) {
        response.destroy();
        return null;
      }
      chunks.push(bytes);
    }

    return length ? { base64: Buffer.concat(chunks, length).toString('base64'), mimeType: contentType } : null;
  } catch {
    return null;
  }
}
