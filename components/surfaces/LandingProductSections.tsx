'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useScroll,
  useTransform,
} from 'framer-motion';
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
import { BARE_HAND_URL, SHOWCASE_LOOKS } from '@/lib/landing/showcase-looks';
import {
  FINGLORA_EASE,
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
  specLabel?: string;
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
    id: SHOWCASE_LOOKS[2].id,
    name: SHOWCASE_LOOKS[2].name,
    imageUrl: SHOWCASE_LOOKS[2].tryOnUrl,
    shape: SHOWCASE_LOOKS[2].shape,
    length: SHOWCASE_LOOKS[2].length,
    finish: SHOWCASE_LOOKS[2].finish,
    prompt: 'Warm rose-gold velvet shimmer on short oval.',
    reply: 'Applied warm rose-gold velvet shimmer on short oval nails.',
  },
  {
    id: SHOWCASE_LOOKS[0].id,
    name: SHOWCASE_LOOKS[0].name,
    imageUrl: SHOWCASE_LOOKS[0].tryOnUrl,
    shape: SHOWCASE_LOOKS[0].shape,
    length: SHOWCASE_LOOKS[0].length,
    finish: SHOWCASE_LOOKS[0].finish,
    prompt: 'Switch to milky glazed pearl chrome on medium almond.',
    reply: 'Sculpted medium almond nails with mirror pearl glaze.',
  },
  {
    id: SHOWCASE_LOOKS[1].id,
    name: SHOWCASE_LOOKS[1].name,
    imageUrl: SHOWCASE_LOOKS[1].tryOnUrl,
    shape: SHOWCASE_LOOKS[1].shape,
    length: SHOWCASE_LOOKS[1].length,
    finish: SHOWCASE_LOOKS[1].finish,
    prompt: 'Sheer blush base with ultra-thin white French tips.',
    reply: 'Added crisp micro-French tips over sheer blush almond.',
  },
  {
    id: SHOWCASE_LOOKS[3].id,
    name: SHOWCASE_LOOKS[3].name,
    imageUrl: SHOWCASE_LOOKS[3].tryOnUrl,
    shape: SHOWCASE_LOOKS[3].shape,
    length: SHOWCASE_LOOKS[3].length,
    finish: SHOWCASE_LOOKS[3].finish,
    prompt: 'Make them dusty rose coffin with tiny cream bows.',
    reply: 'Finished medium coffin nails with dusty rose polish and 3D bows.',
  },
];

function VirtualTryOnShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const copyY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [18, 0, 0, -12]);
  const cardY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [44, 0, 0, -24]);
  const cardScale = useTransform(scrollYProgress, [0, 0.34, 0.7, 1], [0.978, 1, 1, 0.992]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'after' | 'before'>('after');
  const [sweepNonce, setSweepNonce] = useState(0);

  const activeLook = SHOWCASE_LOOKS[selectedIdx];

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
    <motion.section
      ref={sectionRef}
      id="try-on"
      aria-label="Virtual Try-On"
      className="scroll-mt-20 border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-7 sm:gap-10 px-5 sm:px-10 md:grid-cols-12 lg:gap-16 lg:px-16">
        {/* Show Card: Second on mobile (below heading), Left 7 cols on desktop */}
        <motion.div
          style={{ y: cardY, scale: cardScale }}
          className="order-2 md:order-1 relative mx-auto w-full max-w-[540px] md:col-span-7 md:ml-0 md:mr-auto"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -rotate-2 rounded-[26px] border border-stone-200/80 bg-[#F7F5F2]"
          />

          <motion.div
            aria-hidden="true"
            animate={sweepNonce > 0 ? { scale: [1, 1.12, 1], rotate: [0, 4, 0] } : undefined}
            transition={{ duration: 0.35, ease: FINGLORA_EASE }}
            className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20"
          >
            <InkSparkTicks className="size-7 sm:size-9" />
          </motion.div>

          <div className="relative overflow-hidden rounded-3xl border border-stone-200/90 bg-white p-3.5 sm:p-4 shadow-[0_18px_46px_-12px_rgba(24,18,22,0.09)]">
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

            {/* Live Before/After Hand Stage */}
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-stone-200/75 bg-[#F5F1ED]">
              <motion.img
                src={BARE_HAND_URL}
                alt="Bare hand before try-on"
                initial={false}
                animate={{ opacity: viewMode === 'before' ? 1 : 0 }}
                transition={{ duration: 0.4, ease: FINGLORA_EASE }}
                className="absolute inset-0 size-full object-cover select-none"
              />

              {SHOWCASE_LOOKS.map((look, idx) => (
                <motion.img
                  key={look.id}
                  src={look.tryOnUrl}
                  alt={
                    viewMode === 'after' && idx === selectedIdx
                      ? `${look.name} previewed on bare hand`
                      : ''
                  }
                  aria-hidden={viewMode !== 'after' || idx !== selectedIdx}
                  initial={false}
                  animate={{ opacity: viewMode === 'after' && idx === selectedIdx ? 1 : 0 }}
                  transition={{ duration: 0.45, ease: FINGLORA_EASE }}
                  className="absolute inset-0 size-full object-cover select-none"
                />
              ))}

              <AnimatePresence>
                {sweepNonce > 0 && (
                  <motion.div
                    key={`tryon-sweep-${sweepNonce}`}
                    aria-hidden="true"
                    initial={{ y: '-22%', opacity: 0 }}
                    animate={{ y: '120%', opacity: [0, 0.9, 0.9, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.68, ease: FINGLORA_EASE }}
                    className="pointer-events-none absolute inset-x-0 h-16 border-b-2 border-berry/70 bg-gradient-to-b from-transparent via-berry/20 to-transparent"
                  />
                )}
              </AnimatePresence>

              {/* Floating Saved Inspo Reference Polaroid */}
              {viewMode === 'after' && (
                <motion.div
                  key={activeLook.id}
                  initial={{ opacity: 0, scale: 0.94, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: FINGLORA_EASE }}
                  className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-2 rounded-xl border border-stone-200/90 bg-white/95 p-1.5 pr-2.5 shadow-md backdrop-blur-sm"
                >
                  <img
                    src={activeLook.inspoUrl}
                    alt=""
                    className="size-10 rounded-lg object-cover"
                  />
                  <div className="min-w-0">
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-berry">
                      Inspo
                    </p>
                    <p className="truncate text-[11px] font-semibold text-[#181216]">
                      {activeLook.shortName}
                    </p>
                  </div>
                </motion.div>
              )}

              <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-lg border border-stone-200/80 bg-white/95 px-2.5 py-1 text-[10px] font-medium text-stone-700 shadow-sm backdrop-blur-sm">
                {viewMode === 'before'
                  ? 'Bare hand'
                  : `${activeLook.shape} · ${activeLook.finish}`}
              </span>
            </div>

            {/* Interactive Inspo Look Selector Pills */}
            <div
              role="group"
              aria-label="Choose an inspiration set to preview"
              className="mt-3 grid grid-cols-4 gap-2"
            >
              {SHOWCASE_LOOKS.map((look, idx) => {
                const selected = viewMode === 'after' && selectedIdx === idx;
                return (
                  <button
                    key={look.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectLook(idx)}
                    className={`group flex flex-col items-center gap-1 rounded-xl border p-1 transition-all cursor-pointer ${
                      selected
                        ? 'border-berry bg-[#FDF2F6] ring-1 ring-berry/25'
                        : 'border-stone-200/80 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-stone-100">
                      <img
                        src={look.inspoUrl}
                        alt={look.name}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </div>
                    <span
                      className={`w-full truncate px-0.5 text-center text-[10px] font-semibold ${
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
        </motion.div>

        {/* Copy: First on mobile (Headline only), Right 5 cols on desktop (with eyebrow, description & CTA) */}
        <motion.div
          style={{ y: copyY }}
          className="order-1 md:order-2 space-y-6 text-center md:col-span-5 md:text-left"
        >
          <div className="space-y-3">
            <SectionEyebrow icon={Hand} label="Virtual Try-On" />
            <div className="flex flex-col items-center md:items-start">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[36px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                See any inspo look on your own hand.
              </h2>
              <LacquerUnderline className="mt-1.5 w-36 sm:w-44" />
            </div>
            <p className="hidden md:block text-sm sm:text-base leading-relaxed text-stone-600">
              Pick any saved nail inspiration photo and preview the exact shade, length, and finish on real hands in seconds—before committing at the salon.
            </p>
          </div>

          <div className="hidden md:block">
            <Link
              href="/free-tryon"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              Try It on Your Hand
              <ArrowRight className="size-4" strokeWidth={1.75} />
            </Link>
          </div>
        </motion.div>
      </div>
    </motion.section>
  );
}

function AiStudioShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const copyY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [20, 0, 0, -14]);
  const studioY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [46, 0, 0, -26]);
  const studioScale = useTransform(scrollYProgress, [0, 0.34, 0.7, 1], [0.975, 1, 1, 0.99]);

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
      specLabel: `${AI_STUDIO_TURNS[0].shape} · ${AI_STUDIO_TURNS[0].finish}`,
    },
  ]);

  const activeTurn = AI_STUDIO_TURNS[activeIdx];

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

      // Phase 1: Self-typing natural language edit prompt in composer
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

      // Phase 2: Submit prompt + trigger smooth scan reveal across nails
      wait(typingDuration, () => {
        setDraftText('');
        setPhase('applying');
        setScanNonce((n) => n + 1);
        setMessages((prev) => [
          ...prev.slice(-3),
          { id: `auto-u-${nonce}`, role: 'user', text: nextTurn.prompt },
        ]);

        // Swap hand manicure smoothly under active light sweep
        wait(340, () => {
          currentIdx = nextIdx;
          setActiveIdx(nextIdx);
        });

        // Phase 3: Studio confirmation bubble glides in, then rest calmly
        wait(880, () => {
          setPhase('hold');
          setMessages((prev) => [
            ...prev.slice(-3),
            {
              id: `auto-s-${nonce}`,
              role: 'studio',
              text: nextTurn.reply,
              thumbUrl: nextTurn.imageUrl,
              specLabel: `${nextTurn.shape} · ${nextTurn.finish}`,
            },
          ]);

          wait(2500, runCycle);
        });
      });
    };

    wait(1350, runCycle);

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      intervals.forEach(clearInterval);
    };
  }, []);

  return (
    <motion.section
      ref={sectionRef}
      id="ai-studio"
      aria-label="AI Studio"
      className="scroll-mt-20 border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-7 sm:gap-10 px-5 sm:px-10 lg:grid-cols-12 lg:gap-14 lg:px-16">
        {/* Left 4 cols: Mobile shows Headline only; Desktop includes eyebrow, description & CTA */}
        <motion.div style={{ y: copyY }} className="space-y-6 text-center md:text-left lg:col-span-4">
          <div className="space-y-3">
            <SectionEyebrow icon={Paintbrush} label="AI Studio" />
            <div className="flex flex-col items-center md:items-start">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[34px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                Tweak every detail until it&apos;s your exact vibe.
              </h2>
              <LacquerUnderline className="mt-1.5 w-36 sm:w-40" />
            </div>
            <p className="hidden md:block text-sm sm:text-base leading-relaxed text-stone-600">
              Love the inspo photo, but want shorter almond tips, a sheerer base, or chrome glaze? Type what you want in plain words and watch your hand update in seconds.
            </p>
          </div>

          <div className="hidden md:block">
            <Link
              href="/ai-create"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              Customize a Look in AI Studio
              <ArrowRight className="size-4" strokeWidth={1.75} />
            </Link>
          </div>
        </motion.div>

        {/* Right 8 cols: Autonomous Live Two-Pane Studio Show Card */}
        <motion.div style={{ y: studioY, scale: studioScale }} className="relative lg:col-span-8">
          <motion.div
            aria-hidden="true"
            animate={phase === 'applying' ? { scale: 1.12, rotate: 4 } : { scale: 1, rotate: 0 }}
            transition={{ duration: 0.28, ease: FINGLORA_EASE }}
            className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20"
          >
            <InkSparkTicks className="size-7 sm:size-9" />
          </motion.div>

          <div className="overflow-hidden rounded-3xl border border-stone-200/90 bg-white shadow-[0_18px_46px_-12px_rgba(24,18,22,0.09)]">
            <div className="flex items-center justify-between gap-3 border-b border-stone-200/75 bg-[#FAF9F7] px-4 py-2.5 sm:py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <BrandLogoIcon size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-stone-900">
                    Finglora AI Studio
                  </p>
                  <p className="hidden truncate text-[11px] text-stone-500 md:block">
                    {phase === 'applying'
                      ? 'Refining manicure on hand…'
                      : `${activeTurn.name} · ${activeTurn.shape} · ${activeTurn.finish}`}
                  </p>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stone-200/80 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-600">
                <motion.span
                  aria-hidden="true"
                  animate={phase === 'applying' ? { scale: [1, 1.4, 1] } : { scale: 1 }}
                  transition={{ duration: 0.7, repeat: phase === 'applying' ? Infinity : 0 }}
                  className="size-1.5 rounded-full bg-berry"
                />
                <span>{phase === 'applying' ? 'Updating' : 'Live preview'}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="border-b border-stone-200/75 p-3 sm:p-3.5 md:col-span-7 md:border-b-0 md:border-r">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-stone-200/75 bg-[#F5F1ED]">
                  {AI_STUDIO_TURNS.map((turn, idx) => (
                    <motion.img
                      key={turn.id}
                      src={turn.imageUrl}
                      alt={
                        idx === activeIdx
                          ? `${turn.name} previewed live in AI Studio`
                          : ''
                      }
                      aria-hidden={idx !== activeIdx}
                      initial={false}
                      animate={{ opacity: idx === activeIdx ? 1 : 0 }}
                      transition={{ duration: 0.65, ease: FINGLORA_EASE }}
                      className="absolute inset-0 size-full object-cover select-none"
                    />
                  ))}

                  <AnimatePresence>
                    {phase === 'applying' && (
                      <motion.div
                        key={`scan-${scanNonce}`}
                        aria-hidden="true"
                        initial={{ y: '-22%', opacity: 0 }}
                        animate={{ y: '120%', opacity: [0, 1, 1, 0] }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.78, ease: FINGLORA_EASE }}
                        className="pointer-events-none absolute inset-x-0 h-20 border-b-2 border-berry/75 bg-gradient-to-b from-transparent via-berry/25 to-transparent"
                      />
                    )}
                  </AnimatePresence>

                  <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
                    <span className="rounded-lg border border-stone-200/80 bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-stone-900 shadow-sm backdrop-blur-sm transition-colors duration-200">
                      {phase === 'applying' ? 'Blending finish…' : activeTurn.name}
                    </span>
                    <span className="rounded-lg border border-stone-200/80 bg-white/95 px-2 py-1 text-[10px] font-medium text-stone-600 shadow-sm backdrop-blur-sm">
                      {activeTurn.shape} · {activeTurn.length}
                    </span>
                  </div>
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
                    <AnimatePresence mode="popLayout" initial={false}>
                      {messages.map((msg) =>
                        msg.role === 'user' ? (
                          <motion.div
                            layout
                            key={msg.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.34, ease: FINGLORA_EASE }}
                            className="ml-6 rounded-2xl rounded-br-sm bg-[#181216] px-3 py-2 text-xs leading-relaxed text-white"
                          >
                            {msg.text}
                          </motion.div>
                        ) : (
                          <motion.div
                            layout
                            key={msg.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -8 }}
                            transition={{ duration: 0.36, ease: FINGLORA_EASE }}
                            className="mr-4 space-y-2 rounded-2xl rounded-bl-sm border border-stone-200/80 bg-white p-2.5 text-xs leading-relaxed text-stone-800 shadow-sm"
                          >
                            <p>{msg.text}</p>
                            {msg.thumbUrl && (
                              <div className="flex items-center gap-2 rounded-xl border border-stone-200/75 bg-[#FAF9F6] p-1.5">
                                <img
                                  src={msg.thumbUrl}
                                  alt=""
                                  className="size-8 shrink-0 rounded-lg object-cover"
                                />
                                <span className="truncate text-[10px] font-semibold text-[#B51652]">
                                  {msg.specLabel}
                                </span>
                              </div>
                            )}
                          </motion.div>
                        )
                      )}

                      {phase === 'applying' && (
                        <motion.div
                          layout
                          key="auto-typing-bubble"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.24, ease: FINGLORA_EASE }}
                          className="mr-8 inline-flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-stone-200/80 bg-white px-3 py-2 text-xs text-stone-500 shadow-sm"
                        >
                          <motion.span
                            aria-hidden="true"
                            animate={{ opacity: [0.35, 1, 0.35] }}
                            transition={{ duration: 0.85, repeat: Infinity }}
                            className="size-1.5 rounded-full bg-berry"
                          />
                          <span>Applying to nails…</span>
                        </motion.div>
                      )}
                    </AnimatePresence>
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
                      <motion.span
                        animate={{ opacity: [1, 0, 1] }}
                        transition={{ duration: 0.65, repeat: Infinity }}
                        className="ml-0.5 inline-block h-3.5 w-0.5 shrink-0 bg-berry"
                      />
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
        </motion.div>
      </div>
    </motion.section>
  );
}

function AskFriendsShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const headerY = useTransform(scrollYProgress, [0, 0.35, 0.68, 1], [18, 0, 0, -10]);
  const leftCardY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [34, 0, 0, -20]);
  const rightCardY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [44, 0, 0, -26]);

  const [userVote, setUserVote] = useState<'A' | 'B' | null>(null);

  const lookA = SHOWCASE_LOOKS[0];
  const lookB = SHOWCASE_LOOKS[3];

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

  return (
    <motion.section
      ref={sectionRef}
      id="friends"
      aria-label="Ask Friends"
      className="scroll-mt-20 border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto max-w-[1440px] space-y-7 md:space-y-10 px-5 sm:px-10 lg:px-16">
        <motion.div style={{ y: headerY }} className="mx-auto max-w-2xl space-y-2 text-center">
          <div className="flex justify-center">
            <SectionEyebrow icon={Columns2} label="Ask Friends" />
          </div>
          <div className="flex flex-col items-center">
            <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[38px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
              Torn between two sets? Ask your group chat.
            </h2>
            <LacquerUnderline className="mt-1.5 w-40 sm:w-48" />
          </div>
          <p className="hidden md:block mx-auto max-w-xl pt-2 text-sm sm:text-base leading-relaxed text-stone-600">
            Send a 1-tap A/B link to friends or post a Compare Card to your Story. Friends vote anonymously without signing up—only you see the live tally.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-12 md:gap-10 lg:gap-14">
          {/* Show Card: Left 6 cols on desktop, centered full-width on mobile */}
          <motion.div
            style={{ y: leftCardY }}
            className="mx-auto w-full max-w-[500px] md:col-span-6"
          >
            <div className="relative">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -rotate-2 rounded-[26px] border border-stone-200/80 bg-[#F7F5F2]"
              />

              <motion.div
                aria-hidden="true"
                animate={userVote ? { scale: 1.12, rotate: 4 } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.25, ease: FINGLORA_EASE }}
                className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20"
              >
                <InkSparkTicks className="size-7 sm:size-8" />
              </motion.div>

              <div className="relative rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-5 shadow-[0_18px_46px_-12px_rgba(24,18,22,0.09)]">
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
                      <motion.button
                        key={key}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.98 }}
                        aria-pressed={picked}
                        onClick={() => setUserVote(key)}
                        className={`group relative rounded-xl border bg-white p-1.5 pb-2.5 text-left transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer ${
                          picked
                            ? 'border-berry ring-2 ring-berry/25 shadow-md rotate-0'
                            : `border-stone-200/90 shadow-sm hover:border-stone-300 ${tiltClass}`
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-stone-100">
                          <img
                            src={look.tryOnUrl}
                            alt={`Set ${key}: ${look.name}`}
                            loading="lazy"
                            className="size-full object-cover"
                          />
                          <span
                            className={`absolute left-2 top-2 grid size-5 place-items-center rounded-full text-[10px] font-semibold shadow-sm ${
                              picked
                                ? 'bg-berry text-white'
                                : 'bg-white/95 text-[#181216] backdrop-blur-sm'
                            }`}
                          >
                            {picked ? <Check className="size-3" strokeWidth={2.5} /> : key}
                          </span>
                        </div>

                        <p className="truncate px-1 pt-2 font-sans text-xs font-semibold text-[#181216]">
                          {look.shortName}
                        </p>
                      </motion.button>
                    );
                  })}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-[44%] z-10 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-stone-200/90 bg-white font-sans text-[11px] font-semibold text-stone-600 shadow-sm"
                  >
                    vs
                  </div>
                </div>

                {/* Desktop simple footer inside card; mobile keeps live tally right inside card */}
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
                    <motion.div
                      className="h-full bg-berry"
                      initial={false}
                      animate={{ width: `${pctA}%` }}
                      transition={{ duration: 0.35, ease: FINGLORA_EASE }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Desktop Only Right 6 cols: Private Dashboard Tally + CTA */}
          <motion.div
            style={{ y: rightCardY }}
            className="hidden md:block mx-auto w-full max-w-md space-y-5 md:col-span-6 lg:mx-0"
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
                    <motion.div
                      className={`h-full rounded-full ${row.isLeader ? 'bg-berry' : 'bg-stone-400'}`}
                      initial={false}
                      animate={{ width: `${row.pct}%` }}
                      transition={{ duration: 0.42, ease: FINGLORA_EASE }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-4">
              <Link
                href="/ask-friends"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                Create a Free Poll Link
                <ArrowRight className="size-4" strokeWidth={1.75} />
              </Link>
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
          </motion.div>
        </div>
      </div>
    </motion.section>
  );
}

function NailTechBriefShowcase() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const briefY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [44, 0, 0, -24]);
  const briefScale = useTransform(scrollYProgress, [0, 0.34, 0.7, 1], [0.978, 1, 1, 0.992]);
  const copyY = useTransform(scrollYProgress, [0, 0.36, 0.68, 1], [18, 0, 0, -12]);

  const briefPresets = [SHOWCASE_LOOKS[0], SHOWCASE_LOOKS[1], SHOWCASE_LOOKS[2]];
  const [presetIdx, setPresetIdx] = useState(1);
  const [copiedBrief, setCopiedBrief] = useState(false);

  const brief = briefPresets[presetIdx];

  const handleCopyBrief = async () => {
    const text = `${brief.name}\nShape: ${brief.shape}\nLength: ${brief.length}\nFinish: ${brief.finish}\nNote: ${brief.techNote}`;
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 1800);
  };

  return (
    <motion.section
      ref={sectionRef}
      id="tech"
      aria-label="For your nail tech"
      className="scroll-mt-20 border-t border-stone-200/80 bg-white py-10 sm:py-16"
    >
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-7 md:gap-10 px-5 sm:px-10 md:grid-cols-12 lg:gap-16 lg:px-16">
        {/* Salon Brief Card: Second on mobile (below heading), Left 6 cols on desktop */}
        <motion.div
          style={{ y: briefY, scale: briefScale }}
          className="order-2 md:order-1 mx-auto w-full max-w-[460px] md:col-span-6"
        >
          <div className="relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -rotate-2 rounded-[26px] border border-stone-200/80 bg-[#F7F5F2]"
            />

            <motion.div
              aria-hidden="true"
              animate={copiedBrief ? { scale: 1.12, rotate: 4 } : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.25, ease: FINGLORA_EASE }}
              className="pointer-events-none absolute -right-2 -top-4 sm:-right-3 sm:-top-5 z-20"
            >
              <InkSparkTicks className="size-7 sm:size-8" />
            </motion.div>

            <div className="relative space-y-3 sm:space-y-3.5 rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-5 shadow-[0_18px_46px_-12px_rgba(24,18,22,0.09)]">
              <div className="flex items-center justify-between gap-3">
                <BrandLogo size="sm" />
                <span className="font-sans text-xs font-semibold text-[#B51652]">
                  Salon brief
                </span>
              </div>

              <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-stone-200/80 bg-[#F5F1ED]">
                {briefPresets.map((item, idx) => (
                  <motion.img
                    key={item.id}
                    src={item.tryOnUrl}
                    alt={idx === presetIdx ? `${item.name} reference preview for nail technician` : ''}
                    aria-hidden={idx !== presetIdx}
                    initial={false}
                    animate={{ opacity: idx === presetIdx ? 1 : 0 }}
                    transition={{ duration: 0.35, ease: FINGLORA_EASE }}
                    className="absolute inset-0 size-full object-cover"
                  />
                ))}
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

              <div className="grid grid-cols-3 divide-x divide-stone-200/80 border-y border-stone-200/80 py-2 sm:py-2.5 text-center">
                {[
                  ['Shape', brief.shape],
                  ['Length', brief.length],
                  ['Finish', brief.finish],
                ].map(([label, value]) => (
                  <div key={label} className="px-2">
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
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => void handleCopyBrief()}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-[11px] font-semibold text-stone-800 transition-colors hover:border-stone-300 hover:text-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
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
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Heading First on Mobile (headline only); Right 6 cols on Desktop with description, presets & CTA */}
        <motion.div
          style={{ y: copyY }}
          className="order-1 md:order-2 space-y-6 text-center md:col-span-6 md:text-left"
        >
          <div className="space-y-3">
            <SectionEyebrow label="Show to Nail Tech" />
            <div className="flex flex-col items-center md:items-start">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[38px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                <span className="md:hidden">Walk into the salon with zero guesswork.</span>
                <span className="hidden md:inline">Walk into the salon with zero miscommunication.</span>
              </h2>
              <LacquerUnderline className="mt-1.5 w-40 sm:w-44" />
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
            <Link
              href="/passport"
              className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-stone-900 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-berry hover:decoration-berry focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              Create your shareable Design Passport
              <ArrowRight className="size-4" strokeWidth={1.75} />
            </Link>
          </div>
        </motion.div>
      </div>
    </motion.section>
  );
}

function ClosingBrandCta({
  onSignInClick,
  onSignUpClick,
}: {
  onSignInClick?: () => void;
  onSignUpClick?: () => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end end'],
  });
  const cardY = useTransform(scrollYProgress, [0, 0.75, 1], [18, 0, 0]);

  return (
    <motion.section
      ref={sectionRef}
      aria-label="Start free preview"
      className="hidden md:block border-t border-stone-200/80 bg-white py-10 sm:py-14"
    >
      <div className="mx-auto max-w-[1440px] px-5 sm:px-10 lg:px-16">
        <motion.div style={{ y: cardY }} className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -rotate-[0.5deg] rounded-[26px] border border-stone-200/80 bg-[#F7F5F2]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-2.5 -top-5 z-30"
          >
            <InkSparkTicks className="size-8" />
          </div>

          <div className="relative grid grid-cols-1 divide-y divide-stone-200/80 overflow-hidden rounded-[22px] border border-stone-200/90 bg-white shadow-[0_14px_38px_-14px_rgba(24,18,22,0.07)] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left 7 cols: Editorial Closing Pitch */}
            <div className="flex flex-col justify-center space-y-4 p-7 sm:p-10 lg:col-span-7 lg:px-12 lg:py-11">
              <div className="inline-flex items-center gap-2">
                <BrandLogoIcon size="sm" className="w-4 h-4 sm:w-4 sm:h-4" />
                <span className="text-xs font-semibold text-[#B51652]">
                  Studio try-on
                </span>
              </div>

              <div>
                <h2 className="font-display font-semibold text-2xl sm:text-3xl lg:text-[34px] leading-[1.12] tracking-[-0.025em] text-[#181216]">
                  Test your next set before you sit in the chair.
                </h2>
                <LacquerUnderline className="mt-2 w-40" />
              </div>

              <p className="max-w-lg text-sm leading-relaxed text-stone-600">
                Start with 1 instant guest preview—then unlock 10 free try-on credits and save your hand profile when you create a free account.
              </p>
            </div>

            {/* Right 5 cols: Minimal Action Column */}
            <div className="flex flex-col justify-center gap-5 p-7 sm:p-10 lg:col-span-5 lg:px-12 lg:py-11">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/free-tryon"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-berry px-6 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  Try On My Hand Free
                  <ArrowRight className="size-4" strokeWidth={1.75} />
                </Link>
                {(onSignUpClick || onSignInClick) && (
                  <button
                    type="button"
                    onClick={onSignUpClick || onSignInClick}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-stone-200 bg-white px-5 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-300 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                  >
                    Claim 10 Free Credits
                  </button>
                )}
              </div>

              <div className="border-t border-stone-200/80 pt-3.5 text-xs text-stone-500">
                <span>No card required · Works with any Pinterest or Instagram screenshot</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.section>
  );
}

export function LandingProductSections({
  onSignInClick,
  onSignUpClick,
}: {
  onSignInClick?: () => void;
  onSignUpClick?: () => void;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="bg-white text-[#181216]">
        <VirtualTryOnShowcase />
        <AiStudioShowcase />
        <AskFriendsShowcase />
        <NailTechBriefShowcase />
        <ClosingBrandCta onSignInClick={onSignInClick} onSignUpClick={onSignUpClick} />
      </div>
    </MotionConfig>
  );
}
