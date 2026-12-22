'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Check, Download, ImagePlus, UploadCloud } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { HandCameraCaptureModal } from '@/components/common/HandCameraCaptureModal';
import { UpgradePromptModal } from '@/components/common/UpgradePromptModal';
import { validateHandImageFile } from '@/components/common/HandPhotoGuidance';
import { IMAGE_ONLY_ERROR, extractImageFileFromDataTransfer, validateImageUploadFile } from '@/lib/imageUpload';
import { BARE_HAND_URL, FREE_TRYON_TREND_LOOKS } from '@/lib/landing/showcase-looks';
import { trackEvent } from '@/lib/analytics/track';
import { FREE_SIGNUP_CREDITS, getUserCreditStatus, syncCreditsFromProfile } from '@/lib/services/credits';
import { ManicureVerificationError, preloadManicureVerification, requestManicurePreview } from '@/lib/services/manicure-request';
import { prepareVisionImagePayload } from '@/lib/services/tryon-cache';

const LOOKS = FREE_TRYON_TREND_LOOKS;
const SAMPLE_PREVIEW_DELAY_MS = 2600;
const STEPS = ['Nail look', 'Hand photo', 'Apply'];
const APPLY_MESSAGES = ['Getting your look ready…', 'A little polish in progress…', 'Working on the details…', 'Finishing the glossy top coat…'];
const PRIMARY = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-berry px-4 py-2 text-sm font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50';
const SECONDARY = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-50';

type Photo = { url: string; title: string; prepared: ReturnType<typeof prepareVisionImagePayload> };

function preparePhoto(url: string, title: string): Photo {
  const prepared = prepareVisionImagePayload(url, 1280, 0.90).catch(() => ({}));
  return { url, title, prepared };
}

