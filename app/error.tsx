'use client';

import { useEffect } from 'react';
import posthog from 'posthog-js';
import { attemptAutoChunkReload, isChunkLoadError, reloadAppWindow } from '@/lib/chunkError';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkError = isChunkLoadError(error);

  useEffect(() => {
    console.error('[Finglora App Error]:', error);
    posthog.captureException(error);
    attemptAutoChunkReload(error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A1C] flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-sm space-y-4">
        <h1 className="font-serif text-2xl font-medium text-stone-900">
          {chunkError ? 'Updating Finglora' : 'Something went wrong'}
        </h1>
        <p className="text-xs text-stone-600 leading-relaxed">
          {chunkError
            ? 'A newer version of Finglora is live. Reload to open the latest update.'
            : 'Finglora ran into an unexpected error. Your saved account data is safe.'}
        </p>
        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            onClick={() => (chunkError ? reloadAppWindow() : reset())}
            className="h-11 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-sm font-semibold transition cursor-pointer"
          >
            {chunkError ? 'Reload' : 'Try again'}
          </button>
          <a
            href="/"
            className="h-10 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-semibold inline-flex items-center justify-center transition"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}
