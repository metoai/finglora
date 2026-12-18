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
  // Verification runs silently in the background via /api/guest-tryon when a guest generates a preview.
}

async function getBackgroundTurnstileToken(siteKey: string, action: string, signal: AbortSignal): Promise<string> {
  const turnstile = await loadTurnstile();
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const container = document.createElement('div');
    container.setAttribute('aria-hidden', 'true');
    container.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;';
    document.body.append(container);

    let widgetId: string | undefined;
    let settled = false;
    const finish = (error?: unknown, token?: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      try { if (widgetId) turnstile.remove(widgetId); } catch {}
      container.remove();
      if (token) resolve(token);
      else reject(error ?? new ManicureVerificationError('Couldn’t verify your free preview. Please try again.'));
    };
    const onAbort = () => finish(signal.reason);
    const timer = window.setTimeout(() => finish(), 30000);
    signal.addEventListener('abort', onAbort, { once: true });
    try {
      widgetId = turnstile.render(container, {
        sitekey: siteKey,
        action,
        size: 'compact',
        appearance: 'execute',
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
  const config = await session.json() as {
    signedIn?: boolean;
    localUnlimited?: boolean;
    guestChallengeToken?: string;
    siteKey?: string;
    action?: string;
  };
  if (config.signedIn === true || config.localUnlimited === true) return post(body);
  if (typeof config.guestChallengeToken === 'string' && config.guestChallengeToken) {
    return post({ ...body, guestChallengeToken: config.guestChallengeToken });
  }
  if (typeof config.siteKey === 'string' && typeof config.action === 'string') {
    const token = await getBackgroundTurnstileToken(config.siteKey, config.action, signal);
    return post({ ...body, guestChallengeToken: token });
  }
  throw new ManicureVerificationError('Free previews are temporarily unavailable. Please try again soon.');
}
