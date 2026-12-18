'use client';

import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import posthog from 'posthog-js';

export function SupportForm({ email, initialMessage = '', onClose }: { email: string; initialMessage?: string; onClose: () => void }) {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    setPending(true);
    setError('');

    try {
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.get('email'), message: data.get('message') }),
      });
      if (response.ok) {
        posthog.capture('support_request_submitted');
        setSent(true);
      } else {
        const result = await response.json().catch(() => null);
        setError(result?.error || 'Could not send your message. Please try again.');
      }
    } catch {
      setError('Could not send your message. Please try again.');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="support-form-title" className="w-full max-w-sm space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <h2 id="support-form-title" className="text-lg font-semibold text-stone-900">Write to us</h2>
          <button type="button" onClick={onClose} aria-label="Close support form" className="grid size-9 place-items-center rounded-full text-stone-600 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry">
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>

        {sent ? (
          <>
            <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Message sent. We’ll reply by email.</p>
            <button type="button" onClick={onClose} className="w-full rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800">
              Done
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block space-y-1.5 text-sm font-medium text-stone-900">
              <span>Reply email</span>
              <input
                type="email"
                name="email"
                defaultValue={email}
                autoComplete="email"
                required
                maxLength={254}
                className="block w-full rounded-xl border border-stone-300 px-3 py-2.5 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry sm:text-sm"
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium text-stone-900">
              <span>Message</span>
              <textarea
                name="message"
                defaultValue={initialMessage}
                required
                maxLength={2000}
                rows={4}
                className="block w-full resize-y rounded-xl border border-stone-300 px-3 py-2.5 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry sm:text-sm"
              />
            </label>
            {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
            <button type="submit" disabled={pending} className="w-full rounded-xl bg-berry px-4 py-2.5 text-sm font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60">
              {pending ? 'Sending…' : 'Send message'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
