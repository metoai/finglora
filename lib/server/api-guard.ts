import { lookup } from 'node:dns/promises';
import type { IncomingMessage } from 'node:http';
import { get } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { NextRequest } from 'next/server';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();
const MAX_RATE_LIMIT_KEYS = 4096;
const RATE_LIMIT_SWEEP_INTERVAL_MS = 10_000;
let nextRateLimitSweepAt = 0;

/**
 * Fixed-window rate limiter per server instance.
 * Note: For multi-region/serverless scale, pair with Upstash Redis or edge WAF.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  // Periodic cleanup to keep memory bounded
  if (rateLimitStore.size >= MAX_RATE_LIMIT_KEYS && now >= nextRateLimitSweepAt) {
    nextRateLimitSweepAt = now + RATE_LIMIT_SWEEP_INTERVAL_MS;
    for (const [k, v] of rateLimitStore.entries()) {
      if (v.resetAt <= now) rateLimitStore.delete(k);
    }
  }

  const existing = rateLimitStore.get(key);
  if (!existing || existing.resetAt <= now) {
    if (!existing && rateLimitStore.size >= MAX_RATE_LIMIT_KEYS) {
      return { allowed: false, retryAfterSec: Math.ceil(RATE_LIMIT_SWEEP_INTERVAL_MS / 1000) };
    }
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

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

export function getClientIp(req: NextRequest | Request): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * Checks that browser requests originate from our own site (blocks cross-origin API leeching).
 */
export function isAllowedBrowserOrigin(req: NextRequest | Request): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite === 'cross-site') {
    return false;
  }

  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && host) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== host) {
        return false;
      }
    } catch {
      return false;
    }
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
