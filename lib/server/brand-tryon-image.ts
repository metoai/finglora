import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { TRYON_BRAND_JPEG_HEADER } from '@/lib/tryon-image-brand';

const watermarkPath = path.join(process.cwd(), 'public', 'assets', 'finglora-tryon-watermark.png');
let watermarkSource: Promise<Buffer> | undefined;

export async function brandTryOnImage(base64: string): Promise<string> {
  const { data, info } = await sharp(Buffer.from(base64, 'base64'), { limitInputPixels: 36_000_000 })
    .rotate()
    .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const shortSide = Math.min(info.width, info.height);
  const margin = Math.max(12, Math.round(shortSide * 0.032));
  const maxBadgeWidth = Math.max(1, info.width - margin * 2);
  const maxBadgeHeight = Math.max(1, info.height - margin * 2);
  const targetWidth = Math.min(maxBadgeWidth, Math.max(110, Math.round(shortSide * 0.32)));

  watermarkSource ??= readFile(watermarkPath).catch((error) => {
    watermarkSource = undefined;
    throw error;
  });

  const badge = await sharp(await watermarkSource)
    .resize({
      width: targetWidth,
      height: maxBadgeHeight,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .png()
    .toBuffer({ resolveWithObject: true });

  const jpeg = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .composite([
      {
        input: badge.data,
        left: Math.max(0, Math.min(margin, info.width - badge.info.width)),
        top: Math.max(0, info.height - badge.info.height - margin),
      },
    ])
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer();

  const branded = Buffer.concat([Buffer.from(TRYON_BRAND_JPEG_HEADER, 'latin1'), jpeg.subarray(2)]);
  return `data:image/jpeg;base64,${branded.toString('base64')}`;
}
