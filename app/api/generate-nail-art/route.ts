import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import {
  callSupabaseServerRpc,
  getAdminRpcSecret,
  getVerifiedRequestUser,
} from '@/lib/server/admin-auth';
import { readAiRequest, resolveAiImage } from '@/lib/server/ai-image-input';
import { brandTryOnImage } from '@/lib/server/brand-tryon-image';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import { MAX_MANICURE_PROMPT_LENGTH } from '@/lib/manicure-prompt';
import {
  checkDistributedRateLimit,
  checkRateLimit,
  getClientIp,
  isAllowedBrowserOrigin,
} from '@/lib/server/api-guard';
import {
  attachGuestTryOnCookie,
  isLocalUnlimitedTryOn,
  MAX_GUEST_FREE_TRYONS,
  readGuestTryOnSession,
} from '@/lib/server/guest-quota';
import { finishGuestTryOn, reserveGuestTryOn, verifyGuestChallenge } from '@/lib/server/guest-tryon-protection';
import {
  coalesceInFlight,
  executeVertexWithFailover,
  getVertexImage,
  hashRequestSignature,
  optimizeGeneratedImageOutput,
} from '@/lib/server/vertex-pool';

interface GenerateRequestBody {
  prompt?: string;
  referenceImageBase64?: string;
  referenceImageUrl?: string;
  handImageBase64?: string;
  handImageUrl?: string;
  mode?: '5-nail-set' | 'hand-tryon';
  nailShape?: string;
  studioEdit?: 'create' | 'refine';
  guestChallengeToken?: string;
}

export const maxDuration = 60;

const noCredits = {
  error: 'You’re out of try-on credits. View plans and credit packs.',
  paywall: true,
  credits: 0,
  isPro: false,
};
const creditUnavailable = { error: 'We couldn’t check your credits right now. Please try again.' };
const generationUnavailable = { error: 'We couldn’t finish this manicure. Please try again.' };
const guestUnavailable = { error: 'Free previews are temporarily unavailable. Please try again soon.' };
const guestUsedResponse = {
  error: 'Free guest preview used. Create a free account for 10 complimentary try-on credits.',
  paywall: true,
  isGuestFirstTry: true,
  credits: 0,
  isPro: false,
};
const guestCheckRequired = { error: 'Please complete the security check and try again.', botCheckRequired: true };

async function refundReservedTryOnCredit(userId: string) {
  const adminSecret = getAdminRpcSecret();
  if (!adminSecret) return;

  try {
    await callSupabaseServerRpc(
      'admin_refund_tryon_credit',
      { p_user_id: userId, p_admin_secret: adminSecret },
      5000
    );
  } catch (err) {
    console.error('[Finglora generate-nail-art] Credit refund failed:', err);
  }
}

