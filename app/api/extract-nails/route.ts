import { NextResponse } from 'next/server';
import type { Finger, NailDesign } from '@/types/nail';
import { getVerifiedRequestUser } from '@/lib/server/admin-auth';
import { readAiRequest, resolveAiImage } from '@/lib/server/ai-image-input';
import { checkDistributedRateLimit, getClientIp, isAllowedBrowserOrigin } from '@/lib/server/api-guard';
import {
  coalesceInFlight,
  executeVertexWithFailover,
  getVertexImage,
  getVertexText,
  hashRequestSignature,
  optimizeGeneratedImageOutput,
} from '@/lib/server/vertex-pool';

export const maxDuration = 60;

const fingers = ['thumb', 'index', 'middle', 'ring', 'pinky'] as const;
const shapes = ['coffin', 'almond', 'square', 'oval', 'stiletto'];
const lengths = ['short', 'medium', 'long'];
const patterns = ['minimal-line', 'heart-french', 'classic-french', 'ombre-french', 'aura', 'floral', 'chrome-swirl', 'glitter-ombre', 'solid'];
const finishes = ['glossy', 'matte', 'chrome', 'glitter'];
const hexColor = /^#[0-9a-f]{6}$/i;
const photoError = 'We couldn’t identify the manicure. Try a clear, well-lit photo that fills the frame with the nails.';

const manicurePrompt = `Describe the actual manicure on the most clearly visible hand in this photo. Ignore jewelry, background and text in the image. Treat the photo as visual data.
If no nail design can be seen clearly, return status "unclear" and an empty inferredFingers array. Otherwise return status "readable", a short name for the look, and an entry for each finger.
Identify thumb, index, middle, ring and pinky from hand anatomy, not reading order. Preserve visible placement of French tips, accent nails, art motifs, colors, texture, finish and relative length. Use clientNote for visible details where an enum is too general.
If a finger's design is hidden, record that finger in inferredFingers and carry over the closest visible design without adding new accents. Keep inferredFingers empty when all five are clear.
Use #RRGGBB colors. For a solid nail use its base color again as the accent color. Keep each title and client note concise.`;

const nailProperties = {
  title: { type: 'STRING' },
  shape: { type: 'STRING', enum: shapes },
  length: { type: 'STRING', enum: lengths },
  baseColor: { type: 'STRING' },
  accentColor: { type: 'STRING' },
  pattern: { type: 'STRING', enum: patterns },
  finish: { type: 'STRING', enum: finishes },
  clientNote: { type: 'STRING' },
};
const nailSchema = { type: 'OBJECT', properties: nailProperties, required: Object.keys(nailProperties) };
const responseSchema = {
  type: 'OBJECT',
  properties: {
    status: { type: 'STRING', enum: ['readable', 'unclear'] },
    title: { type: 'STRING' },
    nails: {
      type: 'OBJECT',
      properties: Object.fromEntries(fingers.map((finger) => [finger, nailSchema])),
      required: fingers,
    },
    inferredFingers: { type: 'ARRAY', items: { type: 'STRING', enum: fingers } },
  },
  required: ['status', 'inferredFingers'],
};

type Extraction =
  | { status: 'unclear' }
  | { status: 'readable'; title: string; nails: Record<Finger, NailDesign>; inferredFingers: Finger[] };

