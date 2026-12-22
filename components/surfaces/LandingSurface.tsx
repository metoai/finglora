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
  ImagePlus,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import type { ExploreDesignSet, Finger } from '@/types/nail';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { HandCameraCaptureModal } from '@/components/common/HandCameraCaptureModal';
import { validateHandImageFile } from '@/components/common/HandPhotoGuidance';
import { IMAGE_ONLY_ERROR, extractImageFileFromDataTransfer, validateImageUploadFile } from '@/lib/imageUpload';
import { BARE_HAND_URL } from '@/lib/landing/showcase-looks';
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
  const objectUrlRef = useRef<string | null>(null);
  const inspoObjectUrlRef = useRef<string | null>(null);

  const [uploadedHandUrl, setUploadedHandUrl] = useState<string | null>(null);
  const [uploadedInspoUrl, setUploadedInspoUrl] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isDraggingInspo, setIsDraggingInspo] = useState(false);
  const [isPreparingHand, setIsPreparingHand] = useState(false);
  const [isPreparingInspo, setIsPreparingInspo] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [activeNavId, setActiveNavId] = useState<string>('top');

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
    setCameraOpen(false);
    setUploadError('');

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
      if (cameraOpen || isPreparingHand) return;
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
    setUploadError('');
    try {
      localStorage.removeItem('finglora_custom_hand_photo');
    } catch {}
  };

  const persistHeroInspo = async (sourceUrl: string, ownedObjectUrl?: string) => {
    if (inspoObjectUrlRef.current && inspoObjectUrlRef.current !== ownedObjectUrl) {
      URL.revokeObjectURL(inspoObjectUrlRef.current);
    }
    inspoObjectUrlRef.current = ownedObjectUrl ?? null;
    setUploadedInspoUrl(sourceUrl);
    setUploadError('');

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
    setUploadError('');
    try {
      localStorage.removeItem('finglora_guest_inspo_photo');
    } catch {}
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
              <Link
                href="/free-tryon"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-berry px-5 text-[13px] font-semibold text-white whitespace-nowrap shadow-sm transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                <span>Try On Free</span>
                <ArrowRight className="size-3.5" strokeWidth={2} />
              </Link>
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
            <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-4 sm:gap-8 px-5 sm:px-10 lg:grid-cols-12 lg:gap-12 lg:px-16">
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
                    <Link
                      href={uploadedHandUrl ? '/free-tryon?hand=ready' : '/free-tryon'}
                      onClick={() => trackEvent('hero_cta_clicked', { target: 'free_tryon' })}
                      className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-berry px-8 text-[15px] font-semibold text-white whitespace-nowrap shadow-[0_12px_28px_-8px_rgba(224,36,106,0.42)] transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                    >
                      <span>Try On My Hand Free</span>
                      <ArrowRight className="size-4" strokeWidth={1.85} />
                    </Link>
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

              {/* Right 6 cols: Minimal Creative Bare-Hand Studio Frame */}
              <div className="lg:col-span-6">
                <div
                  data-hero-stage=""
                  data-cursor="stage"
                  className="relative mx-auto w-full max-w-[500px] lg:ml-auto lg:mr-0 will-change-transform"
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
                      uploadedHandUrl || isDraggingFile
                        ? 'scale-110 rotate-6'
                        : 'scale-100 rotate-0'
                    }`}
                  >
                    <InkSparkTicks className="size-7 sm:size-9" />
                  </div>

                  <div className="relative z-10 rounded-[34px] border border-stone-200/90 bg-white/95 p-3.5 sm:p-4 shadow-[0_24px_56px_-18px_rgba(24,18,22,0.12)]">
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                      {/* Left side: Upload Inspo (Pinterest / IG / Gallery) */}
                      <div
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
                        className={`relative flex flex-col rounded-[24px] border border-dashed p-2.5 sm:p-3 text-center transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-berry ${
                          isDraggingInspo
                            ? 'border-berry bg-[#FDF1F5] ring-4 ring-berry/15'
                            : uploadedInspoUrl
                              ? 'border-berry/40 bg-[#FAF7F3]'
                              : 'border-stone-300/85 bg-[#FAF7F3] hover:border-berry/50'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-1 px-0.5">
                          <span className="text-[10.5px] sm:text-[11px] font-semibold text-stone-700 truncate">
                            {uploadedInspoUrl ? 'Inspo ready' : '1. Nail inspo'}
                          </span>
                          {uploadedInspoUrl && (
                            <button
                              type="button"
                              onClick={handleResetInspo}
                              className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full border border-stone-200 bg-white px-1.5 text-[10px] font-medium text-stone-600 hover:border-stone-300 hover:text-stone-900 cursor-pointer"
                            >
                              <RotateCcw className="size-2.5" strokeWidth={1.75} />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isPreparingInspo}
                          onClick={() => inspoInputRef.current?.click()}
                          className="group relative flex aspect-[4/4.6] w-full flex-col items-center justify-center overflow-hidden rounded-[18px] border border-stone-200/80 bg-white/85 transition-colors hover:border-berry/40 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                        >
                          {uploadedInspoUrl ? (
                            <>
                              <img
                                src={uploadedInspoUrl}
                                alt="Uploaded nail inspiration preview"
                                className="size-full object-cover"
                              />
                              <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-berry text-white shadow-xs">
                                <Check className="size-3" strokeWidth={2.75} />
                              </span>
                            </>
                          ) : (
                            <div className="flex flex-col items-center gap-1.5 px-2">
                              <span className="grid size-10 place-items-center rounded-full bg-berry-soft text-berry transition-transform group-hover:scale-105">
                                <ImagePlus className="size-5" strokeWidth={1.75} />
                              </span>
                              <span className="text-xs sm:text-[13px] font-semibold text-stone-900">
                                {isPreparingInspo ? 'Checking…' : 'Upload inspo'}
                              </span>
                              <span className="text-[10px] sm:text-[10.5px] leading-tight text-stone-500">
                                Pinterest, IG, or photo
                              </span>
                            </div>
                          )}
                          {isDraggingInspo && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/90 text-xs font-semibold text-berry">
                              Drop inspo photo
                            </div>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isPreparingInspo}
                          onClick={() => inspoInputRef.current?.click()}
                          className="mt-2 inline-flex min-h-6 items-center justify-center gap-1 text-[11px] font-semibold text-berry-dark hover:underline disabled:opacity-60 cursor-pointer"
                        >
                          <UploadCloud className="size-3 shrink-0" strokeWidth={1.9} />
                          <span>{uploadedInspoUrl ? 'Change inspo' : 'Upload photo'}</span>
                        </button>
                      </div>

                      {/* Right side: Demo Hand / Upload or Snap Your Hand */}
                      <div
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
                        className={`relative flex flex-col rounded-[24px] border border-dashed p-2.5 sm:p-3 text-center transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-berry ${
                          isDraggingFile
                            ? 'border-berry bg-[#FDF1F5] ring-4 ring-berry/15'
                            : uploadedHandUrl
                              ? 'border-berry/40 bg-[#FAF7F3]'
                              : 'border-stone-300/85 bg-[#FAF7F3] hover:border-berry/50'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-1 px-0.5">
                          <span className="text-[10.5px] sm:text-[11px] font-semibold text-stone-700 truncate">
                            {uploadedHandUrl ? 'Your hand' : '2. Demo hand'}
                          </span>
                          {uploadedHandUrl && (
                            <button
                              type="button"
                              onClick={handleResetHand}
                              className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full border border-stone-200 bg-white px-1.5 text-[10px] font-medium text-stone-600 hover:border-stone-300 hover:text-stone-900 cursor-pointer"
                            >
                              <RotateCcw className="size-2.5" strokeWidth={1.75} />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>

                        <div className="relative aspect-[4/4.6] w-full overflow-hidden rounded-t-full rounded-b-[18px] border border-stone-200/80 bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#F1EAE2_86%)] pt-1.5">
                          <img
                            src={uploadedHandUrl || BARE_HAND_URL}
                            alt={uploadedHandUrl ? 'Uploaded bare hand preview' : 'Clean demo hand ready to try nail designs'}
                            draggable={false}
                            className="size-full object-contain object-bottom px-1 drop-shadow-[0_8px_14px_rgba(24,18,22,0.16)] select-none"
                          />
                          {uploadedHandUrl && (
                            <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-berry text-white shadow-xs">
                              <Check className="size-3" strokeWidth={2.75} />
                            </span>
                          )}
                          {isDraggingFile && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/90 text-xs font-semibold text-berry">
                              Drop hand photo
                            </div>
                          )}
                        </div>

                        <div className="mt-2 flex min-h-6 items-center justify-center gap-1.5 text-[11px] font-semibold text-berry-dark">
                          <button
                            type="button"
                            disabled={isPreparingHand}
                            onClick={() => handInputRef.current?.click()}
                            className="inline-flex items-center gap-0.5 whitespace-nowrap hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                          >
                            <UploadCloud className="size-3 shrink-0" strokeWidth={1.9} />
                            <span>{isPreparingHand ? 'Checking…' : 'Upload'}</span>
                          </button>
                          <span aria-hidden="true" className="text-stone-400">·</span>
                          <button
                            type="button"
                            disabled={isPreparingHand}
                            onClick={() => setCameraOpen(true)}
                            className="inline-flex items-center gap-0.5 whitespace-nowrap hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                          >
                            <Camera className="size-3 shrink-0" strokeWidth={1.9} />
                            <span>Snap</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {(() => {
                      const params = new URLSearchParams();
                      params.set(uploadedHandUrl ? 'hand' : 'sample', uploadedHandUrl ? 'ready' : '1');
                      if (uploadedInspoUrl) params.set('inspo', 'ready');
                      const ctaHref = `/free-tryon?${params.toString()}`;
                      const ctaLabel = uploadedInspoUrl
                        ? uploadedHandUrl
                          ? 'Preview on My Hand'
                          : 'Try This Inspo'
                        : uploadedHandUrl
                          ? 'Choose Nail Look'
                          : 'Try Demo Hand';
                      return (
                        <div className="mt-3.5 text-center">
                          <Link
                            href={ctaHref}
                            onClick={() =>
                              trackEvent('hero_sample_hand_clicked', {
                                has_inspo: Boolean(uploadedInspoUrl),
                                has_hand: Boolean(uploadedHandUrl),
                              })
                            }
                            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-berry px-6 text-sm sm:text-[15px] font-bold text-white shadow-[0_12px_24px_-10px_rgba(224,36,106,0.55)] transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                          >
                            <span>{ctaLabel}</span>
                            <ArrowRight className="size-4" strokeWidth={2.2} />
                          </Link>
                          <p className="mt-2 text-[11px] font-medium text-stone-500 md:hidden">
                            No card · No signup to try
                          </p>
                        </div>
                      );
                    })()}

                    {uploadError && (
                      <p
                        role="alert"
                        className="mt-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-center text-xs font-medium text-rose-800"
                      >
                        {uploadError}
                      </p>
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
                <Link
                  href="/free-tryon"
                  className="text-[12.5px] md:text-xs text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Free Try On
                </Link>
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
    </div>
  );
}
