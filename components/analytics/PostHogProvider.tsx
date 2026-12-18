'use client';

import React, { Suspense, useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import posthog from 'posthog-js';

const POSTHOG_KEY =
  process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ||
  'phc_myYSaFfmNQzj9cngFmCdUyoogUvua8JimTP2TRxihvEz';

const AI_REFERRER_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'chatgpt', pattern: /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$|^openai$/i },
  { label: 'perplexity', pattern: /(^|\.)perplexity\.ai$/i },
  { label: 'gemini', pattern: /(^|\.)gemini\.google\.com$/i },
  { label: 'claude', pattern: /(^|\.)claude\.ai$/i },
  { label: 'copilot', pattern: /(^|\.)copilot\.microsoft\.com$/i },
];

function detectAiAssistantSource(referrer: string, utmSource: string | null): string | null {
  if (utmSource) {
    for (const item of AI_REFERRER_PATTERNS) {
      if (item.pattern.test(utmSource.trim())) return item.label;
    }
  }
  if (referrer) {
    try {
      const host = new URL(referrer).hostname;
      for (const item of AI_REFERRER_PATTERNS) {
        if (item.pattern.test(host)) return item.label;
      }
    } catch {
      // Ignore malformed referrer URLs.
    }
  }
  return null;
}

function PostHogPageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!POSTHOG_KEY || !posthog.__loaded) return;

    const search = searchParams?.toString();
    const url = search ? `${window.location.origin}${pathname}?${search}` : `${window.location.origin}${pathname}`;
    if (lastUrlRef.current === url) return;
    lastUrlRef.current = url;

    posthog.capture('$pageview', { $current_url: url });
  }, [pathname, searchParams]);

  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!POSTHOG_KEY || typeof window === 'undefined' || posthog.__loaded) return;

    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source');
    const aiSource = detectAiAssistantSource(document.referrer, utmSource);

    posthog.init(POSTHOG_KEY, {
      api_host: '/ingest',
      ui_host: 'https://us.posthog.com',
      person_profiles: 'identified_only',
      capture_pageview: false,
      capture_pageleave: true,
      autocapture: true,
      loaded: (ph) => {
        if (aiSource) {
          ph.register_once({ ai_assistant_source: aiSource });
        }
        const utmCampaign = params.get('utm_campaign');
        const utmMedium = params.get('utm_medium');
        const utmContent = params.get('utm_content');
        if (utmSource || utmMedium || utmCampaign || utmContent) {
          ph.register_once({
            initial_utm_source: utmSource || undefined,
            initial_utm_medium: utmMedium || undefined,
            initial_utm_campaign: utmCampaign || undefined,
            initial_utm_content: utmContent || undefined,
          });
        }
      },
    });
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <PostHogPageViewTracker />
      </Suspense>
      {children}
    </>
  );
}
