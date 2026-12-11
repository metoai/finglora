import React, { useState } from 'react';
import { X, Check, Copy, Share2 } from 'lucide-react';
import { SimpleTechSummary } from '@/lib/services/share-look';
import { SocialBrandIcon } from './SocialBrandIcon';
import { generateBrandedEditorialImage } from '@/lib/services/editorial-export';
import { SITE_URL } from '@/lib/site';

export interface SocialShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl?: string | null;
  designTitle?: string;
  shareUrl?: string;
  techSummary?: SimpleTechSummary | null;
  onDownloadFallback?: () => void;
}

export function SocialShareModal({
  isOpen,
  onClose,
  imageUrl,
  designTitle = 'Finglora Manicure',
  shareUrl,
  techSummary,
  onDownloadFallback,
}: SocialShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [sharingPhoto, setSharingPhoto] = useState(false);
  const [activeActionNote, setActiveActionNote] = useState<string | null>(null);

  if (!isOpen) return null;

  const resolvedUrl =
    shareUrl || (typeof window !== 'undefined' ? window.location.href : SITE_URL);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      setActiveActionNote('Link copied');
      setTimeout(() => {
        setCopied(false);
        setActiveActionNote(null);
      }, 2200);
    } catch {
      setActiveActionNote('Could not copy link');
      setTimeout(() => setActiveActionNote(null), 2200);
    }
  };

  const handleShareTelegram = () => {
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(resolvedUrl)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleShareX = () => {
    window.open(
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(resolvedUrl)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleShareWhatsApp = () => {
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(resolvedUrl)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleShareInstagram = async () => {
    if (onDownloadFallback) {
      onDownloadFallback();
      setActiveActionNote('Branded photo saved — upload directly to Instagram.');
      setTimeout(() => setActiveActionNote(null), 3500);
    } else {
      window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
    }
  };

  const handleSharePhotoOnly = async () => {
    if (imageUrl && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setSharingPhoto(true);
      try {
        let fileToShare: File;
        try {
          const branded = await generateBrandedEditorialImage(imageUrl, {
            designTitle,
            filename: 'finglora-manicure.jpg',
            storyAspect: true,
          });
          fileToShare = branded.file;
        } catch {
          const res = await fetch(imageUrl);
          const blob = await res.blob();
          fileToShare = new File([blob], 'finglora-manicure.jpg', {
            type: blob.type || 'image/jpeg',
          });
        }

        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [fileToShare] })) {
          await navigator.share({ files: [fileToShare] });
          onClose();
          return;
        }
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') return;
      } finally {
        setSharingPhoto(false);
      }
    }

    if (onDownloadFallback) {
      onDownloadFallback();
      setActiveActionNote('Branded photo saved to your device');
      setTimeout(() => setActiveActionNote(null), 2200);
    }
  };

  const specLine = techSummary
    ? `${techSummary.shape} • ${techSummary.length} • ${techSummary.finish}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-stone-200/90 space-y-4 animate-in zoom-in-95 duration-150 relative select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Header */}
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg font-medium text-stone-900 tracking-tight">
            Share Look
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition cursor-pointer"
            aria-label="Close share modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Minimal Card: Generated Photo + Simple Tech Description */}
        <div className="rounded-2xl bg-[#FAF7F2] border border-stone-200/70 p-3 space-y-2.5">
          {imageUrl && (
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-stone-100">
              <img src={imageUrl} alt={designTitle} className="w-full h-full object-cover" />
            </div>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-stone-900 truncate">
                {techSummary?.title || designTitle}
              </h4>
              {specLine && (
                <span className="text-[10px] text-stone-500 capitalize shrink-0">
                  {specLine}
                </span>
              )}
            </div>
            {techSummary?.description && (
              <p className="text-[11px] text-stone-600 leading-relaxed line-clamp-2">
                {techSummary.description}
              </p>
            )}
          </div>
        </div>

        {activeActionNote && (
          <div className="py-2 px-3 rounded-xl bg-rose-50 border border-rose-200/80 text-[11px] text-[#E0246A] font-medium text-center">
            {activeActionNote}
          </div>
        )}

        {/* Primary Actions: Share Photo Only + Copy Link */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleSharePhotoOnly}
            disabled={sharingPhoto}
            className="h-10 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95 shadow-xs disabled:opacity-60"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{sharingPhoto ? 'Preparing...' : 'Share Photo'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="h-10 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer active:scale-95"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
          </button>
        </div>

        {/* Social App Quick Row */}
        <div className="grid grid-cols-4 gap-2 pt-1 border-t border-stone-100">
          <button
            type="button"
            onClick={handleShareInstagram}
            className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-stone-50 transition cursor-pointer group"
            title="Share to Instagram"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform">
              <SocialBrandIcon brand="Instagram" className="w-5 h-5 fill-current" />
            </div>
            <span className="text-[10px] font-medium text-stone-600">Instagram</span>
          </button>

          <button
            type="button"
            onClick={handleShareTelegram}
            className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-stone-50 transition cursor-pointer group"
            title="Share to Telegram"
          >
            <div className="w-9 h-9 rounded-xl bg-[#229ED9] flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform">
              <SocialBrandIcon brand="Telegram" className="w-5 h-5 fill-current -translate-x-[1px]" />
            </div>
            <span className="text-[10px] font-medium text-stone-600">Telegram</span>
          </button>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-stone-50 transition cursor-pointer group"
            title="Share to WhatsApp"
          >
            <div className="w-9 h-9 rounded-xl bg-[#25D366] flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform">
              <SocialBrandIcon brand="WhatsApp" className="w-5 h-5 fill-current" />
            </div>
            <span className="text-[10px] font-medium text-stone-600">WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={handleShareX}
            className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-stone-50 transition cursor-pointer group"
            title="Share to X"
          >
            <div className="w-9 h-9 rounded-xl bg-black flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform">
              <SocialBrandIcon brand="X" className="w-4 h-4 fill-current" />
            </div>
            <span className="text-[10px] font-medium text-stone-600">X</span>
          </button>
        </div>
      </div>
    </div>
  );
}