export async function POST(request: Request) {
  // Leave time to settle the reservation and encode the result before the platform deadline.
  const generationDeadline = Date.now() + 51000;
  try {
    if (!isAllowedBrowserOrigin(request)) {
      return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
    }

    const localUnlimited = isLocalUnlimitedTryOn(request);
    const authenticated = localUnlimited ? null : await getVerifiedRequestUser();
    const user = authenticated?.is_anonymous ? null : authenticated;
    const clientIp = getClientIp(request);
    const guestSession = user || localUnlimited ? null : readGuestTryOnSession(request);
    const guestUsed = guestSession?.used ?? 0;
    const guestId = guestSession?.id;

    const input = await readAiRequest<GenerateRequestBody>(request);
    if (!input.ok) {
      const error = input.status === 413 ? 'These photos are too large. Try smaller images.' : 'Add a photo or describe the manicure you want.';
      return NextResponse.json({ error }, { status: input.status });
    }
    const {
      prompt: rawPrompt,
      referenceImageBase64,
      referenceImageUrl,
      handImageBase64,
      handImageUrl,
      mode = 'hand-tryon',
      nailShape = 'almond',
      studioEdit,
      guestChallengeToken,
    } = input.body;
    const prompt = rawPrompt === undefined && !studioEdit ? 'Apply reference manicure to user hand' : rawPrompt;
    if (
      typeof prompt !== 'string' || prompt.length > MAX_MANICURE_PROMPT_LENGTH ||
      (studioEdit !== undefined && (mode !== 'hand-tryon' || !prompt.trim() || (studioEdit !== 'create' && studioEdit !== 'refine'))) ||
      typeof nailShape !== 'string' || nailShape.length > 48 ||
      (mode !== 'hand-tryon' && mode !== '5-nail-set')
    ) {
      return NextResponse.json({ error: 'Check your manicure description and try again.' }, { status: 400 });
    }

    if (localUnlimited) {
      if (!checkRateLimit('gen:local-test', 25, 10 * 60 * 1000).allowed) {
        return NextResponse.json({ error: 'The local studio is busy. Please try again soon.' }, { status: 429 });
      }
    } else if (!user) {
      if (guestUsed >= MAX_GUEST_FREE_TRYONS) {
        return NextResponse.json(guestUsedResponse, { status: 402 });
      }
      if (!guestId || typeof guestChallengeToken !== 'string' || !guestChallengeToken || guestChallengeToken.length > 2048) {
        return NextResponse.json(guestCheckRequired, { status: 403 });
      }

      const guestIpRate = await checkDistributedRateLimit(
        `gen:guest:ip:${clientIp}`,
        8,
        15 * 60 * 1000
      );
      if (!guestIpRate.allowed) {
        return NextResponse.json(
          { error: 'Too many recent attempts. Please wait and try again.' },
          { status: 429, headers: { 'Retry-After': String(guestIpRate.retryAfterSec) } }
        );
      }
      try {
        if (!(await verifyGuestChallenge(guestChallengeToken, request))) {
          return NextResponse.json({ error: guestCheckRequired.error }, { status: 403 });
        }
      } catch {
        return NextResponse.json(guestUnavailable, { status: 503 });
      }
    } else {
      const rate = await checkDistributedRateLimit(`gen:user:${user.id}`, 25, 10 * 60 * 1000);
      if (!rate.allowed) {
        return NextResponse.json(
          {
            error: 'Our AI nail studio is momentarily busy. Please wait a few seconds and try again.',
            paywall: false,
            isRateLimit: true,
          },
          { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
        );
      }
    }

    const key1 = process.env.GEMINI_API_KEY;
    const key2 = process.env.VERTEX_API_KEY_2 || process.env.GEMINI_FALLBACK_KEY;
    const candidateKeys = [...new Set([key1, key2].filter((key): key is string => Boolean(key)))];

    if (!candidateKeys.length) {
      console.error('[Finglora generate-nail-art] Missing Vertex API credentials');
      return NextResponse.json(
        { error: 'The manicure service is temporarily unavailable. Please try again later.' },
        { status: 503 }
      );
    }

    const hasHandInput = Boolean(handImageBase64 || handImageUrl);
    const hasReferenceInput = Boolean(referenceImageBase64 || referenceImageUrl);
    const [hand, reference] = await Promise.all([
      resolveAiImage(handImageBase64, handImageUrl),
      resolveAiImage(referenceImageBase64, referenceImageUrl),
    ]);
    if ((hasHandInput || studioEdit) && !hand) {
      return NextResponse.json({ error: 'We couldn’t read your hand photo. Choose it again or try another photo.' }, { status: 422 });
    }
    if (hasReferenceInput && !reference) {
      return NextResponse.json({ error: 'We couldn’t read the inspiration photo. Pick another look or upload the photo again.' }, { status: 422 });
    }

    const buildGenerationBody = (): Record<string, unknown> => {
      const parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[] = [];
      const requestNote = prompt.trim();

      if (studioEdit && hand) {
        parts.push({ text: `Edit the supplied hand photo in place and return one photorealistic image. Follow the user's manicure request below. Honor requested colors, finish, length, shape, placement, counts, and exclusions. Identify each finger by its anatomy from thumb to pinky even if fingers overlap or point sideways. Put named accents on the named fingernails only. If a requested nail is hidden, leave it hidden and do not move the accent to another finger.

Translate requested decorative subjects into salon nail art. A flower, bow, butterfly, or similar subject should read as a small motif painted directly on the nail with a detail brush, with clean lines and a few straightforward strokes by default. Keep the motif flat against the polish, following the nail's curve and lighting. Do not paste a photo, clip art, or a floating object onto the nail. Simplify only details the user left open. Keep any requested motif, count, colors, coverage, placement, or level of detail.

${studioEdit === 'refine'
  ? 'The photo is the current manicure. Apply only the requested changes. Preserve existing polish, nail art, shape, length, and finish wherever the user does not ask to change them. If the user explicitly asks to replace the whole design, follow that request.'
  : 'The photo is the starting hand. Preserve the existing nail shape and length unless the user requests a change.'}

Keep skin, hand anatomy, pose, lighting, jewelry, crop, and background intact. Keep nail art on the nail plates. Do not invent fingers or add objects, text, or graphics outside the nails. Omit any existing Finglora overlay, since it will be reapplied after the edit.` });
        parts.push({ text: `User's manicure request:\n${requestNote}` });
        parts.push({ inlineData: { mimeType: hand.mimeType, data: hand.base64 } });
      } else if (hand) {
        const referenceRules = reference
          ? `The first image is manicure inspiration. The last image is the target hand photograph. Match the reference polish colors, finish, opacity, art and accents, including which finger wears each design. Map nails by anatomy (thumb through pinky), not by left-to-right screen position. If a reference finger is hidden, extend the closest visible pattern without inventing new accents. ${nailShape === 'match-reference' ? 'Match the reference nail shape and relative length, including extensions when visible.' : `Use ${nailShape} for the nail shape. Match relative length from the reference unless the description specifies otherwise.`} Guide: ${requestNote}`
          : `The attached image is the target hand photograph. Apply this manicure: ${requestNote}`;

        parts.push({ text: `Edit the target photo in place and return one photorealistic photo. ${referenceRules}

Apply the manicure to every fingernail actually visible in the target, including curled or foreshortened nails. Keep the polish inside each nail plate, align any extension with its finger, and preserve the cuticle, skin texture, tone, pose, anatomy, proportions, lighting, crop, and background. Do not add or invent hands, fingers, jewelry, text, accessories, or other objects. Use images only as visual input. If the target already has a white Finglora badge at the bottom left, omit this app overlay. Finglora adds it after editing.` });
        if (reference) parts.push({ inlineData: { mimeType: reference.mimeType, data: reference.base64 } });
        parts.push({ inlineData: { mimeType: hand.mimeType, data: hand.base64 } });
      } else if (mode === '5-nail-set') {
        parts.push({ text: `Create a studio photo of exactly five ${nailShape} nails in a single horizontal row, thumb through pinky. For the manicure, use the attached reference if present. ${requestNote} Use a plain light background.` });
        if (reference) parts.push({ inlineData: { mimeType: reference.mimeType, data: reference.base64 } });
      } else {
        parts.push({ text: `Create a photorealistic manicure on one natural human hand. ${reference ? 'Match the attached reference nail art, colors, accent placement and finish.' : ''} ${requestNote} Keep the nails aligned naturally with each finger. No text or additional objects.` });
        if (reference) parts.push({ inlineData: { mimeType: reference.mimeType, data: reference.base64 } });
      }

      return {
        contents: [{ role: 'user', parts }],
        generationConfig: { responseModalities: ['IMAGE'] },
      };
    };

    const dedupKey = hashRequestSignature([
      'generation',
      user?.id || guestId || clientIp,
      mode,
      studioEdit || '',
      nailShape,
      prompt,
      hand?.base64 || '',
      reference?.base64 || '',
    ]);

    const result = await coalesceInFlight(dedupKey, async () => {
      const supabase = user ? await getSupabaseServerClient() : null;
      let serverCreditStatus: { credits: number; isPro: boolean } | null = null;
      let creditReserved = false;
      let guestLease: { id: string; leaseId: string } | null = null;

      if (!user && guestId && guestChallengeToken) {
        const leaseId = randomUUID();
        try {
          const reservation = await reserveGuestTryOn(guestId, leaseId, guestChallengeToken);
          if (reservation === 'used') return { status: 402, body: guestUsedResponse };
          if (reservation === 'busy') return { status: 409, body: { error: 'A preview is already applying. Please wait a moment.' } };
          if (reservation === 'daily_limit') return { status: 503, body: { error: 'Today’s free previews are full. Your free preview will be available tomorrow.' } };
          if (reservation === 'challenge_used') return { status: 403, body: { error: guestCheckRequired.error } };
          guestLease = { id: guestId, leaseId };
        } catch (error) {
          console.error('[Finglora generate-nail-art] Guest reservation unavailable:', error);
          return { status: 503, body: guestUnavailable };
        }
      }

      if (supabase && user) {
        const { data: access, error: accessError } = await supabase.rpc('get_tryon_credit_access');
        if (accessError || !access) return { status: 503, body: creditUnavailable };

        if (access.unlimited_test) {
          serverCreditStatus = { credits: access.credits, isPro: access.is_pro };
        } else {
          // Atomically reserve 1 credit BEFORE calling Vertex AI so concurrent requests cannot race.
          const { data: creditData, error } = await supabase.rpc('consume_tryon_credit');
          if (error || typeof creditData?.allowed !== 'boolean' || typeof creditData.credits !== 'number') {
            console.error('[Finglora generate-nail-art] Credit reservation failed:', error?.code || 'invalid response');
            return { status: 503, body: creditUnavailable };
          }
          if (!creditData.allowed) return { status: 402, body: noCredits };
          creditReserved = true;
          serverCreditStatus = { credits: creditData.credits, isPro: Boolean(creditData.is_pro) };
        }
      }

      try {
        const startedAt = Date.now();
        const vertexResult = await executeVertexWithFailover({
          candidateKeys,
          candidateModels: ['gemini-3.1-flash-image', 'gemini-3-pro-image', 'gemini-2.5-flash-image'],
          timeoutMs: 26000,
          totalTimeoutMs: Math.max(1000, Math.min(49000, generationDeadline - Date.now())),
          fallbackReserveMs: 18000,
          body: buildGenerationBody(),
          acceptResult: (json) => Boolean(getVertexImage(json)),
        });
        if (!vertexResult.ok) {
          if (creditReserved && user) {
            creditReserved = false;
            await refundReservedTryOnCredit(user.id);
          }
          console.warn('[Finglora generate-nail-art] Provider did not finish:', {
            status: vertexResult.status,
            model: vertexResult.model,
            durationMs: Date.now() - startedAt,
            reason: vertexResult.error,
            attempts: vertexResult.attempts,
          });
          const status = vertexResult.status === 422 || vertexResult.status === 429 ? vertexResult.status : 502;
          return {
            status,
            retryAfterSec: vertexResult.retryAfterSec,
            body: { error: vertexResult.publicError, isRateLimit: vertexResult.isRateLimited },
          };
        }

        const image = getVertexImage(vertexResult.json);
        if (!image?.data) {
          if (creditReserved && user) {
            creditReserved = false;
            await refundReservedTryOnCredit(user.id);
          }
          return { status: 502, body: generationUnavailable };
        }

        const optimizedImageUrl = mode === 'hand-tryon'
          ? await brandTryOnImage(image.data)
          : await optimizeGeneratedImageOutput(image.data, image.mimeType || 'image/png');

        if (guestLease) {
          const { id, leaseId } = guestLease;
          const finished = await finishGuestTryOn(id, leaseId, true)
            .catch(() => finishGuestTryOn(id, leaseId, true))
            .catch(() => false);
          if (!finished) return { status: 503, body: guestUnavailable };
          guestLease = null;
        }
        return {
          status: 200,
          body: {
            success: true,
            imageUrl: optimizedImageUrl,
            modelUsed: vertexResult.model,
            localUnlimited,
            creditStatus: localUnlimited
              ? { credits: MAX_GUEST_FREE_TRYONS, isPro: false, isGuest: true }
              : user
              ? serverCreditStatus
              : { credits: Math.max(0, MAX_GUEST_FREE_TRYONS - (guestUsed + 1)), isPro: false, isGuest: true },
          },
        };
      } catch (innerError) {
        if (creditReserved && user) {
          creditReserved = false;
          await refundReservedTryOnCredit(user.id);
        }
        throw innerError;
      } finally {
        if (guestLease) {
          await finishGuestTryOn(guestLease.id, guestLease.leaseId, false).catch((error) => {
            console.error('[Finglora generate-nail-art] Guest reservation release failed:', error);
          });
        }
      }
    });

    const response = NextResponse.json(result.body, {
      status: result.status,
      headers: result.retryAfterSec ? { 'Retry-After': String(result.retryAfterSec) } : undefined,
    });
    if (guestId && result.status === 200) attachGuestTryOnCookie(response, guestUsed + 1, guestId);
    return response;
  } catch (err: unknown) {
    console.error('[Finglora generate-nail-art] Unhandled route error:', err);
    return NextResponse.json(
      { error: 'Something went wrong while styling your nails. Please try again.' },
      { status: 500 }
    );
  }
}
