import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  RotateCcw,
  ArrowLeft,
  Loader2,
  Maximize2,
  X,
  Download,
  Share2,
  ChevronDown,
  Plus,
  Hand,
  Check,
  Copy,
  Pencil,
  FolderOpen,
  Sliders,
  Eye,
  MessageSquare,
} from 'lucide-react';
import { Finger, NailDesign } from '@/types/nail';
import { useTryOnCredit, getUserCreditStatus, syncCreditsFromProfile } from '@/lib/services/credits';
import { ManicureVerificationError, requestManicurePreview } from '@/lib/services/manicure-request';
import { CreditPricingModal } from '@/components/common/CreditPricingModal';
import { prepareVisionImagePayload } from '@/lib/services/tryon-cache';
import { SocialShareModal } from '@/components/common/SocialShareModal';
import { ShowToTechModal } from '@/components/common/ShowToTechModal';
import { buildPhotoTechSummary, buildSharedLookUrl, buildSimpleTechSummary } from '@/lib/services/share-look';
import { downloadEditorialImage, shareToStoryOrSocial } from '@/lib/services/editorial-export';
import { BrandLogoIcon } from '@/components/common/BrandLogo';
import { MAX_MANICURE_PROMPT_LENGTH } from '@/lib/manicure-prompt';
import { listStudioProjects, loadStudioProject, saveStudioProject } from '@/lib/services/studio-projects';
import type { StudioMessage, StudioProject, StudioProjectSummary } from '@/lib/services/studio-projects';

const CHATGPT_SUGGESTION_PROMPTS = [
  {
    title: 'Glazed Donut Chrome',
    subtitle: 'Hailey Bieber pearlescent chrome on soft almond',
    prompt: 'Hailey Bieber glazed chrome on soft almond nails with pearlescent shine',
  },
  {
    title: 'Micro French Tips',
    subtitle: 'Clean-girl milky base with ultra-thin white tips',
    prompt: 'Clean girl micro French tips with milky base and ultra-thin white tips',
  },
  {
    title: 'Cherry Mocha Velvet',
    subtitle: 'Deep burgundy cat-eye with liquid glass shine',
    prompt: 'Cherry mocha velvet burgundy nails with deep cat-eye liquid glass shine',
  },
  {
    title: 'Blush Ribbon Coquette',
    subtitle: 'Sheer strawberry jelly base with hand-drawn bows',
    prompt: 'Sheer strawberry jelly blush nails with delicate white ribbon bow accents',
  },
];

const QUICK_CHIPS = [
  { label: 'Pink French', prompt: 'soft pink French tips' },
  { label: 'Glazed Chrome', prompt: 'glazed pearl chrome' },
  { label: 'One Daisy', prompt: 'one small hand-painted daisy on the middle fingernail only' },
  { label: 'Cherry Mocha', prompt: 'cherry mocha' },
  { label: 'Almond Shape', prompt: 'almond shape' },
  { label: 'Velvet Aura', prompt: 'velvet aura' },
  { label: 'Micro Glitter', prompt: 'micro glitter' },
  { label: 'Square Tips', prompt: 'square tips' },
];

const STUDIO_PROGRESS_MESSAGES = [
  'Getting your look ready…',
  'A little polish in progress…',
  'Working on the details…',
  'Your preview is still in the works…',
];