export function FreeTryOn() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [inspo, setInspo] = useState<Photo | null>(null);
  const [hand, setHand] = useState<Photo | null>(null);
  const [savedHand, setSavedHand] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [dragOverTarget, setDragOverTarget] = useState<'inspo' | 'hand' | null>(null);
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [applying, setApplying] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);
  const [error, setError] = useState('');
  const [used, setUsed] = useState(false);
  const [result, setResult] = useState<{ url: string; guest: boolean; localUnlimited: boolean; isSamplePreview?: boolean } | null>(null);
  const [upgradePromptOpen, setUpgradePromptOpen] = useState(false);
  const promptShownRef = useRef(false);
  const inspoInput = useRef<HTMLInputElement>(null);
  const handInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const inflight = useRef<AbortController | null>(null);
  const objectUrls = useRef<string[]>([]);

  const matchedSampleLook =
    hand?.url === BARE_HAND_URL && inspo
      ? LOOKS.find((look) => look.inspoUrl === inspo.url) ?? null
      : null;

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      let hasInitialHand = false;
      let hasInitialInspo = false;

      if (params.get('sample') === '1') {
        setHand(preparePhoto(BARE_HAND_URL, 'Sample bare hand'));
        hasInitialHand = true;
      }

      const owner = localStorage.getItem('finglora_session_owner_id');
      const isGuestOwner = !owner || owner === 'guest';

      const storedHand =
        localStorage.getItem('finglora_custom_hand_photo') ||
        localStorage.getItem('finglora_user_hand_photo');
      if (storedHand && isGuestOwner) {
        setSavedHand(storedHand);
        if (params.get('hand') === 'ready') {
          setHand(preparePhoto(storedHand, 'Your hand'));
          hasInitialHand = true;
        }
      }

      const storedInspo = localStorage.getItem('finglora_guest_inspo_photo');
      if (storedInspo && isGuestOwner && params.get('inspo') === 'ready') {
        setInspo(preparePhoto(storedInspo, 'Uploaded nail look'));
        hasInitialInspo = true;
      }

      if (hasInitialHand && hasInitialInspo) {
        setStep(2);
      }
    } catch {}
    const urls = objectUrls.current;
    return () => {
      inflight.current?.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (step === 2 && !matchedSampleLook && getUserCreditStatus().isGuest) {
      preloadManicureVerification();
    }
  }, [step, matchedSampleLook]);

  useEffect(() => {
    if (!applying) return;
    const intervalMs = matchedSampleLook ? 850 : 3000;
    const timer = window.setInterval(
      () => setMessageIndex((index) => (index + 1) % APPLY_MESSAGES.length),
      intervalMs
    );
    return () => window.clearInterval(timer);
  }, [applying, matchedSampleLook]);

  useEffect(() => {
    if (!result || !result.guest || result.localUnlimited || result.isSamplePreview || promptShownRef.current) return;
    promptShownRef.current = true;
    const timer = window.setTimeout(() => setUpgradePromptOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, [result]);

  const goTo = (next: number) => {
    setStep(next);
    setError('');
    requestAnimationFrame(() => heading.current?.focus());
  };

  const acceptHand = (url: string, label = 'Your hand') => {
    setHand(preparePhoto(url, label));
    setCameraOpen(false);
    setError('');
  };

  const acceptFile = async (file: File, target: 'inspo' | 'hand') => {
    setPreparingPhoto(true);
    setError('');
    try {
      const validation =
        target === 'hand'
          ? await validateHandImageFile(file)
          : await validateImageUploadFile(file, { minDimension: 120, subject: 'nail inspiration photo' });
      if (!validation.valid) { setError(validation.reason); return; }
      const url = URL.createObjectURL(file);
      objectUrls.current.push(url);
      if (target === 'hand') acceptHand(url);
      else setInspo(preparePhoto(url, 'Uploaded nail look'));
    } catch {
      setError('Couldn’t open that photo. Please choose another.');
    } finally {
      setPreparingPhoto(false);
    }
  };

  const handleZoneDrop = (target: 'inspo' | 'hand', event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setDragOverTarget(null);
    if (preparingPhoto || applying) return;
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(event.dataTransfer, {
      rejectTextWithoutFiles: true,
    });
    if (file) {
      void acceptFile(file, target);
    } else if (rejectedNonImage) {
      setError(IMAGE_ONLY_ERROR);
    }
  };

  const handleZonePaste = (target: 'inspo' | 'hand', event: React.ClipboardEvent) => {
    event.stopPropagation();
    if (preparingPhoto || applying) return;
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(event.clipboardData, {
      rejectTextWithoutFiles: true,
    });
    if (file) {
      event.preventDefault();
      void acceptFile(file, target);
    } else if (rejectedNonImage) {
      event.preventDefault();
      setError(IMAGE_ONLY_ERROR);
    }
  };

  useEffect(() => {
    const handleWindowPaste = (event: ClipboardEvent) => {
      if (result || cameraOpen || upgradePromptOpen || preparingPhoto || applying || step > 1) return;
      const targetEl = event.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT' ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      const { file, rejectedNonImage } = extractImageFileFromDataTransfer(event.clipboardData, {
        rejectTextWithoutFiles: false,
      });
      if (file) {
        event.preventDefault();
        void acceptFile(file, step === 0 ? 'inspo' : 'hand');
      } else if (rejectedNonImage) {
        event.preventDefault();
        setError(IMAGE_ONLY_ERROR);
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  });

  const apply = async () => {
    if (!hand || !inspo || used || inflight.current) return;
    const controller = new AbortController();
    inflight.current = controller;
    setApplying(true);
    setError('');
    setMessageIndex(0);
    try {
      if (matchedSampleLook) {
        const preloaded = new Image();
        preloaded.src = matchedSampleLook.sampleTryOnUrl;
        trackEvent('free_tryon_sample_submitted', { look_id: matchedSampleLook.id });

        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, SAMPLE_PREVIEW_DELAY_MS);
          controller.signal.addEventListener(
            'abort',
            () => {
              window.clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
        if (controller.signal.aborted) return;

        const isGuestViewer = getUserCreditStatus().isGuest;
        trackEvent('free_tryon_sample_completed', { look_id: matchedSampleLook.id, is_guest: isGuestViewer });
        setResult({
          url: matchedSampleLook.sampleTryOnUrl,
          guest: isGuestViewer,
          localUnlimited: false,
          isSamplePreview: true,
        });
        requestAnimationFrame(() => heading.current?.focus());
        return;
      }

      const [handPhoto, nailPhoto] = await Promise.all([hand.prepared, inspo.prepared]);
      if ((!handPhoto.imageBase64 && !handPhoto.imageUrl) || (!nailPhoto.imageBase64 && !nailPhoto.imageUrl)) {
        setError('Couldn’t prepare one of your photos. Go back and choose it again.');
        return;
      }
      const status = getUserCreditStatus();
      const handSource = hand.url === BARE_HAND_URL ? 'sample' : 'upload';
      trackEvent('free_tryon_submitted', { hand_source: handSource });
      const response = await requestManicurePreview({
        mode: 'hand-tryon',
        nailShape: 'match-reference',
        handImageBase64: handPhoto.imageBase64,
        handImageUrl: handPhoto.imageUrl,
        referenceImageBase64: nailPhoto.imageBase64,
        referenceImageUrl: nailPhoto.imageUrl,
        prompt: 'Match the selected nail design as closely as possible, preserving per-finger accents, polish colors, finish, and nail shape.',
      }, controller.signal, status.isGuest);
      const data = await response.json().catch(() => ({}));
      if (controller.signal.aborted) return;
      if (response.ok && typeof data.imageUrl === 'string' && data.imageUrl) {
        if (data.creditStatus) syncCreditsFromProfile(Boolean(data.creditStatus.isPro), data.creditStatus.credits, Boolean(data.creditStatus.isGuest));
        const isGuestResult = data.creditStatus?.isGuest ?? status.isGuest;
        trackEvent('free_tryon_completed', { hand_source: handSource, is_guest: isGuestResult });
        if (isGuestResult && data.localUnlimited !== true) {
          try {
            localStorage.setItem('finglora_session_owner_id', 'guest');
            const handForMigration = handPhoto.imageBase64 || handPhoto.imageUrl;
            if (handForMigration && hand.url !== BARE_HAND_URL) {
              localStorage.setItem('finglora_user_hand_photo', handForMigration);
              localStorage.setItem('finglora_custom_hand_photo', handForMigration);
              localStorage.setItem('finglora_guest_hand_pending', 'true');
            }
          } catch {}
          try {
            if (data.imageUrl.startsWith('data:image/')) {
              localStorage.setItem('finglora_synthesized_hand_url', data.imageUrl);
            }
          } catch {}
        }
        setResult({ url: data.imageUrl, guest: isGuestResult, localUnlimited: data.localUnlimited === true });
        requestAnimationFrame(() => heading.current?.focus());
      } else if (data.guestDailyLimitReached || (response.status === 402 && data.isGuestFirstTry)) {
        setUsed(true);
        setError(
          data.guestDailyLimitReached
            ? typeof data.error === 'string' && data.error
              ? data.error
              : `Sorry, there are no free guest previews left today. Sign up for a free account to get ${FREE_SIGNUP_CREDITS} free try-ons!`
            : `Sorry, you’ve used your free preview. Sign up for a free account to get ${FREE_SIGNUP_CREDITS} free try-ons!`
        );
      } else {
        setError(typeof data.error === 'string' ? data.error : 'Couldn’t apply your look. Please try again.');
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof ManicureVerificationError
        ? err.message : 'Couldn’t finish your preview. Check your connection and try again.');
    } finally {
      if (inflight.current === controller) {
        inflight.current = null;
        setApplying(false);
      }
    }
  };

  return (
    <main className="min-h-dvh bg-[#FAF9F6] px-4 pb-8 pt-4 text-stone-950 sm:px-6">
      <div className="mx-auto max-w-lg">
        <header className="mb-5 flex items-center justify-between gap-3">
          <Link href="/" aria-label="Finglora home" className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry">
            <BrandLogo size="sm" />
          </Link>
          <span className="text-xs font-semibold text-berry-dark">Free Try On</span>
        </header>
        <ol aria-label="Try-on steps" className="mb-5 grid grid-cols-3 gap-2">
          {STEPS.map((label, index) => (
            <li key={label} aria-current={step === index ? 'step' : undefined} className="min-w-0 text-xs font-medium text-stone-700">
              <span aria-hidden="true" className={`mb-1.5 block h-1 rounded-full ${step >= index ? 'bg-berry' : 'bg-stone-200'}`} />
              {label}
            </li>
          ))}
        </ol>
        <section className="space-y-4 rounded-3xl border border-stone-200 bg-white p-4 sm:p-6">
          <h1 ref={heading} tabIndex={-1} className="font-serif text-2xl leading-tight text-stone-950 focus:outline-none sm:text-3xl">
            {result ? 'Your look is ready' : ['Choose a nail look', 'Add your hand photo', 'Apply your look'][step]}
          </h1>
          {result ? (
            <>
              <img src={result.url} alt="Your hand with the selected manicure" className="max-h-[62dvh] w-full rounded-2xl bg-stone-50 object-contain" />
              <div className="grid gap-2.5">
                {result.isSamplePreview ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setResult(null);
                        setHand(null);
                        goTo(1);
                      }}
                      className={`${PRIMARY} w-full`}
                    >
                      Try on My Real Hand <ArrowRight aria-hidden="true" className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResult(null);
                        goTo(0);
                      }}
                      className={`${SECONDARY} w-full`}
                    >
                      Try Another Trend Look
                    </button>
                    {result.guest && (
                      <Link href="/?signup=1" className="inline-flex min-h-10 items-center justify-center text-xs font-semibold text-berry-dark hover:underline">
                        Or claim {FREE_SIGNUP_CREDITS} free credits to save looks →
                      </Link>
                    )}
                    <a href={result.url} download="finglora-try-on.webp" className="inline-flex min-h-10 items-center justify-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900">
                      <Download aria-hidden="true" className="size-3.5" /> Save Photo
                    </a>
                  </>
                ) : result.guest && !result.localUnlimited ? (
                  <>
                    <div className="space-y-2 rounded-2xl border border-berry/25 bg-berry-soft/45 p-3.5">
                      <Link href="/?signup=1" className={`${PRIMARY} w-full`}>
                        Save Look &amp; Claim {FREE_SIGNUP_CREDITS} Free Credits <ArrowRight aria-hidden="true" className="size-4" />
                      </Link>
                      <p className="text-center text-xs leading-relaxed text-stone-700">
                        Your hand photo and preview are saved automatically when you create your free account.
                      </p>
                    </div>
                    <a href={result.url} download="finglora-try-on.jpg" className={`${SECONDARY} w-full`}>
                      <Download aria-hidden="true" className="size-4" /> Save Photo
                    </a>
                  </>
                ) : (
                  <>
                    <a href={result.url} download="finglora-try-on.jpg" className={`${PRIMARY} w-full`}>
                      <Download aria-hidden="true" className="size-4" /> Save Photo
                    </a>
                    {result.localUnlimited ? (
                      <button type="button" onClick={() => { setResult(null); goTo(0); }} className={`${SECONDARY} w-full`}>Try Another Look</button>
                    ) : (
                      <Link href="/" className={`${SECONDARY} w-full`}>Back to Home</Link>
                    )}
                  </>
                )}
              </div>
            </>
          ) : step === 0 ? (
            <>
              {hand && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-berry/20 bg-berry-soft/60 px-3 py-2 text-xs font-medium text-berry-dark">
                  <span className="inline-flex items-center gap-2 truncate">
                    <img src={hand.url} alt="" className="size-8 shrink-0 rounded-md object-cover" />
                    {hand.url === BARE_HAND_URL ? 'Demo hand ready — pick any trend look' : 'Bare hand ready from Hero'}
                  </span>
                  <button
                    type="button"
                    onClick={() => goTo(1)}
                    className="shrink-0 font-semibold underline underline-offset-2"
                  >
                    Change
                  </button>
                </div>
              )}
              <div
                tabIndex={0}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOverTarget('inspo');
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setDragOverTarget((prev) => (prev === 'inspo' ? null : prev));
                  }
                }}
                onDrop={(event) => handleZoneDrop('inspo', event)}
                onPaste={(event) => handleZonePaste('inspo', event)}
                className={`space-y-1.5 rounded-2xl border-2 border-dashed p-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-berry transition-colors ${
                  dragOverTarget === 'inspo' ? 'border-berry bg-berry-soft/60' : 'border-stone-200 bg-stone-50/60'
                }`}
              >
                <button type="button" onClick={() => inspoInput.current?.click()} disabled={preparingPhoto} className={`${SECONDARY} w-full`}>
                  <ImagePlus aria-hidden="true" className="size-4 text-berry" /> Upload Inspiration
                </button>
                <p className="text-[11px] text-stone-500">Drop, paste, or choose a nail photo</p>
              </div>
              {inspo?.title === 'Uploaded nail look' && (
                <div className="flex items-center gap-2 rounded-xl bg-berry-soft p-2 text-sm font-semibold text-berry-dark">
                  <img src={inspo.url} alt="" className="size-11 rounded-lg object-cover" /> Uploaded nail look
                </div>
              )}
              <div className="grid grid-cols-2 gap-2.5" aria-label="Trending inspiration">
                {LOOKS.map((look) => (
                  <button key={look.id} type="button" aria-pressed={inspo?.url === look.inspoUrl} onClick={() => { setInspo(preparePhoto(look.inspoUrl, look.title)); setError(''); }} className="relative min-w-0 overflow-hidden rounded-xl border border-stone-200 text-left transition-colors hover:border-berry/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry aria-pressed:border-berry aria-pressed:ring-1 aria-pressed:ring-berry cursor-pointer">
                    <img src={look.inspoUrl} alt="" className="aspect-[4/5] w-full object-cover" width={320} height={400} />
                    <span className="block min-h-10 px-2.5 py-2 text-xs font-semibold leading-snug text-stone-900">{look.title}</span>
                    {inspo?.url === look.inspoUrl && <Check aria-hidden="true" className="absolute right-2 top-2 size-6 rounded-full bg-berry p-1 text-white shadow-sm" />}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  trackEvent('free_tryon_step_completed', { step: 'inspo', has_hand: Boolean(hand) });
                  goTo(hand ? 2 : 1);
                }}
                disabled={!inspo || preparingPhoto}
                className={`${PRIMARY} w-full`}
              >
                {hand ? 'Continue to Preview' : 'Next'} <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </>
          ) : step === 1 ? (
            <>
              <div
                tabIndex={0}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOverTarget('hand');
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setDragOverTarget((prev) => (prev === 'hand' ? null : prev));
                  }
                }}
                onDrop={(event) => handleZoneDrop('hand', event)}
                onPaste={(event) => handleZonePaste('hand', event)}
                className={`space-y-3 rounded-2xl border-2 border-dashed p-3 outline-none focus-visible:ring-2 focus-visible:ring-berry transition-colors ${
                  dragOverTarget === 'hand' ? 'border-berry bg-berry-soft/60' : 'border-stone-200 bg-stone-50/50'
                }`}
              >
                <p className="text-sm text-stone-600">Drop, paste, snap, or upload a well-lit hand photo.</p>
                {hand && <img src={hand.url} alt="Your hand photo" className="h-44 w-full rounded-2xl bg-stone-50 object-contain" />}
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setCameraOpen(true)} disabled={preparingPhoto} className={SECONDARY}>
                    <Camera aria-hidden="true" className="size-4 shrink-0 text-berry" /> Capture Hand
                  </button>
                  <button type="button" onClick={() => handInput.current?.click()} disabled={preparingPhoto} className={SECONDARY}>
                    <UploadCloud aria-hidden="true" className="size-4 shrink-0 text-berry" /> Upload Photo
                  </button>
                </div>
              </div>
              <button
                type="button"
                disabled={preparingPhoto}
                onClick={() => {
                  acceptHand(BARE_HAND_URL, 'Sample bare hand');
                  trackEvent('free_tryon_step_completed', { step: 'sample_hand' });
                  goTo(2);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-berry/50 hover:bg-berry-soft/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-50 cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <img
                    src={BARE_HAND_URL}
                    alt=""
                    className="size-11 shrink-0 rounded-xl bg-stone-100 object-contain p-0.5"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-stone-900">
                      Try Demo Hand
                    </span>
                    <span className="block text-xs text-stone-500">
                      Instant preview — no photo upload needed
                    </span>
                  </span>
                </span>
                <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-berry-soft px-2.5 py-1 text-xs font-semibold text-berry-dark">
                  Preview <ArrowRight aria-hidden="true" className="size-3.5" />
                </span>
              </button>
              {savedHand && !hand && <button type="button" onClick={() => acceptHand(savedHand)} className={`${SECONDARY} w-full`}>Use Saved Photo</button>}
              <button type="button" onClick={() => goTo(2)} disabled={!hand || preparingPhoto} className={`${PRIMARY} w-full`}>
                Next <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {[inspo, hand].map((photo) => photo && (
                  <figure key={photo.title} className="min-w-0 overflow-hidden rounded-xl bg-stone-50">
                    <img src={photo.url} alt="" className="aspect-[4/5] w-full object-cover" />
                    <figcaption className="px-2 py-2 text-xs font-semibold">{photo.title}</figcaption>
                  </figure>
                ))}
              </div>
              <div className="sticky bottom-0 z-10 space-y-2 rounded-xl bg-white pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 sm:static sm:pb-0">
                {applying && (
                  <div className="space-y-2" role="status">
                    <p className="text-sm font-medium text-stone-700">{APPLY_MESSAGES[messageIndex]}</p>
                    <div className="h-1.5 overflow-hidden rounded-full bg-berry-soft" role="progressbar" aria-label="Applying your manicure">
                      <div className="free-tryon-progress h-full w-1/3 rounded-full bg-berry" />
                    </div>
                  </div>
                )}
                {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900">{error}</p>}
                {used ? (
                  <Link href="/?signup=1" className={`${PRIMARY} w-full`}>
                    Sign Up &amp; Get {FREE_SIGNUP_CREDITS} Free Try-Ons <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                ) : (
                  <button type="button" onClick={() => void apply()} disabled={applying} className={`${PRIMARY} w-full`}>
                    {applying ? 'Applying…' : error ? 'Try Again' : 'Apply My Look'}
                  </button>
                )}
              </div>
            </>
          )}
          {step < 2 && error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900">{error}</p>}
          {preparingPhoto && <p role="status" className="text-sm text-stone-600">Checking your photo…</p>}
          {step > 0 && !result && (
            <button type="button" onClick={() => goTo(step - 1)} disabled={applying || preparingPhoto} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-50">
              <ArrowLeft aria-hidden="true" className="size-4" /> Back
            </button>
          )}
        </section>
      </div>
      <input ref={inspoInput} type="file" accept="image/*" className="hidden" onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void acceptFile(file, 'inspo');
      }} />
      <input ref={handInput} type="file" accept="image/*" className="hidden" onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void acceptFile(file, 'hand');
      }} />
      <HandCameraCaptureModal isOpen={cameraOpen} onClose={() => setCameraOpen(false)} onCaptureHand={acceptHand} onUploadFileFallback={(file) => {
        setCameraOpen(false);
        void acceptFile(file, 'hand');
      }} />
      <UpgradePromptModal
        isOpen={upgradePromptOpen}
        mode="post-free-tryon"
        freeCredits={FREE_SIGNUP_CREDITS}
        onSkip={() => setUpgradePromptOpen(false)}
        onPrimaryAction={() => {
          setUpgradePromptOpen(false);
          router.push('/?signup=1');
        }}
      />
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .free-tryon-progress { animation: freeTryOnProgress 2.4s ease-in-out infinite; }
        }
        @keyframes freeTryOnProgress {
          from { transform: translateX(-100%); }
          to { transform: translateX(300%); }
        }
      `}</style>
    </main>
  );
}
