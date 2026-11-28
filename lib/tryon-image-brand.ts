// JPEG start-of-image marker followed by a comment segment identifying our watermark.
export const TRYON_BRAND_JPEG_HEADER = '\xff\xd8\xff\xfe\x00\x0eFinglora v1!';
export const TRYON_BRAND_JPEG_BASE64 = btoa(TRYON_BRAND_JPEG_HEADER);
