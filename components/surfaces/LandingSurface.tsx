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
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import type { ExploreDesignSet, Finger } from '@/types/nail';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { HandCameraCaptureModal } from '@/components/common/HandCameraCaptureModal';
import { validateHandImageFile } from '@/components/common/HandPhotoGuidance';
import { IMAGE_ONLY_ERROR, extractImageFileFromDataTransfer } from '@/lib/imageUpload';
import { BARE_HAND_URL, SHOWCASE_LOOKS } from '@/lib/landing/showcase-looks';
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
  const objectUrlRef = useRef<string | null>(null);

  const [uploadedHandUrl, setUploadedHandUrl] = useState<string | null>(null);
  const [heroPreviewId, setHeroPreviewId] = useState<string>(SHOWCASE_LOOKS[3].id);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isPreparingHand, setIsPreparingHand] = useState(false);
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
          {/* Mobile Top Brand + CTA Row (mobile only) */}
          <div className="flex items-center justify-between gap-2 px-4 pt-2.5 pb-1 md:hidden">
            <a
              href="#top"
              onClick={(e) => handleSectionNav(e, 'top')}
              aria-label="Finglora home"
              className="inline-flex items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              <BrandLogo size="sm" />
            </a>
            <div className="flex items-center gap-1.5">
              {onSignInClick && (
                <button
                  type="button"
                  onClick={onSignInClick}
                  className="inline-flex min-h-8 items-center px-2.5 text-xs font-medium text-stone-700 whitespace-nowrap transition-colors hover:text-[#181216] cursor-pointer"
                >
                  {isAuthenticated ? 'Open Studio' : 'Sign In'}
                </button>
              )}
              <Link
                href="/free-tryon?sample=1"
                className="inline-flex min-h-8 items-center gap-1 rounded-full bg-berry px-3.5 text-xs font-semibold text-white whitespace-nowrap shadow-xs transition-colors hover:bg-berry-dark"
              >
                <span>Try Free</span>
                <ArrowRight className="size-3" strokeWidth={2} />
              </Link>
            </div>
          </div>

          {/* Mobile 1-Row Clean Link Bar */}
          <nav
            aria-label="Mobile sections"
            className="mx-auto flex h-10 max-w-md items-center justify-around px-4 md:hidden"
          >
            {DESKTOP_SECTION_LINKS.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => handleSectionNav(e, item.id)}
                  className={`group relative py-1.5 text-xs whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-berry ${
                    isActive
                      ? 'font-semibold text-[#181216]'
                      : 'font-medium text-stone-600 hover:text-[#181216]'
                  }`}
                >
                  <span>{item.mobileLabel}</span>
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
                    <div className="flex justify-center lg:justify-start">
                      <a
                        href="#top"
                        onClick={(e) => handleSectionNav(e, 'top')}
                        aria-label="Finglora home"
                        className="inline-flex items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                      >
                        <BrandLogoIcon size="lg" className="md:hidden" />
                        <BrandLogo size="md" className="hidden md:inline-flex" />
                      </a>
                    </div>

                    <h1 className="font-display font-semibold text-[40px] sm:text-[54px] lg:text-[58px] xl:text-[64px] leading-[1.04] tracking-[-0.03em] text-[#181216]">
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

                  <p className="mx-auto max-w-lg text-sm sm:text-[17px] leading-relaxed text-stone-600 lg:mx-0">
                    Preview any shade, shape, or Pinterest inspo on your hand before you book.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5 pt-0.5 md:pt-1 lg:justify-start">
                    <Link
                      href={uploadedHandUrl ? '/free-tryon?hand=ready' : '/free-tryon'}
                      onClick={() => trackEvent('hero_cta_clicked', { target: 'free_tryon' })}
                      className="inline-flex min-h-11 sm:min-h-[52px] items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-berry px-5 sm:px-8 text-[13.5px] sm:text-[15px] font-semibold text-white whitespace-nowrap shadow-[0_12px_28px_-8px_rgba(224,36,106,0.42)] transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                    >
                      <span className="sm:hidden">Try On Free</span>
                      <span className="hidden sm:inline">Try On My Hand Free</span>
                      <ArrowRight className="size-3.5 sm:size-4" strokeWidth={1.85} />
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
                      className="inline-flex min-h-11 sm:min-h-[52px] items-center justify-center rounded-full border border-stone-200 bg-white px-5 sm:px-7 text-[13.5px] sm:text-[15px] font-semibold text-stone-800 whitespace-nowrap shadow-sm transition-colors hover:border-stone-300 hover:text-[#181216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                    >
                      {isAuthenticated ? 'Open Studio' : 'Claim 3 Free Credits'}
                    </button>
                  </div>

                  <p className="text-xs font-medium text-stone-500">
                    1 free guest preview · +3 free credits when you sign up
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
                      setIsDraggingFile(false);
                      handleHandDataTransfer(e.dataTransfer, true);
                    }}
                    onPaste={(e) => {
                      e.stopPropagation();
                      if (handleHandDataTransfer(e.clipboardData, true)) {
                        e.preventDefault();
                      }
                    }}
                    className={`relative z-10 rounded-[34px] border bg-white/95 p-3.5 sm:p-4 shadow-[0_24px_56px_-18px_rgba(24,18,22,0.12)] outline-none focus-visible:ring-2 focus-visible:ring-berry ${
                      isDraggingFile ? 'border-berry ring-4 ring-berry/15' : 'border-stone-200/90'
                    }`}
                  >
                    {uploadedHandUrl ? (
                      <div className="space-y-3.5">
                        <div className="flex items-center justify-between gap-3 px-1">
                          <span className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-[#FAF9F7] px-3 py-1 text-xs font-semibold text-[#181216]">
                            <span className="grid size-4 place-items-center rounded-full bg-berry text-white">
                              <Check className="size-2.5" strokeWidth={2.75} />
                            </span>
                            Bare hand ready
                          </span>

                          <button
                            type="button"
                            onClick={handleResetHand}
                            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 text-[11px] font-medium text-stone-700 transition-colors hover:border-stone-300 hover:text-stone-900 cursor-pointer"
                          >
                            <RotateCcw className="size-3" strokeWidth={1.75} />
                            Change
                          </button>
                        </div>

                        <div className="relative mx-auto aspect-[4/4.2] max-h-[300px] w-full max-w-[270px] overflow-hidden rounded-t-full rounded-b-[28px] border border-stone-200/80 bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#F4EDE6_78%,#ECE3D9_100%)] p-3">
                          <img
                            src={uploadedHandUrl}
                            alt="Uploaded bare hand preview"
                            className="size-full object-contain object-bottom drop-shadow-[0_14px_24px_rgba(24,18,22,0.18)]"
                          />
                        </div>

                        <div className="flex flex-col gap-2.5 pt-0.5 sm:flex-row">
                          <Link
                            href="/free-tryon?hand=ready"
                            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                          >
                            Choose Nail Look
                            <ArrowRight className="size-4" strokeWidth={1.75} />
                          </Link>
                          <button
                            type="button"
                            onClick={handleOpenStudio}
                            className="inline-flex min-h-11 items-center justify-center rounded-full border border-stone-200 bg-white px-5 text-sm font-semibold text-stone-800 transition-colors hover:border-berry/40 hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                          >
                            AI Studio
                          </button>
                        </div>
                        {uploadError && (
                          <p
                            role="alert"
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-center text-xs font-medium text-rose-800"
                          >
                            {uploadError}
                          </p>
                        )}
                      </div>
                    ) : (() => {
                      const activePreview = SHOWCASE_LOOKS.find((l) => l.id === heroPreviewId);
                      const previewImg = heroPreviewId === 'bare' || !activePreview
                        ? BARE_HAND_URL
                        : activePreview.tryOnUrl;
                      const previewLabel = heroPreviewId === 'bare' || !activePreview
                        ? 'Clean bare hand'
                        : activePreview.shortName;
                      return (
                        <div
                          className={`relative flex flex-col items-center rounded-[26px] border border-dashed p-4 sm:p-5 text-center transition-all duration-200 ${
                            isDraggingFile
                              ? 'border-berry bg-[#FDF1F5] ring-4 ring-berry/15'
                              : 'border-stone-300/85 bg-[#FAF7F3] hover:border-berry/50'
                          }`}
                        >
                          <div className="mb-2 flex w-full items-center justify-between px-1 text-[11px] font-medium text-stone-500">
                            <span className="font-semibold text-[#B51652]">1-Tap Sample Preview</span>
                            <span className="truncate font-semibold text-stone-800">{previewLabel}</span>
                          </div>

                          <div className="relative mx-auto aspect-[4/4.1] max-h-[210px] sm:max-h-[248px] w-full max-w-[230px] overflow-hidden rounded-t-full rounded-b-[26px] border border-stone-200/80 bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#F1EAE2_86%)] pt-2 shadow-[0_14px_28px_-14px_rgba(24,18,22,0.18)]">
                            <img
                              src={previewImg}
                              alt={`${previewLabel} on sample hand`}
                              draggable={false}
                              className="size-full object-contain object-bottom px-2 drop-shadow-[0_10px_18px_rgba(24,18,22,0.16)] select-none transition-opacity duration-200"
                            />
                            {isDraggingFile && (
                              <div className="absolute inset-0 flex items-center justify-center bg-white/85 text-sm font-semibold text-berry">
                                Drop your hand photo
                              </div>
                            )}
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5" role="group" aria-label="1-tap sample nail looks">
                            <button
                              type="button"
                              onClick={() => {
                                setHeroPreviewId('bare');
                                trackEvent('landing_hero_look_tapped', { look_id: 'bare' });
                              }}
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                heroPreviewId === 'bare'
                                  ? 'bg-[#181216] text-white'
                                  : 'border border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                              }`}
                            >
                              Bare
                            </button>
                            {SHOWCASE_LOOKS.map((look) => {
                              const selected = heroPreviewId === look.id;
                              return (
                                <button
                                  key={look.id}
                                  type="button"
                                  onClick={() => {
                                    setHeroPreviewId(look.id);
                                    trackEvent('landing_hero_look_tapped', { look_id: look.id });
                                  }}
                                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                    selected
                                      ? 'bg-berry text-white shadow-xs'
                                      : 'border border-stone-200 bg-white text-stone-700 hover:border-berry/40'
                                  }`}
                                >
                                  {look.shortName}
                                </button>
                              );
                            })}
                          </div>

                          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                            <button
                              type="button"
                              disabled={isPreparingHand}
                              onClick={() => handInputRef.current?.click()}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-berry px-4 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                            >
                              <UploadCloud className="size-4" strokeWidth={1.75} />
                              {isPreparingHand ? 'Checking…' : 'Upload Hand'}
                            </button>
                            <button
                              type="button"
                              disabled={isPreparingHand}
                              onClick={() => setCameraOpen(true)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 text-xs sm:text-sm font-semibold text-stone-800 shadow-sm transition-colors hover:border-stone-300 hover:text-[#181216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                            >
                              <Camera className="size-4 text-berry" strokeWidth={1.75} />
                              Camera
                            </button>
                          </div>

                          <Link
                            href="/free-tryon?sample=1"
                            onClick={() => trackEvent('hero_sample_hand_clicked')}
                            className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-berry-dark hover:underline"
                          >
                            <span>No photo ready? Try 1-tap with our sample hand</span>
                            <ArrowRight className="size-3.5" strokeWidth={2} />
                          </Link>

                          {uploadError && (
                            <p
                              role="alert"
                              className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800"
                            >
                              {uploadError}
                            </p>
                          )}
                        </div>
                      );
                    })()}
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