export function AiCreationView({
  customTryOnHandUrl,
  initialHandDesignUrl,
  initialPrompt,
  projectOwner,
  hasMobileMenu,
  onClearInitialPrompt,
  nails,
  setNails,
  onSignUpClick,
  onBackToTryOn,
}: {
  customTryOnHandUrl?: string | null;
  initialHandDesignUrl?: string | null;
  initialPrompt?: string;
  projectOwner: string;
  hasMobileMenu: boolean;
  onClearInitialPrompt?: () => void;
  nails: Record<Finger, NailDesign>;
  setNails?: React.Dispatch<React.SetStateAction<Record<Finger, NailDesign>>>;
  onSignUpClick?: () => void;
  onBackToTryOn?: () => void;
}) {
  const [promptText, setPromptText] = useState('');
  const [isIterating, setIsIterating] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [isGuestFirstTry, setIsGuestFirstTry] = useState(false);
  const [guestDailyLimitReached, setGuestDailyLimitReached] = useState(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [showBareInInspector, setShowBareInInspector] = useState(false);
  const [progressMessageIndex, setProgressMessageIndex] = useState(0);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mobileActiveTab, setMobileActiveTab] = useState<'chat' | 'canvas'>('chat');
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isTechCardOpen, setIsTechCardOpen] = useState(false);
  const [shareModalImg, setShareModalImg] = useState<string | null>(null);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [projectSummaries, setProjectSummaries] = useState<StudioProjectSummary[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [openingProject, setOpeningProject] = useState(false);
  const [projectError, setProjectError] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [savedBareHand, setSavedBareHand] = useState<string | null>(null);
  const projectRef = useRef<StudioProject | null>(null);

  // Persistent Bare Hand Photo: strictly use active user's customTryOnHandUrl when signed in
  const isSignedInSession =
    typeof window !== 'undefined' &&
    Boolean(localStorage.getItem('finglora_session_owner_id')) &&
    localStorage.getItem('finglora_session_owner_id') !== 'guest';

  const currentBareHandPhoto =
    customTryOnHandUrl ||
    (!isSignedInSession && typeof window !== 'undefined'
      ? localStorage.getItem('finglora_custom_hand_photo') ||
        localStorage.getItem('finglora_user_hand_photo')
      : null) ||
    '/assets/showcase/clean-hand.webp';
  const originalBareHandPhoto = savedBareHand ?? currentBareHandPhoto;
  const [selectedImage, setCurrentTryOnImage] = useState<string | null>(initialHandDesignUrl ?? null);
  const currentTryOnImage = selectedImage ?? originalBareHandPhoto;
  const [compareMode, setCompareMode] = useState<'after' | 'before'>('after');
  const [messages, setMessages] = useState<StudioMessage[]>([]);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const copyFeedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inspectorCloseRef = useRef<HTMLButtonElement>(null);
  const projectsTriggerRef = useRef<HTMLButtonElement>(null);
  const projectsCloseRef = useRef<HTMLButtonElement>(null);
  const executedInitialPromptRef = useRef<string | null>(null);
  const generationRequest = useRef<AbortController | null>(null);
  const projectLoadRequest = useRef(0);

  const appendMessage = (message: StudioMessage) => {
    const active = projectRef.current;
    const project: StudioProject = {
      owner: projectOwner,
      id: active?.id ?? crypto.randomUUID(),
      title: active?.title ?? message.text.slice(0, 100),
      updatedAt: Date.now(),
      bareHand: active?.bareHand ?? originalBareHandPhoto,
      startingLook: active ? active.startingLook : selectedImage,
      messages: [...(active?.messages ?? []), message],
    };
    projectRef.current = project;
    setMessages(project.messages);
    void saveStudioProject(project).then(
      () => { if (projectRef.current === project) setSaveError(false); },
      () => { if (projectRef.current === project) setSaveError(true); }
    );
  };

  useEffect(() => {
    if (!projectsOpen) return;

    const trigger = projectsTriggerRef.current;
    projectsCloseRef.current?.focus();
    let current = true;
    void listStudioProjects(projectOwner).then(
      (projects) => { if (current) setProjectSummaries(projects); },
      () => { if (current) setProjectError('Couldn’t load your projects. Close this list and try again.'); }
    ).finally(() => { if (current) setProjectsLoading(false); });
    return () => {
      current = false;
      if (document.activeElement === document.body) trigger?.focus();
    };
  }, [projectsOpen, projectOwner]);

  useEffect(() => () => {
    generationRequest.current?.abort();
    generationRequest.current = null;
    projectLoadRequest.current++;
    if (copyFeedbackTimer.current) clearTimeout(copyFeedbackTimer.current);
  }, []);

  useEffect(() => {
    if (!zoomImageUrl) return;
    const trigger = document.activeElement;
    inspectorCloseRef.current?.focus();
    return () => {
      if (trigger instanceof HTMLElement && document.activeElement === document.body) trigger.focus();
    };
  }, [zoomImageUrl]);

  useEffect(() => {
    if (!isIterating) return;
    const timer = window.setInterval(() => {
      setProgressMessageIndex((index) => 1 + index % (STUDIO_PROGRESS_MESSAGES.length - 1));
    }, 3000);
    return () => window.clearInterval(timer);
  }, [isIterating]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, isIterating]);

  useEffect(() => {
    const field = textareaRef.current;
    if (!field) return;
    field.style.height = 'auto';
    if (promptText) field.style.height = `${Math.min(field.scrollHeight, 120)}px`;
  }, [promptText, mobileActiveTab]);

  // Main Prompt Execution Function
  const executePrompt = async (text: string, isInitialCreation = false) => {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > MAX_MANICURE_PROMPT_LENGTH || generationRequest.current) return;

    const creditStatus = getUserCreditStatus();

    const controller = new AbortController();
    generationRequest.current = controller;
    setProgressMessageIndex(0);
    setIsIterating(true);

    try {
      // 1. Prepare hand image payload (passes public/remote URLs directly or memoizes crisp 1024px JPEG)
      const baseSource = isInitialCreation ? originalBareHandPhoto : (currentTryOnImage || originalBareHandPhoto);
      const handPayload = await prepareVisionImagePayload(baseSource, 1280, 0.90);

      if (controller.signal.aborted) return;
      if (!handPayload.imageUrl && !handPayload.imageBase64) throw new Error('Hand photo could not be read');
      const res = await requestManicurePreview({
      mode: 'hand-tryon',
      handImageBase64: handPayload.imageBase64,
      handImageUrl: handPayload.imageUrl,
      prompt: trimmed,
      studioEdit: !isInitialCreation && baseSource !== originalBareHandPhoto ? 'refine' : 'create',
      }, controller.signal, creditStatus.isGuest);

      const data = await res.json().catch(() => ({}));
      if (controller.signal.aborted) return;

      if (res.status === 402 || data?.paywall) {
        const errData = data;
        const isGuestBlocked = Boolean(errData.isGuestFirstTry || creditStatus.isGuest);
        const isDailyLimit = Boolean(errData.guestDailyLimitReached);
        if (res.status === 402 && typeof errData.credits === 'number') {
          syncCreditsFromProfile(Boolean(errData.isPro), errData.credits, isGuestBlocked);
        }
        if (isDailyLimit && typeof errData.error === 'string' && errData.error) {
          appendMessage({
            id: (Date.now() + 1).toString(),
            sender: 'gemini',
            text: errData.error,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
        }
        setIsGuestFirstTry(isGuestBlocked);
        setGuestDailyLimitReached(isDailyLimit);
        setPaywallOpen(true);
        return;
      }

      if (res.ok && typeof data.imageUrl === 'string' && data.imageUrl) {
        if (data?.creditStatus) {
          syncCreditsFromProfile(
            Boolean(data.creditStatus.isPro),
            data.creditStatus.credits,
            Boolean(data.creditStatus.isGuest)
          );
        } else {
          useTryOnCredit();
        }
        setCurrentTryOnImage(data.imageUrl);
        setCompareMode('after');

        appendMessage({
          id: (Date.now() + 1).toString(),
          sender: 'gemini',
          text: 'Your preview is ready.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          appliedDesignTitle: trimmed,
          imageUrl: data.imageUrl,
        });
        return;
      }

      const errJson = data;
      const is429 = res.status === 429 || errJson?.isRateLimit;
      const errorMsg = is429
        ? 'The studio is busy. Wait a moment and try again.'
        : typeof errJson?.error === 'string'
          ? errJson.error
          : 'Couldn’t create your preview. Try again.';

      appendMessage({
        id: (Date.now() + 1).toString(),
        sender: 'gemini',
        text: errorMsg,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      appendMessage({
        id: (Date.now() + 1).toString(),
        sender: 'gemini',
        text: error instanceof ManicureVerificationError ? error.message : 'Could not create the preview. Check your photo or connection and try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
    } finally {
      if (generationRequest.current === controller) {
        generationRequest.current = null;
        setIsIterating(false);
      }
    }
  };

  // The homepage's Generate button starts an initial Studio request after mount.
  useEffect(() => {
    const text = initialPrompt?.trim();
    if (!text || executedInitialPromptRef.current === text) return;

    const start = window.setTimeout(() => {
      executedInitialPromptRef.current = text;
      appendMessage({ id: 'initial-user', sender: 'user', text, timestamp: 'Just now' });
      void executePrompt(text, true);
      onClearInitialPrompt?.();
    }, 0);
    return () => window.clearTimeout(start);
  }, [initialPrompt]);

  const handleSendPrompt = async () => {
    const text = promptText.trim();
    if (!text || text.length > MAX_MANICURE_PROMPT_LENGTH || generationRequest.current) return;

    appendMessage({
      id: crypto.randomUUID(),
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setPromptText('');
    executePrompt(text, false);
  };

  const stopGeneration = () => {
    generationRequest.current?.abort();
    generationRequest.current = null;
    setIsIterating(false);
  };

  const closeProjects = () => {
    projectLoadRequest.current++;
    setOpeningProject(false);
    setProjectsOpen(false);
  };

  const showProjectList = () => {
    setProjectsLoading(true);
    setProjectError('');
    setProjectsOpen(true);
  };

  const showProject = (project: StudioProject | null) => {
    stopGeneration();
    closeProjects();
    projectRef.current = project;
    setMessages(project?.messages ?? []);
    setSavedBareHand(project?.bareHand ?? null);
    const latestPreview = project?.messages.findLast((message) => message.imageUrl)?.imageUrl;
    setCurrentTryOnImage(latestPreview ?? project?.startingLook ?? null);
    setPromptText('');
    setSaveError(false);
    setCompareMode('after');
    setMobileActiveTab('chat');
  };

  const handleStartNewLook = () => {
    if (promptText.trim() && !window.confirm('Start a new project and discard this unsent draft?')) return;
    showProject(null);
  };

  const handleOpenProject = async (id: string) => {
    if (promptText.trim() && !window.confirm('Open this project and discard your unsent draft?')) return;
    const request = ++projectLoadRequest.current;
    setOpeningProject(true);
    setProjectError('');
    try {
      const project = await loadStudioProject(projectOwner, id);
      if (request !== projectLoadRequest.current) return;
      if (!project) throw new Error('Project missing');
      showProject(project);
    } catch {
      if (request !== projectLoadRequest.current) return;
      setOpeningProject(false);
      setProjectError('Couldn’t open this project. Try again.');
    }
  };

  const openInspector = (imageUrl: string, showBare = false) => {
    setZoomImageUrl(imageUrl);
    setShowBareInInspector(showBare);
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (copyFeedbackTimer.current) clearTimeout(copyFeedbackTimer.current);
      setCopiedId(id);
      copyFeedbackTimer.current = setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setExportToast('Couldn’t copy. Select the text to copy it manually.');
      setTimeout(() => setExportToast(null), 3000);
    }
  };

  const handleReusePrompt = (text: string) => {
    const draft = promptText.trim();
    if (draft && draft !== text && !window.confirm('Replace your current draft with this prompt?')) return;
    setPromptText(text);
    textareaRef.current?.focus();
  };

  const handleDownloadBrandedLook = async (targetImg?: string | null, title?: string) => {
    const imgUrl = targetImg || zoomImageUrl || currentTryOnImage;
    if (!imgUrl) return;
    setIsExporting(true);
    try {
      await downloadEditorialImage(imgUrl, {
        designTitle: title || 'Custom AI Manicure',
        filename: `finglora-${(title || 'ai-manicure').toLowerCase().replace(/\s+/g, '-')}.jpg`,
      });
      setExportToast('High-resolution manicure photo saved with Finglora');
      setTimeout(() => setExportToast(null), 3000);
    } catch {
      setExportToast('Could not download image. Please try again.');
      setTimeout(() => setExportToast(null), 3000);
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareToStory = async (targetImg?: string | null, title?: string) => {
    const imgUrl = targetImg || zoomImageUrl || currentTryOnImage;
    if (!imgUrl) return;
    setIsExporting(true);
    try {
      const res = await shareToStoryOrSocial(imgUrl, {
        designTitle: title || 'Custom AI Manicure',
        filename: `finglora-story-${(title || 'ai-manicure').toLowerCase().replace(/\s+/g, '-')}.jpg`,
        storyAspect: true,
      });
      if (res.mode === 'shared') {
        setExportToast('Opening share options...');
        setTimeout(() => setExportToast(null), 2500);
      } else if (res.mode === 'dialog') {
        setShareModalImg(imgUrl);
        setIsShareModalOpen(true);
      }
    } catch {
      setExportToast('Could not open share options.');
      setTimeout(() => setExportToast(null), 2500);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-white text-stone-900 overflow-hidden select-none">
      {/* Toast Notification */}
      {exportToast && (
        <div className="fixed top-5 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
          <div className="bg-[#181416] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-xl border border-white/10 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <Check className="w-3.5 h-3.5 text-[#E0246A]" />
            <span>{exportToast}</span>
          </div>
        </div>
      )}

      <div className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-stone-200/60 bg-white px-3 py-1">
        <button
          type="button"
          ref={projectsTriggerRef}
          onClick={showProjectList}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
        >
          <FolderOpen aria-hidden="true" className="size-4 text-berry" />
          Projects
        </button>
        <div className="flex items-center rounded-full border border-stone-200/60 bg-stone-100 p-0.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileActiveTab('chat')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              mobileActiveTab === 'chat'
                ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobileActiveTab('canvas')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              mobileActiveTab === 'canvas'
                ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            Hand
          </button>
        </div>
        <button
          type="button"
          aria-label="New project"
          onClick={handleStartNewLook}
          className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-semibold text-berry hover:bg-pink-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
        >
          <Plus aria-hidden="true" className="size-4" />
          New <span className="hidden sm:inline">Project</span>
        </button>
      </div>
      {saveError && (
        <p role="status" className="shrink-0 bg-rose-50 px-4 py-2 text-xs text-rose-800">
          This project couldn’t be saved on this device.
        </p>
      )}

      {/* 2. Full-Space Workspace: Desktop Split Screen / Mobile View Switcher */}
      <div className="flex-1 min-h-0 w-full flex overflow-hidden">
        {/* ============================================================== */}
        {/* LEFT PANE: PHOTOREALISTIC HAND CANVAS                          */}
        {/* (Full width on mobile when tab='canvas', 48% on desktop)       */}
        {/* ============================================================== */}
        <div
          className={`${
            mobileActiveTab === 'canvas' ? 'flex' : 'hidden lg:flex'
          } w-full lg:w-[46%] xl:w-[44%] h-full flex-col bg-[#F9F9F9] border-r border-stone-200/80 p-3 sm:p-5 lg:p-6 pb-20 sm:pb-5 lg:pb-6 justify-between items-center relative overflow-hidden`}
        >
          {/* Top Canvas Bar */}
          <div className="z-10 flex w-full flex-wrap items-center justify-between gap-2">
            {/* Pill Toggle: [Natural Hand] [Manicure] */}
            <div className="inline-flex rounded-full bg-white p-0.5 border border-stone-200 shadow-2xs">
              <button
                type="button"
                onClick={() => setCompareMode('before')}
                className={`min-h-10 whitespace-nowrap rounded-full px-2.5 text-xs transition-colors cursor-pointer ${
                  compareMode === 'before'
                    ? 'bg-stone-900 text-white font-semibold shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Bare Hand
              </button>
              <button
                type="button"
                onClick={() => setCompareMode('after')}
                className={`min-h-10 whitespace-nowrap rounded-full px-2.5 text-xs transition-colors cursor-pointer ${
                  compareMode === 'after'
                    ? 'bg-[#E0246A] text-white font-semibold shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Manicure
              </button>
            </div>

            {/* Quick Actions: Show to Tech + Fullscreen */}
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {currentTryOnImage !== originalBareHandPhoto && (
                <button
                  type="button"
                  onClick={() => setIsTechCardOpen(true)}
                  className="min-h-11 whitespace-nowrap px-2.5 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-stone-900 shadow-2xs flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer transition active:scale-95"
                  title="Show to Nail Technician"
                >
                  <Hand className="w-3.5 h-3.5 text-[#E0246A]" />
                  <span>Show to Tech</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openInspector(currentTryOnImage, compareMode === 'before')}
                className="size-11 shrink-0 rounded-full bg-white border border-stone-200 text-stone-700 hover:text-stone-900 shadow-2xs flex items-center justify-center cursor-pointer transition active:scale-95"
                title="Inspect Fullscreen"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Main Hand Viewport */}
          <div className="relative w-full max-w-[440px] aspect-[3/4] my-auto rounded-3xl overflow-hidden bg-stone-200/70 border border-stone-300/80 shadow-md flex items-center justify-center group">
            {isIterating && (
              <div className="absolute inset-0 z-30 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-white text-center p-6 animate-in fade-in duration-200">
                <Loader2 className="w-9 h-9 motion-safe:animate-spin text-[#E0246A]" />
                <div className="space-y-1">
                  <span className="block text-sm font-semibold">{STUDIO_PROGRESS_MESSAGES[progressMessageIndex]}</span>
                </div>
              </div>
            )}

            <img
              src={compareMode === 'before' ? originalBareHandPhoto : currentTryOnImage}
              alt="Live Hand Viewport"
              onClick={() => openInspector(currentTryOnImage, compareMode === 'before')}
              className={`w-full h-full cursor-pointer ${currentTryOnImage === originalBareHandPhoto ? 'object-cover' : 'object-contain'}`}
              title="Click to zoom in"
            />

            {/* Live Indicator Pill */}
            <div className="absolute top-3 left-3 z-20">
              <span className="px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-medium tracking-wide flex items-center gap-1.5 border border-white/10">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{compareMode === 'after' ? 'Manicure Active' : 'Natural Hand'}</span>
              </span>
            </div>

            {/* Hold to Compare floating button */}
            <div className="absolute bottom-3 inset-x-0 flex justify-center z-20 pointer-events-none">
              <button
                type="button"
                onClick={() => setCompareMode((m) => (m === 'after' ? 'before' : 'after'))}
                className="pointer-events-auto px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-white text-stone-900 text-xs font-semibold shadow-md flex items-center gap-1.5 cursor-pointer transition active:scale-95 border border-stone-200/60"
              >
                <RotateCcw className="w-3 h-3 text-[#E0246A]" />
                <span>{compareMode === 'after' ? 'View Natural Hand' : 'View Manicure'}</span>
              </button>
            </div>
          </div>

          {/* Bottom Anatomy Note */}
          <div className="w-full text-center text-[11px] text-stone-400 font-mono tracking-tight pt-1">
            Hand anatomy, skin tone, and lighting locked · Photorealistic LED gel clearcoat
          </div>
        </div>

        {/* ============================================================== */}
        {/* RIGHT PANE: CHATGPT LIGHT-MODE CONVERSATIONAL ASSISTANT        */}
        {/* (Full width on mobile when tab='chat', 54% on desktop)         */}
        {/* ============================================================== */}
        <div
          className={`${
            mobileActiveTab === 'chat' ? 'flex' : 'hidden lg:flex'
          } w-full lg:w-[54%] xl:w-[56%] h-full flex-col bg-white justify-between overflow-hidden relative`}
        >
          {/* Scrollable Message History Area */}
          <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 lg:px-12 py-4 sm:py-6 space-y-6 scrollbar-thin">
            {/* If no messages yet: Show ChatGPT-Style Welcome Hero with 4 Suggestion Cards */}
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-xl mx-auto py-8 sm:py-12 space-y-6 animate-in fade-in duration-300">
                {/* Finglora Floral Brand Icon */}
                <BrandLogoIcon size="lg" className="w-14 h-14 sm:w-16 sm:h-16" />

                <div className="space-y-1.5">
                  <h2 className="font-serif text-2xl sm:text-3xl font-normal text-stone-900 tracking-tight">
                    What look are we doing today?
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto leading-relaxed">
                    Describe any vibe, color, or aesthetic. We&apos;ll fit it directly to your hand in seconds.
                  </p>
                </div>

                {/* 2x2 Clean Suggestion Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 w-full text-left pt-2">
                  {CHATGPT_SUGGESTION_PROMPTS.map((card, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setPromptText(card.prompt);
                        if (textareaRef.current) {
                          textareaRef.current.focus();
                        }
                      }}
                      className="p-3 sm:p-3.5 rounded-2xl border border-stone-200/80 hover:border-stone-300 hover:bg-stone-50/80 transition-all text-left cursor-pointer group active:scale-98 shadow-2xs space-y-1"
                    >
                      <h4 className="font-semibold text-xs sm:text-sm text-stone-900 group-hover:text-[#E0246A] transition-colors">
                        {card.title}
                      </h4>
                      <p className="text-[11px] text-stone-500 leading-normal line-clamp-2">
                        {card.subtitle}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Message Stream */
              <div className="space-y-6 max-w-2xl mx-auto">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';

                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex flex-col items-end animate-in fade-in duration-150">
                        <div className="bg-[#F4F4F4] text-stone-900 rounded-3xl rounded-br-md px-4 sm:px-5 py-2.5 sm:py-3 max-w-[85%] select-text break-words whitespace-pre-wrap text-xs sm:text-sm leading-relaxed shadow-2xs">
                          {msg.text}
                        </div>
                        <div className="flex flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => void handleCopyText(msg.id, msg.text)}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                          >
                            {copiedId === msg.id
                              ? <Check aria-hidden="true" className="size-3.5 text-emerald-700" />
                              : <Copy aria-hidden="true" className="size-3.5" />}
                            <span aria-live="polite">{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReusePrompt(msg.text)}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                          >
                            <Pencil aria-hidden="true" className="size-3.5" />
                            Reuse
                          </button>
                        </div>
                      </div>
                    );
                  }

                  // Gemini / Assistant Message
                  return (
                    <div key={msg.id} className="flex gap-3 sm:gap-4 items-start animate-in fade-in duration-200">
                      {/* Finglora Avatar */}
                      <BrandLogoIcon size="sm" className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 mt-0.5" />

                      {/* Content */}
                      <div className="min-w-0 flex-1 space-y-3">
                        <p className="select-text text-xs sm:text-sm text-stone-800 leading-relaxed">
                          {msg.text}
                        </p>

                        {msg.imageUrl && (
                          <div className="max-w-sm overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                            <img
                              src={msg.imageUrl}
                              alt="Generated manicure preview"
                              className="aspect-[3/4] w-full bg-stone-50 object-contain"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 p-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (msg.imageUrl) {
                                    setCurrentTryOnImage(msg.imageUrl);
                                    setCompareMode('after');
                                    setMobileActiveTab('canvas');
                                  }
                                }}
                                className="min-h-11 shrink-0 whitespace-nowrap rounded-full bg-stone-900 px-3 text-xs font-semibold text-white hover:bg-[#E0246A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                              >
                                View on Hand
                              </button>
                              <div className="ml-auto flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDownloadBrandedLook(msg.imageUrl, msg.appliedDesignTitle)}
                                  disabled={isExporting}
                                  aria-label="Download photo"
                                  className="grid size-11 shrink-0 place-items-center rounded-full text-stone-700 hover:bg-stone-100 disabled:opacity-50"
                                >
                                  <Download aria-hidden="true" className="size-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleShareToStory(msg.imageUrl, msg.appliedDesignTitle)}
                                  disabled={isExporting}
                                  aria-label="Share photo"
                                  className="grid size-11 shrink-0 place-items-center rounded-full text-berry hover:bg-pink-50 disabled:opacity-50"
                                >
                                  <Share2 aria-hidden="true" className="size-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => msg.imageUrl && openInspector(msg.imageUrl)}
                                  aria-label="Expand photo"
                                  className="grid size-11 shrink-0 place-items-center rounded-full text-stone-700 hover:bg-stone-100"
                                >
                                  <Maximize2 aria-hidden="true" className="size-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Assistant Action Bar (Copy text, timestamp) */}
                        <div className="flex items-center gap-2 pt-1 text-[11px] text-stone-400">
                          <span>{msg.timestamp}</span>
                          <span>•</span>
                          <button
                            type="button"
                            onClick={() => handleCopyText(msg.id, msg.text)}
                            className="hover:text-stone-700 transition cursor-pointer flex items-center gap-1"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-600">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Loading / Generating State in thread */}
                {isIterating && (
                  <div role="status" className="flex gap-3 sm:gap-4 items-start">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-stone-100 border border-stone-200 text-[#E0246A] flex items-center justify-center shrink-0 shadow-2xs">
                      <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 motion-safe:animate-spin text-[#E0246A]" />
                    </div>
                    <p className="py-1 text-xs font-semibold text-stone-900 sm:text-sm">
                      {STUDIO_PROGRESS_MESSAGES[progressMessageIndex]}
                    </p>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            )}
          </div>

          <div className={`mx-auto w-full max-w-2xl shrink-0 space-y-2 bg-white px-3 pt-3 md:p-4 lg:p-6 ${
            hasMobileMenu ? 'pb-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.75rem)]' : 'pb-3'
          }`}>
            <div role="group" aria-label="Prompt suggestions" className="grid grid-cols-3 gap-1.5 md:flex md:flex-wrap">
              {QUICK_CHIPS.map((chip, idx) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setPromptText((prev) => {
                      const next = prev ? `${prev}, ${chip.prompt}` : chip.prompt;
                      return next.length <= MAX_MANICURE_PROMPT_LENGTH ? next : prev;
                    });
                    if (textareaRef.current) {
                      textareaRef.current.focus();
                    }
                  }}
                  className={`min-h-9 rounded-full bg-stone-100 px-1 text-[11px] font-medium text-stone-700 hover:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry md:px-2.5 ${
                    idx >= 3 ? 'hidden md:block' : ''
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* ChatGPT White Floating Capsule Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendPrompt();
              }}
              className="bg-[#F4F4F4] hover:bg-[#EFEFEF] focus-within:bg-white focus-within:ring-2 focus-within:ring-berry/30 rounded-[28px] border border-stone-200/80 p-2 sm:p-2.5 shadow-sm transition-colors flex items-end gap-2"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                enterKeyHint="send"
                maxLength={MAX_MANICURE_PROMPT_LENGTH}
                value={promptText}
                onChange={(event) => setPromptText(event.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    handleSendPrompt();
                  }
                }}
                aria-label="Describe your manicure"
                placeholder="Try “a daisy on my middle nail”…"
                className="min-w-0 flex-1 self-center resize-none bg-transparent px-2 py-1 text-base leading-snug text-stone-900 placeholder:text-stone-600 focus:outline-none"
              />

              <button
                type="submit"
                disabled={!promptText.trim() || isIterating}
                className={`size-11 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-2xs active:scale-95 ${
                  promptText.trim() && !isIterating
                    ? 'bg-berry text-white hover:bg-berry-dark'
                    : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                }`}
                aria-label="Send prompt"
              >
                {isIterating ? (
                  <Loader2 className="w-4 h-4 motion-safe:animate-spin text-stone-400" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      {projectsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-6">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="studio-projects-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') closeProjects();
            }}
            className="flex max-h-[min(100%,32rem)] w-full min-w-0 max-w-md flex-col rounded-3xl border border-stone-200 bg-white p-3 shadow-xl sm:p-4"
          >
            <div className="flex shrink-0 items-center justify-between gap-3">
              <h2 id="studio-projects-title" className="min-w-0 text-base font-semibold">Studio Projects</h2>
              <button
                type="button"
                ref={projectsCloseRef}
                onClick={closeProjects}
                aria-label="Close projects"
                className="grid size-11 shrink-0 place-items-center rounded-full text-stone-700 hover:bg-stone-100"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            {projectError && <p role="alert" className="px-2 py-3 text-sm text-rose-800">{projectError}</p>}
            {projectsLoading ? (
              <p role="status" className="px-2 py-4 text-sm text-stone-600">Loading projects…</p>
            ) : projectSummaries.length > 0 ? (
              <ul className="min-h-0 min-w-0 space-y-1 overflow-y-auto overscroll-contain py-2">
                {projectSummaries.map((project) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      onClick={() => void handleOpenProject(project.id)}
                      disabled={openingProject}
                      className="flex min-h-11 w-full min-w-0 flex-col justify-center gap-0.5 rounded-xl border border-stone-100 px-3 py-2 text-left hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-berry disabled:opacity-60"
                    >
                      <span className="line-clamp-2 w-full text-sm font-medium text-stone-900 [overflow-wrap:anywhere]">{project.title}</span>
                      <span className="text-xs text-stone-600">{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(project.updatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : !projectError && (
              <p className="px-2 py-4 text-sm text-stone-600">Send a prompt to save your first project.</p>
            )}
          </div>
        </div>
      )}

      {zoomImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="studio-inspector-title"
          className="fixed inset-0 z-50 flex flex-col gap-3 bg-[#181416] p-3 text-white sm:p-6"
          onClick={() => setZoomImageUrl(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setZoomImageUrl(null);
          }}
        >
          <div className="flex items-center justify-between gap-3" onClick={(event) => event.stopPropagation()}>
            <h2 id="studio-inspector-title" className="text-sm font-semibold">Manicure Preview</h2>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDownloadBrandedLook(zoomImageUrl)}
                disabled={isExporting}
                aria-label="Download photo"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-50"
              >
                <Download aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => handleShareToStory(zoomImageUrl)}
                disabled={isExporting}
                aria-label="Share photo"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-[#E0246A] hover:bg-[#BE185D] disabled:opacity-50"
              >
                <Share2 aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                ref={inspectorCloseRef}
                onClick={() => setZoomImageUrl(null)}
                aria-label="Close preview"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center">
            <img
              src={showBareInInspector ? originalBareHandPhoto : zoomImageUrl}
              alt={showBareInInspector || zoomImageUrl === originalBareHandPhoto ? 'Bare hand' : 'Hand with manicure'}
              className="max-h-full max-w-full rounded-2xl object-contain"
              onClick={(event) => event.stopPropagation()}
            />
          </div>

          {zoomImageUrl !== originalBareHandPhoto && (
            <div className="flex justify-center pb-[env(safe-area-inset-bottom)]" onClick={(event) => event.stopPropagation()}>
              <div className="flex gap-1 rounded-full bg-white/10 p-1">
                <button
                  type="button"
                  aria-pressed={showBareInInspector}
                  onClick={() => setShowBareInInspector(true)}
                  className={`min-h-11 whitespace-nowrap rounded-full px-4 text-xs font-semibold ${showBareInInspector ? 'bg-white text-stone-900' : 'hover:bg-white/10'}`}
                >
                  Bare Hand
                </button>
                <button
                  type="button"
                  aria-pressed={!showBareInInspector}
                  onClick={() => setShowBareInInspector(false)}
                  className={`min-h-11 whitespace-nowrap rounded-full px-4 text-xs font-semibold ${!showBareInInspector ? 'bg-white text-stone-900' : 'hover:bg-white/10'}`}
                >
                  Manicure
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Credit Pricing Modal */}
      <CreditPricingModal
        isOpen={paywallOpen}
        onClose={() => {
          setPaywallOpen(false);
          setGuestDailyLimitReached(false);
        }}
        isGuestFirstTry={isGuestFirstTry}
        guestDailyLimitReached={guestDailyLimitReached}
        onSignUpClick={onSignUpClick}
      />

      {/* Show to Tech Modal & Social Share Options Modal */}
      {(() => {
        const shareImg = shareModalImg || currentTryOnImage;
        const latestAppliedTitle =
          [...messages].reverse().find((m) => m.sender === 'gemini' && m.appliedDesignTitle)?.appliedDesignTitle ||
          'Custom Manicure';
        const simpleSummary = buildSimpleTechSummary(nails, latestAppliedTitle);
        const currentPrompt = messages.findLast((message) => message.imageUrl === currentTryOnImage)?.appliedDesignTitle;
        const lookShareUrl = buildSharedLookUrl(shareImg, simpleSummary);
        return (
          <>
            <ShowToTechModal
              isOpen={isTechCardOpen}
              onClose={() => setIsTechCardOpen(false)}
              imageUrl={currentTryOnImage}
              summary={buildPhotoTechSummary('Studio Manicure', currentPrompt)}
            />
            <SocialShareModal
              isOpen={isShareModalOpen}
              onClose={() => setIsShareModalOpen(false)}
              imageUrl={shareImg}
              designTitle={simpleSummary.title}
              techSummary={simpleSummary}
              shareUrl={lookShareUrl}
              onDownloadFallback={() => handleDownloadBrandedLook(shareImg)}
            />
          </>
        );
      })()}
    </div>
  );
}
