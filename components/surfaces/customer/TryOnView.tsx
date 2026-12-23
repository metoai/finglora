import React, { useState, useEffect, useRef } from 'react';
import {
  ImagePlus,
  ArrowLeft,
  Share2,
  Heart,
  Check,
  RefreshCw,
  Sliders,
  Hand,
  Camera,
  UploadCloud,
  Download,
  Maximize2,
  X,
  Compass,
  Shuffle,
  ArrowRight,
  Columns2,
} from 'lucide-react';
import { ExploreDesignSet, Finger, NailDesign, SkinTonePreset } from '@/types/nail';
import { CURATED_EDITORIAL_DESIGNS } from '@/constants/nail-data';
import { downscaleImageForVision, uploadAppliedTryOnResult } from '@/lib/services/storage';
import { ManicureVerificationError, requestManicurePreview } from '@/lib/services/manicure-request';
import { HandCameraCaptureModal } from '@/components/common/HandCameraCaptureModal';
import { SocialShareModal } from '@/components/common/SocialShareModal';
import { ShowToTechModal } from '@/components/common/ShowToTechModal';
import { HandPhotoGuidance, validateHandImageFile } from '@/components/common/HandPhotoGuidance';
import { IMAGE_ONLY_ERROR, extractImageFileFromDataTransfer, validateImageUploadFile } from '@/lib/imageUpload';
import { downloadEditorialImage, shareToStoryOrSocial } from '@/lib/services/editorial-export';
import { getUserCreditStatus, syncCreditsFromProfile, useTryOnCredit } from '@/lib/services/credits';
import { buildPhotoTechSummary, buildSharedLookUrl, buildSimpleTechSummary } from '@/lib/services/share-look';
import {
  buildTryOnCacheKey,
  getCachedTryOnResult,
  prepareVisionImagePayload,
  setCachedTryOnResult,
  updateCachedTryOnPublicUrl,
} from '@/lib/services/tryon-cache';

let lastConsumedAutoApplyNonce = 0;

const APPLY_MESSAGES = [
  'Getting your look ready…',
  'A little polish in progress…',
  'Good nails take a moment…',
  'Your preview is still in the works…',
];
const READY_MESSAGE = 'Your look is ready';

async function decodePreview(url: string) {
  const image = new Image();
  image.src = url;
  return image.decode();
}

