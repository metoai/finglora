'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Copy, Download, Share2, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { SocialBrandIcon, type SocialBrand } from './SocialBrandIcon';
import { createTechCardFile } from '@/lib/services/editorial-export';
import {
  PHOTO_FOLLOW_SUMMARY,
  buildSharedLookUrl,
  hasExplicitSpecs,
  type SimpleTechSummary,
} from '@/lib/services/share-look';

const NOTE_LIMIT = 220;
const SECONDARY = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-center text-sm font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50';
const SOCIAL_APPS: { name: SocialBrand; colors: string; website?: string }[] = [
  { name: 'WhatsApp', colors: 'bg-[#128547] text-white' },
  { name: 'Telegram', colors: 'bg-[#147DB5] text-white', website: 'https://web.telegram.org/' },
  { name: 'Instagram', colors: 'bg-[#C32AA3] text-white', website: 'https://www.instagram.com/direct/inbox/' },
  { name: 'Messenger', colors: 'bg-[#0866FF] text-white', website: 'https://www.facebook.com/messages/' },
  { name: 'Facebook', colors: 'bg-[#0866FF] text-white', website: 'https://www.facebook.com/' },
  { name: 'Snapchat', colors: 'bg-[#FFFC00] text-black', website: 'https://www.snapchat.com/web/' },
  { name: 'TikTok', colors: 'bg-[#171717] text-white', website: 'https://www.tiktok.com/' },
  { name: 'X', colors: 'bg-black text-white', website: 'https://x.com/messages' },
];

interface ShowToTechModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  shareImageUrl?: string | null;
  summary: SimpleTechSummary;
}

export function ShowToTechModal({ isOpen, imageUrl, ...props }: ShowToTechModalProps) {
  return isOpen && imageUrl ? <TechCard key={imageUrl} imageUrl={imageUrl} {...props} /> : null;
}

