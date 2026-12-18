'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  Link2,
  Loader2,
  Share2,
} from 'lucide-react';
import { ExploreDesignSet } from '@/types/nail';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import posthog from 'posthog-js';
import {
  CreatedPollItem,
  mergePollItems,
  readStoredPolls,
  saveStoredPolls,
} from '@/lib/polls/client-history';

export interface CompareLookItem {
  id: string;
  imageUrl: string;
  title: string;
}

interface AskFriendsViewProps {
  initialItems?: CompareLookItem[];
  selectionNonce?: number;
  exploreDesigns?: ExploreDesignSet[];
  userId?: string | null;
  onOpenPollResults?: (pollId: string) => void;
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

const FALLBACK_COMPARE_LOOKS: CompareLookItem[] = [
  { id: 'sample-bordeaux', imageUrl: '/assets/showcase/tryon-bordeaux.webp', title: 'Bordeaux Gold' },
  { id: 'sample-onyx', imageUrl: '/assets/showcase/tryon-onyx.webp', title: 'Onyx French' },
  { id: 'sample-obsidian', imageUrl: '/assets/showcase/tryon-obsidian.webp', title: 'Obsidian Gloss' },
];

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

function mergeCompareLooks(...groups: CompareLookItem[][]): CompareLookItem[] {
  const seen = new Set<string>();
  const merged: CompareLookItem[] = [];

  for (const group of groups) {
    for (const item of group) {
      if (!item?.imageUrl || seen.has(item.imageUrl)) continue;
      seen.add(item.imageUrl);
      merged.push(item);
    }
  }

  return merged;
}

export function AskFriendsView({
  initialItems = [],
  selectionNonce = 0,
  exploreDesigns = [],
  userId = null,
  onOpenPollResults,
}: AskFriendsViewProps) {
  const [historyLooks, setHistoryLooks] = useState<CompareLookItem[]>([]);
  const availableItems = useMemo(
    () => mergeCompareLooks(initialItems, historyLooks, FALLBACK_COMPARE_LOOKS),
    [initialItems, historyLooks]
  );

  const [lookA, setLookA] = useState<CompareLookItem | null>(() => availableItems[0] || null);
  const [lookB, setLookB] = useState<CompareLookItem | null>(() => availableItems[1] || null);
  const [pickingSlot, setPickingSlot] = useState<'A' | 'B'>('B');
  const [format, setFormat] = useState<CardFormat>('chat');
  const [themeId, setThemeId] = useState<CardThemeId>('studio');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);
  const [pollUrl, setPollUrl] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [isCreatingPoll, setIsCreatingPoll] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [resolvedUserId, setResolvedUserId] = useState<string | null>(userId);
  const [createdPolls, setCreatedPolls] = useState<CreatedPollItem[]>([]);
  const [copiedPollId, setCopiedPollId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const userPickedRef = useRef(false);

  // Keep user's saved try-on history and generated poll links loaded on direct entry or reload
  useEffect(() => {
    let active = true;
    const loadData = async () => {
      const initialOwner = userId ?? null;
      setCreatedPolls(readStoredPolls(initialOwner));

      try {
        const supabase = getSupabaseBrowserClient();
        let activeUserId = userId;
        if (!activeUserId) {
          const { data: { user } } = await supabase.auth.getUser();
          activeUserId = user?.id ?? null;
        }
        if (!active) return;
        setResolvedUserId(activeUserId);

        const localStored = readStoredPolls(activeUserId);
        if (localStored.length > 0) {
          setCreatedPolls((prev) => mergePollItems(prev, localStored));
        }

        const [historyRes, pollsRes] = await Promise.all([
          activeUserId
            ? supabase
                .from('try_on_history')
                .select('id, image_url, set_id')
                .eq('user_id', activeUserId)
                .order('created_at', { ascending: false })
                .limit(12)
            : Promise.resolve({ data: null }),
          fetch('/api/polls', { cache: 'no-store' }).catch(() => null),
        ]);

        if (!active) return;

        if (historyRes.data) {
          const mapped: CompareLookItem[] = historyRes.data.map((row) => {
            const matched = row.set_id ? exploreDesigns.find((d) => d.id === row.set_id) : undefined;
            return {
              id: row.id,
              imageUrl: row.image_url,
              title: matched?.title || 'Custom Look',
            };
          });
          setHistoryLooks(mapped);
        }

        if (pollsRes?.ok) {
          const pollJson = await pollsRes.json().catch(() => null) as { polls?: CreatedPollItem[] } | null;
          if (active && Array.isArray(pollJson?.polls)) {
            const serverPolls = pollJson.polls;
            setCreatedPolls((prev) => {
              const merged = mergePollItems(serverPolls, prev, readStoredPolls(activeUserId));
              saveStoredPolls(activeUserId, merged);
              return merged;
            });
          }
        }
      } catch {
        // Fallback looks and local poll list remain available
      }
    };

    void loadData();
    return () => {
      active = false;
    };
  }, [userId, exploreDesigns]);

  // Reset picks when user explicitly redirects from Try-On / History with a fresh selection
  useEffect(() => {
    userPickedRef.current = false;
    const seed = mergeCompareLooks(initialItems, historyLooks, FALLBACK_COMPARE_LOOKS);
    setLookA(seed[0] || null);
    setLookB(seed[1] || null);
    setPickingSlot('B');
    setPollUrl(null);
    setPollError(null);
    setLinkCopied(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionNonce]);

  // Fill lookB with real history once it finishes loading unless user manually picked already
  useEffect(() => {
    if (userPickedRef.current || availableItems.length < 2) return;
    setLookA((prev) => prev || availableItems[0]);
    const currentBIsFallback = !lookB || FALLBACK_COMPARE_LOOKS.some((fb) => fb.imageUrl === lookB.imageUrl);
    if (currentBIsFallback) {
      const candidateB = availableItems.find((item) => item.imageUrl !== (lookA?.imageUrl || availableItems[0]?.imageUrl));
      if (candidateB && candidateB.imageUrl !== lookB?.imageUrl) {
        setLookB(candidateB);
      }
    }
  }, [availableItems, lookA, lookB]);

  useEffect(() => {
    setPollUrl(null);
    setPollError(null);
    setLinkCopied(false);
  }, [lookA?.id, lookA?.imageUrl, lookB?.id, lookB?.imageUrl]);

  useEffect(() => {
    if (!lookA || !lookB) return;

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

          const bgGrad = ctx.createLinearGradient(0, 0, width, height);
          bgGrad.addColorStop(0, activeTheme.bgStart);
          bgGrad.addColorStop(1, activeTheme.bgEnd);
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, width, height);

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

    void renderCard();
    return () => {
      cancelled = true;
    };
  }, [lookA, lookB, format, themeId]);

  const handleSelectLook = (item: CompareLookItem) => {
    userPickedRef.current = true;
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
          text: 'Help me pick: A or B?',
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
    setPollError(null);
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
        const data = await res.json().catch(() => null) as {
          id?: string;
          path?: string;
          titleA?: string;
          titleB?: string;
          votesA?: number;
          votesB?: number;
          createdAt?: string;
          error?: string;
        } | null;
        if (!res.ok || !data?.path) {
          setPollError(data?.error || 'Could not create poll link right now. Please try again.');
          return;
        }
        url = `${window.location.origin}${data.path}`;
        posthog.capture('poll_created', { poll_id: data.id ?? null });
        setPollUrl(url);

        if (data.id) {
          const newEntry: CreatedPollItem = {
            id: data.id,
            path: data.path,
            titleA: data.titleA || lookA.title,
            titleB: data.titleB || lookB.title,
            votesA: typeof data.votesA === 'number' ? data.votesA : 0,
            votesB: typeof data.votesB === 'number' ? data.votesB : 0,
            createdAt: data.createdAt || new Date().toISOString(),
          };
          setCreatedPolls((prev) => {
            const next = mergePollItems([newEntry], prev);
            saveStoredPolls(resolvedUserId, next);
            return next;
          });
        }
      } catch {
        setPollError('Could not create poll link right now. Please try again.');
        return;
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

  const handleCopyListedPoll = async (poll: CreatedPollItem) => {
    const fullUrl = `${window.location.origin}${poll.path}`;
    await navigator.clipboard.writeText(fullUrl).catch(() => {});
    setCopiedPollId(poll.id);
    setTimeout(() => {
      setCopiedPollId((current) => (current === poll.id ? null : current));
    }, 2000);
  };

  const createdPollId = pollUrl ? pollUrl.split('/').pop() || null : null;

  return (
    <div className="w-full select-none animate-in fade-in duration-200">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT COLUMN: LIVE COMPARE CARD VIEWPORT */}
        <div className="min-w-0 lg:col-span-7">
          <div className="flex flex-col items-center gap-3 lg:block lg:bg-white lg:rounded-3xl lg:p-4 lg:border lg:border-stone-200/90 lg:shadow-sm lg:space-y-3">
            {/* Toolbar: centered pill on mobile (previous), compact bar on desktop */}
            <div className="flex items-center justify-center lg:justify-between gap-2 w-full">
              <div className="inline-flex p-1 lg:p-0.5 rounded-xl lg:rounded-full bg-stone-100 border border-stone-200/70 lg:shadow-2xs">
                <button
                  type="button"
                  onClick={() => setFormat('chat')}
                  aria-pressed={format === 'chat'}
                  className={`px-3 py-1.5 lg:py-1 rounded-lg lg:rounded-full text-xs transition cursor-pointer ${
                    format === 'chat'
                      ? 'bg-white text-[#1F1A1C] font-medium shadow-2xs lg:bg-stone-900 lg:text-white lg:font-semibold'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  Chat / Feed (4:5)
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('story')}
                  aria-pressed={format === 'story'}
                  className={`px-3 py-1.5 lg:py-1 rounded-lg lg:rounded-full text-xs transition cursor-pointer ${
                    format === 'story'
                      ? 'bg-white text-[#1F1A1C] font-medium shadow-2xs lg:bg-[#E0246A] lg:text-white lg:font-semibold'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  Story (9:16)
                </button>
              </div>

              <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-stone-500 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2 py-0.5 font-medium text-stone-700 truncate max-w-[150px]">
                  <span className="font-bold text-stone-900">A</span> {lookA?.title || 'Look A'}
                </span>
                <span className="text-stone-400">vs</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5F8] border border-pink-200/80 px-2 py-0.5 font-medium text-[#E0246A] truncate max-w-[150px]">
                  <span className="font-bold">B</span> {lookB?.title || 'Look B'}
                </span>
              </div>
            </div>

            {/* Mobile keeps previous full aspect preview; Desktop bounds to finish in 1 view */}
            <div className="w-full max-w-[280px] sm:max-w-[320px] lg:max-w-none lg:h-[calc(100dvh-9rem)] lg:max-h-[640px] rounded-2xl overflow-hidden border border-stone-200/80 bg-white lg:bg-[#FAF9F6] shadow-sm lg:shadow-none lg:flex lg:items-center lg:justify-center lg:p-2">
              {previewDataUrl && !isRendering ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewDataUrl}
                  alt="A vs B comparison card"
                  className="w-full h-auto block lg:max-h-full lg:max-w-full lg:w-auto lg:object-contain lg:rounded-xl lg:shadow-xs"
                />
              ) : (
                <div className={`${format === 'story' ? 'aspect-[9/16]' : 'aspect-[4/5]'} lg:aspect-auto flex items-center justify-center text-xs text-stone-400 gap-2`}>
                  <Loader2 className="w-4 h-4 animate-spin text-[#E0246A]" />
                  Rendering card…
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: PREVIOUS MOBILE LAYOUT (<lg) / COMPACT 1-VIEW DOCK (lg+) */}
        <div className="min-w-0 lg:col-span-5">
          <div className="flex min-w-0 flex-col gap-4 lg:bg-white lg:rounded-3xl lg:p-4 lg:border lg:border-stone-200/90 lg:shadow-sm lg:gap-3.5">
            {/* 6 Card Styles */}
            <div>
              <p className="text-xs lg:text-[11px] font-medium lg:font-semibold lg:uppercase lg:tracking-wide text-stone-500 mb-2 lg:mb-1.5">
                Card Style
              </p>
              <div className="grid grid-cols-3 gap-2 lg:gap-1.5">
                {CARD_THEMES.map((t) => {
                  const selected = themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemeId(t.id)}
                      className={`flex items-center gap-2 lg:gap-1.5 px-2.5 lg:px-2 py-2 rounded-xl border transition cursor-pointer ${
                        selected
                          ? 'border-[#E0246A] bg-white lg:bg-[#FFF9FB] shadow-2xs'
                          : 'border-stone-200/70 bg-white/50 lg:bg-stone-50/50 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-5 h-5 lg:w-4 lg:h-4 shrink-0 rounded-full border border-stone-200/80 shadow-inner"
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

            {/* Pick Looks A / B */}
            <div>
              <div className="flex items-center justify-between mb-2 lg:mb-1.5">
                <p className="text-xs lg:text-[11px] font-medium lg:font-semibold lg:uppercase lg:tracking-wide text-stone-500">
                  Pick Looks
                </p>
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

              <div
                className={`grid grid-cols-4 gap-2 lg:gap-1.5 max-h-56 overflow-y-auto pr-1 lg:pr-0.5 ${
                  createdPolls.length > 0
                    ? 'lg:min-h-[96px] lg:max-h-[calc(100dvh-31.5rem)]'
                    : 'lg:max-h-[calc(100dvh-25rem)]'
                }`}
              >
                {availableItems.map((item) => {
                  const isA = lookA?.imageUrl === item.imageUrl;
                  const isB = lookB?.imageUrl === item.imageUrl;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectLook(item)}
                      className={`group relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition cursor-pointer ${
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
                          className={`absolute top-1 left-1 w-5 h-5 lg:w-auto lg:min-w-4.5 lg:h-4.5 lg:px-1 rounded-md text-white text-[10px] lg:text-[9px] font-bold flex items-center justify-center shadow-xs ${
                            isB ? 'bg-[#E0246A]' : 'bg-[#1F1A1C]'
                          }`}
                        >
                          {isA && isB ? 'A/B' : isA ? 'A' : 'B'}
                        </span>
                      )}
                      <span className="sr-only">{item.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-200/70">
              <button
                type="button"
                onClick={handleShare}
                disabled={!previewDataUrl || isRendering}
                className="inline-flex min-h-11 lg:min-h-10 lg:h-10 items-center justify-center gap-1.5 rounded-xl bg-berry px-3 py-2 text-center text-xs sm:text-sm font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50 cursor-pointer"
              >
                {sharedFeedback ? <Check aria-hidden="true" className="size-4 shrink-0" /> : <Share2 aria-hidden="true" className="size-4 shrink-0" />}
                <span className="truncate">{sharedFeedback ? 'Shared!' : 'Share Image'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={!previewDataUrl || isRendering}
                className="inline-flex min-h-11 lg:min-h-10 lg:h-10 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-center text-xs sm:text-sm font-medium text-stone-900 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50 cursor-pointer"
              >
                <Download aria-hidden="true" className="size-4 shrink-0" />
                <span className="truncate">Save PNG</span>
              </button>
            </div>

            {/* Live Voting Link & Results */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyPollLink}
                  disabled={isCreatingPoll || !lookA || !lookB}
                  className="inline-flex min-h-11 lg:min-h-10 lg:h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-berry-soft px-3 py-2 text-center text-xs font-semibold text-berry-dark hover:bg-pink-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry disabled:opacity-50 cursor-pointer"
                >
                  {linkCopied ? (
                    <>
                      <Check aria-hidden="true" className="size-3.5 shrink-0" />
                      <span className="truncate">Poll Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Link2 aria-hidden="true" className="size-3.5 shrink-0" />
                      <span className="truncate">
                        {isCreatingPoll ? 'Creating link…' : pollUrl ? 'Copy Poll Link' : 'Get Live Voting Link'}
                      </span>
                    </>
                  )}
                </button>

                {createdPollId && (
                  <button
                    type="button"
                    onClick={() => onOpenPollResults?.(createdPollId)}
                    className="inline-flex min-h-11 lg:min-h-10 lg:h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-berry-dark hover:border-pink-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry cursor-pointer"
                  >
                    <BarChart3 aria-hidden="true" className="size-3.5 shrink-0" />
                    See Results
                  </button>
                )}
              </div>

              {pollError && (
                <p role="alert" className="text-xs text-rose-600">
                  {pollError}
                </p>
              )}
            </div>

            {/* Generated Poll Links List */}
            {createdPolls.length > 0 && (
              <div className="space-y-1.5 border-t border-stone-200/70 pt-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs lg:text-[11px] font-medium lg:font-semibold lg:uppercase lg:tracking-wide text-stone-500">
                    Your Poll Links
                  </p>
                  <span className="text-[11px] tabular-nums text-stone-500">{createdPolls.length}</span>
                </div>

                <div className="max-h-[144px] lg:max-h-[116px] space-y-1.5 overflow-y-auto pr-0.5">
                  {createdPolls.map((poll) => {
                    const isCopied = copiedPollId === poll.id;
                    const totalVotes = (poll.votesA || 0) + (poll.votesB || 0);
                    return (
                      <div
                        key={poll.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-stone-200/80 bg-[#FAF9F6] px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-stone-900">
                            {poll.titleA} vs {poll.titleB}
                          </p>
                          <p className="truncate text-[11px] tabular-nums text-stone-500">
                            {poll.path}
                            {totalVotes > 0 ? ` · ${totalVotes} ${totalVotes === 1 ? 'vote' : 'votes'}` : ''}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleCopyListedPoll(poll)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                            aria-label={`Copy link for ${poll.titleA} vs ${poll.titleB}`}
                          >
                            {isCopied ? (
                              <>
                                <Check aria-hidden="true" className="size-3 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy aria-hidden="true" className="size-3" />
                                Copy
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPollResults?.(poll.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-berry-soft px-2 text-[11px] font-semibold text-berry-dark hover:bg-pink-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry cursor-pointer"
                            aria-label={`View results for ${poll.titleA} vs ${poll.titleB}`}
                          >
                            <BarChart3 aria-hidden="true" className="size-3" />
                            Results
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
