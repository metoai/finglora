'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import {
  ArrowRight,
  Check,
  Columns2,
  Copy,
  Hand,
  Paintbrush,
  Send,
} from 'lucide-react';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildFaqSchema } from '@/lib/seo-schema';
import { BARE_HAND_URL, SHOWCASE_LOOKS } from '@/lib/landing/showcase-looks';
import {
  ensureGsapPlugins,
  InkSparkTicks,
  LacquerUnderline,
} from './EditorialBox';

function SectionEyebrow({
  icon: Icon,
  label,
}: {
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B51652]">
      {Icon ? (
        <Icon className="size-4 text-berry" strokeWidth={1.65} />
      ) : (
        <span aria-hidden="true" className="size-1.5 rounded-full bg-berry" />
      )}
      <span>{label}</span>
    </div>
  );
}

interface DemoChatMessage {
  id: string;
  role: 'user' | 'studio';
  text: string;
  thumbUrl?: string;
}

interface AutonomousStudioTurn {
  id: string;
  name: string;
  imageUrl: string;
  shape: string;
  length: string;
  finish: string;
  prompt: string;
  reply: string;
}

const AI_STUDIO_TURNS: AutonomousStudioTurn[] = [
  {
    id: SHOWCASE_LOOKS[3].id,
    name: SHOWCASE_LOOKS[3].name,
    imageUrl: SHOWCASE_LOOKS[3].tryOnUrl,
    shape: SHOWCASE_LOOKS[3].shape,
    length: SHOWCASE_LOOKS[3].length,
    finish: SHOWCASE_LOOKS[3].finish,
    prompt: 'Garnet velvet cat-eye glaze on sculpted almond.',
    reply: 'Magnetized deep garnet velvet shimmer on long almond nails.',
  },
  {
    id: SHOWCASE_LOOKS[0].id,
    name: SHOWCASE_LOOKS[0].name,
    imageUrl: SHOWCASE_LOOKS[0].tryOnUrl,
    shape: SHOWCASE_LOOKS[0].shape,
    length: SHOWCASE_LOOKS[0].length,
    finish: SHOWCASE_LOOKS[0].finish,
    prompt: 'Switch to matte bordeaux stiletto with fine gold tip outline.',
    reply: 'Finished matte wine stiletto nails with 24k gold hairline rims.',
  },
  {
    id: SHOWCASE_LOOKS[1].id,
    name: SHOWCASE_LOOKS[1].name,
    imageUrl: SHOWCASE_LOOKS[1].tryOnUrl,
    shape: SHOWCASE_LOOKS[1].shape,
    length: SHOWCASE_LOOKS[1].length,
    finish: SHOWCASE_LOOKS[1].finish,
    prompt: 'Make them short square obsidian jet black gloss.',
    reply: 'Sculpted short crisp square nails in mirror jet black.',
  },
  {
    id: SHOWCASE_LOOKS[2].id,
    name: SHOWCASE_LOOKS[2].name,
    imageUrl: SHOWCASE_LOOKS[2].tryOnUrl,
    shape: SHOWCASE_LOOKS[2].shape,
    length: SHOWCASE_LOOKS[2].length,
    finish: SHOWCASE_LOOKS[2].finish,
    prompt: 'Milky white almond with razor-sharp black V-French tips.',
    reply: 'Added graphic black V-French contour over milky almond.',
  },
];

