import { TRYON_BRAND_JPEG_BASE64, TRYON_BRAND_JPEG_HEADER } from '@/lib/tryon-image-brand';
import { hasExplicitSpecs, type SimpleTechSummary } from '@/lib/services/share-look';

/**
 * Editorial Export Service for Finglora
 * Generates high-resolution branded images with luxury Finglora branding
 * and enables direct downloading & native sharing to social media stories (Instagram, TikTok, WhatsApp).
 */

export interface EditorialExportOptions {
  designTitle?: string;
  category?: string;
  filename?: string;
  storyAspect?: boolean; // 9:16 story layout or natural aspect
}

export interface BrandedImageResult {
  blob: Blob;
  dataUrl: string;
  file: File;
}

/**
 * Loads any local/data/remote image safely for HTMLCanvasElement rendering without CORS cache taint.
 */
async function loadImageForCanvas(imageUrl: string) {
  let objectUrlToRevoke: string | null = null;
  let resolvedSrc = imageUrl;
  let hasBranding = imageUrl.startsWith(`data:image/jpeg;base64,${TRYON_BRAND_JPEG_BASE64}`);

  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://') || imageUrl.startsWith('blob:')) {
    try {
      const res = await fetch(imageUrl, { mode: 'cors', credentials: 'omit' });
      if (res.ok) {
        const blob = await res.blob();
        const header = new Uint8Array(await blob.slice(0, TRYON_BRAND_JPEG_HEADER.length).arrayBuffer());
        hasBranding = String.fromCharCode(...header) === TRYON_BRAND_JPEG_HEADER;
        objectUrlToRevoke = URL.createObjectURL(blob);
        resolvedSrc = objectUrlToRevoke;
      }
    } catch {
      // Fall back to direct image load with crossOrigin below
    }
  }

  const img = new Image();
  if (!resolvedSrc.startsWith('blob:') && !resolvedSrc.startsWith('data:')) {
    img.crossOrigin = 'anonymous';
  }

  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load image for export'));
      img.src = resolvedSrc;
    });
    return { img, hasBranding };
  } finally {
    if (objectUrlToRevoke) {
      // Delay revocation slightly so browser decoder retains bitmap cleanly
      setTimeout(() => {
        try {
          URL.revokeObjectURL(objectUrlToRevoke!);
        } catch {
          // ignore
        }
      }, 1000);
    }
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radius);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export async function createTechCardFile(imageUrl: string, summary: SimpleTechSummary, note: string): Promise<File> {
  const [{ img }, { img: logo }] = await Promise.all([
    loadImageForCanvas(imageUrl),
    loadImageForCanvas('/assets/finglora-wordmark-ui.webp'),
  ]);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create the card');

  const width = 960;
  const inset = 40;
  const contentWidth = width - inset * 2;
  const scale = Math.min(contentWidth / img.naturalWidth, 880 / img.naturalHeight);
  const photoWidth = Math.round(img.naturalWidth * scale);
  const photoHeight = Math.round(img.naturalHeight * scale);
  const photoTop = 135;
  const specTop = photoTop + photoHeight + 24;
  const textFont = '26px system-ui, sans-serif';
  ctx.font = textFont;
  const lines = note ? note.split('\n').flatMap((paragraph) => {
    const wrapped: string[] = [];
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width <= contentWidth) {
        line = next;
        continue;
      }
      if (line) wrapped.push(line);
      line = '';
      for (const character of word) {
        if (ctx.measureText(line + character).width > contentWidth) {
          wrapped.push(line);
          line = '';
        }
        line += character;
      }
    }
    return [...wrapped, line];
  }) : [];
  const noteHeight = lines.length ? 54 + lines.length * 38 : 0;

  canvas.width = width;
  canvas.height = specTop + 102 + noteHeight + 52;
  ctx.fillStyle = '#FAF7F2';
  ctx.fillRect(0, 0, width, canvas.height);
  ctx.drawImage(logo, inset, 32, 184, 184 * logo.naturalHeight / logo.naturalWidth);
  ctx.fillStyle = '#BE185D';
  ctx.textAlign = 'right';
  ctx.font = '600 25px system-ui, sans-serif';
  ctx.fillText('Nail tech brief', width - inset, 75);

  ctx.save();
  drawRoundedRectPath(ctx, (width - photoWidth) / 2, photoTop, photoWidth, photoHeight, 22);
  ctx.clip();
  ctx.drawImage(img, (width - photoWidth) / 2, photoTop, photoWidth, photoHeight);
  ctx.restore();

  ctx.fillStyle = '#FDF2F8';
  drawRoundedRectPath(ctx, inset, specTop, contentWidth, 96, 18);
  ctx.fill();
  ctx.textAlign = 'center';
  if (hasExplicitSpecs(summary)) {
    [['Shape', summary.shape], ['Length', summary.length], ['Finish', summary.finish]].forEach(([label, value], index) => {
      const x = inset + contentWidth * (index + 0.5) / 3;
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillStyle = '#57534e';
      ctx.fillText(label, x, specTop + 35);
      ctx.font = '600 27px system-ui, sans-serif';
      ctx.fillStyle = '#1c1917';
      ctx.fillText(value, x, specTop + 70, contentWidth / 3 - 22);
    });
  } else {
    ctx.font = '600 25px system-ui, sans-serif';
    ctx.fillStyle = '#1c1917';
    ctx.fillText('Copy this photo', width / 2, specTop + 38);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#57534e';
    ctx.fillText('Same shape, length, polish colors & nail art shown above', width / 2, specTop + 71, contentWidth - 40);
  }

  if (lines.length) {
    ctx.textAlign = 'left';
    ctx.font = '600 25px system-ui, sans-serif';
    ctx.fillText('Note for your nail tech', inset, specTop + 132);
    ctx.font = textFont;
    lines.forEach((line, index) => ctx.fillText(line, inset, specTop + 171 + index * 38, contentWidth));
  }
  ctx.textAlign = 'center';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillStyle = '#57534e';
  ctx.fillText('finglora.com', width / 2, canvas.height - 22);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((file) => file ? resolve(file) : reject(new Error('Could not save the card')), 'image/png');
  });
  return new File([blob], 'finglora-nail-tech-card.png', { type: 'image/png' });
}

