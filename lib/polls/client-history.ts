export interface CreatedPollItem {
  id: string;
  path: string;
  titleA: string;
  titleB: string;
  votesA: number;
  votesB: number;
  createdAt: string;
}

export interface PollResultsDetail extends CreatedPollItem {
  imageAUrl: string;
  imageBUrl: string;
}

const POLL_HISTORY_STORAGE_PREFIX = 'finglora_created_polls_v1';
const MAX_SAVED_POLL_LINKS = 20;

export function getPollStorageKey(ownerId?: string | null): string {
  return `${POLL_HISTORY_STORAGE_PREFIX}:${ownerId || 'guest'}`;
}

export function readStoredPolls(ownerId?: string | null): CreatedPollItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getPollStorageKey(ownerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CreatedPollItem =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.path === 'string' &&
          typeof item.titleA === 'string' &&
          typeof item.titleB === 'string'
      )
      .slice(0, MAX_SAVED_POLL_LINKS);
  } catch {
    return [];
  }
}

export function saveStoredPolls(
  ownerId: string | null | undefined,
  polls: CreatedPollItem[]
): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      getPollStorageKey(ownerId),
      JSON.stringify(polls.slice(0, MAX_SAVED_POLL_LINKS))
    );
  } catch {
    // Ignore quota errors
  }
}

export function mergePollItems(...groups: CreatedPollItem[][]): CreatedPollItem[] {
  const byId = new Map<string, CreatedPollItem>();
  for (const group of groups) {
    for (const poll of group) {
      if (!poll?.id || byId.has(poll.id)) continue;
      byId.set(poll.id, poll);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, MAX_SAVED_POLL_LINKS);
}
