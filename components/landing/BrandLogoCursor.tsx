'use client';

import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BrandLogoIcon } from '@/components/common/BrandLogo';
import { ensureGsapPlugins } from '@/components/surfaces/EditorialBox';

type CursorMode = 'default' | 'interactive' | 'stage';

const NATIVE_CURSOR_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [data-native-cursor]';
const INTERACTIVE_CURSOR_SELECTOR =
  'a, button, [role="button"], label[for], [data-cursor="interactive"]';
const STAGE_CURSOR_SELECTOR = '[data-cursor="stage"]';

/**
 * GSAP-powered desktop pointer rendering Finglora's almond "O" emblem.
 * Uses gsap.quickTo for fast off-React tracking and ScrollTrigger velocity tilt,
 * while disabling automatically on touch pointers and native text controls.
 */
export function BrandLogoCursor() {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const emblemRef = useRef<HTMLDivElement | null>(null);

  const lastTouchAtRef = useRef(-Infinity);
  const lastCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const quickXRef = useRef<((v: number) => void) | null>(null);
  const quickYRef = useRef<((v: number) => void) | null>(null);
  const resetTiltTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mounted, setMounted] = useState(false);
  const [isCoarseOnly, setIsCoarseOnly] = useState(false);
  const [isMouseActive, setIsMouseActive] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isSuppressed, setIsSuppressed] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [mode, setMode] = useState<CursorMode>('default');

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia('(pointer: coarse) and (hover: none)');
    const syncCoarseState = () => {
      setIsCoarseOnly(mq.matches);
      if (mq.matches) {
        lastCoordsRef.current = null;
        setIsMouseActive(false);
        setIsVisible(false);
      }
    };
    syncCoarseState();
    mq.addEventListener('change', syncCoarseState);
    return () => {
      mq.removeEventListener('change', syncCoarseState);
    };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const shouldHideNative =
      mounted && !isCoarseOnly && isMouseActive && isVisible && !isSuppressed;
    html.classList.toggle('finglora-cursor-active', shouldHideNative);
    return () => {
      html.classList.remove('finglora-cursor-active');
    };
  }, [mounted, isCoarseOnly, isMouseActive, isVisible, isSuppressed]);

  useEffect(() => {
    if (!mounted || isCoarseOnly) return;

    const inspectTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) {
        setIsSuppressed(false);
        setMode('default');
        return;
      }

      if (target.closest(NATIVE_CURSOR_SELECTOR)) {
        setIsSuppressed(true);
        setMode('default');
        return;
      }

      setIsSuppressed(false);

      if (target.closest(INTERACTIVE_CURSOR_SELECTOR)) {
        setMode('interactive');
        return;
      }

      if (target.closest(STAGE_CURSOR_SELECTOR)) {
        setMode('stage');
        return;
      }

      setMode('default');
    };

    const handleTouchSignal = () => {
      lastTouchAtRef.current = performance.now();
      lastCoordsRef.current = null;
      setIsMouseActive(false);
      setIsVisible(false);
      setIsPressed(false);
    };

    const activateMouseAt = (clientX: number, clientY: number, target: EventTarget | null) => {
      if (performance.now() - lastTouchAtRef.current < 800) return;
      const isFirstActivation = !lastCoordsRef.current;
      lastCoordsRef.current = { x: clientX, y: clientY };

      if (isFirstActivation) {
        setIsMouseActive(true);
      } else if (quickXRef.current && quickYRef.current) {
        quickXRef.current(clientX);
        quickYRef.current(clientY);
      }

      setIsVisible(true);
      inspectTarget(target);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        handleTouchSignal();
        return;
      }
      activateMouseAt(e.clientX, e.clientY, e.target);
    };

    const handleMouseMove = (e: MouseEvent) => {
      activateMouseAt(e.clientX, e.clientY, e.target);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        handleTouchSignal();
        return;
      }
      if (performance.now() - lastTouchAtRef.current < 800) return;
      setIsPressed(true);
      activateMouseAt(e.clientX, e.clientY, e.target);
    };

    const handlePointerUp = () => {
      setIsPressed(false);
    };

    const handlePointerLeave = () => {
      setIsVisible(false);
      setIsPressed(false);
    };

    document.documentElement.dataset.cursorReady = 'true';
    window.addEventListener('touchstart', handleTouchSignal, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('blur', handlePointerLeave);
    document.documentElement.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      delete document.documentElement.dataset.cursorReady;
      window.removeEventListener('touchstart', handleTouchSignal);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('blur', handlePointerLeave);
      document.documentElement.removeEventListener('mouseleave', handlePointerLeave);
    };
  }, [mounted, isCoarseOnly]);

  // Attach GSAP quickTo coordinates and ScrollTrigger velocity tilt once mounted.
  useEffect(() => {
    const wrap = wrapRef.current;
    const emblem = emblemRef.current;
    if (!isMouseActive || !wrap || !emblem) return;

    ensureGsapPlugins();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coords = lastCoordsRef.current;

    if (coords) {
      gsap.set(wrap, { x: coords.x, y: coords.y });
    }
    gsap.set(emblem, { rotation: -14 });

    quickXRef.current = gsap.quickTo(wrap, 'x', {
      duration: reduced ? 0 : 0.12,
      ease: 'power3.out',
    });
    quickYRef.current = gsap.quickTo(wrap, 'y', {
      duration: reduced ? 0 : 0.12,
      ease: 'power3.out',
    });

    if (reduced) {
      return () => {
        quickXRef.current = null;
        quickYRef.current = null;
      };
    }

    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate(self) {
        const vel = Math.max(-14, Math.min(14, self.getVelocity() * 0.008));
        gsap.to(emblem, {
          rotation: -14 + vel,
          duration: 0.18,
          ease: 'power2.out',
          overwrite: 'auto',
        });
        if (resetTiltTimerRef.current) clearTimeout(resetTiltTimerRef.current);
        resetTiltTimerRef.current = setTimeout(() => {
          gsap.to(emblem, {
            rotation: -14,
            duration: 0.35,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        }, 120);
      },
    });

    return () => {
      st.kill();
      if (resetTiltTimerRef.current) clearTimeout(resetTiltTimerRef.current);
      quickXRef.current = null;
      quickYRef.current = null;
    };
  }, [isMouseActive]);

  useEffect(() => {
    const lens = lensRef.current;
    if (!lens || !isMouseActive) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scale = isPressed
      ? 0.84
      : mode === 'stage'
        ? 1.24
        : mode === 'interactive'
          ? 1.16
          : 1;

    gsap.to(lens, {
      scale: reduced ? 1 : scale,
      duration: reduced ? 0 : 0.2,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }, [isMouseActive, isPressed, mode]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !isMouseActive) return;

    gsap.to(wrap, {
      opacity: isVisible && !isSuppressed ? 1 : 0,
      duration: 0.12,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }, [isMouseActive, isVisible, isSuppressed]);

  if (!mounted || isCoarseOnly || !isMouseActive) return null;

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      data-brand-cursor="true"
      data-cursor-mode={mode}
      className="pointer-events-none fixed left-0 top-0 z-[9999] opacity-0 will-change-transform"
    >
      <div
        ref={lensRef}
        className={`relative -ml-3.5 -mt-3.5 flex size-7 items-center justify-center rounded-full border bg-white/92 backdrop-blur-[2px] transition-colors duration-150 ${
          mode === 'interactive'
            ? 'border-berry/55 shadow-[0_6px_18px_-2px_rgba(224,36,106,0.3)]'
            : mode === 'stage'
              ? 'border-berry/35 shadow-[0_8px_20px_-4px_rgba(24,18,22,0.22)]'
              : 'border-stone-200/85 shadow-[0_5px_14px_-3px_rgba(24,18,22,0.18)]'
        }`}
      >
        <div ref={emblemRef} className="relative flex items-center justify-center">
          <BrandLogoIcon
            size="sm"
            className="!h-[20px] !w-[20px] sm:!h-[20px] sm:!w-[20px]"
          />
          <span
            className={`pointer-events-none absolute left-1/2 top-[54%] size-[3.5px] -ml-[1.75px] -mt-[1.75px] rounded-full bg-berry transition-all duration-150 ${
              mode === 'interactive' ? 'scale-100 opacity-95' : 'scale-0 opacity-0'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
