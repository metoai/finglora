import sharp from 'sharp';
import { resolveCachedPublicImageBase64, safeCachedFetchRemoteImageBase64 } from './vertex-pool';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_IMAGE_SIDE = 1600;
const MAX_REQUEST_BYTES = 4 * 1024 * 1024;
const supportedFormats = new Set(['jpeg', 'png', 'webp']);

export async function readAiRequest<T>(request: Request): Promise<
  { ok: true; body: T } | { ok: false; status: 400 | 413 }
> {
  if (!request.body) return { ok: false, status: 400 };
  if (Number(request.headers.get('content-length')) > MAX_REQUEST_BYTES) {
    return { ok: false, status: 413 };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_REQUEST_BYTES) {
        await reader.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
    const body = JSON.parse(Buffer.concat(chunks, length).toString('utf8'));
    return body && typeof body === 'object' && !Array.isArray(body)
      ? { ok: true, body }
      : { ok: false, status: 400 };
  } catch {
    return { ok: false, status: 400 };
  } finally {
    reader.releaseLock();
  }
}

export async function resolveAiImage(
  base64Input?: string,
  urlInput?: string
): Promise<{ base64: string; mimeType: string; width: number; height: number } | null> {
  const inline = typeof base64Input === 'string'
    ? base64Input.replace(/^data:image\/[\w.+-]+;base64,/i, '')
    : '';
  if (inline && inline.length <= Math.ceil(MAX_IMAGE_BYTES / 3) * 4 && /^[a-z\d+/]+={0,2}$/i.test(inline)) {
    const result = await prepareAiImage(inline);
    if (result) return result;
  }

  if (typeof urlInput !== 'string' || urlInput.length > 2048) return null;
  const original = urlInput.startsWith('/')
    ? await resolveCachedPublicImageBase64(urlInput)
    : await safeCachedFetchRemoteImageBase64(urlInput);

  return original ? prepareAiImage(original.base64) : null;
}

async function prepareAiImage(
  base64: string
): Promise<{ base64: string; mimeType: string; width: number; height: number } | null> {
  try {
    const bytes = Buffer.from(base64, 'base64');
    if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return null;

    const image = sharp(bytes, { limitInputPixels: 36_000_000 });
    const { width, height, format, orientation, pages } = await image.metadata();
    if (!width || !height || width < 96 || height < 96 || !format || format === 'svg') return null;

    if (supportedFormats.has(format) && Math.max(width, height) <= MAX_IMAGE_SIDE &&
        (!orientation || orientation === 1) && (!pages || pages === 1)) {
      return { base64, mimeType: `image/${format}`, width, height };
    }

    const { data, info } = await image
      .rotate()
      .resize({ width: MAX_IMAGE_SIDE, height: MAX_IMAGE_SIDE, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 91, chromaSubsampling: '4:4:4' })
      .toBuffer({ resolveWithObject: true });

    return {
      base64: data.toString('base64'),
      mimeType: 'image/jpeg',
      width: info.width,
      height: info.height,
    };
  } catch {
    return null;
  }
}
