'use client';

import { useEffect } from 'react';
import posthog from 'posthog-js';
import { attemptAutoChunkReload, reloadAppWindow } from '@/lib/chunkError';

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[Finglora Global Error]:', error);
    posthog.captureException(error);
    attemptAutoChunkReload(error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, backgroundColor: '#FAF7F2', color: '#1F1A1C', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div style={{ maxWidth: '360px', width: '100%', backgroundColor: '#fff', border: '1px solid #e7e5e4', borderRadius: '24px', padding: '24px', textAlign: 'center' }}>
            <h1 style={{ fontSize: '22px', margin: '0 0 8px' }}>Something went wrong</h1>
            <p style={{ fontSize: '13px', color: '#57534e', margin: '0 0 18px', lineHeight: 1.5 }}>
              Please reload Finglora to continue.
            </p>
            <button
              type="button"
              onClick={reloadAppWindow}
              style={{ width: '100%', height: '42px', border: 0, borderRadius: '12px', backgroundColor: '#E0246A', color: '#fff', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}
            >
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