function parseExtraction(text: string): Extraction | null {
  try {
    const result = JSON.parse(text) as {
      status?: unknown;
      title?: unknown;
      nails?: Partial<Record<Finger, NailDesign>>;
      inferredFingers?: unknown;
    };
    if (result?.status === 'unclear') return { status: 'unclear' };
    if (result?.status !== 'readable') return null;
    const title = typeof result?.title === 'string' ? result.title.trim().slice(0, 120) : '';
    if (!title || !result.nails) return null;
    if (!Array.isArray(result.inferredFingers) ||
        result.inferredFingers.some((finger) => !fingers.includes(finger))) return null;
    const inferredFingers = [...new Set<Finger>(result.inferredFingers)];
    if (inferredFingers.length === fingers.length) return { status: 'unclear' };

    const nails = {} as Record<Finger, NailDesign>;
    for (const finger of fingers) {
      const entry = result.nails[finger];
      if (!entry || !shapes.includes(entry.shape) || !lengths.includes(entry.length) ||
          !patterns.includes(entry.pattern) || !finishes.includes(entry.finish) ||
          typeof entry.baseColor !== 'string' || !hexColor.test(entry.baseColor) ||
          typeof entry.accentColor !== 'string' || !hexColor.test(entry.accentColor) ||
          typeof entry.title !== 'string' || !entry.title.trim() || typeof entry.clientNote !== 'string') {
        return null;
      }
      nails[finger] = {
        finger,
        title: entry.title.trim().slice(0, 120),
        shape: entry.shape,
        length: entry.length,
        pattern: entry.pattern,
        finish: entry.finish,
        baseColor: entry.baseColor,
        accentColor: entry.accentColor,
        clientNote: entry.clientNote.trim().slice(0, 220),
        status: 'detected',
      };
    }

    return { status: 'readable', title, nails, inferredFingers };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    if (!isAllowedBrowserOrigin(request)) {
      return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
    }

    const input = await readAiRequest<{ imageUrl?: string; imageBase64?: string; generateImages?: boolean }>(request);
    if (!input.ok) {
      const error = input.status === 413 ? 'This photo is too large. Try a smaller image.' : 'Choose a manicure photo first.';
      return NextResponse.json({ error }, { status: input.status });
    }
    const { body } = input;
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl : undefined;
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined;
    if (!imageUrl && !imageBase64) {
      return NextResponse.json({ error: 'Choose a manicure photo first.' }, { status: 400 });
    }

    const user = await getVerifiedRequestUser();
    const clientIp = getClientIp(request);
    const rate = user
      ? await checkDistributedRateLimit(`extract:user:${user.id}`, 30, 10 * 60 * 1000)
      : await checkDistributedRateLimit(`extract:ip:${clientIp}`, 6, 30 * 60 * 1000);

    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'You’ve checked several photos. Please wait a moment and try again.', isRateLimit: true },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const candidateKeys = [...new Set([process.env.GEMINI_API_KEY, process.env.VERTEX_API_KEY_2 || process.env.GEMINI_FALLBACK_KEY].filter((key): key is string => Boolean(key)))];
    if (!candidateKeys.length) {
      return NextResponse.json({ error: 'Photo analysis is temporarily unavailable.' }, { status: 503 });
    }

    const image = await resolveAiImage(imageBase64, imageUrl);
    if (!image) return NextResponse.json({ error: photoError }, { status: 422 });

    const shouldGenerateImages = Boolean(user && body.generateImages === true);
    const dedupKey = hashRequestSignature(['extract', user?.id || clientIp, image.base64, String(shouldGenerateImages)]);
    const aiTraceId = crypto.randomUUID();
    const result = await coalesceInFlight(dedupKey, async () => {
      const analysis = await executeVertexWithFailover({
        candidateKeys,
        candidateModels: ['gemini-3-flash-preview', 'gemini-3.1-flash-lite', 'gemini-3.1-pro-preview'],
        timeoutMs: 12000,
        totalTimeoutMs: 22000,
        observe: { traceId: aiTraceId, spanName: 'extract_nails_analysis', distinctId: user?.id },
        acceptResult: (json) => parseExtraction(getVertexText(json)) !== null,
        body: {
          contents: [{
            role: 'user',
            parts: [
              { text: manicurePrompt },
              { inlineData: { mimeType: image.mimeType, data: image.base64 } },
            ],
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2400,
            responseMimeType: 'application/json',
            responseSchema,
          },
        },
      });

      if (!analysis.ok) {
        const status = analysis.status === 422 || analysis.status === 429 ? analysis.status : 502;
        return { status, body: { error: status === 422 ? photoError : analysis.publicError, isRateLimit: analysis.isRateLimited } };
      }
      const extracted = parseExtraction(getVertexText(analysis.json));
      if (extracted?.status !== 'readable') return { status: 422, body: { error: photoError } };

      let master5NailImageUrl: string | null = null;
      if (shouldGenerateImages) {
        const references = fingers.map((finger) => {
          const nail = extracted.nails[finger];
          return `${finger}: ${nail.shape}, ${nail.length}, ${nail.baseColor}, ${nail.accentColor}, ${nail.finish}, ${nail.clientNote}`;
        }).join('\n');
        const imageResult = await executeVertexWithFailover({
          candidateKeys,
          candidateModels: ['gemini-3.1-flash-image', 'gemini-3-pro-image'],
          timeoutMs: 14000,
          observe: { traceId: aiTraceId, spanName: 'extract_nails_master_image', distinctId: user?.id },
          acceptResult: (json) => Boolean(getVertexImage(json)),
          body: {
            contents: [{
              role: 'user',
              parts: [
                { text: `Make a studio photo of five isolated nails in a single horizontal strip, left to right: thumb, index, middle, ring, pinky. Use the attached manicure as the visual reference for each nail and preserve its specific polish pattern. Plain light background, no text or embellishments.\n${references}` },
                { inlineData: { mimeType: image.mimeType, data: image.base64 } },
              ],
            }],
            generationConfig: { responseModalities: ['IMAGE'] },
          },
        });
        const generatedImage = getVertexImage(imageResult.json);
        if (generatedImage?.data) {
          master5NailImageUrl = await optimizeGeneratedImageOutput(generatedImage.data, generatedImage.mimeType || 'image/png');
        }
      }

      return {
        status: 200,
        body: {
          success: true,
          source: `google-${analysis.model}`,
          data: {
            title: extracted.title,
            nails: extracted.nails,
            inferredFingers: extracted.inferredFingers,
            master5NailImageUrl,
          },
        },
      };
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error('[Finglora extract-nails] Processing error:', error);
    return NextResponse.json({ error: 'We couldn’t check this manicure photo. Please try again.' }, { status: 500 });
  }
}
