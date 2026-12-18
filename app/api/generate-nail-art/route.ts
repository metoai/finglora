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
import { captureServerEvent } from '@/lib/server/posthog';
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
  error: 'Free guest preview used. Create a free account for 3 complimentary try-on credits.',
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

const VERTEX_ASPECT_RATIOS = [
  { label: '1:1', ratio: 1 },
  { label: '3:4', ratio: 3 / 4 },
  { label: '4:3', ratio: 4 / 3 },
  { label: '2:3', ratio: 2 / 3 },
  { label: '3:2', ratio: 3 / 2 },
  { label: '4:5', ratio: 4 / 5 },
  { label: '5:4', ratio: 5 / 4 },
  { label: '9:16', ratio: 9 / 16 },
  { label: '16:9', ratio: 16 / 9 },
] as const;

function pickGeminiAspectRatio(width: number, height: number): string | undefined {
  if (!width || !height) return undefined;
  const target = width / height;
  let best: string = VERTEX_ASPECT_RATIOS[0].label;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const option of VERTEX_ASPECT_RATIOS) {
    const diff = Math.abs(Math.log(target / option.ratio));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = option.label;
    }
  }
  return best;
}

function readInlineImageAspectRatio(base64: string, mimeType?: string): number | null {
  try {
    const buf = Buffer.from(base64, 'base64');
    if (buf.length < 24) return null;

    if (mimeType === 'image/png' || (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)) {
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      return w > 0 && h > 0 ? w / h : null;
    }

    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 8 < buf.length) {
        if (buf[offset] !== 0xff) break;
        const marker = buf[offset + 1];
        if (marker === 0xd8 || marker === 0xd9 || marker === 0x00) {
          offset += 2;
          continue;
        }
        const segmentLength = buf.readUInt16BE(offset + 2);
        if (segmentLength < 2) break;
        if (marker >= 0xc0 && marker <= 0xc3) {
          const h = buf.readUInt16BE(offset + 5);
          const w = buf.readUInt16BE(offset + 7);
          return w > 0 && h > 0 ? w / h : null;
        }
        offset += 2 + segmentLength;
      }
    }
  } catch {
    return null;
  }
  return null;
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

    const targetAspectRatio = hand ? pickGeminiAspectRatio(hand.width, hand.height) : undefined;
    const handAspectRatio = hand && hand.height > 0 ? hand.width / hand.height : null;

    const buildGenerationBody = (): Record<string, unknown> => {
      const parts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[] = [];
      const requestNote = prompt.trim();

      if (studioEdit && hand) {
        parts.push({ text: `Edit the supplied hand photo in place and return one photorealistic image. Follow the user's manicure request below. Honor requested colors, finish, length, shape, placement, counts, and exclusions. Identify each finger by its anatomy from thumb to pinky even if fingers overlap or point sideways. Put named accents on the named fingernails only. If a requested nail is hidden, leave it hidden and do not move the accent to another finger.

Translate requested decorative subjects into salon nail art. A flower, bow, butterfly, or similar subject should read as a small motif painted directly on the nail with a detail brush, with clean lines and a few straightforward strokes by default. Keep the motif flat against the polish, following the nail's curve and lighting. Do not paste a photo, clip art, or a floating object onto the nail. Simplify only details the user left open. Keep any requested motif, count, colors, coverage, placement, or level of detail.

${studioEdit === 'refine'
  ? 'The photo is the current manicure. Apply only the requested changes. Preserve existing polish, nail art, shape, length, and finish wherever the user does not ask to change them. If the user explicitly asks to replace the whole design, follow that request.'
  : 'The photo is the starting hand. Preserve the existing nail shape and length unless the user requests a change.'}

Keep skin, hand anatomy, pose, lighting, jewelry, crop, and background intact. Keep nail art on the nail plates. Do not invent fingers or add objects, text, or graphics outside the nails. Never split the frame or create collages. Omit any existing Finglora overlay, since it will be reapplied after the edit.` });
        parts.push({ text: `User's manicure request:\n${requestNote}` });
        parts.push({ inlineData: { mimeType: hand.mimeType, data: hand.base64 } });
      } else if (hand) {
        if (reference) {
          const shapeRule =
            nailShape === 'match-reference'
              ? 'Match Image 2’s nail shape and relative length on Image 1’s fingers, aligning any extension naturally with each finger.'
              : `Shape the nails as ${nailShape}. Match relative length from Image 2 unless the description specifies otherwise.`;
          parts.push({
            text: `Edit Image 1 in place and return ONE single photorealistic photograph showing ONLY the hand from Image 1.
Apply the nail polish colors, finish, opacity, and nail art from Image 2 onto every visible fingernail of Image 1 (including curled or foreshortened nails), mapped anatomically from thumb through pinky. If a finger in Image 2 is hidden, extend the closest matching nail pattern cleanly without inventing unrelated art. ${shapeRule} Guide: ${requestNote}

STRICT RULES:
- Preserve Image 1’s exact single hand, pose, fingers, wrist, skin texture, tone, lighting, crop, and background verbatim.
- NEVER output a collage, diptych, split-screen, before/after view, picture-in-picture, or two hands.
- COMPLETELY DISCARD Image 2’s hand, fingers, pose, props, vases, objects, and background — take ONLY the nail polish design from Image 2.
- Omit any existing white/frosted Finglora corner badge (Finglora reapplies it after editing).`,
          });
          parts.push({
            text: 'Image 1 — TARGET HAND PHOTOGRAPH TO EDIT IN PLACE (preserve ONLY this single hand and background):',
          });
          parts.push({ inlineData: { mimeType: hand.mimeType, data: hand.base64 } });
          parts.push({
            text: 'Image 2 — MANICURE DESIGN REFERENCE ONLY (extract polish color, finish & nail art only; ignore its hand, props & background):',
          });
          parts.push({ inlineData: { mimeType: reference.mimeType, data: reference.base64 } });
        } else {
          parts.push({
            text: `Edit the attached target hand photograph in place and return ONE single photorealistic photo. Apply this manicure: ${requestNote}

Apply the manicure to every fingernail actually visible in the target, keeping polish inside each nail plate and aligning any extension with its finger. Preserve skin texture, tone, pose, anatomy, proportions, lighting, crop, and background. Do not invent hands, fingers, jewelry, props, text, or collages. Omit any existing Finglora corner badge.`,
          });
          parts.push({ inlineData: { mimeType: hand.mimeType, data: hand.base64 } });
        }
      } else if (mode === '5-nail-set') {
        parts.push({ text: `Create a studio photo of exactly five ${nailShape} nails in a single horizontal row, thumb through pinky. For the manicure, use the attached reference if present. ${requestNote} Use a plain light background.` });
        if (reference) parts.push({ inlineData: { mimeType: reference.mimeType, data: reference.base64 } });
      } else {
        parts.push({ text: `Create a photorealistic manicure on one natural human hand. ${reference ? 'Match the attached reference nail art, colors, accent placement and finish.' : ''} ${requestNote} Keep the nails aligned naturally with each finger. No text or additional objects.` });
        if (reference) parts.push({ inlineData: { mimeType: reference.mimeType, data: reference.base64 } });
      }

      return {
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          ...(targetAspectRatio ? { imageConfig: { aspectRatio: targetAspectRatio } } : {}),
        },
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
          observe: {
            traceId: randomUUID(),
            spanName: studioEdit ? `studio_${studioEdit}` : mode === '5-nail-set' ? 'nail_set_generation' : 'hand_tryon_generation',
            distinctId: user?.id,
          },
          body: buildGenerationBody(),
          acceptResult: (json) => {
            const img = getVertexImage(json);
            if (!img?.data) return false;
            if (handAspectRatio && mode === 'hand-tryon') {
              const outRatio = readInlineImageAspectRatio(img.data, img.mimeType);
              if (outRatio && Math.max(outRatio / handAspectRatio, handAspectRatio / outRatio) > 1.45) {
                console.warn('[Finglora generate-nail-art] Rejected distorted/collage aspect ratio:', {
                  handAspectRatio: Number(handAspectRatio.toFixed(2)),
                  outRatio: Number(outRatio.toFixed(2)),
                });
                return false;
              }
            }
            return true;
          },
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
        await captureServerEvent({
          // Guests have no account: send a personless event.
          distinctId: user?.id,
          event: 'tryon_generated',
          properties: {
            mode,
            nail_shape: nailShape,
            studio_edit: studioEdit ?? null,
            has_reference_image: Boolean(reference),
            has_hand_image: Boolean(hand),
            model_used: vertexResult.model,
            is_guest: !user,
            duration_ms: Date.now() - startedAt,
          },
        });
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
