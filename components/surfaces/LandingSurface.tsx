'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  Download,
  ImagePlus,
  LayoutGrid,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import type { ExploreDesignSet, Finger } from '@/types/nail';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { HandCameraCaptureModal } from '@/components/common/HandCameraCaptureModal';
import { UpgradePromptModal } from '@/components/common/UpgradePromptModal';
import { validateHandImageFile } from '@/components/common/HandPhotoGuidance';
import { IMAGE_ONLY_ERROR, extractImageFileFromDataTransfer, validateImageUploadFile } from '@/lib/imageUpload';
import { BARE_HAND_URL, FREE_TRYON_TREND_LOOKS } from '@/lib/landing/showcase-looks';
import { FREE_SIGNUP_CREDITS, getUserCreditStatus } from '@/lib/services/credits';
import {
  APPLY_MESSAGES,
  executeFreeTryOn,
  prepareTryOnPhoto,
  type TryOnExecutionResult,
} from '@/lib/services/free-tryon-runner';
import { preloadManicureVerification } from '@/lib/services/manicure-request';
import { prepareVisionImagePayload } from '@/lib/services/tryon-cache';
import { trackEvent } from '@/lib/analytics/track';
import { BrandLogoCursor } from '@/components/landing/BrandLogoCursor';
import { LandingScrollRail } from '@/components/landing/LandingScrollRail';
import {
  ensureGsapPlugins,
  InkSparkTicks,
  LacquerUnderline,
} from './EditorialBox';
import { LandingProductSections } from './LandingProductSections';

const TREND_SHORT_TITLES: Record<string, string> = {
  'velvet-cateye-dots': 'Cat-Eye Dots',
  'jelly-plaid': 'Jelly Plaid',
  'molten-3d-chrome': '3D Chrome',
  'oxblood-starburst': 'Starburst',
};

const DESKTOP_SECTION_LINKS = [
  { id: 'top', label: 'Home', mobileLabel: 'Home' },
  { id: 'try-on', label: 'Try On', mobileLabel: 'Try On' },
  { id: 'ai-studio', label: 'AI Studio', mobileLabel: 'Studio' },
  { id: 'friends', label: 'Ask Friends', mobileLabel: 'Friends' },
  { id: 'tech', label: 'Salon Brief', mobileLabel: 'Brief' },
] as const;