export function TryOnView({
  tryOnMode = 'upload',
  setTryOnMode,
  cameraStatus,
  cameraErrorNote,
  capturedFrameUrl,
  videoRef,
  onStartLiveCamera,
  onCaptureCameraFrame,
  onCancelCamera,
  tryOnView,
  setTryOnView,
  synthesizedHandUrl: propSynthesizedHandUrl,
  setSynthesizedHandUrl: propSetSynthesizedHandUrl,
  handOrientation,
  setHandOrientation,
  customTryOnHandUrl,
  setCustomTryOnHandUrl,
  overlayScale,
  setOverlayScale,
  overlayOffsetY,
  setOverlayOffsetY,
  activeSkinTone,
  orderedFingers,
  nails,
  setNails,
  onBackToStudioClick,
  onBackToHomeClick,
  exploreDesigns = [],
  activeSample,
  activePhotoUrl,
  activeSetName,
  onCustomizeWithAi,
  onSelectExploreDesign,
  onResetInspo,
  onExploreClick,
  onCreditPaywall,
  onSignUpClick,
  onOpenAskFriends,
  autoApplyNonce = 0,
}: {
  tryOnMode?: 'camera' | 'upload' | 'sample';
  setTryOnMode?: (mode: 'camera' | 'upload' | 'sample') => void;
  cameraStatus?: 'idle' | 'starting' | 'live' | 'simulated' | 'captured';
  cameraErrorNote?: string;
  capturedFrameUrl?: string | null;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  onStartLiveCamera?: () => void;
  onCaptureCameraFrame?: () => void;
  onCancelCamera?: () => void;
  tryOnView: 'after' | 'before';
  setTryOnView: (view: 'after' | 'before') => void;
  synthesizedHandUrl?: string | null;
  setSynthesizedHandUrl?: (url: string | null) => void;
  handOrientation: 'left' | 'right';
  setHandOrientation: React.Dispatch<React.SetStateAction<'left' | 'right'>>;
  customTryOnHandUrl: string | null;
  setCustomTryOnHandUrl: (url: string | null) => void;
  overlayScale?: number;
  setOverlayScale?: (scale: number) => void;
  overlayOffsetY?: number;
  setOverlayOffsetY?: (offset: number) => void;
  tryOnZoom?: boolean;
  setTryOnZoom?: React.Dispatch<React.SetStateAction<boolean>>;
  skinToneId?: string;
  setSkinToneId?: (id: string) => void;
  activeSkinTone?: SkinTonePreset;
  orderedFingers?: Finger[];
  nails: Record<Finger, NailDesign>;
  setNails?: React.Dispatch<React.SetStateAction<Record<Finger, NailDesign>>>;
  mobilePreview?: boolean;
  onBackToStudioClick?: () => void;
  onBackToHomeClick?: () => void;
  onSelectFingerToEdit?: (fk: Finger) => void;
  exploreDesigns?: ExploreDesignSet[];
  onSelectExploreDesign?: (id: string) => void;
  activeSample?: ExploreDesignSet;
  activePhotoUrl?: string;
  activeSetName?: string;
  onCustomizeWithAi?: (handUrl: string) => void;
  onResetInspo?: () => void;
  onExploreClick?: () => void;
  onCreditPaywall?: (isGuestFirstTry: boolean, isDailyLimit?: boolean) => void;
  onSignUpClick?: () => void;
  onOpenAskFriends?: (imageUrl: string, title: string) => void;
  autoApplyNonce?: number;
}) {
  const [savedToast, setSavedToast] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [isTechCardOpen, setIsTechCardOpen] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('All');
  const [isSavedFavorite, setIsSavedFavorite] = useState<boolean>(activeSample?.isSaved || false);
  const [creditSnapshot, setCreditSnapshot] = useState(() => getUserCreditStatus());

  const [dragTarget, setDragTarget] = useState<'hand' | 'inspo' | null>(null);
  const activeSlotRef = useRef<'hand' | 'inspo' | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const changeHandInputRef = useRef<HTMLInputElement>(null);
  const changeRefInspoInputRef = useRef<HTMLInputElement>(null);
  const lastAutoAppliedNonceRef = useRef<number>(0);
  const synthesisRequest = useRef<AbortController | null>(null);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isHandSourceModalOpen, setIsHandSourceModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  const [internalSynthesizedHandUrl, setInternalSynthesizedHandUrl] = useState<string | null>(null);
  const [uploadedCaptureUrl, setUploadedCaptureUrl] = useState<string | null>(null);
  const activeResultRef = useRef<string | null>(null);
  const synthesizedHandUrl = propSynthesizedHandUrl !== undefined ? propSynthesizedHandUrl : internalSynthesizedHandUrl;
  const setSynthesizedHandUrl = (url: string | null) => {
    activeResultRef.current = url;
    setInternalSynthesizedHandUrl(url);
    if (!url) setUploadedCaptureUrl(null);
    propSetSynthesizedHandUrl?.(url);
  };

  const [applyStep, setApplyStep] = useState<'preparing' | 'applying' | null>(null);
  const [applyMessageIndex, setApplyMessageIndex] = useState(0);
  const [showReadyNotice, setShowReadyNotice] = useState(false);
  const isSynthesizingHand = applyStep !== null;
  const [synthesisError, setSynthesisError] = useState<string | null>(null);
  const [isLocallyCleared, setIsLocallyCleared] = useState(false);

  const showNotice = (message: string) => {
    setExportToast(message);
    if (typeof window !== 'undefined') {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => {
        setExportToast(null);
      }, 3000);
    }
  };

  useEffect(() => {
    if (!isSynthesizingHand) return;
    const timer = setInterval(() => {
      setApplyMessageIndex((index) => 1 + index % (APPLY_MESSAGES.length - 1));
    }, 3000);
    return () => clearInterval(timer);
  }, [isSynthesizingHand]);

  useEffect(() => {
    if (!showReadyNotice) return;
    const timer = setTimeout(() => setShowReadyNotice(false), 3000);
    return () => clearTimeout(timer);
  }, [showReadyNotice]);

  // Derived effective inspiration details
  const effectiveInspoUrl = !isLocallyCleared ? (activePhotoUrl || activeSample?.photoUrl || '') : '';
  const effectiveInspoTitle = !isLocallyCleared ? (activeSample?.title || (activePhotoUrl ? activeSetName || 'Custom Inspo Look' : '')) : '';
  const effectiveInspoCategory = !isLocallyCleared ? (activeSample?.category || 'Manicure') : '';
  const hasActiveInspo = Boolean(effectiveInspoUrl);
  const handSourceImageUrl = customTryOnHandUrl || capturedFrameUrl || '/assets/showcase/clean-hand.webp';

  const processHandImageFile = async (file: File) => {
    const check = await validateHandImageFile(file);
    if (!check.valid) {
      showNotice(check.reason);
      return;
    }
    const dataUrl = await downscaleImageForVision(file, 1280, 0.90);
    if (!dataUrl) {
      setSynthesisError('Could not read that hand photo. Choose another photo.');
      return;
    }
    setSynthesisError(null);
    setCustomTryOnHandUrl(dataUrl);
    setSynthesizedHandUrl(null);
    showNotice('Hand photo ready');
  };

  const processInspoImageFile = async (file: File) => {
    const check = await validateImageUploadFile(file, {
      minDimension: 120,
      subject: 'nail inspiration photo',
    });
    if (!check.valid) {
      showNotice(check.reason);
      return;
    }
    const dataUrl = await downscaleImageForVision(file, 1280, 0.90);
    if (!dataUrl) {
      setSynthesisError('Could not read that nail photo. Choose another photo.');
      return;
    }
    setIsLocallyCleared(false);
    setSynthesizedHandUrl(null);
    setSynthesisError(null);
    onSelectExploreDesign?.(dataUrl);
    showNotice('Inspiration photo added');
  };

  const handleSlotDrop = (target: 'hand' | 'inspo', e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragTarget(null);
    if (isSynthesizingHand) return;
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(e.dataTransfer, {
      rejectTextWithoutFiles: true,
    });
    if (file) {
      void (target === 'hand' ? processHandImageFile(file) : processInspoImageFile(file));
      return;
    }
    if (rejectedNonImage) {
      showNotice(IMAGE_ONLY_ERROR);
    }
  };

  const handleSlotPaste = (target: 'hand' | 'inspo', e: React.ClipboardEvent) => {
    e.stopPropagation();
    if (isSynthesizingHand) return;
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(e.clipboardData, {
      rejectTextWithoutFiles: true,
    });
    if (file) {
      e.preventDefault();
      void (target === 'hand' ? processHandImageFile(file) : processInspoImageFile(file));
      return;
    }
    if (rejectedNonImage) {
      e.preventDefault();
      showNotice(IMAGE_ONLY_ERROR);
    }
  };

  useEffect(() => {
    const handleWindowPaste = (e: ClipboardEvent) => {
      if (
        isSynthesizingHand ||
        isZoomOpen ||
        isCameraModalOpen ||
        isHandSourceModalOpen ||
        isShareModalOpen ||
        isTechCardOpen
      ) {
        return;
      }
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT' ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      const focusedSlot =
        (document.activeElement?.closest?.('[data-tryon-slot]')?.getAttribute('data-tryon-slot') as
          | 'hand'
          | 'inspo'
          | null) || null;
      const explicitSlot = focusedSlot || activeSlotRef.current;
      const { file, rejectedNonImage } = extractImageFileFromDataTransfer(e.clipboardData, {
        rejectTextWithoutFiles: Boolean(explicitSlot),
      });
      if (file) {
        e.preventDefault();
        const resolvedTarget =
          explicitSlot || (!hasActiveInspo ? 'inspo' : !customTryOnHandUrl ? 'hand' : 'inspo');
        void (resolvedTarget === 'hand' ? processHandImageFile(file) : processInspoImageFile(file));
        return;
      }
      if (rejectedNonImage) {
        e.preventDefault();
        showNotice(IMAGE_ONLY_ERROR);
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  });

  useEffect(() => {
    if (!effectiveInspoUrl || synthesizedHandUrl || synthesisRequest.current) return;
    const timer = setTimeout(() => {
      void prepareVisionImagePayload(handSourceImageUrl, 1280, 0.90);
      void prepareVisionImagePayload(effectiveInspoUrl, 1280, 0.90);
    }, 100);
    return () => clearTimeout(timer);
  }, [handSourceImageUrl, effectiveInspoUrl, synthesizedHandUrl]);

  // Whenever a new inspiration look is provided from props, re-enable inspo display
  useEffect(() => {
    if (activePhotoUrl || activeSample?.id) {
      setIsLocallyCleared(false);
    }
  }, [activePhotoUrl, activeSample?.id]);

  const handleResetInspoClick = () => {
    setIsLocallyCleared(true);
    setSynthesizedHandUrl(null);
    setTryOnView('before');
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('finglora_synthesized_hand_url');
      } catch {}
    }
    onResetInspo?.();
  };

  const handleAutoPickNextInspo = () => {
    const pool = exploreDesigns && exploreDesigns.length > 0 ? exploreDesigns : CURATED_EDITORIAL_DESIGNS;
    const candidates = pool.filter((d) => d.id !== activeSample?.id && d.photoUrl !== effectiveInspoUrl);
    const chosen = candidates.length > 0
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : pool[0];

    if (chosen) {
      setIsLocallyCleared(false);
      setSynthesizedHandUrl(null);
      setTryOnView('before');
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('finglora_synthesized_hand_url');
        } catch {}
      }
      onSelectExploreDesign?.(chosen.id);
      showNotice(`Switched to ${chosen.title}`);
    }
  };

  // Synchronize favorite status
  useEffect(() => {
    if (activeSample) {
      setIsSavedFavorite(activeSample.isSaved || false);
    }
  }, [activeSample]);

  // When reference photo or active sample changes, clear previous synthesized hand so old look is never retained
  const prevRefPhotoRef = useRef(activePhotoUrl);
  const prevSampleIdRef = useRef(activeSample?.id);
  const isMountedRef = useRef(false);

  useEffect(() => {
    if (!isMountedRef.current) {
      isMountedRef.current = true;
      prevRefPhotoRef.current = activePhotoUrl;
      prevSampleIdRef.current = activeSample?.id;
      if (synthesizedHandUrl) {
        setTryOnView('after');
      }
      return;
    }

    if (prevRefPhotoRef.current !== activePhotoUrl || prevSampleIdRef.current !== activeSample?.id) {
      prevRefPhotoRef.current = activePhotoUrl;
      prevSampleIdRef.current = activeSample?.id;
      setSynthesisError(null);
    }
  }, [activePhotoUrl, activeSample?.id, setTryOnView, synthesizedHandUrl]);

  useEffect(() => {
    if (synthesizedHandUrl) setTryOnView('after');
  }, [synthesizedHandUrl, setTryOnView]);

  const handleSynthesizeHand = async (
    forceRefresh = false,
    inspoOverride?: {
      id?: string;
      url: string;
      title: string;
      shape?: string;
      nails?: Record<Finger, NailDesign>;
    }
  ) => {
    if (synthesisRequest.current) return;
    const sourceHand = handSourceImageUrl;

    const refSource = inspoOverride?.url || effectiveInspoUrl;
    const isCustomInspo = !inspoOverride && !activeSample && Boolean(activePhotoUrl);
    const targetNails = inspoOverride?.nails || nails;
    const targetShape = isCustomInspo
      ? 'match-reference'
      : inspoOverride?.shape || targetNails.middle.shape;
    const prompt = isCustomInspo
      ? `Match the reference photo’s manicure including its per-finger accents, finish, and the outline of the tips. Photo analysis suggests ${targetNails.middle.length} ${targetNails.middle.shape} nails. Use the photo when it shows a clearer outline.`
      : `Complete manicure with ${targetShape} shape: Thumb has ${targetNails.thumb.title}, Index has ${targetNails.index.title}, Middle has ${targetNails.middle.title}, Ring has ${targetNails.ring.title}, Pinky has ${targetNails.pinky.title}.`;

    const cacheKey = buildTryOnCacheKey({
      handSource: sourceHand,
      inspoSource: refSource,
      nailShape: targetShape,
      prompt,
    });

    const cached = forceRefresh ? null : getCachedTryOnResult(cacheKey);
    const creditStatus = getUserCreditStatus();
    setCreditSnapshot(creditStatus);

    const controller = new AbortController();
    synthesisRequest.current = controller;
    setApplyMessageIndex(0);
    setShowReadyNotice(false);
    setApplyStep('preparing');
    setSynthesisError(null);
    setSynthesizedHandUrl(null);

    try {
      if (cached) {
        await decodePreview(cached.imageUrl);
        if (controller.signal.aborted) return;
        setSynthesizedHandUrl(cached.imageUrl);
        if (cached.publicUrl) setUploadedCaptureUrl(cached.publicUrl);
        setTryOnView('after');
        setShowReadyNotice(true);
        return;
      }

      const [handPayload, refPayload] = await Promise.all([
        prepareVisionImagePayload(sourceHand, 1280, 0.90),
        refSource
          ? prepareVisionImagePayload(refSource, 1280, 0.90)
          : Promise.resolve<{ imageBase64?: string; imageUrl?: string }>({}),
      ]);

      if (controller.signal.aborted) return;
      if (!handPayload.imageUrl && !handPayload.imageBase64) {
        setSynthesisError('Could not read your hand photo. Choose another photo and try again.');
        return;
      }
      if (refSource && !refPayload.imageUrl && !refPayload.imageBase64) {
        setSynthesisError('Could not read the nail photo. Choose another photo and try again.');
        return;
      }

      setApplyStep('applying');
      const res = await requestManicurePreview({
      mode: 'hand-tryon',
      nailShape: targetShape,
      handImageBase64: handPayload.imageBase64,
      handImageUrl: handPayload.imageUrl,
      referenceImageBase64: refPayload.imageBase64,
      referenceImageUrl: refPayload.imageUrl,
      prompt,
      }, controller.signal, creditStatus.isGuest);

      const data = await res.json().catch(() => ({}));
      if (controller.signal.aborted) return;

      if (res.status === 402) {
        const paywallData = data;
        const isGuestBlocked = Boolean(paywallData.isGuestFirstTry || creditStatus.isGuest);
        if (typeof paywallData.credits === 'number') {
          syncCreditsFromProfile(Boolean(paywallData.isPro), paywallData.credits, isGuestBlocked);
          setCreditSnapshot(getUserCreditStatus());
        }
        onCreditPaywall?.(isGuestBlocked);
        return;
      }

      if (res.ok && typeof data.imageUrl === 'string' && data.imageUrl) {
        if (data.creditStatus) {
          syncCreditsFromProfile(
            Boolean(data.creditStatus.isPro),
            data.creditStatus.credits,
            Boolean(data.creditStatus.isGuest)
          );
        } else {
          useTryOnCredit();
        }
        setCreditSnapshot(getUserCreditStatus());

        try {
          await decodePreview(data.imageUrl);
        } catch {
          if (!controller.signal.aborted) setSynthesisError('Could not open the finished preview.');
          return;
        }
        if (controller.signal.aborted) return;

        setCachedTryOnResult(cacheKey, data.imageUrl);
        setSynthesizedHandUrl(data.imageUrl);
        setTryOnView('after');
        setShowReadyNotice(true);

        // Asynchronously persist to Supabase Storage & try_on_history table
        uploadAppliedTryOnResult({
          imageDataUrl: data.imageUrl,
          setId: inspoOverride?.id || activeSample?.id,
          skinToneId: activeSkinTone?.id || 'warm-ivory',
          mode: customTryOnHandUrl ? 'upload' : capturedFrameUrl ? 'camera' : 'sample',
        })
          .then((publicUrl) => {
            if (publicUrl && publicUrl.startsWith('https://')) {
              if (activeResultRef.current === data.imageUrl) setUploadedCaptureUrl(publicUrl);
              updateCachedTryOnPublicUrl(cacheKey, publicUrl);
            }
          })
          .catch((err) => console.warn('Background try-on upload notice:', err));

        try {
          navigator.vibrate?.(30);
        } catch {}
        return;
      }

      const errJson = data;
      if (errJson?.paywall) {
        if (errJson.guestDailyLimitReached && typeof errJson.error === 'string' && errJson.error) {
          setSynthesisError(errJson.error);
        }
        onCreditPaywall?.(
          Boolean(errJson.isGuestFirstTry || creditStatus.isGuest),
          Boolean(errJson.guestDailyLimitReached)
        );
        return;
      }
      const rawError = typeof errJson?.error === 'string' ? errJson.error : '';
      const looksInternal =
        /https?:\/\/|resource[_ ]?exhausted|vertex|googleapis|aiplatform|http \d{3}/i.test(rawError);
      const is429 =
        res.status === 429 ||
        Boolean(errJson?.isRateLimit) ||
        /resource[_ ]?exhausted|resource exhausted/i.test(rawError);
      if (is429) {
        setSynthesisError('Our studio is momentarily busy. Please wait a few seconds and tap Retry.');
      } else {
        setSynthesisError(
          !rawError || looksInternal
            ? 'Could not apply this manicure right now. Please tap Retry.'
            : rawError
        );
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setSynthesisError(error instanceof ManicureVerificationError ? error.message : 'Could not connect. Check your connection and try again.');
      }
    } finally {
      if (synthesisRequest.current === controller) {
        synthesisRequest.current = null;
        setApplyStep(null);
      }
    }
  };

  useEffect(() => {
    if (
      autoApplyNonce > 0 &&
      autoApplyNonce !== lastConsumedAutoApplyNonce &&
      autoApplyNonce !== lastAutoAppliedNonceRef.current &&
      (customTryOnHandUrl || capturedFrameUrl) &&
      effectiveInspoUrl
    ) {
      const timer = setTimeout(() => {
        lastConsumedAutoApplyNonce = autoApplyNonce;
        lastAutoAppliedNonceRef.current = autoApplyNonce;
        void handleSynthesizeHand(false);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [autoApplyNonce, customTryOnHandUrl, capturedFrameUrl, effectiveInspoUrl]);

  useEffect(() => {
    return () => {
      synthesisRequest.current?.abort();
      synthesisRequest.current = null;
      activeResultRef.current = null;
    };
  }, []);

  const displayedHandImage =
    tryOnView === 'after' && synthesizedHandUrl
      ? synthesizedHandUrl
      : handSourceImageUrl;

  const handleRetake = () => {
    setCustomTryOnHandUrl(null);
    setSynthesizedHandUrl(null);
    try {
      localStorage.removeItem('finglora_custom_hand_photo');
      localStorage.removeItem('finglora_user_hand_photo');
    } catch {}
  };

  const handleDownloadBrandedLook = async () => {
    setIsExporting(true);
    try {
      await downloadEditorialImage(displayedHandImage, {
        designTitle: activeSample?.title || 'Finglora Manicure',
        category: activeSample?.category || 'Manicure',
        filename: `finglora-${(activeSample?.title || 'manicure').toLowerCase().replace(/\s+/g, '-')}.jpg`,
      });
      setExportToast('High-resolution manicure photo saved with Finglora brand');
      setTimeout(() => setExportToast(null), 3000);
    } catch {
      setExportToast('Could not download image. Please try again.');
      setTimeout(() => setExportToast(null), 3000);
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareToStory = async () => {
    setIsExporting(true);
    try {
      const res = await shareToStoryOrSocial(displayedHandImage, {
        designTitle: activeSample?.title || 'Finglora Manicure',
        category: activeSample?.category || 'Manicure',
        filename: `finglora-story-${(activeSample?.title || 'look').toLowerCase().replace(/\s+/g, '-')}.jpg`,
        storyAspect: true,
      });
      if (res.mode === 'shared') {
        setExportToast('Opening share options...');
        setTimeout(() => setExportToast(null), 2500);
      } else if (res.mode === 'dialog') {
        setIsShareModalOpen(true);
      }
    } catch {
      setExportToast('Could not open share options.');
      setTimeout(() => setExportToast(null), 2500);
    } finally {
      setIsExporting(false);
    }
  };

  const handleToggleFavorite = () => {
    const next = !isSavedFavorite;
    setIsSavedFavorite(next);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2400);
  };

  // Filtered reference designs
  const filteredQuickDesigns = CURATED_EDITORIAL_DESIGNS.filter((design) => {
    if (activeCategoryFilter === 'All') return true;
    return design.category.toLowerCase().includes(activeCategoryFilter.toLowerCase());
  });

  return (
    <div className="w-full max-w-[1700px] mx-auto space-y-4 sm:space-y-6 select-none animate-in fade-in duration-200">
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .tryon-result { animation: tryonReveal 180ms ease-out; }
          .tryon-polish-shine { animation: tryonPolishShine 3s ease-in-out infinite; }
          .tryon-apply-progress { animation: tryonApplyProgress 2.4s ease-in-out infinite; }
        }
        @keyframes tryonReveal { from { opacity: 0; } to { opacity: 1; } }
        @keyframes tryonApplyProgress {
          from { transform: translateX(-100%); }
          to { transform: translateX(300%); }
        }
        @keyframes tryonPolishShine {
          0%, 20% { transform: translateX(-18px) rotate(22deg); opacity: 0; }
          38% { opacity: .75; }
          62%, 100% { transform: translateX(68px) rotate(22deg); opacity: 0; }
        }
      `}</style>

      {/* Toast Notifications */}
      {savedToast && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
          <div className="bg-[#181416] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-xl border border-white/10 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <Heart className={`w-3.5 h-3.5 ${isSavedFavorite ? 'fill-[#E0246A] text-[#E0246A]' : 'text-stone-400'}`} />
            <span>{isSavedFavorite ? 'Added to Saved Looks' : 'Removed from Saved Looks'}</span>
          </div>
        </div>
      )}

      {exportToast && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
          <div className="bg-[#181416] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-xl border border-white/10 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <Check className="w-3.5 h-3.5 text-[#E0246A]" />
            <span>{exportToast}</span>
          </div>
        </div>
      )}

      {/* Full-Space Atelier 2-Column Responsive Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 items-start">
        {/* ============================================================== */}
        {/* LEFT COLUMN: THE MASTER PHOTOREALISTIC HAND VIEWPORT (7 Cols)  */}
        {/* ============================================================== */}
        <div className="min-w-0 lg:col-span-7 space-y-3 sm:space-y-4">
          <div className="bg-white rounded-3xl p-3 sm:p-5 border border-stone-200/90 shadow-sm space-y-3.5">
            {/* Viewport Top Toolbar */}
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
              {hasActiveInspo && !synthesizedHandUrl ? (
                creditSnapshot.isGuest && creditSnapshot.credits > 0 ? (
                  <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200/80 text-[#E0246A] text-[10px] font-semibold">
                    {creditSnapshot.credits} Free Guest {creditSnapshot.credits === 1 ? 'Try-On' : 'Try-Ons'}
                  </span>
                ) : (
                  <h2 className="text-sm font-semibold text-stone-900">Preview Your Look</h2>
                )
              ) : (
                /* Natural vs Manicure Pill Toggle */
                <div className="inline-flex rounded-full bg-stone-100 p-0.5 border border-stone-200/80 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setTryOnView('before')}
                    aria-pressed={tryOnView === 'before'}
                    className={`min-h-9 whitespace-nowrap rounded-full px-2 py-1.5 text-[11px] transition cursor-pointer sm:px-3.5 sm:text-xs ${
                      tryOnView === 'before'
                        ? 'bg-stone-900 text-white font-semibold shadow-xs'
                        : 'text-stone-600 hover:text-stone-900 font-medium'
                    }`}
                  >
                    Bare Hand
                  </button>
                  <button
                    type="button"
                    onClick={() => setTryOnView('after')}
                    aria-pressed={tryOnView === 'after'}
                    className={`min-h-9 whitespace-nowrap rounded-full px-2 py-1.5 text-[11px] transition cursor-pointer sm:px-3.5 sm:text-xs ${
                      tryOnView === 'after'
                        ? 'bg-[#E0246A] text-white font-semibold shadow-xs'
                        : 'text-stone-600 hover:text-stone-900 font-medium'
                    }`}
                  >
                    With Manicure
                  </button>
                </div>
              )}

              {/* Action Icons */}
              <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
                {synthesizedHandUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsTechCardOpen(true)}
                      className="size-10 shrink-0 rounded-full bg-[#FAF7F2] hover:bg-stone-100 border border-stone-200 text-stone-900 shadow-2xs flex items-center justify-center gap-1 cursor-pointer transition active:scale-95 text-[11px] font-semibold sm:w-auto sm:px-2.5"
                      aria-label="Show to Nail Technician"
                      title="Show to Nail Technician"
                    >
                      <Hand className="w-3.5 h-3.5 text-[#E0246A]" />
                      <span className="hidden whitespace-nowrap sm:inline">Show to Tech</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBrandedLook}
                      disabled={isExporting}
                      className="size-10 shrink-0 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 shadow-2xs flex items-center justify-center cursor-pointer transition active:scale-95 disabled:opacity-50"
                      aria-label="Download HD Photo"
                      title="Download HD Photo"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleShareToStory}
                      disabled={isExporting}
                      className="size-10 shrink-0 rounded-full bg-[#E0246A] hover:bg-[#BE185D] text-white shadow-2xs flex items-center justify-center cursor-pointer transition active:scale-95 disabled:opacity-50"
                      aria-label="Share to Story"
                      title="Share to Story"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(true)}
                  className="size-10 shrink-0 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry sm:size-11"
                  aria-label="Inspect fullscreen"
                  title="Inspect Fullscreen"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <span role="status" className="sr-only">
              {applyStep === 'preparing' ? APPLY_MESSAGES[0] : applyStep ? 'Applying your manicure…' : synthesizedHandUrl ? READY_MESSAGE : ''}
            </span>
            <div className={`relative w-full rounded-2xl sm:rounded-3xl overflow-hidden border border-stone-200/90 flex items-center justify-center mx-auto shadow-inner group ${
              !synthesizedHandUrl && !isSynthesizingHand
                ? 'bg-white h-[340px] xs:h-[380px] sm:h-[450px] md:h-[500px] lg:h-[540px]'
                : 'bg-stone-100 aspect-[3/4] max-h-[560px] lg:max-h-[620px]'
            }`}>

              {/* Viewport Content: When applying, focus strictly on user's single hand. Otherwise show side-by-side Hand & Inspo slots */}
              {!synthesizedHandUrl && !isSynthesizingHand ? (
                <div className="relative w-full h-full grid grid-cols-2 gap-1.5 p-1.5 sm:gap-2.5 sm:p-2.5">
                  {/* Left Side: Hand Upload / Drop / Paste Place */}
                  <div
                    data-tryon-slot="hand"
                    tabIndex={0}
                    aria-label="Hand photo slot. Drop, paste, or upload an image."
                    onMouseEnter={() => {
                      activeSlotRef.current = 'hand';
                    }}
                    onMouseLeave={() => {
                      if (activeSlotRef.current === 'hand') activeSlotRef.current = null;
                    }}
                    onFocus={() => {
                      activeSlotRef.current = 'hand';
                    }}
                    onPointerDown={() => {
                      activeSlotRef.current = 'hand';
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      setDragTarget('hand');
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragTarget !== 'hand') setDragTarget('hand');
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setDragTarget((prev) => (prev === 'hand' ? null : prev));
                      }
                    }}
                    onDrop={(e) => handleSlotDrop('hand', e)}
                    onPaste={(e) => handleSlotPaste('hand', e)}
                    className={`relative h-full rounded-xl sm:rounded-2xl overflow-hidden bg-white flex items-center justify-center group/hand outline-none focus-visible:ring-2 focus-visible:ring-[#E0246A] transition-colors ${
                      dragTarget === 'hand'
                        ? 'border-2 border-dashed border-[#E0246A] ring-2 ring-[#E0246A]/20'
                        : 'border border-stone-200/80 shadow-2xs'
                    }`}
                  >
                    <img
                      src={handSourceImageUrl}
                      alt={customTryOnHandUrl || capturedFrameUrl ? 'Your hand photo' : 'Studio sample hand'}
                      className="w-full h-full object-cover"
                    />

                    {/* Top Badge: Your Hand */}
                    <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 pointer-events-none">
                      <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-white/95 backdrop-blur-md text-stone-800 text-[9px] sm:text-[11px] font-semibold tracking-wide flex items-center gap-1 sm:gap-1.5 border border-stone-200/90 shadow-xs">
                        <Hand className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#E0246A]" />
                        <span>{customTryOnHandUrl || capturedFrameUrl ? 'Your Hand' : 'Studio Hand'}</span>
                      </span>
                    </div>

                    {dragTarget === 'hand' && (
                      <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-rose-50/75 backdrop-blur-[1px]">
                        <span className="rounded-full bg-[#E0246A] px-3 py-1.5 text-xs font-semibold text-white shadow-sm">
                          Drop hand photo
                        </span>
                      </div>
                    )}

                    {/* Hand Upload / Change Button */}
                    <div className="absolute bottom-2 inset-x-2 sm:bottom-2.5 sm:inset-x-2.5 flex items-center justify-center z-10">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsHandSourceModalOpen(true);
                        }}
                        className="min-h-10 sm:min-h-11 px-2.5 sm:px-3 rounded-xl bg-white/95 hover:bg-stone-50 text-stone-700 text-[11px] sm:text-xs font-medium border border-stone-200 cursor-pointer flex items-center gap-1.5 shadow-2xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                        title="Upload, drop, or paste a hand photo"
                      >
                        <UploadCloud className="w-3 h-3 text-[#E0246A] shrink-0" />
                        <span>{customTryOnHandUrl || capturedFrameUrl ? 'Change Hand' : 'Use My Hand'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Right Side: Inspo Upload / Drop / Paste Place */}
                  <div
                    data-tryon-slot="inspo"
                    role={hasActiveInspo ? 'region' : 'button'}
                    tabIndex={0}
                    aria-label={
                      hasActiveInspo
                        ? 'Inspiration nail photo slot. Drop or paste a new image to replace.'
                        : 'Upload inspo here. Click, drop, or paste a nail inspiration image.'
                    }
                    onClick={() => {
                      if (!hasActiveInspo && !isSynthesizingHand) {
                        changeRefInspoInputRef.current?.click();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (!hasActiveInspo && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        changeRefInspoInputRef.current?.click();
                      }
                    }}
                    onMouseEnter={() => {
                      activeSlotRef.current = 'inspo';
                    }}
                    onMouseLeave={() => {
                      if (activeSlotRef.current === 'inspo') activeSlotRef.current = null;
                    }}
                    onFocus={() => {
                      activeSlotRef.current = 'inspo';
                    }}
                    onPointerDown={() => {
                      activeSlotRef.current = 'inspo';
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      setDragTarget('inspo');
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragTarget !== 'inspo') setDragTarget('inspo');
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setDragTarget((prev) => (prev === 'inspo' ? null : prev));
                      }
                    }}
                    onDrop={(e) => handleSlotDrop('inspo', e)}
                    onPaste={(e) => handleSlotPaste('inspo', e)}
                    className={`relative h-full rounded-xl sm:rounded-2xl overflow-hidden flex items-center justify-center group/inspo outline-none focus-visible:ring-2 focus-visible:ring-[#E0246A] transition-colors ${
                      dragTarget === 'inspo'
                        ? 'border-2 border-dashed border-[#E0246A] bg-rose-50/70 ring-2 ring-[#E0246A]/20'
                        : hasActiveInspo
                          ? 'bg-white border border-stone-200/80 shadow-2xs'
                          : 'cursor-pointer border-2 border-dashed border-stone-300 bg-[#FAF7F2]/80 hover:border-[#E0246A]/60 hover:bg-rose-50/30'
                    }`}
                  >
                    {hasActiveInspo ? (
                      <>
                        <img
                          src={effectiveInspoUrl}
                          alt={effectiveInspoTitle || 'Selected Inspo'}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 pointer-events-none">
                          <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-[#E0246A] text-white text-[9px] sm:text-[11px] font-semibold tracking-wide flex items-center shadow-xs">
                            <span>Inspiration</span>
                          </span>
                        </div>

                        <div className="absolute top-2.5 right-2.5 z-10 hidden sm:block pointer-events-none">
                          <span className="px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-md text-stone-800 text-[10px] font-medium border border-stone-200/90 shadow-xs capitalize">
                            {nails.middle.shape}
                          </span>
                        </div>

                        {dragTarget === 'inspo' && (
                          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-rose-50/75 backdrop-blur-[1px]">
                            <span className="rounded-full bg-[#E0246A] px-3 py-1.5 text-xs font-semibold text-white shadow-sm">
                              Drop inspo photo
                            </span>
                          </div>
                        )}

                        {/* Change Inspo (Shuffle) Button */}
                        <div className="absolute bottom-2 inset-x-2 sm:bottom-2.5 sm:inset-x-2.5 flex items-center justify-center z-10">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAutoPickNextInspo();
                            }}
                            className="min-h-10 sm:min-h-11 px-2.5 sm:px-3 rounded-xl bg-white/95 hover:bg-stone-50 text-stone-700 text-[11px] sm:text-xs font-medium border border-stone-200 cursor-pointer flex items-center gap-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                            title="Shuffle next inspiration"
                          >
                            <Shuffle className="w-2.5 h-2.5 text-[#E0246A]" />
                            <span>Another Look</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 pointer-events-none">
                          <span className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-white/95 text-stone-700 text-[9px] sm:text-[11px] font-semibold tracking-wide flex items-center border border-stone-200/90 shadow-2xs">
                            <span>Inspiration</span>
                          </span>
                        </div>

                        <div className="flex flex-col items-center justify-center px-3 text-center space-y-2.5">
                          <div className="grid size-11 sm:size-12 place-items-center rounded-2xl bg-rose-50 border border-rose-200/80 text-[#E0246A] shadow-2xs">
                            <ImagePlus className="w-5 h-5" strokeWidth={1.8} />
                          </div>
                          <div className="space-y-1">
                            <p className="font-serif text-sm sm:text-base font-medium text-stone-900">
                              {dragTarget === 'inspo' ? 'Drop inspo photo' : 'Upload inspo here'}
                            </p>
                            <p className="text-[10.5px] sm:text-xs text-stone-500 leading-snug max-w-[180px] mx-auto">
                              Drag &amp; drop, paste, or tap to choose an image
                            </p>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                </div>
              ) : (
                <>
                  <img
                    src={handSourceImageUrl}
                    alt="Bare hand"
                    aria-hidden={tryOnView === 'after' && Boolean(synthesizedHandUrl)}
                    onClick={() => setIsZoomOpen(true)}
                    className={`absolute inset-0 h-full w-full cursor-pointer ${hasActiveInspo || synthesizedHandUrl ? 'object-contain' : 'object-cover'}`}
                  />
                  {synthesizedHandUrl && (
                    <img
                      src={synthesizedHandUrl}
                      alt="Hand with manicure"
                      onClick={() => setIsZoomOpen(true)}
                      hidden={tryOnView !== 'after'}
                      className="tryon-result absolute inset-0 h-full w-full cursor-pointer bg-white object-contain"
                    />
                  )}

                  {applyStep && (
                    <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-30 flex justify-center sm:inset-x-4 sm:bottom-4">
                      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#24191e] text-white shadow-lg">
                        <div className="flex items-center gap-3 px-3.5 py-3 sm:px-4">
                          <p className="min-w-0 flex-1 font-serif text-[19px] leading-tight sm:text-[22px]">
                            {APPLY_MESSAGES[applyMessageIndex]}
                          </p>
                          {effectiveInspoUrl && (
                            <button
                              type="button"
                              aria-label="View inspiration while your manicure is being created"
                              onClick={() => setIsZoomOpen(true)}
                              className="pointer-events-auto relative size-12 shrink-0 overflow-hidden rounded-xl border border-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-300"
                            >
                              <img src={effectiveInspoUrl} alt="Selected nail inspiration" className="h-full w-full object-cover" />
                              {applyStep === 'applying' && (
                                <span aria-hidden="true" className="tryon-polish-shine pointer-events-none absolute -inset-y-2 left-0 w-2.5 bg-white/70 opacity-0 blur-[2px]" />
                              )}
                              <Maximize2 aria-hidden="true" className="absolute bottom-0.5 right-0.5 size-4 rounded bg-[#24191e]/85 p-0.5 text-white" />
                            </button>
                          )}
                        </div>
                        <div role="progressbar" aria-label="Applying manicure" className="h-1 overflow-hidden bg-white/15">
                          <div className="tryon-apply-progress mx-auto h-full w-1/3 translate-x-0 rounded-full bg-pink-400 motion-safe:mx-0" />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Floating photo label */}
                  {!isSynthesizingHand && (
                    <div className="absolute top-3.5 left-3.5 z-20">
                      <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-medium tracking-wide flex items-center gap-1.5 border border-white/10">
                        <span className={`w-1.5 h-1.5 rounded-full ${synthesizedHandUrl ? 'bg-emerald-400 animate-pulse' : 'bg-pink-400'}`} />
                        <span>
                          {synthesizedHandUrl && tryOnView === 'after'
                            ? (showReadyNotice ? READY_MESSAGE : effectiveInspoTitle || 'Applied Look')
                            : customTryOnHandUrl
                            ? 'Your Hand · Ready for Inspo'
                            : 'Studio Hand · Ready'}
                        </span>
                      </span>
                    </div>
                  )}

                  {/* Return to the hand and inspiration setup from the result. */}
                  {synthesizedHandUrl && !isSynthesizingHand && (
                    <div className="absolute bottom-3.5 inset-x-0 flex justify-center z-20 pointer-events-none">
                      <button
                        type="button"
                        onClick={() => {
                          setSynthesizedHandUrl(null);
                          setTryOnView('before');
                          setSynthesisError(null);
                        }}
                        className="pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 shadow-sm hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                      >
                        <ArrowLeft aria-hidden="true" className="size-3.5" />
                        Back to Try-On
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Error Message if synthesis failed */}
            {synthesisError && (
              <div role="alert" className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
                <span>{synthesisError}</span>
                <button
                  type="button"
                  onClick={() => void handleSynthesizeHand(true)}
                  className="font-semibold underline hover:no-underline text-[#E0246A] shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Primary Action Dock */}
            {synthesizedHandUrl ? (
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (onCustomizeWithAi) onCustomizeWithAi(displayedHandImage);
                  }}
                  className="h-12 w-full rounded-xl bg-[#E0246A] text-sm font-semibold text-white hover:bg-[#BE185D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Customize This Look
                </button>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setIsTechCardOpen(true)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                  >
                    <Hand aria-hidden="true" className="size-4 text-stone-500" />
                    <span>Show to Tech</span>
                  </button>
                  {onOpenAskFriends && (
                    <button
                      type="button"
                      onClick={() => onOpenAskFriends(displayedHandImage, effectiveInspoTitle || 'Custom Look')}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                    >
                      <Columns2 aria-hidden="true" className="size-4" />
                      Ask Friends
                    </button>
                  )}
                </div>

                {creditSnapshot.isGuest && creditSnapshot.credits <= 0 && (
                  <div className="p-3 rounded-2xl bg-[#FFF5F8] border border-pink-200/80 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-stone-900 truncate">
                        Save your hand &amp; unlock 3 free try-ons
                      </p>
                      <p className="text-[11px] text-stone-600 truncate">
                        Free account · Keep your look history
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (onSignUpClick) onSignUpClick();
                        else onCreditPaywall?.(true);
                      }}
                      className="h-8 px-3 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-[11px] font-semibold shrink-0 cursor-pointer transition active:scale-95 shadow-2xs"
                    >
                      Unlock 3 Free
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {hasActiveInspo && (
                  <button
                    type="button"
                    onClick={() => void handleSynthesizeHand(false)}
                    disabled={isSynthesizingHand}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-berry px-4 text-sm font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:bg-stone-100 disabled:text-stone-600 lg:hidden"
                  >
                    {isSynthesizingHand ? 'Applying…' : 'Apply Manicure'}
                    {!isSynthesizingHand && <ArrowRight aria-hidden="true" className="size-4" />}
                  </button>
                )}
                {!hasActiveInspo && onExploreClick && (
                  <button
                    type="button"
                    onClick={onExploreClick}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-berry px-4 text-sm font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry lg:hidden"
                  >
                    Browse Nail Looks
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </button>
                )}
                <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsHandSourceModalOpen(true)}
                    disabled={isSynthesizingHand}
                    className="min-h-11 min-w-0 px-2 py-1 sm:px-4 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-center text-stone-800 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50"
                    title="Change Hand Photo"
                  >
                    <UploadCloud aria-hidden="true" className="size-4 shrink-0 text-berry" />
                    <span className="leading-tight">{customTryOnHandUrl || capturedFrameUrl ? 'Change Hand Photo' : 'Use My Hand'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => changeRefInspoInputRef.current?.click()}
                    disabled={isSynthesizingHand}
                    className="min-h-11 min-w-0 px-2 py-1 sm:px-4 rounded-xl bg-white hover:bg-stone-50 text-center text-stone-800 border border-stone-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50"
                    title="Upload Inspiration Photo"
                  >
                    <ImagePlus className="w-4 h-4 text-[#E0246A] shrink-0" />
                    <span className="leading-tight">Use a Nail Photo</span>
                  </button>
                </div>

              </div>
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* RIGHT COLUMN: ATELIER CONTROL & DESIGN STATION (Hidden on mobile) */}
        {/* ============================================================== */}
        <div className="hidden lg:block lg:col-span-5 space-y-4 sm:space-y-5">
          {/* Station Card 1: Dynamic Inspo Selection / Active Inspo */}
          {!hasActiveInspo ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (dragTarget !== 'inspo') setDragTarget('inspo');
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragTarget((prev) => (prev === 'inspo' ? null : prev));
                }
              }}
              onDrop={(e) => handleSlotDrop('inspo', e)}
              onPaste={(e) => handleSlotPaste('inspo', e)}
              className={`bg-white rounded-3xl p-4 sm:p-5 border shadow-sm space-y-3.5 transition-colors ${
                dragTarget === 'inspo' ? 'border-[#E0246A] bg-rose-50/30' : 'border-stone-200/90'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 font-semibold block">
                  Step 2 · Inspiration
                </span>
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                  {customTryOnHandUrl ? 'Hand Ready' : 'Studio Hand'}
                </span>
              </div>

              <div className="space-y-1">
                <h3 className="font-serif text-base sm:text-lg font-medium text-stone-900 tracking-tight">
                  Choose Your Inspiration
                </h3>
                <p className="text-xs text-stone-500 leading-relaxed">
                  Drop or paste an inspo image here or on the canvas, upload a photo, or pick a look below.
                </p>
              </div>

              {/* Dual Action Buttons: Upload Inspo or Explore Styles */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => changeRefInspoInputRef.current?.click()}
                  className="w-full h-11 sm:h-12 rounded-2xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition active:scale-95 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 shrink-0" />
                  <span>Upload Photo Inspo</span>
                </button>

                {onExploreClick && (
                  <button
                    type="button"
                    onClick={onExploreClick}
                    className="w-full h-10 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs font-semibold flex items-center justify-center gap-2 transition active:scale-95 cursor-pointer shadow-2xs"
                  >
                    <Compass className="w-4 h-4 text-[#E0246A] shrink-0" />
                    <span>Browse All Styles</span>
                  </button>
                )}
              </div>
            </div>
          ) : !synthesizedHandUrl ? (
            /* STAGED INSPIRATION STATE: PREVIEW SIDE-BY-SIDE & WAITING FOR USER TO HIT APPLY */
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/90 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 font-semibold block">
                  Step 2 · Staged Look
                </span>
                <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-rose-50 text-[#E0246A] border border-rose-100 capitalize">
                  {effectiveInspoCategory || 'Couture Gel'}
                </span>
              </div>

              {/* Inspo Preview Box */}
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-stone-50/80 border border-stone-200/70">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0 shadow-2xs">
                  <img
                    src={effectiveInspoUrl}
                    alt={effectiveInspoTitle || 'Reference Look'}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-xs sm:text-sm text-stone-900 truncate">
                    {effectiveInspoTitle || 'Custom Inspo Look'}
                  </h3>
                  <p className="text-[11px] text-stone-500 mt-0.5 truncate">
                    {nails.middle.shape} · {nails.middle.finish} finish
                  </p>
                </div>

                {/* Heart Toggle */}
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  className="w-9 h-9 rounded-full bg-white hover:bg-stone-100 border border-stone-200 flex items-center justify-center transition cursor-pointer active:scale-95 shadow-2xs shrink-0"
                  title={isSavedFavorite ? 'Remove from favorites' : 'Save to favorites'}
                >
                  <Heart
                    className={`w-4 h-4 ${isSavedFavorite ? 'fill-[#E0246A] text-[#E0246A]' : 'text-stone-400'}`}
                  />
                </button>
              </div>

              {/* Staged Actions: Primary = Apply Manicure to My Hand */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleSynthesizeHand(false)}
                  disabled={isSynthesizingHand}
                  className="w-full h-12 sm:h-13 rounded-2xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition active:scale-95 cursor-pointer disabled:bg-stone-100 disabled:text-stone-600 disabled:shadow-none"
                >
                  <span>{isSynthesizingHand ? 'Applying…' : 'Apply Manicure to My Hand'}</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleAutoPickNextInspo}
                    disabled={isSynthesizingHand}
                    className="h-10 px-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs"
                    title="Auto-pick another inspiration style"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#E0246A]" />
                    <span>Change Inspo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => changeRefInspoInputRef.current?.click()}
                    disabled={isSynthesizingHand}
                    className="h-10 px-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-xs font-medium flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs"
                    title="Upload your own photo inspiration"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-stone-500" />
                    <span>Upload Photo</span>
                  </button>
                </div>

                {onExploreClick && (
                  <button
                    type="button"
                    onClick={onExploreClick}
                    className="w-full h-7 rounded-lg text-stone-500 hover:text-stone-800 text-[11px] font-medium flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Compass className="w-3 h-3 text-stone-400" />
                    <span>Or browse all styles in gallery →</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* SYNTHESIZED STATE: MANICURE APPLIED TO HAND */
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/90 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 font-semibold block">
                  Applied Manicure
                </span>
                <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-rose-50 text-[#E0246A] border border-rose-100 capitalize">
                  {effectiveInspoCategory || 'Couture Gel'}
                </span>
              </div>

              {/* Inspo Preview Box */}
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-stone-50/80 border border-stone-200/70">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0 shadow-2xs">
                  <img
                    src={effectiveInspoUrl}
                    alt={effectiveInspoTitle || 'Reference Look'}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-xs sm:text-sm text-stone-900 truncate">
                    {effectiveInspoTitle || 'Custom Inspo Look'}
                  </h3>
                  <p className="text-[11px] text-stone-500 mt-0.5 truncate">
                    {nails.middle.shape} · {nails.middle.finish} finish
                  </p>
                </div>

                {/* Heart Toggle */}
                <button
                  type="button"
                  onClick={handleToggleFavorite}
                  className="w-9 h-9 rounded-full bg-white hover:bg-stone-100 border border-stone-200 flex items-center justify-center transition cursor-pointer active:scale-95 shadow-2xs shrink-0"
                  title={isSavedFavorite ? 'Remove from favorites' : 'Save to favorites'}
                >
                  <Heart
                    className={`w-4 h-4 ${isSavedFavorite ? 'fill-[#E0246A] text-[#E0246A]' : 'text-stone-400'}`}
                  />
                </button>
              </div>

              {/* Primary Actions */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsTechCardOpen(true)}
                    className="h-11 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    <Hand className="w-4 h-4 text-[#E0246A]" />
                    <span>Show to Tech</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (onCustomizeWithAi) {
                        onCustomizeWithAi(displayedHandImage);
                      }
                    }}
                    className="h-11 rounded-2xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    <span>Customize →</span>
                  </button>
                </div>

                {onOpenAskFriends && (
                  <button
                    type="button"
                    onClick={() => onOpenAskFriends(displayedHandImage, effectiveInspoTitle || 'Custom Look')}
                    className="w-full h-10 rounded-xl bg-[#FFF5F8] hover:bg-[#FDE8EF] border border-[#E0246A]/30 text-[#E0246A] text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                  >
                    <Columns2 className="w-4 h-4" strokeWidth={2.25} />
                    <span>Ask Friends: A vs B</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleAutoPickNextInspo}
                    disabled={isSynthesizingHand}
                    className="h-9 px-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-medium flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                    title="Auto-pick another inspiration style"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#E0246A]" />
                    <span>Change Inspo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSynthesizeHand(true)}
                    disabled={isSynthesizingHand}
                    className="h-9 px-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-medium flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-stone-500 ${isSynthesizingHand ? 'animate-spin' : ''}`} />
                    <span>Re-apply Set</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Station Card 2: Quick Reference Inspo Switcher */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 font-semibold block">
                  {hasActiveInspo ? 'Trending Looks' : 'Instant Apply'}
                </span>
                <h3 className="text-xs sm:text-sm font-semibold text-stone-900">
                  {hasActiveInspo ? 'Switch Inspo Look' : '1-Tap Quick Apply'}
                </h3>
              </div>
              <span className="text-[10px] text-stone-400 font-mono">1-Tap Apply</span>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 select-none">
              {['All', 'French', 'Glazed', 'Chrome', 'Minimal'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategoryFilter(cat)}
                  className={`h-7 px-2.5 rounded-xl text-[11px] font-semibold transition cursor-pointer active:scale-95 shrink-0 border ${
                    activeCategoryFilter === cat
                      ? 'bg-[#E0246A] text-white border-[#E0246A] shadow-2xs'
                      : 'bg-white hover:bg-stone-50 text-stone-700 border-stone-200/80'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Quick Inspo Cards Grid */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {filteredQuickDesigns.slice(0, 4).map((design) => {
                const isSelected = effectiveInspoUrl === design.photoUrl;
                return (
                  <button
                    key={design.id}
                    type="button"
                    disabled={isSynthesizingHand}
                    onClick={() => {
                      setIsLocallyCleared(false);
                      setSynthesizedHandUrl(null);
                      setTryOnView('before');
                      onSelectExploreDesign?.(design.id);
                    }}
                    className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer group active:scale-95 ${
                      isSelected
                        ? 'bg-rose-50/70 border-[#E0246A]/50 ring-1 ring-[#E0246A]/20'
                        : 'bg-stone-50/70 hover:bg-stone-100/80 border-stone-200/70'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-200 shrink-0">
                      <img src={design.photoUrl} alt={design.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-stone-800 truncate block group-hover:text-[#E0246A] transition-colors leading-tight">
                        {design.title}
                      </span>
                      <span className="text-[9.5px] text-stone-400 capitalize block mt-0.5">
                        {design.category}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Upload Custom Inspo Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => changeRefInspoInputRef.current?.click()}
                className="w-full h-10 rounded-xl bg-stone-100 hover:bg-stone-200/80 border border-stone-200/80 text-stone-800 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer active:scale-95 shadow-2xs"
              >
                <ImagePlus className="w-4 h-4 text-stone-600" />
                <span>Upload Photo Inspo</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden File Inputs for Changing Hand and Reference */}
      <input
        ref={changeHandInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void processHandImageFile(f);
        }}
      />
      <input
        ref={changeRefInspoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void processInspoImageFile(f);
        }}
      />

      {/* Hand Source Selection Modal (Upload Photo vs Live Camera + Quality Guide) */}
      {isHandSourceModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setIsHandSourceModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-stone-200/90 shadow-2xl p-5 sm:p-6 space-y-4 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif text-base sm:text-lg font-medium text-stone-900 tracking-tight">
                  Your Hand Photo
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Upload or snap a clear photo once
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsHandSourceModalOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              {/* Option 1: Choose from Photos / Files */}
              <button
                type="button"
                onClick={() => {
                  setIsHandSourceModalOpen(false);
                  changeHandInputRef.current?.click();
                }}
                className="w-full p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F4EFEB] border border-stone-200/80 text-left transition active:scale-98 cursor-pointer flex items-center gap-3.5 group shadow-2xs"
              >
                <div className="w-10 h-10 rounded-xl bg-[#E0246A] text-white flex items-center justify-center shadow-xs group-hover:scale-105 transition shrink-0">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-stone-900 block">
                    Upload Hand Photo
                  </span>
                  <span className="text-[11px] text-stone-500 block truncate">
                    Browse camera roll, photo library, or files
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-stone-700 group-hover:translate-x-0.5 transition" />
              </button>

              {/* Option 2: Live Camera Capture */}
              <button
                type="button"
                onClick={() => {
                  setIsHandSourceModalOpen(false);
                  setIsCameraModalOpen(true);
                }}
                className="w-full p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#F4EFEB] border border-stone-200/80 text-left transition active:scale-98 cursor-pointer flex items-center gap-3.5 group shadow-2xs"
              >
                <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-[#E0246A] shadow-2xs group-hover:scale-105 transition shrink-0">
                  <Camera className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs sm:text-sm font-semibold text-stone-900 block">
                    Capture with Camera
                  </span>
                  <span className="text-[11px] text-stone-500 block truncate">
                    Take a live photo using your phone or webcam
                  </span>
                </div>
                <ArrowRight className="w-4 h-4 text-stone-400 group-hover:text-stone-700 group-hover:translate-x-0.5 transition" />
              </button>
            </div>

            <HandPhotoGuidance />
          </div>
        </div>
      )}

      {/* Live WebRTC Camera Capture Modal */}
      <HandCameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCaptureHand={(dataUrl: string) => {
          setCustomTryOnHandUrl(dataUrl);
          setSynthesizedHandUrl(null);
          setIsCameraModalOpen(false);
        }}
      />

      {/* Fullscreen Inspector Modal */}
      {isZoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Try On photo preview"
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col p-3 sm:p-6 animate-in fade-in duration-150"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-3 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs font-semibold tracking-wide text-white/90">
              {hasActiveInspo && !synthesizedHandUrl ? 'Side-by-Side Inspo Inspector' : 'Hand Manicure Inspector'}
            </span>

            <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              {synthesizedHandUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => setTryOnView(tryOnView === 'after' ? 'before' : 'after')}
                    className="min-h-10 shrink-0 whitespace-nowrap px-3 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-medium transition cursor-pointer"
                  >
                    {tryOnView === 'after' ? 'Natural Hand' : 'Manicure'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsZoomOpen(false);
                      setIsTechCardOpen(true);
                    }}
                    aria-label="Show to Nail Technician"
                    className="size-10 shrink-0 rounded-full bg-white text-stone-900 hover:bg-stone-100 text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-95 sm:w-auto sm:px-3"
                  >
                    <Hand className="w-3.5 h-3.5 text-[#E0246A]" />
                    <span className="hidden sm:inline">Show to Tech</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadBrandedLook}
                    disabled={isExporting}
                    aria-label="Download HD Photo"
                    className="size-10 shrink-0 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 sm:w-auto sm:px-3"
                  >
                    <Download className="w-3.5 h-3.5 text-white" />
                    <span className="hidden sm:inline">Download HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareToStory}
                    disabled={isExporting}
                    aria-label="Share to Story"
                    className="size-10 shrink-0 rounded-full bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50 sm:w-auto sm:px-3"
                  >
                    <Share2 className="w-3.5 h-3.5 text-white" />
                    <span className="hidden sm:inline">Share Story</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setIsZoomOpen(false)}
                aria-label="Close photo preview"
                className="size-10 shrink-0 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 flex items-center justify-center min-h-0 w-full"
            onClick={(e) => e.stopPropagation()}
          >
            {hasActiveInspo && !synthesizedHandUrl ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[82vh] max-w-4xl w-full h-full p-2">
                <div className="relative rounded-2xl overflow-hidden bg-white border border-stone-200 shadow-xl flex items-center justify-center h-full">
                  <img
                    src={handSourceImageUrl}
                    alt="Your Hand"
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-3 left-3">
                    <span className="px-3 py-1 rounded-full bg-white/95 text-stone-800 text-xs font-semibold border border-stone-200/90 shadow-xs flex items-center gap-1.5">
                      <Hand className="w-3.5 h-3.5 text-[#E0246A]" />
                      <span>{customTryOnHandUrl ? 'Your Hand' : 'Studio Hand'}</span>
                    </span>
                  </div>
                </div>
                <div className="relative rounded-2xl overflow-hidden bg-white border border-stone-200 shadow-xl flex items-center justify-center h-full">
                  <img
                    src={effectiveInspoUrl}
                    alt={effectiveInspoTitle || 'Selected Inspo'}
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-3 left-3">
                    <span className="px-3 py-1 rounded-full bg-[#E0246A] text-white text-xs font-semibold shadow-xs flex items-center">
                      <span>{effectiveInspoTitle || 'Picked Inspo'}</span>
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <img
                src={displayedHandImage}
                alt="High-Resolution Hand Manicure"
                className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-2xl"
              />
            )}
          </div>
        </div>
      )}

      {/* Show to Tech 1-Tap Fullscreen Salon Card & Social Share Modal */}
      {(() => {
        const techSummary = buildSimpleTechSummary(nails, activeSample?.title);
        const techCardSummary = activeSample ? techSummary : buildPhotoTechSummary(effectiveInspoTitle || undefined);
        const sharePhoto = uploadedCaptureUrl || (displayedHandImage.startsWith('https://') ? displayedHandImage : effectiveInspoUrl);
        const lookShareUrl = buildSharedLookUrl(sharePhoto, techSummary);
        return (
          <>
            <ShowToTechModal
              isOpen={isTechCardOpen}
              onClose={() => setIsTechCardOpen(false)}
              imageUrl={synthesizedHandUrl || displayedHandImage}
              shareImageUrl={uploadedCaptureUrl}
              summary={techCardSummary}
            />
            <SocialShareModal
              isOpen={isShareModalOpen}
              onClose={() => setIsShareModalOpen(false)}
              imageUrl={displayedHandImage}
              designTitle={techSummary.title}
              techSummary={techSummary}
              shareUrl={lookShareUrl}
              onDownloadFallback={handleDownloadBrandedLook}
            />
          </>
        );
      })()}
    </div>
  );
}
