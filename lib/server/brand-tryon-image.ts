import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { TRYON_BRAND_JPEG_HEADER } from '@/lib/tryon-image-brand';

const wordmarkPath = path.join(process.cwd(), 'public', 'assets', 'finglora-calligraphic-wordmark.png');
let wordmarkSource: Promise<Buffer> | undefined;

export async function brandTryOnImage(base64: string): Promise<string> {
  const { data, info } = await sharp(Buffer.from(base64, 'base64'), { limitInputPixels: 36_000_000 })
    .rotate()
    .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const shortSide = Math.min(info.width, info.height);
  const badgeWidth = Math.max(1, Math.round(shortSide * 0.27));
  const logoHeight = Math.max(1, Math.round(badgeWidth / 3));
  const height = Math.max(logoHeight, Math.round(badgeWidth * 0.46));
  const margin = Math.round(shortSide * 0.035);
  wordmarkSource ??= readFile(wordmarkPath).catch((error) => {
    wordmarkSource = undefined;
    throw error;
  });
  const wordmark = await sharp(await wordmarkSource)
    .resize(badgeWidth, logoHeight, { fit: 'contain', background: '#ffffff' })
    .png()
    .toBuffer();

  const address = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${badgeWidth}" height="${height}"
      viewBox="0 0 100 46" preserveAspectRatio="none">
      <text x="50" y="41" text-anchor="middle" fill="#44403c" font-family="sans-serif" font-size="9">finglora.com</text>
    </svg>
  `);
  const watermark = await sharp({ create: {
    width: badgeWidth, height, channels: 3, background: '#ffffff',
  } })
    .composite([
      { input: wordmark, left: 0, top: 0 },
      { input: address, left: 0, top: 0 },
    ])
    .png()
    .toBuffer();

  const jpeg = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: info.channels },
  })
    .composite([{
      input: watermark,
      left: margin,
      top: info.height - height - margin,
    }])
    .jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' })
    .toBuffer();

  const branded = Buffer.concat([Buffer.from(TRYON_BRAND_JPEG_HEADER, 'latin1'), jpeg.subarray(2)]);
  return `data:image/jpeg;base64,${branded.toString('base64')}`;
}