export function LandingSurface({
  isAuthenticated = false,
  onSignInClick,
  onSignUpClick,
  onOpenStudio,
  onOpenAskFriends,
  onOpenPassport,
}: {
  exploreDesigns?: ExploreDesignSet[];
  mobilePreview?: boolean;
  isAuthenticated?: boolean;
  onExploreClick?: () => void;
  onSignInClick?: () => void;
  onSignUpClick?: () => void;
  onStudioClick?: () => void;
  onTryOnClick?: () => void;
  onOpenStudio?: () => void;
  onOpenAskFriends?: () => void;
  onOpenPassport?: () => void;
  onSelectNail?: (fingerKey: Finger) => void;
  onSaveAndCustomize?: (setId: string) => void;
  onOnboardingClick?: () => void;
}) {
  const router = useRouter();
  const pageRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const foldArrowIconRef = useRef<HTMLSpanElement | null>(null);
  const handInputRef = useRef<HTMLInputElement | null>(null);
  const inspoInputRef = useRef<HTMLInputElement | null>(null);
  const inspoSlotRef = useRef<HTMLDivElement | null>(null);
  const handSlotRef = useRef<HTMLDivElement | null>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const inflightApplyRef = useRef<AbortController | null>(null);
  const promptShownRef = useRef(false);
  const highlightTimerRef = useRef<number | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const inspoObjectUrlRef = useRef<string | null>(null);

  const [uploadedHandUrl, setUploadedHandUrl] = useState<string | null>(null);
  const [uploadedInspoUrl, setUploadedInspoUrl] = useState<string | null>(null);
  const [selectedTrendId, setSelectedTrendId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isDraggingInspo, setIsDraggingInspo] = useState(false);
  const [isPreparingHand, setIsPreparingHand] = useState(false);
  const [isPreparingInspo, setIsPreparingInspo] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [studioHint, setStudioHint] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [activeNavId, setActiveNavId] = useState<string>('top');
  const [applying, setApplying] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);
  const [tryOnUsed, setTryOnUsed] = useState(false);
  const [tryOnResult, setTryOnResult] = useState<TryOnExecutionResult | null>(null);
  const [upgradePromptOpen, setUpgradePromptOpen] = useState(false);
  const [inspoPromptHighlight, setInspoPromptHighlight] = useState(false);
  const [handPromptHighlight, setHandPromptHighlight] = useState(false);

  const selectedTrendLook =
    FREE_TRYON_TREND_LOOKS.find((look) => look.id === selectedTrendId) ?? null;
  const activeInspoUrl = uploadedInspoUrl || selectedTrendLook?.inspoUrl || null;
  const activeInspoLabel = uploadedInspoUrl
    ? 'Uploaded look'
    : selectedTrendLook?.title || '';
  const matchedDemoLook = !uploadedHandUrl && selectedTrendLook ? selectedTrendLook : null;

  useEffect(() => {
    if (!applying) return;
    const intervalMs = matchedDemoLook ? 850 : 3000;
    const timer = window.setInterval(
      () => setMessageIndex((index) => (index + 1) % APPLY_MESSAGES.length),
      intervalMs
    );
    return () => window.clearInterval(timer);
  }, [applying, matchedDemoLook]);

  useEffect(() => {
    if (activeInspoUrl && !matchedDemoLook && getUserCreditStatus().isGuest) {
      preloadManicureVerification();
    }
  }, [activeInspoUrl, matchedDemoLook]);

  useEffect(() => {
    if (
      !tryOnResult ||
      !tryOnResult.guest ||
      tryOnResult.isSamplePreview ||
      promptShownRef.current
    ) {
      return;
    }
    promptShownRef.current = true;
    const timer = window.setTimeout(() => setUpgradePromptOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, [tryOnResult]);

  useEffect(() => {
    return () => {
      inflightApplyRef.current?.abort();
      if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const handleOpenStudio = () => {
    if (onOpenStudio) {
      onOpenStudio();
      return;
    }
    router.push('/ai-create');
  };

  const handleOpenAskFriends = () => {
    if (onOpenAskFriends) {
      onOpenAskFriends();
      return;
    }
    router.push('/ask-friends');
  };

  const handleOpenPassport = () => {
    if (onOpenPassport) {
      onOpenPassport();
      return;
    }
    router.push('/passport');
  };

  const handleSectionNav = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setActiveNavId(id);
    if (id === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (window.location.hash) {
        window.history.replaceState(
          window.history.state,
          '',
          window.location.pathname + window.location.search
        );
      }
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const updateActiveSection = () => {
      if (window.scrollY < 180) {
        setActiveNavId('top');
        return;
      }
      if (
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 48
      ) {
        setActiveNavId('tech');
        return;
      }
      const triggerY = window.innerHeight * 0.4;
      let current = 'top';
      for (const { id } of DESKTOP_SECTION_LINKS) {
        if (id === 'top') continue;
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= triggerY) {
          current = id;
        }
      }
      setActiveNavId(current);
    };

    updateActiveSection();
    window.addEventListener('scroll', updateActiveSection, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateActiveSection);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (inspoObjectUrlRef.current) URL.revokeObjectURL(inspoObjectUrlRef.current);
    };
  }, []);

  useEffect(() => {
    const page = pageRef.current;
    const hero = heroRef.current;
    if (!page || !hero) return;

    ensureGsapPlugins();

    const ctx = gsap.context(() => {
      if (progressBarRef.current) {
        gsap.fromTo(
          progressBarRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: document.documentElement,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.12,
            },
          }
        );
      }

      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        if (foldArrowIconRef.current) {
          gsap.fromTo(
            foldArrowIconRef.current,
            { y: -1.5 },
            {
              y: 2.5,
              duration: 1.1,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
            }
          );
        }

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.2,
          },
        });

        tl.to('[data-hero-headline]', { y: -44, opacity: 0.35, ease: 'none' }, 0)
          .to('[data-hero-stage]', { y: -26, scale: 0.96, ease: 'none' }, 0)
          .fromTo(
            '[data-hero-back]',
            { rotation: -2, y: 0 },
            { rotation: -4.8, y: 24, ease: 'none' },
            0
          )
          .to('[data-hero-fold-arrow]', { y: 14, opacity: 0, ease: 'none', duration: 0.25 }, 0);

        const leftFan = hero.querySelector('[data-hero-left-fan]');
        const rightFan = hero.querySelector('[data-hero-right-fan]');
        const centerFan = hero.querySelector('[data-hero-center-fan]');

        if (leftFan) {
          tl.fromTo(
            leftFan,
            { rotation: -6, x: 0, y: 0 },
            { rotation: -15, x: -14, y: -16, ease: 'none' },
            0
          );
        }
        if (rightFan) {
          tl.fromTo(
            rightFan,
            { rotation: 6, x: 0, y: 0 },
            { rotation: 15, x: 14, y: -24, ease: 'none' },
            0
          );
        }
        if (centerFan) {
          tl.to(centerFan, { y: -10, scale: 0.92, ease: 'none' }, 0);
        }
      });
    }, page);

    return () => ctx.revert();
  }, [uploadedHandUrl]);

  const persistHeroHand = async (sourceUrl: string, ownedObjectUrl?: string) => {
    if (objectUrlRef.current && objectUrlRef.current !== ownedObjectUrl) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = ownedObjectUrl ?? null;
    setUploadedHandUrl(sourceUrl);
    setTryOnResult(null);
    setHandPromptHighlight(false);
    setCameraOpen(false);
    setUploadError('');
    setStudioHint('');

    try {
      const prepared = await prepareVisionImagePayload(sourceUrl, 1280, 0.9);
      const persistable = prepared.imageBase64 || prepared.imageUrl;
      if (persistable) {
        if (!localStorage.getItem('finglora_session_owner_id')) {
          localStorage.setItem('finglora_session_owner_id', 'guest');
        }
        localStorage.setItem('finglora_user_hand_photo', persistable);
        localStorage.setItem('finglora_custom_hand_photo', persistable);
      }
    } catch {
      // Preview still works cleanly in-session even if storage quota is restricted
    }
  };

  const handleHandFile = async (file: File) => {
    setIsPreparingHand(true);
    setUploadError('');
    setStudioHint('');
    try {
      const validation = await validateHandImageFile(file);
      if (!validation.valid) {
        setUploadError(validation.reason);
        return;
      }
      const url = URL.createObjectURL(file);
      await persistHeroHand(url, url);
    } catch {
      setUploadError('Could not open that photo. Please try another.');
    } finally {
      setIsPreparingHand(false);
    }
  };

  const handleHandDataTransfer = (dataTransfer: DataTransfer | null | undefined, rejectTextWithoutFiles: boolean) => {
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(dataTransfer, {
      rejectTextWithoutFiles,
    });
    if (file) {
      void handleHandFile(file);
      return true;
    }
    if (rejectedNonImage) {
      setUploadError(IMAGE_ONLY_ERROR);
      return true;
    }
    return false;
  };

  useEffect(() => {
    const handleWindowPaste = (e: ClipboardEvent) => {
      if (cameraOpen || isPreparingHand || isPreparingInspo || applying || tryOnResult || upgradePromptOpen) return;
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
      if (handleHandDataTransfer(e.clipboardData, false)) {
        e.preventDefault();
      }
    };
    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  });

  const handleResetHand = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setUploadedHandUrl(null);
    setTryOnResult(null);
    setUploadError('');
    setStudioHint('');
    try {
      localStorage.removeItem('finglora_custom_hand_photo');
    } catch {}
  };

  const persistHeroInspo = async (sourceUrl: string, ownedObjectUrl?: string) => {
    if (inspoObjectUrlRef.current && inspoObjectUrlRef.current !== ownedObjectUrl) {
      URL.revokeObjectURL(inspoObjectUrlRef.current);
    }
    inspoObjectUrlRef.current = ownedObjectUrl ?? null;
    setSelectedTrendId(null);
    setUploadedInspoUrl(sourceUrl);
    setTryOnResult(null);
    setInspoPromptHighlight(false);
    setUploadError('');
    setStudioHint('');

    try {
      const prepared = await prepareVisionImagePayload(sourceUrl, 1280, 0.9);
      const persistable = prepared.imageBase64 || prepared.imageUrl;
      if (persistable) {
        if (!localStorage.getItem('finglora_session_owner_id')) {
          localStorage.setItem('finglora_session_owner_id', 'guest');
        }
        localStorage.setItem('finglora_guest_inspo_photo', persistable);
      }
    } catch {
      // Preview still works cleanly in-session even if storage quota is restricted
    }
  };

  const handleInspoFile = async (file: File) => {
    setIsPreparingInspo(true);
    setUploadError('');
    setStudioHint('');
    try {
      const validation = await validateImageUploadFile(file, {
        minDimension: 120,
        subject: 'nail inspiration photo',
      });
      if (!validation.valid) {
        setUploadError(validation.reason);
        return;
      }
      const url = URL.createObjectURL(file);
      await persistHeroInspo(url, url);
    } catch {
      setUploadError('Could not open that inspo photo. Please try another.');
    } finally {
      setIsPreparingInspo(false);
    }
  };

  const handleInspoDataTransfer = (dataTransfer: DataTransfer | null | undefined, rejectTextWithoutFiles: boolean) => {
    const { file, rejectedNonImage } = extractImageFileFromDataTransfer(dataTransfer, {
      rejectTextWithoutFiles,
    });
    if (file) {
      void handleInspoFile(file);
      return true;
    }
    if (rejectedNonImage) {
      setUploadError(IMAGE_ONLY_ERROR);
      return true;
    }
    return false;
  };

  const handleResetInspo = () => {
    if (inspoObjectUrlRef.current) {
      URL.revokeObjectURL(inspoObjectUrlRef.current);
      inspoObjectUrlRef.current = null;
    }
    setUploadedInspoUrl(null);
    setSelectedTrendId(null);
    setTryOnResult(null);
    setUploadError('');
    setStudioHint('');
    try {
      localStorage.removeItem('finglora_guest_inspo_photo');
    } catch {}
  };

  const handleSelectTrend = (trendId: string) => {
    if (inspoObjectUrlRef.current) {
      URL.revokeObjectURL(inspoObjectUrlRef.current);
      inspoObjectUrlRef.current = null;
    }
    setUploadedInspoUrl(null);
    setTryOnResult(null);
    setInspoPromptHighlight(false);
    setUploadError('');
    setStudioHint('');
    try {
      localStorage.removeItem('finglora_guest_inspo_photo');
    } catch {}
    setSelectedTrendId((prev) => (prev === trendId ? null : trendId));
  };

  const flashStudioSlot = (target: 'inspo' | 'hand', hintMessage: string) => {
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    setUploadError('');
    setStudioHint(hintMessage);
    if (target === 'inspo') {
      setHandPromptHighlight(false);
      setInspoPromptHighlight(true);
      inspoSlotRef.current?.focus({ preventScroll: true });
    } else {
      setInspoPromptHighlight(false);
      setHandPromptHighlight(true);
      handSlotRef.current?.focus({ preventScroll: true });
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setInspoPromptHighlight(false);
      setHandPromptHighlight(false);
    }, 2200);
  };

  const handleFocusHeroStudio = (hintMessage?: string) => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTryOnResult(null);
    if (hintMessage) {
      flashStudioSlot(activeInspoUrl ? 'hand' : 'inspo', hintMessage);
    } else {
      setUploadError('');
      setStudioHint('');
      requestAnimationFrame(() => {
        (activeInspoUrl ? handSlotRef.current : inspoSlotRef.current)?.focus({ preventScroll: true });
      });
    }
  };

  const handleSwitchToRealHand = () => {
    setTryOnResult(null);
    flashStudioSlot('hand', 'Capture or upload your own hand photo, then tap Apply.');
  };

  const handleOpenSignupFromResult = () => {
    if (isAuthenticated) {
      handleOpenStudio();
      return;
    }
    if (onSignUpClick) {
      onSignUpClick();
      return;
    }
    if (onSignInClick) {
      onSignInClick();
      return;
    }
    router.push('/?signup=1');
  };

  const handleHeroApply = async () => {
    if (applying || tryOnUsed || inflightApplyRef.current) return;
    if (!activeInspoUrl) {
      flashStudioSlot('inspo', 'Pick one of the 4 nail looks or upload an inspo photo first.');
      return;
    }

    const controller = new AbortController();
    inflightApplyRef.current = controller;
    setApplying(true);
    setUploadError('');
    setStudioHint('');
    setMessageIndex(0);

    trackEvent('hero_sample_hand_clicked', {
      has_inspo: true,
      has_hand: Boolean(uploadedHandUrl),
      ...(selectedTrendId ? { trend_id: selectedTrendId } : {}),
    });

    try {
      const handInput = prepareTryOnPhoto(
        uploadedHandUrl || BARE_HAND_URL,
        uploadedHandUrl ? 'Your hand' : 'Demo hand'
      );
      const inspoInput = prepareTryOnPhoto(
        activeInspoUrl,
        uploadedInspoUrl ? 'Uploaded nail look' : selectedTrendLook?.title || 'Nail look'
      );
      const outcome = await executeFreeTryOn({
        hand: handInput,
        inspo: inspoInput,
        matchedSampleLook: matchedDemoLook,
        signal: controller.signal,
      });

      if (outcome.status === 'success') {
        setTryOnResult(outcome.result);
        requestAnimationFrame(() => resultHeadingRef.current?.focus({ preventScroll: true }));
      } else if (outcome.status === 'limit_reached') {
        setTryOnUsed(true);
        setUploadError(outcome.error);
      } else if (outcome.status === 'error') {
        setUploadError(outcome.error);
      }
    } finally {
      if (inflightApplyRef.current === controller) {
        inflightApplyRef.current = null;
        setApplying(false);
      }
    }
  };

  return (
    <div
      ref={pageRef}
      id="top"
      className="min-h-screen overflow-x-clip bg-white text-[#181216] selection:bg-berry/20"
    >
      <BrandLogoCursor />
      <LandingScrollRail
        activeId={activeNavId}
        sections={DESKTOP_SECTION_LINKS}
        onNavigate={handleSectionNav}
      />

        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:border focus:border-stone-200 focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-stone-900 focus:shadow-md"
        >
          Skip to content
        </a>

        {/* Unified Sticky Header: wordmark + 1-row backgroundless links on mobile, single row on desktop */}
        <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
          {/* Mobile Top Brand + Sign In Row (mobile only) */}
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 md:hidden">
            <a
              href="#top"
              onClick={(e) => handleSectionNav(e, 'top')}
              aria-label="Finglora home"
              className="inline-flex items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              <BrandLogo size="sm" />
            </a>
            {onSignInClick && (
              <button
                type="button"
                onClick={onSignInClick}
                className="inline-flex min-h-9 items-center rounded-full border border-stone-200 bg-white px-3.5 text-xs font-semibold text-stone-800 whitespace-nowrap transition-colors hover:border-stone-300 hover:text-[#181216] cursor-pointer"
              >
                {isAuthenticated ? 'Open Studio' : 'Sign In'}
              </button>
            )}
          </div>

          {/* Desktop Navigation Row */}
          <div className="hidden md:flex mx-auto h-[68px] max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-10 lg:px-16">
            <a
              href="#top"
              onClick={(e) => handleSectionNav(e, 'top')}
              aria-label="Finglora home"
              className="inline-flex min-h-10 items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              <BrandLogoIcon size="md" />
            </a>

            <nav
              aria-label="Explore Finglora"
              className="flex items-center gap-9"
            >
              {DESKTOP_SECTION_LINKS.map((item) => {
                const isActive = activeNavId === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => handleSectionNav(e, item.id)}
                    className={`group relative py-1.5 text-[13.5px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-berry ${
                      isActive
                        ? 'font-semibold text-[#181216]'
                        : 'font-medium text-stone-600 hover:text-[#181216]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 -bottom-0.5 origin-left transition-all duration-200 ${
                        isActive
                          ? 'scale-x-100 opacity-100'
                          : 'scale-x-75 opacity-0 group-hover:scale-x-100 group-hover:opacity-100'
                      }`}
                    >
                      <LacquerUnderline compact />
                    </span>
                  </a>
                );
              })}
            </nav>

            <div className="flex items-center gap-3">
              {onSignInClick && (
                <button
                  type="button"
                  onClick={onSignInClick}
                  className="inline-flex min-h-9 items-center px-3 text-[13.5px] font-medium text-stone-700 whitespace-nowrap transition-colors hover:text-[#181216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                >
                  {isAuthenticated ? 'Open Studio' : 'Sign In'}
                </button>
              )}
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  handleFocusHeroStudio();
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-berry px-5 text-[13px] font-semibold text-white whitespace-nowrap shadow-sm transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                <span>Try On Free</span>
                <ArrowRight className="size-3.5" strokeWidth={2} />
              </a>
            </div>
          </div>

          <div
            ref={progressBarRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] origin-left scale-x-0 bg-berry will-change-transform"
          />
        </header>

        <main id="main">
          {/* Full-Viewport White Editorial Hero */}
          <section
            ref={heroRef}
            aria-label="Playable Nail Try-On"
            className="relative flex min-h-[calc(100svh-76px)] flex-col justify-between overflow-hidden bg-white pt-2 pb-3 md:min-h-[calc(100svh-68px)] md:pt-8 md:pb-6"
          >
            <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-4 sm:gap-8 px-4 sm:px-10 lg:grid-cols-12 lg:gap-12 lg:px-16">
              {/* Left 6 cols: O-Emblem (mobile) / Wordmark (desktop) + Headline */}
              <div
                data-hero-headline=""
                className="lg:col-span-6 will-change-transform"
              >
                <div className="space-y-4 md:space-y-6 text-center lg:text-left">
                  <div className="space-y-2.5 md:space-y-5">
                    <div className="hidden md:flex justify-center lg:justify-start">
                      <a
                        href="#top"
                        onClick={(e) => handleSectionNav(e, 'top')}
                        aria-label="Finglora home"
                        className="inline-flex items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                      >
                        <BrandLogo size="md" />
                      </a>
                    </div>

                    <h1 className="font-display font-semibold text-[38px] sm:text-[54px] lg:text-[58px] xl:text-[64px] leading-[1.04] tracking-[-0.03em] text-[#181216]">
                      See any nail look
                      <br />
                      on your hand
                      <br />
                      <span className="relative inline-block pr-1 font-serif italic font-semibold text-berry">
                        before
                        <LacquerUnderline
                          compact
                          className="absolute -bottom-1.5 left-0 !h-3 w-full"
                        />
                      </span>{' '}
                      you book.
                    </h1>
                  </div>

                  <p className="mx-auto max-w-lg text-[15px] sm:text-[17px] leading-relaxed text-stone-600 lg:mx-0">
                    Try viral looks on your own fingers first.
                  </p>

                  <div className="hidden md:flex flex-wrap items-center justify-center gap-3.5 pt-1 lg:justify-start">
                    <button
                      type="button"
                      onClick={() => {
                        trackEvent('hero_cta_clicked', { target: 'inline_apply' });
                        if (activeInspoUrl) {
                          void handleHeroApply();
                        } else {
                          handleFocusHeroStudio('Pick one of the 4 nail looks or upload yours, then click Apply.');
                        }
                      }}
                      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-berry px-8 text-[15px] font-semibold text-white whitespace-nowrap shadow-[0_12px_28px_-8px_rgba(224,36,106,0.42)] transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                    >
                      <span>{activeInspoUrl ? 'Apply Now' : 'Try On My Hand Free'}</span>
                      <ArrowRight className="size-4" strokeWidth={1.85} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        trackEvent('hero_secondary_clicked', { authenticated: isAuthenticated });
                        if (isAuthenticated) {
                          (onSignInClick || handleOpenStudio)();
                        } else {
                          (onSignUpClick || onSignInClick || handleOpenStudio)();
                        }
                      }}
                      className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-stone-200 bg-white px-7 text-[15px] font-semibold text-stone-800 whitespace-nowrap shadow-sm transition-colors hover:border-stone-300 hover:text-[#181216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                    >
                      {isAuthenticated ? 'Open Studio' : 'Claim 3 Free Credits'}
                    </button>
                  </div>

                  <p className="hidden md:block text-xs font-medium text-stone-500">
                    No card · No signup to try · +3 free credits when you join
                  </p>
                </div>
              </div>

              {/* Right 6 cols: Two-Sided Try-On Studio Frame */}
              <div className="lg:col-span-6">
                <div
                  data-hero-stage=""
                  data-cursor="stage"
                  className="relative mx-auto w-full max-w-[520px] lg:ml-auto lg:mr-0 will-change-transform"
                >
                  {/* Sculpted rotated stone-porcelain studio backing */}
                  <div
                    data-hero-back=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -rotate-2 rounded-[36px] border border-stone-200/80 bg-[#F4EFE9] will-change-transform"
                  />

                  {/* Expressive ink spark ticks outside top-right edge */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-30 transition-transform duration-300 ease-out ${
                      uploadedHandUrl || uploadedInspoUrl || selectedTrendLook || isDraggingFile || isDraggingInspo
                        ? 'scale-110 rotate-6'
                        : 'scale-100 rotate-0'
                    }`}
                  >
                    <InkSparkTicks className="size-7 sm:size-9" />
                  </div>

                  <div className="relative z-10 rounded-[32px] border border-stone-200/90 bg-white/95 p-2.5 sm:p-4 shadow-[0_24px_56px_-18px_rgba(24,18,22,0.12)]">
                    {applying ? (
                      <div className="space-y-3.5 py-2">
                        <div className="flex items-center justify-between gap-2 px-0.5">
                          <span className="text-xs sm:text-[13px] font-bold text-[#181216]">
                            Applying manicure…
                          </span>
                          <span className="rounded-full bg-berry-soft px-2 py-0.5 text-[10px] font-semibold text-berry-dark">
                            {matchedDemoLook ? 'Demo hand' : 'AI Studio'}
                          </span>
                        </div>

                        <div className="space-y-4 rounded-[22px] border border-stone-200/80 bg-[#FAF7F3] px-4 py-6 text-center">
                          <div className="flex items-center justify-center gap-3">
                            {activeInspoUrl && (
                              <img
                                src={activeInspoUrl}
                                alt={activeInspoLabel ? `${activeInspoLabel} inspiration preview` : 'Selected nail inspiration preview'}
                                className="size-20 sm:size-24 rounded-2xl border border-stone-200 bg-white object-cover shadow-xs"
                              />
                            )}
                            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-berry" />
                            <img
                              src={uploadedHandUrl || BARE_HAND_URL}
                              alt={uploadedHandUrl ? 'Uploaded bare hand photo' : 'Demo hand photo'}
                              className="size-20 sm:size-24 rounded-2xl border border-stone-200 bg-white object-contain p-1 shadow-xs"
                            />
                          </div>

                          <div className="space-y-2" role="status">
                            <p className="text-xs sm:text-sm font-semibold text-[#181216]">
                              {APPLY_MESSAGES[messageIndex]}
                            </p>
                            <div
                              className="mx-auto h-1.5 max-w-xs overflow-hidden rounded-full bg-berry-soft"
                              role="progressbar"
                              aria-label="Applying your manicure"
                            >
                              <div className="free-tryon-progress h-full w-1/3 rounded-full bg-berry" />
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled
                          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-berry px-6 text-sm sm:text-[15px] font-bold text-white opacity-70 cursor-not-allowed"
                        >
                          Applying…
                        </button>
                      </div>
                    ) : tryOnResult ? (
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
                          <h2
                            ref={resultHeadingRef}
                            tabIndex={-1}
                            className="font-serif text-lg sm:text-xl font-semibold text-[#181216] focus:outline-none"
                          >
                            Your look is ready
                          </h2>
                          {(tryOnResult.isSamplePreview || !tryOnResult.guest) && (
                            <button
                              type="button"
                              onClick={() => setTryOnResult(null)}
                              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 text-[11px] font-semibold text-stone-700 hover:border-stone-300 hover:text-stone-900 cursor-pointer"
                            >
                              <RotateCcw className="size-3" strokeWidth={1.85} />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>

                        <div className="relative aspect-[4/4.2] max-h-[290px] sm:max-h-[330px] w-full overflow-hidden rounded-[22px] border border-stone-200/85 bg-[#FAF7F3]">
                          <img
                            src={tryOnResult.url}
                            alt="Your hand with the selected nail look"
                            className="size-full object-contain"
                          />
                          {tryOnResult.isSamplePreview && (
                            <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#181216] shadow-xs">
                              Demo hand preview
                            </span>
                          )}
                        </div>

                        <div className="mt-3 space-y-2">
                          {tryOnResult.isSamplePreview ? (
                            <>
                              <button
                                type="button"
                                onClick={handleSwitchToRealHand}
                                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-berry px-6 text-sm sm:text-[15px] font-bold text-white shadow-[0_12px_24px_-10px_rgba(224,36,106,0.55)] transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                              >
                                <span>Try on My Real Hand</span>
                                <ArrowRight className="size-4" strokeWidth={2.2} />
                              </button>
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={handleResetInspo}
                                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                                >
                                  Try Another Look
                                </button>
                                <a
                                  href={tryOnResult.url}
                                  download="finglora-try-on.webp"
                                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                                >
                                  <Download aria-hidden="true" className="size-3.5" />
                                  <span>Save Photo</span>
                                </a>
                              </div>
                              {!isAuthenticated && tryOnResult.guest && (
                                <button
                                  type="button"
                                  onClick={handleOpenSignupFromResult}
                                  className="inline-flex min-h-8 w-full items-center justify-center text-xs font-semibold text-berry-dark hover:underline cursor-pointer"
                                >
                                  Or claim {FREE_SIGNUP_CREDITS} free credits to save looks →
                                </button>
                              )}
                            </>
                          ) : tryOnResult.guest ? (
                            <>
                              <div className="space-y-1.5 rounded-2xl border border-berry/25 bg-berry-soft/45 p-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={handleOpenSignupFromResult}
                                  className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-berry px-5 text-sm font-bold text-white shadow-[0_10px_22px_-10px_rgba(224,36,106,0.55)] transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                                >
                                  <span>Save Look &amp; Claim {FREE_SIGNUP_CREDITS} Free Credits</span>
                                  <ArrowRight className="size-4" strokeWidth={2.1} />
                                </button>
                                <p className="text-[11px] leading-snug text-stone-700">
                                  Your hand photo and preview save automatically when you join.
                                </p>
                              </div>
                              <a
                                href={tryOnResult.url}
                                download="finglora-try-on.jpg"
                                className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                              >
                                <Download aria-hidden="true" className="size-3.5" />
                                <span>Save Photo</span>
                              </a>
                            </>
                          ) : (
                            <>
                              <a
                                href={tryOnResult.url}
                                download="finglora-try-on.jpg"
                                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-berry px-6 text-sm sm:text-[15px] font-bold text-white shadow-[0_12px_24px_-10px_rgba(224,36,106,0.55)] transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                              >
                                <Download aria-hidden="true" className="size-4" />
                                <span>Save Photo</span>
                              </a>
                              <div className={isAuthenticated ? 'grid grid-cols-2 gap-1.5' : ''}>
                                <button
                                  type="button"
                                  onClick={() => setTryOnResult(null)}
                                  className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                                >
                                  Try Another Look
                                </button>
                                {isAuthenticated && (
                                  <button
                                    type="button"
                                    onClick={handleOpenStudio}
                                    className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                                  >
                                    Open Studio
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 items-stretch gap-2 sm:gap-3">
                          {/* Left side: Choose Trend Look or Upload Inspo (Pinterest / IG / Gallery) */}
                          <div
                            ref={inspoSlotRef}
                            tabIndex={0}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setIsDraggingInspo(true);
                            }}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                                setIsDraggingInspo(false);
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingInspo(false);
                              handleInspoDataTransfer(e.dataTransfer, true);
                            }}
                            onPaste={(e) => {
                              e.stopPropagation();
                              if (handleInspoDataTransfer(e.clipboardData, true)) {
                                e.preventDefault();
                              }
                            }}
                            className={`relative flex flex-col rounded-[22px] border border-dashed p-2 sm:p-3 text-center transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-berry ${
                              isDraggingInspo || inspoPromptHighlight
                                ? 'border-berry bg-[#FDF1F5] ring-4 ring-berry/20'
                                : activeInspoUrl
                                  ? 'border-berry/45 bg-[#FAF7F3]'
                                  : 'border-stone-300/85 bg-[#FAF7F3] hover:border-berry/50'
                            }`}
                          >
                            <div className="mb-1.5 flex min-h-5 items-center justify-between gap-1 px-0.5">
                              <span className="truncate text-[11px] sm:text-xs font-bold text-[#181216]">
                                {uploadedInspoUrl
                                  ? '1. Your inspo'
                                  : selectedTrendLook
                                    ? `1. ${TREND_SHORT_TITLES[selectedTrendLook.id] ?? selectedTrendLook.title}`
                                    : '1. Nail inspo'}
                              </span>
                              {activeInspoUrl && (
                                <button
                                  type="button"
                                  onClick={handleResetInspo}
                                  className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full border border-stone-200 bg-white px-1.5 text-[10px] font-semibold text-stone-700 hover:border-stone-300 hover:text-stone-900 cursor-pointer"
                                >
                                  <RotateCcw className="size-2.5" strokeWidth={1.85} />
                                  <span>Reset</span>
                                </button>
                              )}
                            </div>

                            <div
                              className={`relative flex flex-1 min-h-[164px] sm:min-h-[214px] w-full flex-col overflow-hidden rounded-[18px] border bg-white ${
                                activeInspoUrl ? 'border-berry/50 ring-1 ring-berry/20' : 'border-stone-200/80'
                              }`}
                            >
                              {activeInspoUrl ? (
                                <>
                                  <img
                                    src={activeInspoUrl}
                                    alt={
                                      uploadedInspoUrl
                                        ? 'Uploaded nail inspiration preview'
                                        : `${activeInspoLabel} nail inspiration`
                                    }
                                    className="absolute inset-0 size-full object-cover"
                                  />
                                  <span className="absolute right-1.5 top-1.5 z-10 inline-flex items-center gap-0.5 rounded-full bg-berry px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                                    <Check className="size-3" strokeWidth={2.75} />
                                    <span>Selected</span>
                                  </span>
                                  <span className="absolute bottom-1.5 left-1.5 z-10 max-w-[calc(100%-12px)] truncate rounded-full bg-[#181216]/80 px-2.5 py-0.5 text-[10px] sm:text-[10.5px] font-semibold text-white backdrop-blur-xs">
                                    {activeInspoLabel}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center justify-between px-2 pt-1.5 pb-1">
                                    <span className="text-[10px] sm:text-[11px] font-bold text-[#181216]">
                                      Pick a nail look
                                    </span>
                                  </div>
                                  <div
                                    role="group"
                                    aria-label="Preset viral nail looks"
                                    className="grid flex-1 grid-cols-2 gap-1.5 px-1.5 pb-1.5 sm:px-2 sm:pb-2"
                                  >
                                    {FREE_TRYON_TREND_LOOKS.map((look) => {
                                      const shortLabel = TREND_SHORT_TITLES[look.id] ?? look.title;
                                      return (
                                        <button
                                          key={look.id}
                                          type="button"
                                          aria-pressed={selectedTrendId === look.id}
                                          onClick={() => handleSelectTrend(look.id)}
                                          className="group relative overflow-hidden rounded-xl border border-stone-200/90 text-left transition-all hover:border-berry/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                                        >
                                          <img
                                            src={look.inspoUrl}
                                            alt={look.title}
                                            draggable={false}
                                            className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105"
                                          />
                                          <span
                                            aria-hidden="true"
                                            className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/80 via-black/40 to-transparent"
                                          />
                                          <span className="relative z-10 mt-auto flex h-full items-end px-1.5 pb-1">
                                            <span className="truncate text-[9.5px] sm:text-[10.5px] font-semibold leading-tight text-white">
                                              {shortLabel}
                                            </span>
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </>
                              )}
                              {isDraggingInspo && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/92 text-xs font-semibold text-berry">
                                  Drop inspo photo
                                </div>
                              )}
                            </div>

                            <div className="mt-2">
                              <p className="mb-1 truncate text-[10.5px] sm:text-[11px] font-semibold text-stone-700">
                                {activeInspoUrl ? 'Change or upload inspo:' : 'Or Pinterest / IG photo:'}
                              </p>
                              {activeInspoUrl ? (
                                <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
                                  <button
                                    type="button"
                                    onClick={handleResetInspo}
                                    aria-label="View all 4 trend looks"
                                    className="inline-flex min-h-9 sm:min-h-10 items-center justify-center gap-1 rounded-xl bg-[#181216] px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold text-white shadow-xs transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer whitespace-nowrap"
                                  >
                                    <LayoutGrid className="size-3 sm:size-3.5 shrink-0" strokeWidth={2.1} />
                                    <span>Looks</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isPreparingInspo}
                                    onClick={() => inspoInputRef.current?.click()}
                                    aria-label="Upload your own nail inspiration photo"
                                    className="inline-flex min-h-9 sm:min-h-10 items-center justify-center gap-1 rounded-xl border-[1.5px] border-[#181216]/85 bg-white px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold text-[#181216] shadow-xs transition-colors hover:border-berry hover:bg-[#FDF1F5] hover:text-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                  >
                                    <ImagePlus className="size-3 sm:size-3.5 shrink-0 text-berry" strokeWidth={2.1} />
                                    <span>{isPreparingInspo ? 'Checking…' : 'Upload'}</span>
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isPreparingInspo}
                                  onClick={() => inspoInputRef.current?.click()}
                                  className="inline-flex min-h-9 sm:min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-[#181216]/85 bg-white px-2 text-[11px] sm:text-xs font-bold text-[#181216] shadow-xs transition-colors hover:border-berry hover:bg-[#FDF1F5] hover:text-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                >
                                  <ImagePlus className="size-3.5 shrink-0 text-berry" strokeWidth={2.1} />
                                  <span>{isPreparingInspo ? 'Checking…' : 'Upload Inspo'}</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Right side: Demo Hand + Bold Capture / Upload Your Own Hand */}
                          <div
                            ref={handSlotRef}
                            tabIndex={0}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setIsDraggingFile(true);
                            }}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                                setIsDraggingFile(false);
                              }
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setIsDraggingFile(false);
                              handleHandDataTransfer(e.dataTransfer, true);
                            }}
                            onPaste={(e) => {
                              e.stopPropagation();
                              if (handleHandDataTransfer(e.clipboardData, true)) {
                                e.preventDefault();
                              }
                            }}
                            className={`relative flex flex-col rounded-[22px] border border-dashed p-2 sm:p-3 text-center transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-berry ${
                              isDraggingFile || handPromptHighlight
                                ? 'border-berry bg-[#FDF1F5] ring-4 ring-berry/20'
                                : uploadedHandUrl
                                  ? 'border-berry/45 bg-[#FAF7F3]'
                                  : 'border-stone-300/85 bg-[#FAF7F3] hover:border-berry/50'
                            }`}
                          >
                            <div className="mb-1.5 flex min-h-5 items-center justify-between gap-1 px-0.5">
                              <span className="truncate text-[11px] sm:text-xs font-bold text-[#181216]">
                                {uploadedHandUrl ? '2. Your hand' : '2. Demo hand'}
                              </span>
                              {uploadedHandUrl ? (
                                <button
                                  type="button"
                                  onClick={handleResetHand}
                                  className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full border border-stone-200 bg-white px-1.5 text-[10px] font-semibold text-stone-700 hover:border-stone-300 hover:text-stone-900 cursor-pointer"
                                >
                                  <RotateCcw className="size-2.5" strokeWidth={1.85} />
                                  <span>Reset</span>
                                </button>
                              ) : (
                                <span className="shrink-0 rounded-full bg-stone-200/80 px-1.5 py-0.5 text-[9.5px] font-semibold text-stone-700">
                                  Ready
                                </span>
                              )}
                            </div>

                            <div className="relative flex-1 min-h-[164px] sm:min-h-[214px] w-full overflow-hidden rounded-t-full rounded-b-[18px] border border-stone-200/80 bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#F1EAE2_86%)]">
                              <img
                                src={uploadedHandUrl || BARE_HAND_URL}
                                alt={uploadedHandUrl ? 'Uploaded bare hand preview' : 'Clean demo hand ready to try nail designs'}
                                draggable={false}
                                className="absolute inset-0 size-full object-contain object-bottom px-1 pt-1.5 drop-shadow-[0_8px_14px_rgba(24,18,22,0.16)] select-none"
                              />
                              {uploadedHandUrl && (
                                <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-berry text-white shadow-xs">
                                  <Check className="size-3" strokeWidth={2.75} />
                                </span>
                              )}
                              {isDraggingFile && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/92 text-xs font-semibold text-berry">
                                  Drop hand photo
                                </div>
                              )}
                            </div>

                            <div className="mt-2">
                              <p className="mb-1 truncate text-[10.5px] sm:text-[11px] font-bold text-[#181216]">
                                {uploadedHandUrl ? 'Update your hand:' : 'Or use your own hand:'}
                              </p>
                              <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
                                <button
                                  type="button"
                                  disabled={isPreparingHand}
                                  onClick={() => setCameraOpen(true)}
                                  aria-label="Capture your hand photo with camera"
                                  className="inline-flex min-h-9 sm:min-h-10 items-center justify-center gap-1 rounded-xl bg-[#181216] px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold text-white shadow-xs transition-colors hover:bg-stone-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                >
                                  <Camera className="size-3 sm:size-3.5 shrink-0" strokeWidth={2.1} />
                                  <span>Capture</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isPreparingHand}
                                  onClick={() => handInputRef.current?.click()}
                                  aria-label="Upload your hand photo"
                                  className="inline-flex min-h-9 sm:min-h-10 items-center justify-center gap-1 rounded-xl border-[1.5px] border-[#181216]/85 bg-white px-1.5 sm:px-2 text-[11px] sm:text-xs font-bold text-[#181216] shadow-xs transition-colors hover:border-berry hover:bg-[#FDF1F5] hover:text-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer whitespace-nowrap"
                                >
                                  <UploadCloud className="size-3 sm:size-3.5 shrink-0 text-berry" strokeWidth={2.1} />
                                  <span>{isPreparingHand ? 'Checking…' : 'Upload'}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 text-center">
                          {tryOnUsed ? (
                            <button
                              type="button"
                              onClick={handleOpenSignupFromResult}
                              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-berry px-6 text-sm sm:text-[15px] font-bold text-white shadow-[0_12px_24px_-10px_rgba(224,36,106,0.55)] transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                            >
                              <span>Sign Up &amp; Get {FREE_SIGNUP_CREDITS} Free Credits</span>
                              <ArrowRight className="size-4" strokeWidth={2.2} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isPreparingHand || isPreparingInspo}
                              onClick={() => void handleHeroApply()}
                              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-berry px-6 text-sm sm:text-[15px] font-bold text-white shadow-[0_12px_24px_-10px_rgba(224,36,106,0.55)] transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                            >
                              <span>Apply</span>
                              <ArrowRight className="size-4" strokeWidth={2.2} />
                            </button>
                          )}
                          <p className="mt-2 text-[11px] font-medium text-stone-500 md:hidden">
                            No card · No signup to try
                          </p>
                        </div>

                        {studioHint && (
                          <p
                            role="status"
                            className="mt-2.5 rounded-xl border border-berry/25 bg-[#FDF1F5] px-3 py-1.5 text-center text-xs font-medium text-berry-dark"
                          >
                            {studioHint}
                          </p>
                        )}

                        {uploadError && (
                          <p
                            role="alert"
                            className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-center text-xs font-medium text-rose-800"
                          >
                            {uploadError}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Minimalist Icon-Only Scroll Down Button */}
            <div
              data-hero-fold-arrow=""
              className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-center px-5 pt-4 sm:px-10 lg:px-16 lg:pt-2 will-change-transform"
            >
              <a
                href="#try-on"
                onClick={(e) => handleSectionNav(e, 'try-on')}
                aria-label="Scroll to Virtual Try-On"
                className="group grid size-10 place-items-center rounded-full border border-stone-200/90 bg-white text-stone-700 shadow-sm transition-all duration-200 hover:translate-y-0.5 hover:border-berry/40 hover:text-berry active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                <span
                  ref={foldArrowIconRef}
                  aria-hidden="true"
                  className="inline-flex items-center justify-center will-change-transform"
                >
                  <ArrowDown className="size-4" strokeWidth={1.65} />
                </span>
              </a>
            </div>
          </section>

          <LandingProductSections
            onTryOnClick={() => handleFocusHeroStudio()}
            onSignInClick={onSignInClick}
            onSignUpClick={onSignUpClick}
            onOpenStudio={handleOpenStudio}
            onOpenAskFriends={handleOpenAskFriends}
            onOpenPassport={handleOpenPassport}
          />
        </main>

        <footer className="border-t border-stone-200/80 bg-white text-xs text-stone-600">
          <div className="mx-auto flex max-w-[1440px] flex-col items-center gap-4 px-5 pt-8 pb-6 text-center sm:px-10 md:flex-row md:items-center md:justify-between md:gap-6 md:py-7 md:text-left lg:px-16">
            <div className="contents md:flex md:items-center md:gap-3">
              <div className="order-1 md:order-none">
                <BrandLogo size="sm" />
              </div>
              <span aria-hidden="true" className="hidden md:inline text-stone-300">
                ·
              </span>
              <small className="order-4 mt-1 w-full border-t border-stone-200/70 pt-4 text-[11px] text-stone-400 md:order-none md:mt-0 md:w-auto md:border-t-0 md:pt-0 md:text-xs md:text-stone-500">
                © {new Date().getFullYear()} Finglora
              </small>
            </div>

            <div className="contents md:flex md:items-center md:gap-6">
              <div className="order-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-1 font-medium md:order-none md:justify-end md:gap-6 md:pt-0">
                <a
                  href="#top"
                  onClick={(e) => {
                    e.preventDefault();
                    handleFocusHeroStudio();
                  }}
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Free Try On
                </a>
                <button
                  type="button"
                  onClick={handleOpenStudio}
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                >
                  AI Studio
                </button>
                <button
                  type="button"
                  onClick={handleOpenAskFriends}
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                >
                  Ask Friends
                </button>
                <Link
                  href="/pricing"
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Pricing
                </Link>
                <Link
                  href="/styles"
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Styles
                </Link>
                <Link
                  href="/guides"
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Guides
                </Link>
                <Link
                  href="/compare"
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Compare
                </Link>
                <Link
                  href="/privacy"
                  className="text-[12.5px] md:text-xs text-stone-500 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Privacy
                </Link>
                <Link
                  href="/terms"
                  className="text-[12.5px] md:text-xs text-stone-500 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Terms
                </Link>
                {onSignInClick && (
                  <button
                    type="button"
                    onClick={onSignInClick}
                    className="md:hidden text-[12.5px] text-stone-700 transition-colors hover:text-berry cursor-pointer"
                  >
                    {isAuthenticated ? 'Open Studio' : 'Sign In'}
                  </button>
                )}
              </div>

              <a
                href="#top"
                onClick={(e) => handleSectionNav(e, 'top')}
                className="order-3 inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry md:order-none md:text-stone-700"
              >
                Back to top <ArrowUp className="size-3.5" strokeWidth={1.75} />
              </a>
            </div>
          </div>
        </footer>

        <input
          ref={handInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload bare-hand photo"
          className="hidden"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void handleHandFile(file);
          }}
        />

        <input
          ref={inspoInputRef}
          type="file"
          accept="image/*"
          aria-label="Upload nail inspiration photo"
          className="hidden"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file) void handleInspoFile(file);
          }}
        />

        <HandCameraCaptureModal
          isOpen={cameraOpen}
          onClose={() => setCameraOpen(false)}
          onCaptureHand={(url) => void persistHeroHand(url)}
          onUploadFileFallback={(file) => {
            setCameraOpen(false);
            void handleHandFile(file);
          }}
        />

        <UpgradePromptModal
          isOpen={upgradePromptOpen}
          mode="post-free-tryon"
          freeCredits={FREE_SIGNUP_CREDITS}
          onSkip={() => setUpgradePromptOpen(false)}
          onPrimaryAction={() => {
            setUpgradePromptOpen(false);
            handleOpenSignupFromResult();
          }}
        />
    </div>
  );
}
