'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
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
import { BARE_HAND_URL, SHOWCASE_LOOKS } from '@/lib/landing/showcase-looks';
import { prepareVisionImagePayload } from '@/lib/services/tryon-cache';
import {
  FINGLORA_EASE,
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
  onSignInClick,
  onSignUpClick,
}: {
  exploreDesigns?: ExploreDesignSet[];
  mobilePreview?: boolean;
  onExploreClick?: () => void;
  onSignInClick?: () => void;
  onSignUpClick?: () => void;
  onStudioClick?: () => void;
  onTryOnClick?: () => void;
  onSelectNail?: (fingerKey: Finger) => void;
  onSaveAndCustomize?: (setId: string) => void;
  onOnboardingClick?: () => void;
}) {
  const heroRef = useRef<HTMLElement | null>(null);
  const handInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [uploadedHandUrl, setUploadedHandUrl] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isPreparingHand, setIsPreparingHand] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [activeNavId, setActiveNavId] = useState<string>('top');

  useEffect(() => {
    const updateActiveSection = () => {
      if (window.scrollY < 180) {
        setActiveNavId('top');
        return;
      }
      const triggerY = window.innerHeight * 0.38;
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

  const { scrollYProgress: pageScrollProgress } = useScroll();
  const progressScaleX = useSpring(pageScrollProgress, {
    stiffness: 200,
    damping: 32,
    restDelta: 0.001,
  });

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroHeadlineY = useTransform(heroScrollProgress, [0, 1], [0, -24]);
  const heroStageY = useTransform(heroScrollProgress, [0, 1], [0, -16]);
  const heroStageScale = useTransform(heroScrollProgress, [0, 1], [1, 0.985]);
  const foldArrowOpacity = useTransform(heroScrollProgress, [0, 0.28], [1, 0]);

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

  const handleResetHand = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setUploadedHandUrl(null);
    setUploadError('');
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen bg-white text-[#181216] selection:bg-berry/20"
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:border focus:border-stone-200 focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-stone-900 focus:shadow-md"
        >
          Skip to content
        </a>

        {/* Unified Sticky Header: 1-row backgroundless links on mobile, full nav on desktop */}
        <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
          {/* Mobile 1-Row Clean Link Bar (no logo, no Try Free btn, no menu bg) */}
          <nav
            aria-label="Mobile sections"
            className="mx-auto flex h-12 max-w-md items-center justify-around px-4 md:hidden"
          >
            {DESKTOP_SECTION_LINKS.map((item) => {
              const isActive = activeNavId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setActiveNavId(item.id)}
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
                    onClick={() => setActiveNavId(item.id)}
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
                  Sign In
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

          <motion.div
            aria-hidden="true"
            style={{ scaleX: progressScaleX }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-berry/80"
          />
        </header>

        <main id="main">
          {/* Full-Viewport White Editorial Hero */}
          <section
            ref={heroRef}
            aria-label="Playable Nail Try-On"
            className="relative flex min-h-[calc(100svh-48px)] flex-col justify-between overflow-hidden bg-white pt-6 pb-5 md:min-h-[calc(100svh-68px)] md:pt-8 md:pb-6"
          >
            <div className="relative z-10 mx-auto my-auto grid w-full max-w-[1440px] grid-cols-1 items-center gap-8 sm:gap-10 px-5 sm:px-10 lg:grid-cols-12 lg:gap-12 lg:px-16">
              {/* Left 6 cols: Logo + Headline (Mobile shows Logo + H1 only; Desktop adds description & CTAs) */}
              <motion.div style={{ y: heroHeadlineY }} className="lg:col-span-6">
                <div className="space-y-6 text-center lg:text-left">
                  <div className="space-y-5">
                    <div className="flex justify-center lg:justify-start">
                      <a
                        href="#top"
                        aria-label="Finglora home"
                        className="inline-flex items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                      >
                        <BrandLogo size="md" />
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

                  <p className="hidden md:block mx-auto max-w-lg text-base sm:text-[17px] leading-relaxed text-stone-600 lg:mx-0">
                    Upload a bare-hand photo, pick an inspiration look, and preview shades and shapes on your skin — free.
                  </p>

                  <div className="hidden md:flex flex-col items-center gap-3.5 pt-1 sm:flex-row sm:justify-center lg:justify-start">
                    <Link
                      href={uploadedHandUrl ? '/free-tryon?hand=ready' : '/free-tryon'}
                      className="inline-flex min-h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-berry px-8 text-[15px] font-semibold text-white shadow-[0_12px_28px_-8px_rgba(224,36,106,0.42)] transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                    >
                      Try On My Hand Free
                      <ArrowRight className="size-4" strokeWidth={1.85} />
                    </Link>
                    <Link
                      href="/ai-create"
                      className="inline-flex min-h-[52px] w-full sm:w-auto items-center justify-center rounded-full border border-stone-200 bg-white px-7 text-[15px] font-semibold text-stone-800 shadow-sm transition-colors hover:border-stone-300 hover:text-[#181216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                    >
                      Open AI Studio
                    </Link>
                  </div>
                </div>
              </motion.div>

              {/* Right 6 cols: Minimal Creative Bare-Hand Studio Frame */}
              <div className="lg:col-span-6">
                <motion.div
                  style={{ y: heroStageY, scale: heroStageScale }}
                  className="relative mx-auto w-full max-w-[500px] lg:ml-auto lg:mr-0"
                >
                  {/* Rotated stone-porcelain studio mat for clean depth on pure white */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -rotate-2 rounded-[28px] border border-stone-200/80 bg-[#F7F5F2]"
                  />

                  {/* Expressive ink spark ticks outside top-right edge */}
                  <motion.div
                    aria-hidden="true"
                    animate={
                      uploadedHandUrl || isDraggingFile
                        ? { scale: 1.12, rotate: 4 }
                        : { scale: 1, rotate: 0 }
                    }
                    transition={{ duration: 0.25, ease: FINGLORA_EASE }}
                    className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-30"
                  >
                    <InkSparkTicks className="size-7 sm:size-9" />
                  </motion.div>

                  <div className="relative z-10 rounded-[26px] border border-stone-200/90 bg-white p-3.5 sm:p-4 shadow-[0_22px_52px_-16px_rgba(24,18,22,0.1)]">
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

                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F5F1ED]">
                          <img
                            src={uploadedHandUrl}
                            alt="Uploaded bare hand preview"
                            className="size-full object-contain"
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
                          <Link
                            href="/ai-create"
                            className="inline-flex min-h-11 items-center justify-center rounded-full border border-stone-200 bg-white px-5 text-sm font-semibold text-stone-800 transition-colors hover:border-berry/40 hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                          >
                            AI Studio
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingFile(true);
                        }}
                        onDragLeave={(e) => {
                          e.preventDefault();
                          setIsDraggingFile(false);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDraggingFile(false);
                          const file = e.dataTransfer.files?.[0];
                          if (file) void handleHandFile(file);
                        }}
                        className={`relative flex min-h-[246px] sm:min-h-[296px] flex-col items-center justify-center rounded-2xl border border-dashed p-5 sm:p-7 text-center transition-all duration-200 ${
                          isDraggingFile
                            ? 'border-berry bg-[#FDF1F5] ring-4 ring-berry/15'
                            : 'border-stone-300/90 bg-[#FCFAF8] hover:border-berry/50'
                        }`}
                      >
                        {/* Camera viewfinder corner framing marks */}
                        <span aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 size-3 border-l-2 border-t-2 border-stone-300/80 rounded-tl-sm" />
                        <span aria-hidden="true" className="pointer-events-none absolute right-3.5 top-3.5 size-3 border-r-2 border-t-2 border-stone-300/80 rounded-tr-sm" />
                        <span aria-hidden="true" className="pointer-events-none absolute bottom-3.5 left-3.5 size-3 border-b-2 border-l-2 border-stone-300/80 rounded-bl-sm" />
                        <span aria-hidden="true" className="pointer-events-none absolute bottom-3.5 right-3.5 size-3 border-b-2 border-r-2 border-stone-300/80 rounded-br-sm" />

                        {/* Fanned Bare -> Glazed Nail Visual Transformation Pair */}
                        <div className="relative mb-5 flex items-center justify-center">
                          <img
                            src={BARE_HAND_URL}
                            alt="Bare hand reference"
                            draggable={false}
                            className="h-20 w-24 sm:h-24 sm:w-28 -rotate-6 rounded-xl border-2 border-white object-cover shadow-md select-none"
                          />
                          <div className="relative z-10 -mx-3 grid size-11 sm:size-12 place-items-center rounded-full bg-berry text-white shadow-lg ring-4 ring-white">
                            <UploadCloud className="size-5" strokeWidth={1.85} />
                          </div>
                          <img
                            src={SHOWCASE_LOOKS[0].tryOnUrl}
                            alt="Manicure preview result"
                            draggable={false}
                            className="h-20 w-24 sm:h-24 sm:w-28 rotate-6 rounded-xl border-2 border-white object-cover shadow-md select-none"
                          />
                        </div>

                        <p className="font-display text-base sm:text-lg font-semibold tracking-tight text-[#181216]">
                          {isDraggingFile ? 'Drop to preview' : 'Drop your hand photo'}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                          <button
                            type="button"
                            disabled={isPreparingHand}
                            onClick={() => handInputRef.current?.click()}
                            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-berry px-5 text-xs sm:text-sm font-semibold text-white shadow-sm transition-colors hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                          >
                            <UploadCloud className="size-4" strokeWidth={1.75} />
                            {isPreparingHand ? 'Checking…' : 'Upload Photo'}
                          </button>
                          <button
                            type="button"
                            disabled={isPreparingHand}
                            onClick={() => setCameraOpen(true)}
                            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-stone-200 bg-white px-4 text-xs sm:text-sm font-semibold text-stone-800 shadow-sm transition-colors hover:border-stone-300 hover:text-[#181216] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-60 cursor-pointer"
                          >
                            <Camera className="size-4 text-berry" strokeWidth={1.75} />
                            Camera
                          </button>
                        </div>

                        {uploadError && (
                          <p
                            role="alert"
                            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800"
                          >
                            {uploadError}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              </div>
            </div>

            {/* Minimalist Icon-Only Scroll Down Button */}
            <motion.div
              style={{ opacity: foldArrowOpacity }}
              className="relative z-10 mx-auto flex w-full max-w-[1440px] items-center justify-center px-5 pt-4 sm:px-10 lg:px-16 lg:pt-2"
            >
              <motion.a
                href="#try-on"
                aria-label="Scroll to Virtual Try-On"
                whileHover={{ y: 2 }}
                whileTap={{ scale: 0.94 }}
                className="group grid size-10 place-items-center rounded-full border border-stone-200/90 bg-white text-stone-700 shadow-sm transition-colors hover:border-berry/40 hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                <motion.span
                  aria-hidden="true"
                  animate={{ y: [-1.5, 2, -1.5] }}
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="inline-flex items-center justify-center"
                >
                  <ArrowDown className="size-4" strokeWidth={1.65} />
                </motion.span>
              </motion.a>
            </motion.div>
          </section>

          <LandingProductSections
            onSignInClick={onSignInClick}
            onSignUpClick={onSignUpClick}
          />
        </main>

        <footer className="border-t border-stone-200/80 bg-white text-xs text-stone-600">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-7 sm:px-10 lg:px-16">
            <div className="flex items-center gap-3">
              <BrandLogo size="sm" />
              <span className="text-stone-300">·</span>
              <small className="text-xs text-stone-500">
                © {new Date().getFullYear()} Finglora
              </small>
            </div>
            <div className="flex flex-wrap items-center gap-5 sm:gap-6 font-medium">
              {onSignInClick && (
                <button
                  type="button"
                  onClick={onSignInClick}
                  className="md:hidden text-stone-700 transition-colors hover:text-berry cursor-pointer"
                >
                  Sign In
                </button>
              )}
              <Link
                href="/ai-create"
                className="text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                AI Studio
              </Link>
              <Link
                href="/ask-friends"
                className="text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                Ask Friends
              </Link>
              <Link
                href="/free-tryon"
                className="text-stone-600 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                Free Try On
              </Link>
              <a
                href="#top"
                className="inline-flex items-center gap-1.5 text-stone-700 transition-colors hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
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
    </MotionConfig>
  );
}
