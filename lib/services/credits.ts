import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { FREE_SIGNUP_CREDITS, GUEST_FREE_CREDITS } from '@/lib/credit-pricing';

export { FREE_SIGNUP_CREDITS, GUEST_FREE_CREDITS };

const CREDITS_STORAGE_KEY = 'finglora_tryon_credits';
const SIGNUP_BONUS_KEY = 'finglora_signup_bonus_granted';
const GUEST_CREDITS_USED_KEY = 'finglora_guest_credits_used';
const GUEST_REMAINING_KEY = 'finglora_guest_remaining_credits';
const PRO_STATUS_KEY = 'finglora_is_pro_subscriber';
const PRO_PLAN_KEY = 'finglora_pro_plan';
const USER_EMAIL_KEY = 'finglora_user_email';
const SESSION_OWNER_KEY = 'finglora_session_owner_id';

export const VIP_EMAILS = [
  'finglora.vip.pro@gmail.com',
  'metoaipr@gmail.com',
  'alazartesema1@gmail.com',
];

export function isVipEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return VIP_EMAILS.includes(clean);
}

export interface UserCreditStatus {
  credits: number;
  isPro: boolean;
  isGuest: boolean;
  hasUsedGuestCredit: boolean;
  hasReceivedSignupBonus: boolean;
}

function isAuthenticatedClientSession(): boolean {
  if (typeof window === 'undefined') return false;
  const ownerId = localStorage.getItem(SESSION_OWNER_KEY);
  if (ownerId && ownerId !== 'guest') return true;
  return localStorage.getItem(SIGNUP_BONUS_KEY) === 'true';
}

/**
 * Synchronize client cache strictly with the server credit response or authenticated DB profile row.
 */
export function syncCreditsFromProfile(
  isPro: boolean,
  credits?: number | null,
  isGuest = false
): void {
  if (typeof window === 'undefined') return;
  try {
    if (isGuest) {
      const remaining = typeof credits === 'number' ? Math.max(0, Math.floor(credits)) : 0;
      localStorage.setItem(GUEST_REMAINING_KEY, String(remaining));
      localStorage.setItem(GUEST_CREDITS_USED_KEY, remaining <= 0 ? 'true' : 'false');
      return;
    }

    localStorage.setItem(PRO_STATUS_KEY, isPro ? 'true' : 'false');
    const balance = typeof credits === 'number' ? Math.max(0, credits) : 0;
    localStorage.setItem(CREDITS_STORAGE_KEY, String(balance));
    localStorage.setItem(SIGNUP_BONUS_KEY, 'true');
  } catch {
    // ignore storage quota error
  }
}

export function getUserCreditStatus(explicitIsAuthenticated?: boolean): UserCreditStatus {
  if (typeof window === 'undefined') {
    return {
      credits: GUEST_FREE_CREDITS,
      isPro: false,
      isGuest: true,
      hasUsedGuestCredit: false,
      hasReceivedSignupBonus: false,
    };
  }

  const isAuth =
    typeof explicitIsAuthenticated === 'boolean'
      ? explicitIsAuthenticated
      : isAuthenticatedClientSession();

  if (!isAuth) {
    const rawRemaining = localStorage.getItem(GUEST_REMAINING_KEY);
    let credits = GUEST_FREE_CREDITS;
    if (rawRemaining !== null) {
      const parsed = Number.parseInt(rawRemaining, 10);
      credits = Number.isFinite(parsed) ? Math.max(0, Math.min(GUEST_FREE_CREDITS, parsed)) : GUEST_FREE_CREDITS;
    } else if (localStorage.getItem(GUEST_CREDITS_USED_KEY) === 'true') {
      credits = 0;
    }
    return {
      credits,
      isPro: false,
      isGuest: true,
      hasUsedGuestCredit: credits <= 0,
      hasReceivedSignupBonus: false,
    };
  }

  const isPro = localStorage.getItem(PRO_STATUS_KEY) === 'true';
  const hasReceivedSignupBonus = localStorage.getItem(SIGNUP_BONUS_KEY) === 'true';

  const storedCredits = localStorage.getItem(CREDITS_STORAGE_KEY);
  const balance = storedCredits === null ? FREE_SIGNUP_CREDITS : Number.parseInt(storedCredits, 10);
  const credits = Number.isFinite(balance) ? Math.max(0, balance) : 0;

  return {
    credits,
    isPro,
    isGuest: false,
    hasUsedGuestCredit: false,
    hasReceivedSignupBonus,
  };
}

/**
 * Deduct 1 credit locally (for instant UI feedback for guest or fallback).
 * Prefer server enforcement via /api/generate-nail-art & consume_tryon_credit RPC.
 */
export function useTryOnCredit(): boolean {
  if (typeof window === 'undefined') return true;

  const status = getUserCreditStatus();
  if (status.credits <= 0) {
    return false;
  }

  if (status.isGuest) {
    const remaining = Math.max(0, status.credits - 1);
    localStorage.setItem(GUEST_REMAINING_KEY, String(remaining));
    localStorage.setItem(GUEST_CREDITS_USED_KEY, remaining <= 0 ? 'true' : 'false');
    return true;
  }

  const remaining = status.credits - 1;
  localStorage.setItem(CREDITS_STORAGE_KEY, remaining.toString());
  return true;
}

/**
 * Atomically deduct 1 credit via Supabase RPC for logged-in users, syncing local state.
 */
export async function consumeAuthenticatedCredit(): Promise<{
  allowed: boolean;
  credits: number;
  isPro: boolean;
}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      const ok = useTryOnCredit();
      const s = getUserCreditStatus(false);
      return { allowed: ok, credits: s.credits, isPro: s.isPro };
    }

    const { data, error } = await (supabase as any).rpc('consume_tryon_credit');
    if (!error && data && typeof data.allowed === 'boolean') {
      syncCreditsFromProfile(Boolean(data.is_pro), data.credits, false);
      return {
        allowed: Boolean(data.allowed),
        credits: typeof data.credits === 'number' ? data.credits : 0,
        isPro: Boolean(data.is_pro),
      };
    }
  } catch {
    // fallback to local check only if RPC is not deployed yet
  }

  const ok = useTryOnCredit();
  const s = getUserCreditStatus();
  return { allowed: ok, credits: s.credits, isPro: s.isPro };
}

/**
 * Award 3 free credits when user creates an account
 */
export function grantSignupCreditBonus(): number {
  if (typeof window === 'undefined') return FREE_SIGNUP_CREDITS;

  const alreadyGranted = localStorage.getItem(SIGNUP_BONUS_KEY) === 'true';
  if (alreadyGranted) {
    return getUserCreditStatus(true).credits;
  }

  const stored = parseInt(localStorage.getItem(CREDITS_STORAGE_KEY) || '0', 10);
  const newBalance = Math.max(isNaN(stored) ? 0 : stored, FREE_SIGNUP_CREDITS);
  localStorage.setItem(CREDITS_STORAGE_KEY, newBalance.toString());
  localStorage.setItem(SIGNUP_BONUS_KEY, 'true');
  return newBalance;
}

export function clearCreditStorage(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(CREDITS_STORAGE_KEY);
  localStorage.removeItem(SIGNUP_BONUS_KEY);
  localStorage.removeItem(PRO_STATUS_KEY);
  localStorage.removeItem(PRO_PLAN_KEY);
  localStorage.removeItem(USER_EMAIL_KEY);
}
