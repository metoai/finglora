'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Share2, Check, Loader2, Link2, ExternalLink } from 'lucide-react';

export interface CompareLookItem {
  id: string;
  imageUrl: string;
  title: string;
}

interface ComparePollModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CompareLookItem[];
  initialA?: CompareLookItem | null;
  initialB?: CompareLookItem | null;
}

type CardFormat = 'chat' | 'story';
type CardThemeId = 'studio' | 'studio_noir' | 'studio_pearl' | 'blush' | 'alabaster' | 'matcha';

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface StudioTemplateConfig {
  chatSrc: string;
  storySrc: string;
  chatLeft: BoxRect;
  chatRight: BoxRect;
  storyLeft: BoxRect;
  storyRight: BoxRect;
}

const STUDIO_TEMPLATES: Record<'studio' | 'studio_noir' | 'studio_pearl', StudioTemplateConfig> = {
  studio: {
    chatSrc: '/assets/compare_chat_template.png',
    storySrc: '/assets/compare_story_template.png',
    chatLeft: { x: 61, y: 390, w: 364, h: 528 },
    chatRight: { x: 471, y: 390, w: 364, h: 528 },
    storyLeft: { x: 68, y: 486, w: 287, h: 557 },
    storyRight: { x: 413, y: 487, w: 286, h: 555 },
  },
  studio_noir: {
    chatSrc: '/assets/studio_noir_chat_template.png',
    storySrc: '/assets/studio_noir_story_template.png',
    chatLeft: { x: 86, y: 386, w: 333, h: 507 },
    chatRight: { x: 476, y: 386, w: 333, h: 507 },
    storyLeft: { x: 90, y: 487, w: 262, h: 542 },
    storyRight: { x: 415, y: 487, w: 262, h: 542 },
  },
  studio_pearl: {
    chatSrc: '/assets/studio_pearl_chat_template.png',
    storySrc: '/assets/studio_pearl_story_template.png',
    chatLeft: { x: 62, y: 435, w: 364, h: 489 },
    chatRight: { x: 470, y: 435, w: 364, h: 489 },
    storyLeft: { x: 77, y: 445, w: 288, h: 557 },
    storyRight: { x: 402, y: 445, w: 288, h: 557 },
  },
};

interface CardTheme {
  id: CardThemeId;
  label: string;
  swatch: string;
  bgStart: string;
  bgEnd: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  cardBg: string;
  border: string;
}

