import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { PHOTO_FOLLOW_SUMMARY, hasExplicitSpecs } from '@/lib/services/share-look';

const SUPABASE_TRYON_PREFIX =
  'https://xwfazcaxniogiyyaovau.supabase.co/storage/v1/object/public/try-on-captures/';

function sanitizeImageUrl(rawCap?: string, rawImg?: string): string | null {
  if (rawCap && /^[a-z0-9_-]+\/[a-z0-9_-]+\.jpe?g$/i.test(rawCap)) {
    return `${SUPABASE_TRYON_PREFIX}${rawCap}`;
  }
  if (!rawImg || rawImg.length > 2048) return null;
  try {
    const url = new URL(rawImg);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export default async function SharedLookPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (key: string, maxLength: number) => {
    const val = sp[key];
    return typeof val === 'string' ? val.trim().slice(0, maxLength) : '';
  };

  const title = pick('t', 120) || 'Custom Manicure';
  const shape = pick('s', 48) || 'almond';
  const length = pick('l', 48) || 'medium';
  const finish = pick('f', 48) || 'glossy';
  const explicitSpecs = hasExplicitSpecs({ shape, length, finish });
  const colors = pick('c', 60)
    .split(',')
    .map((c) => c.trim())
    .filter((c) => /^#[0-9A-Fa-f]{3,8}$/.test(c))
    .slice(0, 4);
  const note =
    pick('n', 220) ||
    (explicitSpecs
      ? `${shape} shape, ${length} length with a ${finish} top coat.`
      : PHOTO_FOLLOW_SUMMARY);
  const photoUrl = sanitizeImageUrl(pick('cap', 180), pick('img', 2049));
  const setParam = pick('set', 80);

  const tryOnParams = new URLSearchParams();
  if (setParam) {
    tryOnParams.set('set', setParam);
  } else {
    tryOnParams.set('title', title);
    if (photoUrl) {
      tryOnParams.set('inspo_img', photoUrl);
    }
  }
  if (explicitSpecs && shape) {
    tryOnParams.set('shape', shape.toLowerCase());
  }
  const tryOnHref = `/tryon?${tryOnParams.toString()}`;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A1C] flex flex-col justify-between p-4 sm:p-6">
      <header className="w-full max-w-md mx-auto flex items-center justify-between py-2">
        <Link href="/" className="inline-flex items-center">
          <BrandLogo size="sm" />
        </Link>
        <Link
          href={tryOnHref}
          className="h-9 px-3.5 rounded-full bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Try On</span>
        </Link>
      </header>

      <main className="w-full max-w-md mx-auto my-6 bg-white rounded-3xl border border-stone-200/80 shadow-sm overflow-hidden">
        {photoUrl ? (
          <div className="aspect-[3/4] w-full bg-stone-100 overflow-hidden">
            <img
              src={photoUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="py-12 px-6 bg-stone-50 text-center text-xs text-stone-400 border-b border-stone-100">
            No preview photo attached
          </div>
        )}

        <div className="p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <span className="text-[10px] font-medium uppercase tracking-wider text-stone-400">
              Nail Tech Card
            </span>
            <h1 className="font-serif text-xl sm:text-2xl font-medium text-stone-900">
              {title}
            </h1>
          </div>

          {explicitSpecs ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-stone-200/80 text-stone-700 capitalize">
                Shape: <strong className="font-semibold text-stone-900">{shape}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-stone-200/80 text-stone-700 capitalize">
                Length: <strong className="font-semibold text-stone-900">{length}</strong>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#FAF7F2] border border-stone-200/80 text-stone-700 capitalize">
                Finish: <strong className="font-semibold text-stone-900">{finish}</strong>
              </span>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FDF2F8] px-3.5 py-2.5 text-xs text-stone-800">
              <strong className="font-semibold text-stone-900">Copy this photo:</strong> same shape, length, polish colors &amp; nail art shown above.
            </div>
          )}

          {colors.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {colors.map((hex) => (
                <div
                  key={hex}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-50 border border-stone-200/80 text-[11px] font-mono text-stone-700"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: hex }}
                  />
                  <span>{hex}</span>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed pt-1 border-t border-stone-100">
            {note}
          </p>

          <Link
            href={tryOnHref}
            className="w-full h-11 rounded-2xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition active:scale-95"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Try This Look on Your Own Hand</span>
          </Link>
        </div>
      </main>

      <footer className="w-full max-w-md mx-auto flex items-center justify-center gap-3 text-[11px] text-stone-400 py-2">
        <Link href="/" className="hover:text-stone-700 transition">
          finglora.com
        </Link>
        <span>·</span>
        <Link href="/free-tryon" className="hover:text-[#E0246A] transition">
          Try On Free
        </Link>
      </footer>
    </div>
  );
}
