import { BARE_HAND_URL, type FreeTryOnTrendLook } from '@/lib/landing/showcase-looks';
import { trackEvent } from '@/lib/analytics/track';
import {
  FREE_SIGNUP_CREDITS,
  GUEST_FREE_CREDITS,
  getUserCreditStatus,
  syncCreditsFromProfile,
} from '@/lib/services/credits';
import { ManicureVerificationError, requestManicurePreview } from '@/lib/services/manicure-request';
import { prepareVisionImagePayload } from '@/lib/services/tryon-cache';

export const SAMPLE_PREVIEW_DELAY_MS = 2600;

export const APPLY_MESSAGES = [
  'Getting your look ready…',
  'A little polish in progress…',
  'Working on the details…',
  'Finishing the glossy top coat…',
] as const;

export interface TryOnPhotoInput {
  url: string;
  title: string;
  prepared: ReturnType<typeof prepareVisionImagePayload>;
}

export interface TryOnExecutionResult {
  url: string;
  guest: boolean;
  localUnlimited: boolean;
  isSamplePreview?: boolean;
  remainingGuestCredits?: number;
}

export type ExecuteTryOnOutcome =
  | { status: 'success'; result: TryOnExecutionResult }
  | { status: 'limit_reached'; error: string }
  | { status: 'error'; error: string }
  | { status: 'aborted' };

/** Preloads and encodes an image URL or file URL for vision try-on payloads. */
export function prepareTryOnPhoto(url: string, title: string): TryOnPhotoInput {
  const prepared = prepareVisionImagePayload(url, 1280, 0.9).catch(() => ({}));
  return { url, title, prepared };
}

/** Runs instant sample try-on or live AI nail try-on for both the Hero studio and /free-tryon. */
export async function executeFreeTryOn({
  hand,
  inspo,
  matchedSampleLook,
  signal,
}: {
  hand: TryOnPhotoInput;
  inspo: TryOnPhotoInput;
  matchedSampleLook: FreeTryOnTrendLook | null;
  signal: AbortSignal;
}): Promise<ExecuteTryOnOutcome> {
  try {
    if (matchedSampleLook) {
      const preloaded = new Image();
      preloaded.src = matchedSampleLook.sampleTryOnUrl;
      trackEvent('free_tryon_sample_submitted', { look_id: matchedSampleLook.id });

      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, SAMPLE_PREVIEW_DELAY_MS);
        signal.addEventListener(
          'abort',
          () => {
            window.clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
      if (signal.aborted) return { status: 'aborted' };

      const isGuestViewer = getUserCreditStatus().isGuest;
      trackEvent('free_tryon_sample_completed', {
        look_id: matchedSampleLook.id,
        is_guest: isGuestViewer,
      });

      return {
        status: 'success',
        result: {
          url: matchedSampleLook.sampleTryOnUrl,
          guest: isGuestViewer,
          localUnlimited: false,
          isSamplePreview: true,
        },
      };
    }

    const [handPhoto, nailPhoto] = await Promise.all([hand.prepared, inspo.prepared]);
    if (signal.aborted) return { status: 'aborted' };
    if ((!handPhoto.imageBase64 && !handPhoto.imageUrl) || (!nailPhoto.imageBase64 && !nailPhoto.imageUrl)) {
      return {
        status: 'error',
        error: 'Couldn’t prepare one of your photos. Please choose it again.',
      };
    }

    const creditStatus = getUserCreditStatus();
    const handSource = hand.url === BARE_HAND_URL ? 'sample' : 'upload';
    trackEvent('free_tryon_submitted', { hand_source: handSource });

    const response = await requestManicurePreview(
      {
        mode: 'hand-tryon',
        nailShape: 'match-reference',
        handImageBase64: handPhoto.imageBase64,
        handImageUrl: handPhoto.imageUrl,
        referenceImageBase64: nailPhoto.imageBase64,
        referenceImageUrl: nailPhoto.imageUrl,
        prompt:
          'Match the selected nail design as closely as possible, preserving per-finger accents, polish colors, finish, and nail shape.',
      },
      signal,
      creditStatus.isGuest
    );
    const data = await response.json().catch(() => ({}));
    if (signal.aborted) return { status: 'aborted' };

    if (response.ok && typeof data.imageUrl === 'string' && data.imageUrl) {
      if (data.creditStatus) {
        syncCreditsFromProfile(
          Boolean(data.creditStatus.isPro),
          data.creditStatus.credits,
          Boolean(data.creditStatus.isGuest)
        );
      }

      const isGuestResult = data.creditStatus?.isGuest ?? creditStatus.isGuest;
      trackEvent('free_tryon_completed', { hand_source: handSource, is_guest: isGuestResult });

      if (isGuestResult) {
        try {
          localStorage.setItem('finglora_session_owner_id', 'guest');
          const handForMigration = handPhoto.imageBase64 || handPhoto.imageUrl;
          if (handForMigration && hand.url !== BARE_HAND_URL) {
            localStorage.setItem('finglora_user_hand_photo', handForMigration);
            localStorage.setItem('finglora_custom_hand_photo', handForMigration);
            localStorage.setItem('finglora_guest_hand_pending', 'true');
          }
        } catch {}
        try {
          if (data.imageUrl.startsWith('data:image/')) {
            localStorage.setItem('finglora_synthesized_hand_url', data.imageUrl);
          }
        } catch {}
      }

      const remainingGuestCredits =
        isGuestResult && data.localUnlimited !== true
          ? typeof data.creditStatus?.credits === 'number'
            ? Math.max(0, Math.floor(data.creditStatus.credits))
            : Math.max(0, creditStatus.credits - 1)
          : undefined;

      return {
        status: 'success',
        result: {
          url: data.imageUrl,
          guest: isGuestResult,
          localUnlimited: data.localUnlimited === true,
          remainingGuestCredits,
        },
      };
    }

    if (data.guestDailyLimitReached || (response.status === 402 && data.isGuestFirstTry)) {
      return {
        status: 'limit_reached',
        error: data.guestDailyLimitReached
          ? typeof data.error === 'string' && data.error
            ? data.error
            : `Sorry, there are no free guest previews left today. Sign up for a free account to get ${FREE_SIGNUP_CREDITS} free try-ons!`
          : `Sorry, you’ve used your ${GUEST_FREE_CREDITS} free previews. Sign up for a free account to get ${FREE_SIGNUP_CREDITS} free try-ons!`,
      };
    }

    return {
      status: 'error',
      error: typeof data.error === 'string' ? data.error : 'Couldn’t apply your look. Please try again.',
    };
  } catch (err) {
    if (signal.aborted) return { status: 'aborted' };
    return {
      status: 'error',
      error:
        err instanceof ManicureVerificationError
          ? err.message
          : 'Couldn’t finish your preview. Check your connection and try again.',
    };
  }
}