/**
 * Renders a high-resolution canvas with the manicured hand image
 * and the subtle luxury Finglora editorial watermark.
 */
export async function generateBrandedEditorialImage(
  imageUrl: string,
  options: EditorialExportOptions = {}
): Promise<BrandedImageResult> {
  const {
    filename = 'finglora-studio-look.jpg',
    storyAspect = false,
  } = options;

  const { img, hasBranding } = await loadImageForCanvas(imageUrl);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create canvas 2D context');

  // Determine export dimensions
  const baseWidth = Math.max(1080, img.naturalWidth || 1080);

  if (storyAspect) {
    // 9:16 Instagram/TikTok story format (1080 x 1920)
    canvas.width = 1080;
    canvas.height = 1920;

    ctx.fillStyle = '#181416';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const imgAspect = (img.naturalWidth || 1) / (img.naturalHeight || 1);
    const targetAspect = 1080 / 1920;

    let sWidth = img.naturalWidth;
    let sHeight = img.naturalHeight;
    let sx = 0;
    let sy = 0;

    if (hasBranding) {
      const scale = Math.min(canvas.width / sWidth, canvas.height / sHeight);
      const width = sWidth * scale;
      const height = sHeight * scale;
      ctx.drawImage(img, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    } else if (imgAspect > targetAspect) {
      sWidth = img.naturalHeight * targetAspect;
      sx = (img.naturalWidth - sWidth) / 2;
    } else {
      sHeight = img.naturalWidth / targetAspect;
      sy = (img.naturalHeight - sHeight) / 2;
    }

    if (!hasBranding) {
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
    }
  } else {
    // Natural aspect ratio (scaled up to high-res min 1080px width)
    const scale = baseWidth / (img.naturalWidth || 1080);
    canvas.width = baseWidth;
    canvas.height = Math.round((img.naturalHeight || 1440) * scale);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }

  if (!hasBranding) {
    const { img: logo } = await loadImageForCanvas('/assets/finglora-calligraphic-wordmark.png');
    const w = canvas.width;
    const h = canvas.height;

    // Subtle Luxury Editorial Finglora Watermark
    const badgeHeight = Math.max(54, Math.round(w * 0.056));
    const logoHeight = Math.round(badgeHeight * 0.72);
    const logoWidth = logoHeight * logo.naturalWidth / logo.naturalHeight;
    const domainSize = Math.round(badgeHeight * 0.31);

    ctx.font = `500 ${domainSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const domainWidth = ctx.measureText('finglora.com').width;
    const dotWidth = ctx.measureText('·').width;

    const gap = Math.round(badgeHeight * 0.18);
    const padX = Math.round(badgeHeight * 0.42);
    const totalContentWidth = logoWidth + gap + dotWidth + gap + domainWidth;
    const badgeWidth = Math.round(totalContentWidth + padX * 2);

    // Position: centered at bottom with comfortable margin (above story safe zone when in 9:16)
    const badgeX = Math.round((w - badgeWidth) / 2);
    const badgeY = storyAspect
      ? h - badgeHeight - 140
      : h - badgeHeight - Math.round(w * 0.042);

    ctx.save();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.strokeStyle = 'rgba(24, 20, 22, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;

    drawRoundedRectPath(ctx, badgeX, badgeY, badgeWidth, badgeHeight, badgeHeight / 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const centerY = badgeY + badgeHeight / 2;
    let curX = badgeX + padX;

    ctx.drawImage(logo, curX, centerY - logoHeight / 2, logoWidth, logoHeight);
    curX += logoWidth + gap;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#78716c';
    ctx.font = `500 ${domainSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText('·', curX, centerY);
    curX += dotWidth + gap;

    ctx.fillStyle = '#44403c';
    ctx.font = `500 ${domainSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText('finglora.com', curX, centerY);

    ctx.restore();
  }

  const blob = await new Promise<Blob>((res, rej) => {
    canvas.toBlob(
      (b) => {
        if (b) res(b);
        else rej(new Error('Failed to encode image to blob'));
      },
      'image/jpeg',
      0.95
    );
  });

  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const file = new File([blob], filename, { type: 'image/jpeg' });

  return { blob, dataUrl, file };
}

/**
 * Downloads the branded editorial image directly to the user's device
 */
export async function downloadEditorialImage(
  imageUrl: string,
  options: EditorialExportOptions = {}
): Promise<void> {
  const result = await generateBrandedEditorialImage(imageUrl, options);
  const link = document.createElement('a');
  link.download = options.filename || 'finglora-studio-look.jpg';
  link.href = URL.createObjectURL(result.blob);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export interface ShareToSocialResult {
  success: boolean;
  mode: 'shared' | 'dialog' | 'cancelled';
  file?: File;
  dataUrl?: string;
  shareUrl: string;
  shareText: string;
}

/**
 * Shares to native social media stories/posts (Instagram, Telegram, X, WhatsApp, etc.)
 * via the Web Share API.
 */
export async function shareToStoryOrSocial(
  imageUrl: string,
  options: EditorialExportOptions & { shareText?: string } = {}
): Promise<ShareToSocialResult> {
  const result = await generateBrandedEditorialImage(imageUrl, {
    storyAspect: options.storyAspect ?? true,
    ...options,
  });

  const shareUrl =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://finglora.com';
  const shareText = options.shareText || 'Created with Finglora (finglora.com)';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [result.file] })) {
      try {
        await navigator.share({
          files: [result.file],
        });
        return {
          success: true,
          mode: 'shared',
          file: result.file,
          dataUrl: result.dataUrl,
          shareUrl,
          shareText,
        };
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') {
          return {
            success: false,
            mode: 'cancelled',
            file: result.file,
            dataUrl: result.dataUrl,
            shareUrl,
            shareText,
          };
        }
      }
    }
  }

  return {
    success: true,
    mode: 'dialog',
    file: result.file,
    dataUrl: result.dataUrl,
    shareUrl,
    shareText,
  };
}
