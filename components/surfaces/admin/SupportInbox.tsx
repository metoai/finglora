'use client';

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface SupportMessage {
  id: string;
  email: string;
  message: string;
  created_at: string;
}

export function SupportInbox() {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [before, setBefore] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const url = before ? `/api/admin/support?before=${encodeURIComponent(before)}` : '/api/admin/support';

    setError('');
    setLoading(true);
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) throw new Error('Could not load support messages. Try refreshing.');
        const result: { messages: SupportMessage[]; nextCursor: string | null } = await response.json();
        if (controller.signal.aborted) return;
        setMessages((previous) => before ? [...previous, ...result.messages] : result.messages);
        setNextCursor(result.nextCursor);
      } catch {
        if (!controller.signal.aborted) setError('Could not load support messages. Try refreshing.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [before, refresh]);

  return (
    <section aria-labelledby="admin-support-heading" className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="admin-support-heading" className="font-serif text-xl font-semibold text-stone-900">Support inbox</h2>
        <button
          type="button"
          onClick={() => {
            setBefore(null);
            setRefresh((previous) => previous + 1);
          }}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-50"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Refresh
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {loading && <p role="status" className="text-sm text-stone-600">Loading messages…</p>}
      {!loading && !error && messages.length === 0 && <p className="text-sm text-stone-600">No support messages yet.</p>}

      {messages.length > 0 && (
        <ul className="divide-y divide-stone-100">
          {messages.map((item) => (
            <li key={item.id} className="space-y-2 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <a href={`mailto:${encodeURIComponent(item.email)}`} className="break-all text-sm font-semibold text-berry-dark hover:underline">
                  {item.email}
                </a>
                <time dateTime={item.created_at} className="text-xs text-stone-500">
                  {new Date(item.created_at).toLocaleString()}
                </time>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-stone-800">{item.message}</p>
            </li>
          ))}
        </ul>
      )}

      {nextCursor && !error && (
        <button type="button" disabled={loading} onClick={() => setBefore(nextCursor)} className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">
          Load older messages
        </button>
      )}
    </section>
  );
}