function TechCard({ onClose, imageUrl, shareImageUrl, summary }: Omit<ShowToTechModalProps, 'isOpen'>) {
  const titleId = useId();
  const noteId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState(() => summary.technique.slice(0, NOTE_LIMIT));
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [showCopyText, setShowCopyText] = useState(false);
  const [destination, setDestination] = useState<{ name: SocialBrand; website: string }>();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const editedNote = note.trim();
  const showSpecGrid = hasExplicitSpecs(summary);
  const specs = [['Shape', summary.shape], ['Length', summary.length], ['Finish', summary.finish]];
  const photo = shareImageUrl || imageUrl;
  const publicPreview = photo.startsWith('https://')
    ? buildSharedLookUrl(photo, { ...summary, technique: editedNote, colors: [] })
    : undefined;
  const techDetails = [
    summary.title,
    ...(showSpecGrid
      ? specs.map(([label, value]) => `${label}: ${value}`)
      : [PHOTO_FOLLOW_SUMMARY]),
    editedNote,
  ].filter(Boolean).join('\n');
  const shareText = [techDetails, publicPreview].filter(Boolean).join('\n\n');

  const copyDetails = async (app?: { name: SocialBrand; website: string }) => {
    setDestination(app);
    try {
      await navigator.clipboard.writeText(shareText);
      setShowCopyText(false);
      setFeedback(app ? `Details copied. Paste them into ${app.name}.` : 'Details copied.');
    } catch {
      setShowCopyText(true);
      setFeedback('Select and copy the details below.');
    }
  };

  const shareCard = async (downloadOnly = false) => {
    if (exporting) return;
    setExporting(true);
    setFeedback('');
    setDestination(undefined);
    setShowCopyText(false);

    try {
      const file = await createTechCardFile(imageUrl, summary, editedNote);
      if (!downloadOnly && navigator.share && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ title: 'Finglora Nail Tech Card', text: techDetails, files: [file] });
          return;
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') return;
        }
      }

      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFeedback('Card saved. Attach it in a message to your nail tech.');
    } catch {
      setFeedback('Couldn’t prepare the card. You can still copy the details.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-[#FAF7F2] text-stone-900 backdrop:bg-black/50 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
    >
      <div className="mx-auto max-w-lg space-y-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">
        <header className="flex items-center justify-between gap-3">
          <BrandLogo size="sm" />
          <button type="button" onClick={onClose} aria-label="Close nail tech card" className="grid size-11 shrink-0 place-items-center rounded-full border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry">
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>
        <section className="space-y-3 rounded-3xl border border-stone-200 bg-white p-3 sm:p-4">
          <div className="px-1">
            <h2 id={titleId} className="font-serif text-2xl leading-tight text-stone-950">Show to Nail Tech</h2>
            <p className="mt-1 break-words text-sm text-stone-600">{summary.title}</p>
          </div>
          <img src={imageUrl} alt="Manicure preview for your nail tech" className="max-h-[38dvh] w-full rounded-2xl bg-stone-50 object-contain" />
          {showSpecGrid ? (
            <dl className="grid grid-cols-3 divide-x divide-pink-100 rounded-2xl bg-berry-soft py-2">
              {specs.map(([label, value]) => (
                <div key={label} className="min-w-0 px-2 text-center">
                  <dt className="text-xs text-stone-600">{label}</dt>
                  <dd className="mt-0.5 break-words text-sm font-semibold text-stone-950">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="rounded-2xl bg-berry-soft px-3.5 py-2.5 text-center">
              <p className="text-xs font-semibold text-stone-900">
                Copy this photo
              </p>
              <p className="mt-0.5 text-xs text-stone-700">
                Same shape, length, polish colors &amp; nail art shown above.
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <label htmlFor={noteId} className="block text-sm font-semibold text-stone-900">Note for your nail tech</label>
            <textarea
              id={noteId}
              value={note}
              maxLength={NOTE_LIMIT}
              rows={3}
              placeholder="Optional changes: e.g. make a bit shorter, almond tips, sheer glossy base..."
              onChange={(event) => {
                setNote(event.target.value);
                setFeedback('');
                setShowCopyText(false);
                setDestination(undefined);
              }}
              className="block w-full resize-y rounded-xl border border-stone-200 px-3 py-2 text-base leading-snug text-stone-900 placeholder:text-stone-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
            />
          </div>
        </section>
        <div className="space-y-2.5">
          <button type="button" onClick={() => void shareCard()} disabled={exporting} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-berry px-4 py-2 text-sm font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50">
            <Share2 aria-hidden="true" className="size-4" /> {exporting ? 'Preparing card…' : 'Share Card'}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => void copyDetails()} className={SECONDARY}>
              <Copy aria-hidden="true" className="size-4 shrink-0 text-berry-dark" /> Copy Details
            </button>
            <button type="button" onClick={() => void shareCard(true)} disabled={exporting} className={SECONDARY}>
              <Download aria-hidden="true" className="size-4 shrink-0 text-berry-dark" /> Save Card
            </button>
          </div>
          <details className="rounded-xl border border-stone-200 bg-white">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold text-stone-700">
              More sharing apps <ChevronDown aria-hidden="true" className="size-4" />
            </summary>
            {!publicPreview && <p className="px-3 text-xs text-stone-600">Save the card to attach the preview in a message.</p>}
            <div className="grid grid-cols-4 gap-1 p-2">
              {SOCIAL_APPS.map(({ name, colors, website }) => {
                const href = name === 'WhatsApp' ? `https://wa.me/?text=${encodeURIComponent(shareText)}`
                  : name === 'Telegram' && publicPreview ? `https://t.me/share/url?url=${encodeURIComponent(publicPreview)}&text=${encodeURIComponent(techDetails)}` : null;
                const className = 'flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry';
                const content = <><span className={`grid size-8 place-items-center rounded-lg ${colors}`}><SocialBrandIcon brand={name} className="size-4" /></span>{name}</>;
                return href ? (
                  <a key={name} href={href} target="_blank" rel="noopener noreferrer" className={className}>{content}</a>
                ) : (
                  <button key={name} type="button" onClick={() => void copyDetails(website ? { name, website } : undefined)} className={className}>{content}</button>
                );
              })}
            </div>
          </details>

          {feedback && <p role="status" className="rounded-lg bg-berry-soft px-3 py-2 text-sm text-stone-700">{feedback}</p>}
          {showCopyText && <textarea aria-label="Details to copy" readOnly value={shareText} rows={5} onFocus={(event) => event.currentTarget.select()} className="w-full rounded-xl border border-stone-200 bg-white p-3 text-base" />}
          {destination && (
            <a href={destination.website} target="_blank" rel="noopener noreferrer" className={SECONDARY}>
              Open {destination.name} <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          )}
        </div>
      </div>
    </dialog>
  );
}