const CARD_THEMES: CardTheme[] = [
  {
    id: 'studio',
    label: 'Rose Studio',
    swatch: 'linear-gradient(135deg, #FCFAF8 0%, #FDE8EF 100%)',
    bgStart: '#FCFAF8',
    bgEnd: '#FDE8EF',
    textPrimary: '#1F1A1C',
    textMuted: '#7B7075',
    accent: '#E0246A',
    cardBg: '#FFFFFF',
    border: 'rgba(224, 36, 106, 0.22)',
  },
  {
    id: 'studio_noir',
    label: 'Noir Studio',
    swatch: 'linear-gradient(135deg, #1E181A 0%, #34262B 100%)',
    bgStart: '#1C1618',
    bgEnd: '#2E2226',
    textPrimary: '#FAF7F5',
    textMuted: '#C7B8BE',
    accent: '#E0246A',
    cardBg: '#271F22',
    border: 'rgba(255, 255, 255, 0.14)',
  },
  {
    id: 'studio_pearl',
    label: 'Pearl Studio',
    swatch: 'linear-gradient(135deg, #F6F4EF 0%, #E8ECE5 100%)',
    bgStart: '#F6F4EF',
    bgEnd: '#E8ECE5',
    textPrimary: '#1F1A1C',
    textMuted: '#7B7075',
    accent: '#E0246A',
    cardBg: '#FFFFFF',
    border: 'rgba(31, 26, 28, 0.12)',
  },
  {
    id: 'blush',
    label: 'Blush',
    swatch: 'linear-gradient(135deg, #FFF0F5 0%, #F8C8DC 100%)',
    bgStart: '#FFF2F6',
    bgEnd: '#F8CFE0',
    textPrimary: '#2A141D',
    textMuted: '#8B5E71',
    accent: '#E0246A',
    cardBg: '#FFFFFF',
    border: 'rgba(224, 36, 106, 0.28)',
  },
  {
    id: 'alabaster',
    label: 'Minimal',
    swatch: '#FCFAF8',
    bgStart: '#FCFAF8',
    bgEnd: '#F3EEE8',
    textPrimary: '#1F1A1C',
    textMuted: '#7B7075',
    accent: '#1F1A1C',
    cardBg: '#FFFFFF',
    border: 'rgba(31, 26, 28, 0.12)',
  },
  {
    id: 'matcha',
    label: 'Sage',
    swatch: 'linear-gradient(135deg, #F4F7F2 0%, #DFE8DC 100%)',
    bgStart: '#F5F8F3',
    bgEnd: '#E2EBE0',
    textPrimary: '#1C241E',
    textMuted: '#66756A',
    accent: '#3B6E4C',
    cardBg: '#FFFFFF',
    border: 'rgba(59, 110, 76, 0.22)',
  },
];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgRatio > boxRatio) {
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
  } else {
    drawH = w / imgRatio;
    offsetY = y - (drawH - h) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

export default function ComparePollModal({
  isOpen,
  onClose,
  items,
  initialA = null,
  initialB = null,
}: ComparePollModalProps) {
  const [lookA, setLookA] = useState<CompareLookItem | null>(initialA || items[0] || null);
  const [lookB, setLookB] = useState<CompareLookItem | null>(initialB || items[1] || null);
  const [pickingSlot, setPickingSlot] = useState<'A' | 'B'>('B');
  const [format, setFormat] = useState<CardFormat>('chat');
  const [themeId, setThemeId] = useState<CardThemeId>('studio');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);
  const [pollUrl, setPollUrl] = useState<string | null>(null);
  const [isCreatingPoll, setIsCreatingPoll] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setPollUrl(null);
    setLinkCopied(false);
  }, [lookA?.id, lookB?.id]);

  useEffect(() => {
    if (!isOpen) return;
    setLookA(initialA || items[0] || null);
    setLookB(initialB || items[1] || null);
  }, [isOpen, initialA, initialB, items]);

  useEffect(() => {
    if (!isOpen || !lookA || !lookB) return;

    let cancelled = false;
    const renderCard = async () => {
      setIsRendering(true);
      try {
        const isStory = format === 'story';
        const activeTheme = CARD_THEMES.find((t) => t.id === themeId) || CARD_THEMES[0];
        const wordmarkSrc =
          themeId === 'studio_noir'
            ? '/assets/finglora-calligraphic-wordmark-light.png'
            : '/assets/finglora-calligraphic-wordmark.png';
        const wordmark = loadImage(wordmarkSrc).catch(() => null);

        if (themeId === 'studio' || themeId === 'studio_noir' || themeId === 'studio_pearl') {
          const tpl = STUDIO_TEMPLATES[themeId];
          const templateSrc = isStory ? tpl.storySrc : tpl.chatSrc;

          const [imgA, imgB, templateImg, logoImg] = await Promise.all([
            loadImage(lookA.imageUrl),
            loadImage(lookB.imageUrl),
            loadImage(templateSrc),
            wordmark,
          ]);
          if (cancelled) return;

          const width = templateImg.naturalWidth || (isStory ? 768 : 896);
          const height = templateImg.naturalHeight || (isStory ? 1376 : 1200);
          const canvas = canvasRef.current || document.createElement('canvas');
          canvasRef.current = canvas;
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);

          const bleed = 4;
          const rawLeft = isStory ? tpl.storyLeft : tpl.chatLeft;
          const rawRight = isStory ? tpl.storyRight : tpl.chatRight;

          drawRoundedImage(
            ctx,
            imgA,
            rawLeft.x - bleed,
            rawLeft.y - bleed,
            rawLeft.w + bleed * 2,
            rawLeft.h + bleed * 2,
            28
          );
          drawRoundedImage(
            ctx,
            imgB,
            rawRight.x - bleed,
            rawRight.y - bleed,
            rawRight.w + bleed * 2,
            rawRight.h + bleed * 2,
            28
          );
          ctx.drawImage(templateImg, 0, 0, width, height);
          if (logoImg) {
            const logoHeight = width * (isStory ? 0.135 : 0.125);
            const logoWidth = (logoHeight * logoImg.naturalWidth) / logoImg.naturalHeight;
            const logoY = isStory ? height * 0.055 : height * 0.048;
            ctx.drawImage(logoImg, (width - logoWidth) / 2, logoY, logoWidth, logoHeight);
          }
        } else {
          const [imgA, imgB, logoImg] = await Promise.all([
            loadImage(lookA.imageUrl),
            loadImage(lookB.imageUrl),
            wordmark,
          ]);
          if (cancelled) return;

          const width = isStory ? 900 : 960;
          const height = isStory ? 1600 : 1200;
          const canvas = canvasRef.current || document.createElement('canvas');
          canvasRef.current = canvas;
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          // Clean color / gradient background
          const bgGrad = ctx.createLinearGradient(0, 0, width, height);
          bgGrad.addColorStop(0, activeTheme.bgStart);
          bgGrad.addColorStop(1, activeTheme.bgEnd);
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, width, height);

          // Subtle hairline outer frame
          ctx.strokeStyle = activeTheme.border;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(26, 26, width - 52, height - 52, 36);
          ctx.stroke();

          const topY = isStory ? 132 : 68;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (logoImg) {
            ctx.drawImage(logoImg, width / 2 - 84, topY - 28, 168, 56);
          } else {
            ctx.font = '600 28px Georgia, "Times New Roman", serif';
            ctx.fillStyle = activeTheme.textPrimary;
            ctx.fillText('Finglora', width / 2, topY);
          }

          // Editorial Headline
          ctx.fillStyle = activeTheme.textPrimary;
          ctx.textBaseline = 'alphabetic';
          if (isStory) {
            ctx.font = '600 72px Georgia, "Times New Roman", serif';
            ctx.fillText('Which set', width / 2, 260);
            ctx.fillText('should I get?', width / 2, 342);
          } else {
            ctx.font = '600 60px Georgia, "Times New Roman", serif';
            ctx.fillText('Which set should I get?', width / 2, 182);
          }

          // Two framed hand windows (vertically centered in Story)
          const padX = 52;
          const gap = 24;
          const cardW = (width - padX * 2 - gap) / 2;
          const cardsY = isStory ? 414 : 234;
          const bottomSpace = isStory ? 350 : 206;
          const maxH = height - cardsY - bottomSpace;
          const cardH = isStory ? Math.min(maxH, Math.round(cardW * 1.65)) : maxH;

          const drawCardFrame = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
            ctx.save();
            ctx.shadowColor = 'rgba(31,26,28,0.08)';
            ctx.shadowBlur = 24;
            ctx.shadowOffsetY = 10;
            ctx.fillStyle = activeTheme.cardBg;
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, 30);
            ctx.fill();
            ctx.restore();

            ctx.strokeStyle = activeTheme.border;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, 30);
            ctx.stroke();

            const inset = 10;
            drawRoundedImage(ctx, img, x + inset, y + inset, w - inset * 2, h - inset * 2, 22);
          };

          drawCardFrame(imgA, padX, cardsY, cardW, cardH);
          drawCardFrame(imgB, padX + cardW + gap, cardsY, cardW, cardH);

          // Sleek A / B badges
          const drawBadge = (letter: string, x: number, y: number, isAccent: boolean) => {
            ctx.fillStyle = isAccent ? activeTheme.accent : '#1F1A1C';
            ctx.beginPath();
            ctx.roundRect(x, y, 64, 48, 16);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '700 24px system-ui, -apple-system, sans-serif';
            ctx.fillText(letter, x + 32, y + 25);
          };

          drawBadge('A', padX + 20, cardsY + 20, false);
          drawBadge('B', padX + cardW + gap + 20, cardsY + 20, true);

          // Center VS circle
          const vsX = width / 2;
          const vsY = cardsY + cardH / 2;
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.12)';
          ctx.shadowBlur = 14;
          ctx.fillStyle = activeTheme.cardBg;
          ctx.beginPath();
          ctx.arc(vsX, vsY, 38, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = activeTheme.border;
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = activeTheme.textPrimary;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = '600 24px Georgia, "Times New Roman", serif';
          ctx.fillText('VS', vsX, vsY + 1);

          // Clean 'Reply A or B' pill (centered cleanly below cards)
          const pillW = 280;
          const pillH = 58;
          const pillY = isStory ? cardsY + cardH + 78 : height - 146;
          ctx.fillStyle = activeTheme.cardBg;
          ctx.beginPath();
          ctx.roundRect(width / 2 - pillW / 2, pillY, pillW, pillH, 29);
          ctx.fill();
          ctx.strokeStyle = activeTheme.border;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = activeTheme.textPrimary;
          ctx.font = '600 26px system-ui, -apple-system, sans-serif';
          ctx.fillText('Reply A or B', width / 2, pillY + pillH / 2 + 1);

          // Footer domain
          ctx.fillStyle = activeTheme.textMuted;
          ctx.font = '500 24px system-ui, -apple-system, sans-serif';
          ctx.fillText('finglora.com', width / 2, isStory ? pillY + 124 : height - 56);
        }

        if (!cancelled) {
          setPreviewDataUrl(canvasRef.current?.toDataURL('image/png') || null);
        }
      } catch (err) {
        console.error('Failed to render compare card:', err);
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    };

    renderCard();
    return () => {
      cancelled = true;
    };
  }, [isOpen, lookA, lookB, format, themeId]);

  if (!isOpen) return null;

  const handleSelectLook = (item: CompareLookItem) => {
    if (pickingSlot === 'A') {
      setLookA(item);
      setPickingSlot('B');
    } else {
      setLookB(item);
      setPickingSlot('A');
    }
  };

  const handleDownload = () => {
    if (!previewDataUrl) return;
    const a = document.createElement('a');
    a.href = previewDataUrl;
    a.download = `finglora-a-vs-b-${format}.png`;
    a.click();
  };

  const handleShare = async () => {
    if (!previewDataUrl) return;
    try {
      const res = await fetch(previewDataUrl);
      const blob = await res.blob();
      const file = new File([blob], `finglora-a-vs-b-${format}.png`, { type: 'image/png' });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Which one should I get?',
          text: 'Help me pick — A or B?',
        });
        setSharedFeedback(true);
        setTimeout(() => setSharedFeedback(false), 2000);
        return;
      }
    } catch {
      // Fallback to download
    }
    handleDownload();
  };

  const handleCopyPollLink = async () => {
    if (!lookA || !lookB || isCreatingPoll) return;
    let url = pollUrl;
    if (!url) {
      setIsCreatingPoll(true);
      try {
        const res = await fetch('/api/polls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageAUrl: lookA.imageUrl,
            imageBUrl: lookB.imageUrl,
            titleA: lookA.title,
            titleB: lookB.title,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          url = `${window.location.origin}${data.path}`;
          setPollUrl(url);
        }
      } finally {
        setIsCreatingPoll(false);
      }
    }

    if (url) {
      await navigator.clipboard.writeText(url).catch(() => {});
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="flex max-h-[92dvh] w-full min-w-0 max-w-3xl flex-col overflow-hidden rounded-3xl border border-stone-200/80 bg-[#FCFAF8] shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between px-5 py-4 border-b border-stone-200/70 bg-white">
          <div>
            <h2 className="text-base sm:text-lg font-serif font-semibold text-[#1F1A1C]">
              Ask Friends: A or B
            </h2>
            <p className="text-xs text-stone-500">
              Download or drop straight into WhatsApp, iMessage, or Instagram Stories.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-800 hover:bg-stone-100 transition cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-5 overflow-y-auto overscroll-contain p-4 sm:p-6 md:grid-cols-12">
          {/* Left: Live Card Preview */}
          <div className="md:col-span-6 flex flex-col items-center gap-3">
            <div className="inline-flex p-1 rounded-xl bg-stone-100 border border-stone-200/70">
              <button
                type="button"
                onClick={() => setFormat('chat')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  format === 'chat' ? 'bg-white text-[#1F1A1C] shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Chat / Feed (4:5)
              </button>
              <button
                type="button"
                onClick={() => setFormat('story')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                  format === 'story' ? 'bg-white text-[#1F1A1C] shadow-2xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                Story (9:16)
              </button>
            </div>

            <div className="w-full max-w-[280px] rounded-2xl overflow-hidden border border-stone-200/80 bg-white shadow-sm">
              {previewDataUrl && !isRendering ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewDataUrl} alt="A vs B comparison card" className="w-full h-auto block" />
              ) : (
                <div className="aspect-[4/5] flex items-center justify-center text-xs text-stone-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#E0246A]" />
                  Rendering card…
                </div>
              )}
            </div>
          </div>

          {/* Right: Card Style + Pick A & B + Actions */}
          <div className="flex min-w-0 flex-col gap-4 md:col-span-6">
            {/* 5 Theme / Background Picker */}
            <div>
              <p className="text-xs font-medium text-stone-500 mb-2">Card Style</p>
              <div className="grid grid-cols-3 gap-2">
                {CARD_THEMES.map((t) => {
                  const selected = themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemeId(t.id)}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border transition cursor-pointer ${
                        selected
                          ? 'border-[#E0246A] bg-white shadow-2xs'
                          : 'border-stone-200/70 bg-white/50 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-5 h-5 shrink-0 rounded-full border border-stone-200/80 shadow-inner"
                        style={{ background: t.swatch }}
                      />
                      <span
                        className={`text-[11px] font-medium truncate ${
                          selected ? 'text-[#E0246A] font-semibold' : 'text-stone-700'
                        }`}
                      >
                        {t.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Thumbnail Picker with clean inline A / B slot switcher */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-stone-500">Pick Looks</p>
                <div className="inline-flex p-0.5 rounded-lg bg-stone-100 border border-stone-200/70">
                  <button
                    type="button"
                    onClick={() => setPickingSlot('A')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      pickingSlot === 'A'
                        ? 'bg-[#1F1A1C] text-white shadow-2xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Set A
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickingSlot('B')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                      pickingSlot === 'B'
                        ? 'bg-[#E0246A] text-white shadow-2xs'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Set B
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                {items.map((item) => {
                  const isA = lookA?.id === item.id;
                  const isB = lookB?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectLook(item)}
                      className={`relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition cursor-pointer ${
                        isA
                          ? 'border-[#1F1A1C]'
                          : isB
                          ? 'border-[#E0246A]'
                          : 'border-transparent hover:border-stone-300'
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                      {(isA || isB) && (
                        <span
                          className={`absolute top-1 left-1 w-5 h-5 rounded-md text-white text-[10px] font-bold flex items-center justify-center shadow-xs ${
                            isB ? 'bg-[#E0246A]' : 'bg-[#1F1A1C]'
                          }`}
                        >
                          {isA && isB ? 'A/B' : isA ? 'A' : 'B'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleShare}
                disabled={!previewDataUrl || isRendering}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-berry px-3 py-2 text-center text-sm font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50"
              >
                {sharedFeedback ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Share2 aria-hidden="true" className="size-4 shrink-0" />}
                {sharedFeedback ? 'Shared!' : 'Share Image'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!previewDataUrl || isRendering}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-center text-sm font-medium text-stone-900 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50"
              >
                <Download aria-hidden="true" className="size-4 shrink-0" />
                Save PNG
              </button>
            </div>
            {/* Live Voting Link & Results */}
            <div className="flex flex-wrap items-center gap-2 border-t border-stone-200/70 pt-2">
              <button
                type="button"
                onClick={handleCopyPollLink}
                disabled={isCreatingPoll || !lookA || !lookB}
                className="inline-flex min-h-11 flex-[1_1_10rem] items-center justify-center gap-1.5 rounded-xl bg-berry-soft px-3 py-2 text-center text-xs font-semibold text-berry-dark hover:bg-pink-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50"
              >
                {linkCopied ? (
                  <>
                    <Check aria-hidden="true" className="size-3.5 shrink-0" />
                    Poll Link Copied!
                  </>
                ) : (
                  <>
                    <Link2 aria-hidden="true" className="size-3.5 shrink-0" />
                    {isCreatingPoll ? 'Creating link…' : pollUrl ? 'Copy Poll Link' : 'Get Live Voting Link'}
                  </>
                )}
              </button>

              {pollUrl && (
                <a
                  href={`${pollUrl}?results=1`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-berry-dark hover:border-pink-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  See Results
                  <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
