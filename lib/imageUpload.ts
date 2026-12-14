export const IMAGE_ONLY_ERROR =
  'Images only. Upload, drop, or paste a JPG, PNG, or WebP image.';

const MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024;
const SUPPORTED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i;

export type ImageValidationResult =
  | { valid: true }
  | { valid: false; reason: string };

/** Returns true only for raster image files (never SVG, PDF, video, audio, or text). */
export function isSupportedImageFile(file: File | null | undefined): file is File {
  if (!file) return false;
  if (file.type) {
    return file.type.startsWith('image/') && file.type !== 'image/svg+xml';
  }
  return SUPPORTED_IMAGE_EXT_RE.test(file.name);
}

/** Validates image MIME type, size limit, and decodable pixel dimensions via an Image element. */
export async function validateImageUploadFile(
  file: File,
  options: { minDimension?: number; subject?: string } = {}
): Promise<ImageValidationResult> {
  const { minDimension = 120, subject = 'photo' } = options;

  if (!isSupportedImageFile(file)) {
    return { valid: false, reason: IMAGE_ONLY_ERROR };
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      reason: 'Image is too large (max 20MB). Please choose a smaller image.',
    };
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const timer = setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      resolve({ valid: true });
    }, 3000);

    img.onload = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      if (img.naturalWidth < minDimension || img.naturalHeight < minDimension) {
        resolve({
          valid: false,
          reason:
            minDimension >= 240
              ? 'Photo resolution is too low for crisp nails. Please upload a clearer hand photo.'
              : `Image is too small. Please choose a clearer ${subject}.`,
        });
      } else {
        resolve({ valid: true });
      }
    };

    img.onerror = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      resolve({
        valid: false,
        reason: 'Could not read image file. Please try another photo.',
      });
    };

    img.src = objectUrl;
  });
}

/** Extracts a single supported image File from drag-and-drop or clipboard DataTransfer objects. */
export function extractImageFileFromDataTransfer(
  dataTransfer: DataTransfer | null | undefined,
  options: { rejectTextWithoutFiles?: boolean } = {}
): { file: File | null; rejectedNonImage: boolean; hasData: boolean } {
  if (!dataTransfer) {
    return { file: null, rejectedNonImage: false, hasData: false };
  }

  const candidates: File[] = [];
  if (dataTransfer.files && dataTransfer.files.length > 0) {
    candidates.push(...Array.from(dataTransfer.files));
  }
  if (dataTransfer.items && dataTransfer.items.length > 0) {
    for (const item of Array.from(dataTransfer.items)) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) candidates.push(f);
      }
    }
  }

  const validImage = candidates.find((file) => isSupportedImageFile(file));
  if (validImage) {
    return { file: validImage, rejectedNonImage: false, hasData: true };
  }

  if (candidates.length > 0) {
    return { file: null, rejectedNonImage: true, hasData: true };
  }

  const hasItems = (dataTransfer.items?.length ?? 0) > 0 || (dataTransfer.types?.length ?? 0) > 0;
  return {
    file: null,
    rejectedNonImage: Boolean(options.rejectTextWithoutFiles && hasItems),
    hasData: hasItems,
  };
}
