const CHUNK_RELOAD_STORAGE_KEY = 'finglora_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

const CHUNK_ERROR_PATTERN =
  /ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed/i;

/** Returns true when a runtime error looks like a stale deployment JS chunk or dynamic import failure. */
export function isChunkLoadError(error: Error | null | undefined): boolean {
  if (!error) return false;
  if (error.name === 'ChunkLoadError') return true;
  return CHUNK_ERROR_PATTERN.test(error.message || '');
}

/** Triggers a full document reload, clearing any recent auto-reload guard when requested by the user. */
export function reloadAppWindow(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in private browsing modes.
  }
  window.location.reload();
}

/** Attempts one automatic hard reload within the cooldown window when a stale chunk error occurs. */
export function attemptAutoChunkReload(error: Error | null | undefined): boolean {
  if (typeof window === 'undefined' || !isChunkLoadError(error)) return false;
  try {
    const lastReloadAt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
    const now = Date.now();
    if (Number.isFinite(lastReloadAt) && now - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