function VirtualTryOnShowcase({ onTryOnClick }: { onTryOnClick?: () => void }) {
  const sectionRef = useRef<HTMLElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');
  const [sweepNonce, setSweepNonce] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    ensureGsapPlugins();
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const enterTl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 90%',
            end: 'top 30%',
            scrub: 0.2,
          },
        });

        enterTl
          .fromTo(
            '[data-tryon-card]',
            { y: 46, scale: 0.96 },
            { y: 0, scale: 1, ease: 'none' },
            0
          )
          .fromTo(
            '[data-tryon-back]',
            { rotation: -3.8, y: 26 },
            { rotation: -1.5, y: 0, ease: 'none' },
            0
          )
          .fromTo(
            '[data-tryon-arch]',
            { clipPath: 'inset(14% 0% 0% 0% round 999px 999px 28px 28px)' },
            { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 28px 28px)', ease: 'none' },
            0
          )
          .fromTo(
            '[data-tryon-copy]',
            { y: 24 },
            { y: 0, ease: 'none' },
            0
          );

        gsap.fromTo(
          '[data-tryon-hand]',
          { y: 20 },
          {
            y: -16,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.2,
            },
          }
        );

        gsap.fromTo(
          '[data-tryon-cameo]',
          { y: 18, scale: 0.95 },
          {
            y: 0,
            scale: 1,
            stagger: 0.05,
            duration: 0.45,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '[data-tryon-cameos]',
              start: 'top 92%',
              once: true,
            },
          }
        );
      }, section);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  useEffect(() => {
    if (sweepNonce === 0) return;
    const sweep = sweepRef.current;
    const spark = sparkRef.current;

    if (sweep) {
      gsap.fromTo(
        sweep,
        { yPercent: -25, opacity: 0 },
        {
          yPercent: 520,
          opacity: 0.9,
          duration: 0.65,
          ease: 'power2.inOut',
          overwrite: 'auto',
          onComplete: () => {
            gsap.set(sweep, { opacity: 0 });
          },
        }
      );
    }

    if (spark) {
      gsap.fromTo(
        spark,
        { scale: 1, rotation: 0 },
        {
          scale: 1.14,
          rotation: 5,
          duration: 0.18,
          yoyo: true,
          repeat: 1,
          ease: 'power2.out',
          overwrite: 'auto',
        }
      );
    }
  }, [sweepNonce]);

  const handleSelectLook = (idx: number) => {
    setSelectedIdx(idx);
    setViewMode('after');
    setSweepNonce((n) => n + 1);
  };

  const handleToggleMode = (mode: 'after' | 'before') => {
    if (mode === viewMode) return;
    setViewMode(mode);
    setSweepNonce((n) => n + 1);
  };

  return (
    <section
      ref={sectionRef}
      id="try-on"
      aria-label="Virtual Try-On"
      className="scroll-mt-20 overflow-x-clip border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-7 sm:gap-10 px-5 sm:px-10 md:grid-cols-12 lg:gap-16 lg:px-16">
        {/* Show Card: Sculpted Arch Studio Plinth */}
        <div
          data-tryon-card=""
          data-cursor="stage"
          className="order-2 md:order-1 relative mx-auto w-full max-w-[540px] md:col-span-7 md:ml-0 md:mr-auto will-change-transform"
        >
          <div
            data-tryon-back=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -rotate-1.5 rounded-[36px] border border-stone-200/80 bg-[#F4EFE9] will-change-transform"
          />

          <div
            ref={sparkRef}
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20 will-change-transform"
          >
            <InkSparkTicks className="size-7 sm:size-9" />
          </div>

          <div className="relative overflow-hidden rounded-[34px] border border-stone-200/90 bg-white p-4 sm:p-5 shadow-[0_22px_54px_-16px_rgba(24,18,22,0.11)]">
            {/* Top Bar */}
            <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
              <div className="flex min-w-0 items-center gap-2">
                <BrandLogoIcon size="sm" />
                <span className="truncate text-xs font-semibold text-stone-900">
                  Virtual Try-On
                </span>
              </div>

              <div
                role="group"
                aria-label="Preview mode"
                className="inline-flex shrink-0 items-center rounded-full border border-stone-200/85 bg-[#F7F5F2] p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  aria-pressed={viewMode === 'before'}
                  onClick={() => handleToggleMode('before')}
                  className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                    viewMode === 'before'
                      ? 'bg-white text-[#181216] shadow-sm'
                      : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  Bare
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'after'}
                  onClick={() => handleToggleMode('after')}
                  className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                    viewMode === 'after'
                      ? 'bg-berry text-white shadow-sm'
                      : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  Tried On
                </button>
              </div>
            </div>

            {/* Live Before/After Cathedral Arch Stage with Floating Background-Free Hand */}
            <div className="relative flex justify-center rounded-[28px] bg-[#FAF7F4]/70 px-3 pt-4 pb-3 border border-stone-200/55">
              <div
                data-tryon-arch=""
                className="relative aspect-[4/4.2] max-h-[340px] w-full max-w-[300px] overflow-hidden rounded-t-full rounded-b-[28px] border border-stone-200/75 bg-[radial-gradient(circle_at_50%_38%,#FFFFFF_0%,#F4EDE6_74%,#ECE2D8_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] will-change-transform"
              >
                <div data-tryon-hand="" className="absolute inset-0 will-change-transform">
                  <img
                    src={BARE_HAND_URL}
                    alt="Bare hand before try-on"
                    className={`absolute inset-0 size-full object-contain object-bottom px-4 pt-5 drop-shadow-[0_18px_28px_rgba(24,18,22,0.2)] transition-opacity duration-350 ease-out select-none ${
                      viewMode === 'before' ? 'opacity-100' : 'opacity-0'
                    }`}
                  />

                  {SHOWCASE_LOOKS.map((look, idx) => (
                    <img
                      key={look.id}
                      src={look.tryOnUrl}
                      alt={`${look.name} previewed on bare hand`}
                      aria-hidden={viewMode !== 'after' || idx !== selectedIdx}
                      className={`absolute inset-0 size-full object-contain object-bottom px-4 pt-5 drop-shadow-[0_18px_28px_rgba(24,18,22,0.2)] transition-opacity duration-450 ease-out select-none ${
                        viewMode === 'after' && idx === selectedIdx ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ))}
                </div>

                <div
                  ref={sweepRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-0 border-b-2 border-berry/70 bg-gradient-to-b from-transparent via-berry/20 to-transparent will-change-transform"
                />
              </div>
            </div>

            {/* Interactive Arched Cameo Look Selector Medallions */}
            <div
              data-tryon-cameos=""
              role="group"
              aria-label="Choose an inspiration set to preview"
              className="mt-3.5 grid grid-cols-4 gap-2 sm:gap-2.5"
            >
              {SHOWCASE_LOOKS.map((look, idx) => {
                const selected = viewMode === 'after' && selectedIdx === idx;
                return (
                  <button
                    key={look.id}
                    data-tryon-cameo=""
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectLook(idx)}
                    className={`group flex flex-col items-center gap-1.5 rounded-t-[40px] rounded-b-2xl border p-1.5 pt-2 transition-all active:scale-[0.97] cursor-pointer ${
                      selected
                        ? 'border-berry bg-[#FDF2F6] ring-1 ring-berry/25 shadow-sm'
                        : 'border-stone-200/85 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div className="relative aspect-[4/4.4] w-full overflow-hidden rounded-t-full rounded-b-xl bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#F2EAE2_86%)] pt-1.5">
                      <img
                        src={look.inspoUrl}
                        alt={look.name}
                        loading="lazy"
                        className="size-full object-contain object-bottom px-1 drop-shadow-[0_6px_10px_rgba(24,18,22,0.16)] transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <span
                      className={`w-full truncate px-0.5 pb-0.5 text-center text-[10px] font-semibold ${
                        selected ? 'text-berry' : 'text-stone-700'
                      }`}
                    >
                      {look.shortName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Copy: First on mobile (Headline only), Right 5 cols on desktop (with eyebrow, description & CTA) */}
        <div
          data-tryon-copy=""
          className="order-1 md:order-2 space-y-6 text-center md:col-span-5 md:text-left will-change-transform"
        >
          <div className="space-y-3">
            <SectionEyebrow icon={Hand} label="Virtual Try-On" />
            <div className="flex flex-col items-center md:items-start">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[36px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                See any inspo look on your own hand.
              </h2>
              <LacquerUnderline drawOnScroll className="mt-1.5 w-36 sm:w-44" />
            </div>
            <p className="hidden md:block text-sm sm:text-base leading-relaxed text-stone-600">
              Upload any existing Pinterest or Instagram nail photo (or pick a curated look) and transfer that exact shade, nail art, length, and finish onto your real hand in seconds, before committing at the salon.
            </p>
          </div>

          <div className="hidden md:block">
            {onTryOnClick ? (
              <button
                type="button"
                onClick={onTryOnClick}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
              >
                Try It on Your Hand
                <ArrowRight className="size-4" strokeWidth={1.75} />
              </button>
            ) : (
              <Link
                href="/free-tryon"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                Try It on Your Hand
                <ArrowRight className="size-4" strokeWidth={1.75} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function AiStudioShowcase({ onOpenStudio }: { onOpenStudio?: () => void }) {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const scanSweepRef = useRef<HTMLDivElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);

  const [activeIdx, setActiveIdx] = useState(0);
  const [phase, setPhase] = useState<'hold' | 'typing' | 'applying'>('hold');
  const [draftText, setDraftText] = useState('');
  const [scanNonce, setScanNonce] = useState(0);
  const [messages, setMessages] = useState<DemoChatMessage[]>([
    {
      id: 'init-user',
      role: 'user',
      text: AI_STUDIO_TURNS[0].prompt,
    },
    {
      id: 'init-studio',
      role: 'studio',
      text: AI_STUDIO_TURNS[0].reply,
      thumbUrl: AI_STUDIO_TURNS[0].imageUrl,
    },
  ]);

  const activeTurn = AI_STUDIO_TURNS[activeIdx];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    ensureGsapPlugins();
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const enterTl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 90%',
            end: 'top 30%',
            scrub: 0.2,
          },
        });

        enterTl
          .fromTo(
            '[data-studio-card]',
            { y: 48, scale: 0.96, rotation: 1.2 },
            { y: 0, scale: 1, rotation: 0, ease: 'none' },
            0
          )
          .fromTo(
            '[data-studio-arch]',
            { clipPath: 'inset(12% 0% 0% 0% round 999px 999px 28px 28px)' },
            { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 28px 28px)', ease: 'none' },
            0
          )
          .fromTo(
            '[data-studio-copy]',
            { y: 24 },
            { y: 0, ease: 'none' },
            0
          );

        gsap.fromTo(
          '[data-studio-hand]',
          { y: 24 },
          {
            y: -18,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.2,
            },
          }
        );
      }, section);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  useEffect(() => {
    if (scanNonce === 0) return;
    if (scanSweepRef.current) {
      gsap.fromTo(
        scanSweepRef.current,
        { yPercent: -25, opacity: 0 },
        {
          yPercent: 480,
          opacity: 0.95,
          duration: 0.72,
          ease: 'power2.inOut',
          overwrite: 'auto',
          onComplete: () => {
            gsap.set(scanSweepRef.current, { opacity: 0 });
          },
        }
      );
    }
    if (sparkRef.current) {
      gsap.fromTo(
        sparkRef.current,
        { scale: 1, rotation: 0 },
        {
          scale: 1.14,
          rotation: 5,
          duration: 0.18,
          yoyo: true,
          repeat: 1,
          ease: 'power2.out',
          overwrite: 'auto',
        }
      );
    }
  }, [scanNonce]);

  useEffect(() => {
    let cancelled = false;
    let currentIdx = 0;
    let stepCount = 0;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    const intervals: ReturnType<typeof setInterval>[] = [];

    const wait = (ms: number, fn: () => void) => {
      const id = setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timeouts.push(id);
    };

    const runCycle = () => {
      if (cancelled) return;
      const nextIdx = (currentIdx + 1) % AI_STUDIO_TURNS.length;
      const nextTurn = AI_STUDIO_TURNS[nextIdx];
      stepCount += 1;
      const nonce = stepCount;

      setPhase('typing');
      let charPos = 0;
      const typeTimer = setInterval(() => {
        if (cancelled) {
          clearInterval(typeTimer);
          return;
        }
        charPos += 1;
        setDraftText(nextTurn.prompt.slice(0, charPos));
        if (charPos >= nextTurn.prompt.length) {
          clearInterval(typeTimer);
        }
      }, 24);
      intervals.push(typeTimer);

      const typingDuration = Math.max(950, nextTurn.prompt.length * 24 + 260);

      wait(typingDuration, () => {
        setDraftText('');
        setPhase('applying');
        setScanNonce((n) => n + 1);
        setMessages((prev) => [
          ...prev.slice(-3),
          { id: `auto-u-${nonce}`, role: 'user', text: nextTurn.prompt },
        ]);

        wait(340, () => {
          currentIdx = nextIdx;
          setActiveIdx(nextIdx);
        });

        wait(880, () => {
          setPhase('hold');
          setMessages((prev) => [
            ...prev.slice(-3),
            {
              id: `auto-s-${nonce}`,
              role: 'studio',
              text: nextTurn.reply,
              thumbUrl: nextTurn.imageUrl,
            },
          ]);

          wait(2600, runCycle);
        });
      });
    };

    const startTimeout = setTimeout(runCycle, 1400);
    timeouts.push(startTimeout);

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      intervals.forEach(clearInterval);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="ai-studio"
      aria-label="AI Studio"
      className="scroll-mt-20 overflow-x-clip border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-7 sm:gap-10 px-5 sm:px-10 lg:grid-cols-12 lg:gap-14 lg:px-16">
        {/* Left 4 cols: Mobile shows Headline only; Desktop includes eyebrow, description & CTA */}
        <div
          data-studio-copy=""
          className="space-y-6 text-center md:text-left lg:col-span-4 will-change-transform"
        >
          <div className="space-y-3">
            <SectionEyebrow icon={Paintbrush} label="AI Studio" />
            <div className="flex flex-col items-center md:items-start">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[34px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                Tweak every detail until it&apos;s your exact vibe.
              </h2>
              <LacquerUnderline drawOnScroll className="mt-1.5 w-36 sm:w-40" />
            </div>
            <p className="hidden md:block text-sm sm:text-base leading-relaxed text-stone-600">
              Love the inspo photo, but want shorter almond tips, a sheerer base, or chrome glaze? Type what you want in plain words and watch your hand update in seconds.
            </p>
          </div>

          <div className="hidden md:block">
            <button
              type="button"
              onClick={() => (onOpenStudio ? onOpenStudio() : router.push('/ai-create'))}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
            >
              Customize a Look in AI Studio
              <ArrowRight className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Right 8 cols: Autonomous Live Two-Pane Studio Show Card */}
        <div
          data-studio-card=""
          data-cursor="stage"
          className="relative lg:col-span-8 will-change-transform"
        >
          <div
            ref={sparkRef}
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20 will-change-transform"
          >
            <InkSparkTicks className="size-7 sm:size-9" />
          </div>

          <div className="overflow-hidden rounded-[34px] border border-stone-200/90 bg-white shadow-[0_22px_54px_-16px_rgba(24,18,22,0.11)]">
            <div className="flex items-center justify-between gap-3 border-b border-stone-200/75 bg-[#FAF8F5] px-4 py-2.5 sm:py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <BrandLogoIcon size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-stone-900">
                    Finglora AI Studio
                  </p>
                  <p className="hidden truncate text-[11px] text-stone-500 md:block">
                    {phase === 'applying'
                      ? 'Refining manicure on hand…'
                      : activeTurn.name}
                  </p>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-stone-500">
                <span
                  aria-hidden="true"
                  className={`size-1.5 rounded-full bg-berry ${
                    phase === 'applying' ? 'animate-pulse scale-125' : ''
                  }`}
                />
                <span>{phase === 'applying' ? 'Updating' : 'Live'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="relative flex flex-col items-center justify-center border-b border-stone-200/75 bg-[#FAF7F3]/75 px-3 py-4 md:col-span-7 md:border-b-0 md:border-r">
                <div
                  data-studio-arch=""
                  className="relative aspect-[4/4.2] max-h-[320px] w-full max-w-[290px] overflow-hidden rounded-t-full rounded-b-[28px] border border-stone-200/75 bg-[radial-gradient(circle_at_50%_38%,#FFFFFF_0%,#F4EDE6_76%,#ECE2D8_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] will-change-transform"
                >
                  <div data-studio-hand="" className="absolute inset-0 will-change-transform">
                    {AI_STUDIO_TURNS.map((turn, idx) => (
                      <img
                        key={turn.id}
                        src={turn.imageUrl}
                        alt={`${turn.name} previewed live in AI Studio`}
                        aria-hidden={idx !== activeIdx}
                        className={`absolute inset-0 size-full object-contain object-bottom px-4 pt-5 drop-shadow-[0_18px_28px_rgba(24,18,22,0.2)] transition-opacity duration-500 ease-out select-none ${
                          idx === activeIdx ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    ))}
                  </div>

                  <div
                    ref={scanSweepRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-0 border-b-2 border-berry/75 bg-gradient-to-b from-transparent via-berry/25 to-transparent will-change-transform"
                  />
                </div>
              </div>

              <div className="flex flex-col justify-between bg-[#FCFAF8] md:col-span-5">
                <div
                  aria-live="off"
                  className="relative flex h-[188px] flex-col justify-end overflow-hidden p-3 sm:h-[260px] sm:p-3.5 md:h-[310px]"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 sm:h-8 bg-gradient-to-b from-[#FCFAF8] to-transparent"
                  />
                  <div className="space-y-2.5">
                    {messages.map((msg) =>
                      msg.role === 'user' ? (
                        <div
                          key={msg.id}
                          className="fg-chat-enter ml-6 rounded-2xl rounded-br-sm bg-[#181216] px-3 py-2 text-xs leading-relaxed text-white"
                        >
                          {msg.text}
                        </div>
                      ) : (
                        <div
                          key={msg.id}
                          className="fg-chat-enter mr-4 space-y-2 rounded-2xl rounded-bl-sm border border-stone-200/80 bg-white p-2.5 text-xs leading-relaxed text-stone-800 shadow-sm"
                        >
                          <p>{msg.text}</p>
                        </div>
                      )
                    )}

                    {phase === 'applying' && (
                      <div className="fg-chat-enter mr-8 inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-stone-200/80 bg-white px-3 py-2 text-xs text-stone-500 shadow-sm">
                        <span
                          aria-hidden="true"
                          className="size-1.5 animate-pulse rounded-full bg-berry"
                        />
                        <span>Applying to nails…</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Passive Self-Typing Studio Prompt Bar */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none flex select-none items-center gap-2 border-t border-stone-200/75 bg-white p-2.5"
                >
                  <div
                    className={`flex h-9 min-w-0 flex-1 items-center rounded-xl border px-3 text-xs transition-colors ${
                      phase === 'typing'
                        ? 'border-berry/45 bg-white text-stone-900'
                        : 'border-stone-200 bg-[#FAF9F6] text-stone-400'
                    }`}
                  >
                    <span className="truncate">
                      {phase === 'typing' && draftText
                        ? draftText
                        : 'Describe any shade, shape, or accent…'}
                    </span>
                    {phase === 'typing' && (
                      <span className="ml-0.5 inline-block h-3.5 w-0.5 shrink-0 animate-pulse bg-berry" />
                    )}
                  </div>
                  <div
                    className={`grid size-9 shrink-0 place-items-center rounded-xl transition-colors ${
                      phase === 'typing' && draftText.length > 0
                        ? 'bg-berry text-white shadow-sm'
                        : 'bg-stone-100 text-stone-400'
                    }`}
                  >
                    <Send className="size-3.5" strokeWidth={1.8} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function AskFriendsShowcase({ onOpenAskFriends }: { onOpenAskFriends?: () => void }) {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);

  const [userVote, setUserVote] = useState<'A' | 'B' | null>(null);

  const lookA = SHOWCASE_LOOKS[0];
  const lookB = SHOWCASE_LOOKS[2];

  const baseVotesA = 4;
  const baseVotesB = 2;
  const votesA = baseVotesA + (userVote === 'A' ? 1 : 0);
  const votesB = baseVotesB + (userVote === 'B' ? 1 : 0);
  const totalVotes = votesA + votesB;
  const pctA = Math.round((votesA / totalVotes) * 100);
  const pctB = 100 - pctA;
  const leadingLabel = votesA === votesB ? 'Tie' : votesA > votesB ? 'Set A' : 'Set B';

  const pollRows = [
    {
      key: 'A' as const,
      label: 'Set A',
      title: lookA.name,
      votes: votesA,
      pct: pctA,
      isLeader: votesA >= votesB,
    },
    {
      key: 'B' as const,
      label: 'Set B',
      title: lookB.name,
      votes: votesB,
      pct: pctB,
      isLeader: votesB > votesA,
    },
  ];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    ensureGsapPlugins();
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 90%',
            end: 'top 32%',
            scrub: 0.2,
          },
        });

        tl.fromTo('[data-friends-header]', { y: 24 }, { y: 0, ease: 'none' }, 0)
          .fromTo(
            '[data-friends-card]',
            { y: 44, scale: 0.96 },
            { y: 0, scale: 1, ease: 'none' },
            0
          )
          .fromTo(
            '[data-friends-back]',
            { rotation: -3.6, y: 24 },
            { rotation: -1.5, y: 0, ease: 'none' },
            0
          )
          .fromTo(
            '[data-friends-set-a]',
            { x: -18, y: 22, rotation: -6 },
            { x: 0, y: 0, rotation: 0, ease: 'none' },
            0
          )
          .fromTo(
            '[data-friends-set-b]',
            { x: 18, y: 34, rotation: 6 },
            { x: 0, y: 0, rotation: 0, ease: 'none' },
            0
          )
          .fromTo(
            '[data-friends-vs]',
            { rotation: -45, scale: 0.72 },
            { rotation: 0, scale: 1, ease: 'none' },
            0
          )
          .fromTo('[data-friends-tally]', { y: 56 }, { y: 0, ease: 'none' }, 0);
      }, section);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  useEffect(() => {
    if (!userVote || !sparkRef.current) return;
    gsap.fromTo(
      sparkRef.current,
      { scale: 1, rotation: 0 },
      {
        scale: 1.14,
        rotation: 5,
        duration: 0.18,
        yoyo: true,
        repeat: 1,
        ease: 'power2.out',
        overwrite: 'auto',
      }
    );
  }, [userVote]);

  return (
    <section
      ref={sectionRef}
      id="friends"
      aria-label="Ask Friends"
      className="scroll-mt-20 overflow-x-clip border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto max-w-[1440px] space-y-7 md:space-y-10 px-5 sm:px-10 lg:px-16">
        <div
          data-friends-header=""
          className="mx-auto max-w-2xl space-y-2 text-center will-change-transform"
        >
          <div className="flex justify-center">
            <SectionEyebrow icon={Columns2} label="Ask Friends" />
          </div>
          <div className="flex flex-col items-center">
            <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[38px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
              Torn between two sets? Ask your group chat.
            </h2>
            <LacquerUnderline drawOnScroll className="mt-1.5 w-40 sm:w-48" />
          </div>
          <p className="hidden md:block mx-auto max-w-xl pt-2 text-sm sm:text-base leading-relaxed text-stone-600">
            Send a 1-tap A/B link to friends or post a Compare Card to your Story. Friends vote anonymously without signing up, and only you see the live tally.
          </p>
        </div>

        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12 md:gap-10 lg:gap-14">
          {/* Show Card: Left 6 cols on desktop, centered full-width on mobile */}
          <div
            data-friends-card=""
            data-cursor="stage"
            className="mx-auto w-full max-w-[500px] md:col-span-6 will-change-transform"
          >
            <div className="relative">
              <div
                data-friends-back=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -rotate-1.5 rounded-[36px] border border-stone-200/80 bg-[#F4EFE9] will-change-transform"
              />

              <div
                ref={sparkRef}
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20 will-change-transform"
              >
                <InkSparkTicks className="size-7 sm:size-8" />
              </div>

              <div className="relative rounded-[34px] border border-stone-200/90 bg-white p-4 sm:p-5 shadow-[0_22px_54px_-16px_rgba(24,18,22,0.11)]">
                <div className="flex items-center justify-between gap-3 pb-3.5 sm:pb-4">
                  <BrandLogo size="sm" />
                  <p className="font-sans text-xs sm:text-sm font-semibold text-[#181216]">
                    <span className="md:hidden">Which set?</span>
                    <span className="hidden md:inline">Which set should I get?</span>
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Compare Set A and Set B"
                  className="relative grid grid-cols-2 gap-3 sm:gap-4 py-1"
                >
                  {[
                    { key: 'A' as const, look: lookA, tiltClass: '-rotate-2 hover:rotate-0' },
                    { key: 'B' as const, look: lookB, tiltClass: 'rotate-2 hover:rotate-0' },
                  ].map(({ key, look, tiltClass }) => {
                    const picked = userVote === key;
                    return (
                      <div
                        key={key}
                        data-friends-set-a={key === 'A' ? '' : undefined}
                        data-friends-set-b={key === 'B' ? '' : undefined}
                        className="will-change-transform"
                      >
                        <button
                          type="button"
                          aria-pressed={picked}
                          onClick={() => setUserVote(key)}
                          className={`group relative w-full rounded-t-[120px] rounded-b-[22px] border bg-white p-2 pb-3 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer ${
                            picked
                              ? 'border-berry ring-2 ring-berry/25 shadow-md rotate-0'
                              : `border-stone-200/90 shadow-sm hover:border-stone-300 ${tiltClass}`
                          }`}
                        >
                          <div className="relative aspect-[4/4.6] w-full overflow-hidden rounded-t-full rounded-b-2xl bg-[radial-gradient(circle_at_50%_38%,#FFFFFF_0%,#F3ECE4_82%)] pt-3">
                            <img
                              src={look.tryOnUrl}
                              alt={`Set ${key}: ${look.name}`}
                              loading="lazy"
                              className="size-full object-contain object-bottom px-2 drop-shadow-[0_14px_22px_rgba(24,18,22,0.2)] transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                          </div>

                          <div className="flex items-center gap-1.5 px-1.5 pt-2.5">
                            <span
                              className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${
                                picked
                                  ? 'bg-berry text-white'
                                  : 'border border-stone-200 bg-[#F7F4F0] text-[#181216]'
                              }`}
                            >
                              {picked ? <Check className="size-3" strokeWidth={2.5} /> : key}
                            </span>
                            <p className="truncate font-sans text-xs font-semibold text-[#181216]">
                              {look.shortName}
                            </p>
                          </div>
                        </button>
                      </div>
                    );
                  })}

                  <div
                    data-friends-vs=""
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-[44%] z-10 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-stone-200/90 bg-white font-sans text-[11px] font-semibold text-stone-700 shadow-md will-change-transform"
                  >
                    vs
                  </div>
                </div>

                {/* Desktop footer inside card; mobile keeps live tally right inside card */}
                <div className="hidden md:flex mt-4 items-center justify-between border-t border-stone-200/75 pt-3 text-[11px] text-stone-500">
                  <span aria-live="polite">
                    {userVote ? `Set ${userVote}` : 'Tap A or B'}
                  </span>
                  <span className="font-medium text-stone-600">finglora.com</span>
                </div>

                <div className="md:hidden mt-3.5 space-y-2 border-t border-stone-200/75 pt-3 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span aria-live="polite" className="font-semibold text-[#181216]">
                      {leadingLabel} leading · {pctA}% vs {pctB}%
                    </span>
                    <div className="flex items-center gap-2 text-stone-500">
                      <span className="tabular-nums">{totalVotes} votes</span>
                      {userVote && (
                        <button
                          type="button"
                          onClick={() => setUserVote(null)}
                          className="font-semibold text-berry cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80">
                    <div
                      className="h-full bg-berry transition-[width] duration-300 ease-out"
                      style={{ width: `${pctA}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Only Right 6 cols: Private Dashboard Tally + CTA */}
          <div
            data-friends-tally=""
            className="hidden md:block mx-auto w-full max-w-md space-y-5 md:col-span-6 lg:mx-0 will-change-transform"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#B51652]">Private tally</span>
                <span className="text-stone-500">Only you see results</span>
              </div>
              <p className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#181216]">
                {leadingLabel} leading · <span className="tabular-nums">{totalVotes}</span> votes
              </p>
            </div>

            <div className="divide-y divide-stone-200/80 border-y border-stone-200/80">
              {pollRows.map((row) => (
                <div key={row.key} className="space-y-2 py-3.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <div className="flex min-w-0 items-baseline gap-2">
                      <span className="text-xs font-semibold text-stone-500">{row.key}</span>
                      <span className="truncate font-sans text-sm font-semibold text-[#181216]">
                        {row.title}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-stone-800">
                      {row.pct}% · {row.votes}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200/75">
                    <div
                      className={`h-full rounded-full transition-[width] duration-400 ease-out ${
                        row.isLeader ? 'bg-berry' : 'bg-stone-400'
                      }`}
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => (onOpenAskFriends ? onOpenAskFriends() : router.push('/ask-friends'))}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
              >
                Create a Free Poll Link
                <ArrowRight className="size-4" strokeWidth={1.75} />
              </button>
              {userVote && (
                <button
                  type="button"
                  onClick={() => setUserVote(null)}
                  className="text-xs font-medium text-stone-500 transition-colors hover:text-[#181216] cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function NailTechBriefShowcase({ onOpenPassport }: { onOpenPassport?: () => void }) {
  const router = useRouter();
  const sectionRef = useRef<HTMLElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);

  const briefPresets = [SHOWCASE_LOOKS[0], SHOWCASE_LOOKS[1], SHOWCASE_LOOKS[2]];
  const [presetIdx, setPresetIdx] = useState(1);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const brief = briefPresets[presetIdx];

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    ensureGsapPlugins();
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 90%',
            end: 'top 32%',
            scrub: 0.2,
          },
        });

        tl.fromTo(
          '[data-tech-card]',
          { y: 46, scale: 0.96 },
          { y: 0, scale: 1, ease: 'none' },
          0
        )
          .fromTo(
            '[data-tech-back]',
            { rotation: -3.5, y: 24 },
            { rotation: -1.5, y: 0, ease: 'none' },
            0
          )
          .fromTo(
            '[data-tech-arch]',
            { clipPath: 'inset(12% 0% 0% 0% round 999px 999px 28px 28px)' },
            { clipPath: 'inset(0% 0% 0% 0% round 999px 999px 28px 28px)', ease: 'none' },
            0
          )
          .fromTo('[data-tech-copy]', { y: 24 }, { y: 0, ease: 'none' }, 0);

        gsap.fromTo(
          '[data-tech-hand]',
          { y: 18 },
          {
            y: -14,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.2,
            },
          }
        );

        gsap.fromTo(
          '[data-tech-spec]',
          { y: 12 },
          {
            y: 0,
            stagger: 0.08,
            duration: 0.45,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '[data-tech-specs]',
              start: 'top 92%',
              once: true,
            },
          }
        );
      }, section);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  useEffect(() => {
    if (!copiedBrief || !sparkRef.current) return;
    gsap.fromTo(
      sparkRef.current,
      { scale: 1, rotation: 0 },
      {
        scale: 1.14,
        rotation: 5,
        duration: 0.18,
        yoyo: true,
        repeat: 1,
        ease: 'power2.out',
        overwrite: 'auto',
      }
    );
  }, [copiedBrief]);

  const handleCopyBrief = async () => {
    const text = `${brief.name}\nShape: ${brief.shape}\nLength: ${brief.length}\nFinish: ${brief.finish}\nNote: ${brief.techNote}`;
    try {
      await navigator.clipboard?.writeText(text);
    } catch {}
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 1800);
  };

  return (
    <section
      ref={sectionRef}
      id="tech"
      aria-label="For your nail tech"
      className="scroll-mt-20 overflow-x-clip border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-7 md:gap-10 px-5 sm:px-10 md:grid-cols-12 lg:gap-16 lg:px-16">
        {/* Salon Brief Card: Second on mobile (below heading), Right 6 cols on desktop */}
        <div
          data-tech-card=""
          data-cursor="stage"
          className="order-2 md:order-2 mx-auto w-full max-w-[460px] md:col-span-6 will-change-transform"
        >
          <div className="relative">
            <div
              data-tech-back=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -rotate-1.5 rounded-[36px] border border-stone-200/80 bg-[#F4EFE9] will-change-transform"
            />

            <div
              ref={sparkRef}
              aria-hidden="true"
              className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20 will-change-transform"
            >
              <InkSparkTicks className="size-7 sm:size-8" />
            </div>

            <div className="relative space-y-3 sm:space-y-3.5 rounded-[34px] border border-stone-200/90 bg-white p-4 sm:p-5 shadow-[0_22px_54px_-16px_rgba(24,18,22,0.11)]">
              <div className="flex items-center justify-between gap-3">
                <BrandLogo size="sm" />
                <span className="font-sans text-[11px] font-semibold text-[#B51652]">
                  Salon brief
                </span>
              </div>

              <div className="relative flex justify-center rounded-[26px] border border-stone-200/60 bg-[#FAF7F3]/75 px-3 py-3.5">
                <div
                  data-tech-arch=""
                  className="relative aspect-[4/4.3] max-h-[250px] w-full max-w-[235px] overflow-hidden rounded-t-full rounded-b-[24px] border border-stone-200/75 bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#F4EDE6_78%,#ECE2D8_100%)] will-change-transform"
                >
                  <div data-tech-hand="" className="absolute inset-0 will-change-transform">
                    {briefPresets.map((item, idx) => (
                      <img
                        key={item.id}
                        src={item.tryOnUrl}
                        alt={`${item.name} reference preview for nail technician`}
                        aria-hidden={idx !== presetIdx}
                        className={`absolute inset-0 size-full object-contain object-bottom px-3 pt-4 drop-shadow-[0_14px_22px_rgba(24,18,22,0.2)] transition-opacity duration-350 ease-out ${
                          idx === presetIdx ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Mobile-only compact preset tabs inside card (desktop uses right column) */}
              <div className="flex md:hidden flex-wrap justify-center gap-1.5" role="group" aria-label="Sample brief presets">
                {briefPresets.map((item, idx) => {
                  const selected = presetIdx === idx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPresetIdx(idx)}
                      className={`inline-flex h-7 items-center rounded-full border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                        selected
                          ? 'border-berry bg-berry text-white shadow-sm'
                          : 'border-stone-200 bg-white text-stone-600'
                      }`}
                    >
                      {item.shortName}
                    </button>
                  );
                })}
              </div>

              <div
                data-tech-specs=""
                className="grid grid-cols-3 divide-x divide-stone-200/80 border-y border-stone-200/80 py-2 sm:py-2.5 text-center"
              >
                {[
                  ['Shape', brief.shape],
                  ['Length', brief.length],
                  ['Finish', brief.finish],
                ].map(([label, value]) => (
                  <div key={label} data-tech-spec="" className="px-2">
                    <p className="text-[10px] uppercase tracking-wider text-stone-500">{label}</p>
                    <p className="mt-0.5 font-sans text-xs sm:text-sm font-semibold text-[#181216]">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 pt-0.5">
                <p className="min-w-0 truncate md:whitespace-normal text-[11px] leading-relaxed text-stone-600">
                  <span className="font-semibold text-[#181216]">Prep note:</span>{' '}
                  {brief.techNote}
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyBrief()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-[11px] font-semibold text-stone-800 transition-all hover:border-stone-300 hover:text-berry active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                >
                  {copiedBrief ? (
                    <>
                      <Check className="size-3 text-emerald-600" strokeWidth={2.2} />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" strokeWidth={1.7} />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Heading First on Mobile (headline only); Left 6 cols on Desktop with description, presets & CTA */}
        <div
          data-tech-copy=""
          className="order-1 md:order-1 space-y-6 text-center md:col-span-6 md:text-left will-change-transform"
        >
          <div className="space-y-3">
            <SectionEyebrow label="Show to Nail Tech" />
            <div className="flex flex-col items-center md:items-start">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[38px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                <span className="md:hidden">Walk into the salon with zero guesswork.</span>
                <span className="hidden md:inline">Walk into the salon with zero miscommunication.</span>
              </h2>
              <LacquerUnderline drawOnScroll className="mt-1.5 w-40 sm:w-44" />
            </div>
            <p className="hidden md:block text-sm sm:text-base leading-relaxed text-stone-600">
              Turn your preview into a shareable Design Passport (#FGL) with your hand mockup, exact shape, length, finish, and step-by-step tech prep notes.
            </p>
          </div>

          <div className="hidden md:flex flex-wrap gap-2" role="group" aria-label="Sample brief presets">
            {briefPresets.map((item, idx) => {
              const selected = presetIdx === idx;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setPresetIdx(idx)}
                  className={`inline-flex h-9 items-center rounded-xl border px-3.5 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer ${
                    selected
                      ? 'border-berry bg-berry text-white shadow-sm'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                  }`}
                >
                  {item.name}
                </button>
              );
            })}
          </div>

          <div className="hidden md:block">
            <button
              type="button"
              onClick={() => (onOpenPassport ? onOpenPassport() : router.push('/passport'))}
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-berry hover:decoration-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
            >
              Create your shareable Design Passport
              <ArrowRight className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function ClosingBrandCta({
  onTryOnClick,
  onSignInClick,
  onSignUpClick,
}: {
  onTryOnClick?: () => void;
  onSignInClick?: () => void;
  onSignUpClick?: () => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    ensureGsapPlugins();
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 92%',
            end: 'bottom bottom',
            scrub: 0.2,
          },
        });

        tl.fromTo(
          '[data-closing-card]',
          { y: 38, scale: 0.96 },
          { y: 0, scale: 1, ease: 'none' },
          0
        )
          .fromTo(
            '[data-closing-back]',
            { rotation: -2.4 },
            { rotation: -0.6, ease: 'none' },
            0
          )
          .fromTo(
            '[data-closing-emblem]',
            { rotation: -26, scale: 0.85 },
            { rotation: 0, scale: 1, ease: 'none' },
            0
          );
      }, section);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Start free preview"
      className="overflow-x-clip border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto max-w-4xl px-5 sm:px-10">
        <div
          data-closing-card=""
          data-cursor="stage"
          className="relative will-change-transform"
        >
          <div
            data-closing-back=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -rotate-[0.6deg] rounded-[26px] border border-stone-200/80 bg-[#F7F5F2] will-change-transform"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-1 -top-4 sm:-right-2.5 sm:-top-5 z-30"
          >
            <InkSparkTicks className="size-7 sm:size-8" />
          </div>

          <div className="relative flex flex-col items-center space-y-4 sm:space-y-5 overflow-hidden rounded-[22px] border border-stone-200/90 bg-white px-5 py-8 text-center shadow-[0_14px_38px_-14px_rgba(24,18,22,0.07)] sm:px-14 sm:py-12">
            <div className="inline-flex items-center gap-2">
              <span data-closing-emblem="" className="inline-flex will-change-transform">
                <BrandLogoIcon size="sm" className="w-4 h-4 sm:w-4 sm:h-4" />
              </span>
              <span className="text-xs font-semibold text-[#B51652]">
                Studio try-on
              </span>
            </div>

            <div className="flex flex-col items-center">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[36px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                Test your next set before you sit in the chair.
              </h2>
              <LacquerUnderline drawOnScroll className="mt-2 w-36 sm:w-40" />
            </div>

            <p className="max-w-xl text-xs sm:text-[15px] leading-relaxed text-stone-600">
              Start with 3 instant guest previews, then unlock 3 free try-on credits and save your hand profile when you create a free account.
            </p>

            <div className="flex w-full flex-col items-stretch justify-center gap-2.5 pt-1 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              {onTryOnClick ? (
                <button
                  type="button"
                  onClick={onTryOnClick}
                  className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-berry px-6 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                >
                  Try On My Hand Free
                  <ArrowRight className="size-4" strokeWidth={1.75} />
                </button>
              ) : (
                <Link
                  href="/free-tryon"
                  className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-berry px-6 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Try On My Hand Free
                  <ArrowRight className="size-4" strokeWidth={1.75} />
                </Link>
              )}
              {(onSignUpClick || onSignInClick) && (
                <button
                  type="button"
                  onClick={onSignUpClick || onSignInClick}
                  className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-xl border border-stone-200 bg-white px-5 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                >
                  Claim 3 Free Credits
                </button>
              )}
            </div>

            <div className="w-full max-w-md border-t border-stone-200/80 pt-3.5 sm:pt-4 text-[11px] sm:text-xs text-stone-500">
              <span>No card required · Works with any Pinterest or Instagram screenshot</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const HOME_FAQS = [
  {
    q: 'Can I upload a Pinterest or Instagram nail photo and transfer that exact design onto my hand?',
    a: 'Yes. In Free Try-On or Upload Inspiration mode, upload, drag, or paste any existing Pinterest, Instagram, or camera-roll manicure photo alongside a photo of your own bare hand. Finglora extracts the exact polish colors, nail art details, finish, and silhouette and transfers that design onto your own fingers.',
  },
  {
    q: 'Do I need to download an iOS or Android app to use Finglora?',
    a: 'No. Finglora works directly in Safari, Chrome, and desktop browsers with zero download. Try 3 instant previews without signing up, then claim 3 free credits when you create an account.',
  },
  {
    q: 'How is Finglora different from live AR nail cameras or NailMock?',
    a: 'Live AR filters paint flat colors onto moving video without changing nail length. Finglora renders realistic extensions and custom Pinterest/Instagram art onto a still bare-hand photo, adds per-finger AI Studio refinement, includes 1-tap Ask Friends comparison polls, and exports a #FGL Design Passport for your nail tech (hands only; NailMock also previews feet).',
  },
  {
    q: 'How much do extra nail previews cost after free credits?',
    a: 'One-time packs start at $3.99 (12 credits, $0.33 each), Classic 35 ($9.99), Deluxe 75 ($18.99), or custom 12-300 credits. Monthly plans start at $7.99/mo (Essential 30 credits). 1 credit equals 1 preview.',
  },
  {
    q: 'What nail shapes, lengths, and finishes can I preview?',
    a: 'Preview almond, oval, coffin, square, and stiletto silhouettes across short, medium, and long lengths in glossy, matte, chrome glaze, velvet cat-eye, and glitter finishes.',
  },
] as const;

function HomeQuickFactsSection() {
  return (
    <section
      aria-label="Finglora quick facts and guides"
      className="border-t border-stone-200/70 bg-[#FAF7F2]/60 py-10 sm:py-12"
    >
      <JsonLd
        data={buildFaqSchema(
          HOME_FAQS.map((item) => ({ question: item.q, answer: item.a }))
        )}
      />
      <div className="mx-auto max-w-[1440px] px-5 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-4xl grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-2.5">
            <p className="text-xs font-semibold text-[#B51652]">At a glance</p>
            <h2 className="font-serif text-xl sm:text-2xl text-[#181216] font-normal">
              Answers before you preview.
            </h2>
            <p className="text-xs leading-relaxed text-stone-600">
              Built for browser speed with transparent credit packs, static hand-photo realism, and visual salon briefs.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2 text-xs font-medium text-stone-700">
              <Link href="/free-tryon" className="underline underline-offset-2 hover:text-berry">
                Free Browser Try-On
              </Link>
              <Link href="/pricing" className="underline underline-offset-2 hover:text-berry">
                Plans &amp; Pricing
              </Link>
              <Link href="/styles" className="underline underline-offset-2 hover:text-berry">
                All Nail Styles
              </Link>
              <Link href="/styles/christmas" className="underline underline-offset-2 hover:text-berry">
                Christmas Nails
              </Link>
              <Link href="/styles/glazed" className="underline underline-offset-2 hover:text-berry">
                Glazed Donut Nails
              </Link>
              <Link href="/styles/velvet-cat-eye" className="underline underline-offset-2 hover:text-berry">
                Velvet Cat-Eye Nails
              </Link>
              <Link href="/styles/quiet-luxury-soap" className="underline underline-offset-2 hover:text-berry">
                Quiet Luxury Soap Nails
              </Link>
              <Link href="/styles/modern-micro-french" className="underline underline-offset-2 hover:text-berry">
                Micro French Tips
              </Link>
              <Link href="/guides/nail-shape-color-by-finger-skin-tone" className="underline underline-offset-2 hover:text-berry">
                Shape &amp; Skin Tone Guide
              </Link>
              <Link href="/guides/browser-nail-try-on-pinterest-to-hand" className="underline underline-offset-2 hover:text-berry">
                Pinterest-to-Hand Guide
              </Link>
              <Link href="/compare/best-web-nail-try-on-no-app" className="underline underline-offset-2 hover:text-berry">
                Web Try-On Comparison (2026)
              </Link>
              <Link href="/compare/finglora-vs-nailmock" className="underline underline-offset-2 hover:text-berry">
                Finglora vs NailMock
              </Link>
              <Link href="/guides/how-to-preview-nail-shapes-on-your-hand" className="underline underline-offset-2 hover:text-berry">
                Nail Shape Guide
              </Link>
              <Link href="/guides/salon-nail-brief-for-nail-techs" className="underline underline-offset-2 hover:text-berry">
                Salon Brief Guide
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 divide-y divide-stone-200/80 rounded-2xl border border-stone-200/80 bg-white">
            {HOME_FAQS.map((item) => (
              <details key={item.q} className="group px-4 py-3.5 sm:px-5">
                <summary className="cursor-pointer list-none text-xs sm:text-[13px] font-semibold text-[#181216] flex items-center justify-between gap-3">
                  <span>{item.q}</span>
                  <span aria-hidden="true" className="text-stone-400 group-open:rotate-45 transition-transform text-base leading-none">
                    +
                  </span>
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingProductSections({
  onTryOnClick,
  onSignInClick,
  onSignUpClick,
  onOpenStudio,
  onOpenAskFriends,
  onOpenPassport,
}: {
  onTryOnClick?: () => void;
  onSignInClick?: () => void;
  onSignUpClick?: () => void;
  onOpenStudio?: () => void;
  onOpenAskFriends?: () => void;
  onOpenPassport?: () => void;
}) {
  return (
    <div className="bg-white text-[#181216]">
      <VirtualTryOnShowcase onTryOnClick={onTryOnClick} />
      <AiStudioShowcase onOpenStudio={onOpenStudio} />
      <AskFriendsShowcase onOpenAskFriends={onOpenAskFriends} />
      <NailTechBriefShowcase onOpenPassport={onOpenPassport} />
      <ClosingBrandCta
        onTryOnClick={onTryOnClick}
        onSignInClick={onSignInClick}
        onSignUpClick={onSignUpClick}
      />
      <HomeQuickFactsSection />
    </div>
  );
}
