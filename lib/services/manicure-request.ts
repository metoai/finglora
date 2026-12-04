interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
}

let scriptReady: Promise<Turnstile> | undefined;

export class ManicureVerificationError extends Error {}

function loadTurnstile(): Promise<Turnstile> {
  const browser = window as Window & { turnstile?: Turnstile };
  if (browser.turnstile) return Promise.resolve(browser.turnstile);
  scriptReady ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      reject(new ManicureVerificationError('Couldn’t load the security check. Please try again.'));
    };
    const timer = window.setTimeout(fail, 12000);
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => {
      if (!browser.turnstile) return fail();
      window.clearTimeout(timer);
      resolve(browser.turnstile);
    };
    script.onerror = fail;
    document.head.append(script);
  }).catch((error) => {
    scriptReady = undefined;
    throw error;
  });
  return scriptReady;
}

export function preloadManicureVerification(): void {
  void loadTurnstile().catch(() => {});
}

async function getChallengeToken(siteKey: string, action: string, signal: AbortSignal): Promise<string> {
  const turnstile = await loadTurnstile();
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'm-auto w-[calc(100%-2rem)] max-w-sm rounded-3xl border border-stone-200 bg-white p-5 text-stone-900 shadow-xl backdrop:bg-black/40';
    dialog.setAttribute('aria-label', 'Free preview security check');
    const label = document.createElement('p');
    label.textContent = 'Checking your free preview…';
    label.className = 'text-sm font-semibold';
    const widget = document.createElement('div');
    widget.className = 'mt-2';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.className = 'mt-2 min-h-11 rounded-lg px-2 text-sm font-medium text-stone-600 hover:bg-stone-50';
    dialog.append(label, widget, cancel);

    let widgetId: string | undefined;
    let settled = false;
    const finish = (error?: unknown, token?: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      try { if (widgetId) turnstile.remove(widgetId); } catch {}
      dialog.remove();
      if (token) resolve(token);
      else reject(error ?? new ManicureVerificationError('Couldn’t verify your free preview. Please try again.'));
    };
    const onAbort = () => finish(signal.reason);
    const timer = window.setTimeout(() => finish(), 120000);
    signal.addEventListener('abort', onAbort, { once: true });
    const cancelVerification = () => finish(new ManicureVerificationError('Security check cancelled. Your free preview is still available.'));
    cancel.addEventListener('click', cancelVerification);
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      cancelVerification();
    });
    document.body.append(dialog);
    try {
      dialog.showModal();
      widgetId = turnstile.render(widget, {
        sitekey: siteKey,
        action,
        size: 'compact',
        appearance: 'interaction-only',
        callback: (token: string) => queueMicrotask(() => finish(undefined, token)),
        'error-callback': () => queueMicrotask(() => finish()),
        'expired-callback': () => finish(),
        'timeout-callback': () => finish(),
      });
    } catch {
      finish();
    }
  });
}

export async function requestManicurePreview(
  body: Record<string, unknown>,
  signal: AbortSignal,
  isGuest: boolean
): Promise<Response> {
  const post = (payload: Record<string, unknown>) => fetch('/api/generate-nail-art', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(payload),
  });
  if (!isGuest) {
    const response = await post(body);
    if (response.status !== 403 || !(await response.clone().json().catch(() => null))?.botCheckRequired) return response;
  }

  const session = await fetch('/api/guest-tryon', { method: 'POST', signal });
  if (!session.ok) return session;
  const config = await session.json();
  if (config.signedIn === true || config.localUnlimited === true) return post(body);
  const token = await getChallengeToken(config.siteKey, config.action, signal);
  return post({ ...body, guestChallengeToken: token });
}
