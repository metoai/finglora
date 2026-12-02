'use client';

import React, { useId, useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { Home, Compass, Hand, Paintbrush, GalleryHorizontalEnd } from 'lucide-react';
import { ExploreDesignSet, Finger, NailDesign, NailShape, SkinTonePreset } from '@/types/nail';

import { CustomerRoute, CustomerSidebar } from './CustomerSidebar';
import { CustomerTopBar } from './CustomerTopBar';
import { HomeHubView } from './HomeHubView';
import { getUserCreditStatus, useTryOnCredit } from '@/lib/services/credits';
import { CreditPricingModal } from '@/components/common/CreditPricingModal';
import type { CompareLookItem } from '@/components/common/ComparePollModal';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

function CustomerPageSkeleton() {
  return (
    <div role="status" className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6">
      <span className="sr-only">Loading page</span>
      <div aria-hidden="true" className="space-y-4 motion-safe:animate-pulse">
        <div className="h-6 w-36 rounded-full bg-stone-200" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-48 rounded-2xl bg-stone-100 sm:h-64" />
          <div className="h-48 rounded-2xl bg-stone-100 sm:h-64" />
        </div>
      </div>
    </div>
  );
}

const ExploreGalleryView = dynamic(() => import('./ExploreGalleryView').then((module) => module.ExploreGalleryView), { loading: CustomerPageSkeleton });
const UploadInspirationView = dynamic(() => import('./UploadInspirationView').then((module) => module.UploadInspirationView), { loading: CustomerPageSkeleton });
const TryOnView = dynamic(() => import('./TryOnView').then((module) => module.TryOnView), { loading: CustomerPageSkeleton });
const AiCreationView = dynamic(() => import('./AiCreationView').then((module) => module.AiCreationView), { loading: CustomerPageSkeleton });
const CustomerSignupView = dynamic(() => import('./CustomerSignupView').then((module) => module.CustomerSignupView), { loading: CustomerPageSkeleton });
const ProfileView = dynamic(() => import('./ProfileView').then((module) => module.ProfileView), { loading: CustomerPageSkeleton });
const PassportView = dynamic(() => import('./PassportView').then((module) => module.PassportView), { loading: CustomerPageSkeleton });
const ComparePollModal = dynamic(() => import('@/components/common/ComparePollModal'));

export function CustomerApp({
  customerRoute,
  setCustomerRoute,
  mobilePreview,
  userName,
  setUserName,
  userEmail,
  userAvatarUrl,
  setUserAvatarUrl,
  userIsPro,
  userCredits,
  setUserCredits,
  supabaseUser,
  onLogout,
  preferredShape,
  setPreferredShape,
  activeSample,
  activeSetId,
  setActiveSetId,
  onResetInspo,
  activePhotoUrl,
  activeSetName,
  setActiveSetName,
  activePassportCode,
  orderedFingers,
  selectedFinger,
  setSelectedFinger,
  swapMode,
  setSwapMode,
  swapFirstFinger,
  nails,
  setNails,
  aiStudioPrompt,
  setAiStudioPrompt,
  exploreDesigns,
  setExploreDesigns,
  exploreCategory,
  setExploreCategory,
  exploreSearch,
  setExploreSearch,
  isAnalyzing,
  extractionError,
  setIsAnalyzing,
  setActivePhotoUrl,
  handOrientation,
  setHandOrientation,
  tryOnMode,
  setTryOnMode,
  cameraStatus,
  cameraErrorNote,
  capturedFrameUrl,
  videoRef,
  onStartLiveCamera,
  onCaptureCameraFrame,
  onCancelCamera,
  tryOnView,
  setTryOnView,
  synthesizedHandUrl,
  setSynthesizedHandUrl,
  customTryOnHandUrl,
  setCustomTryOnHandUrl,
  overlayScale,
  setOverlayScale,
  overlayOffsetY,
  setOverlayOffsetY,
  tryOnZoom,
  setTryOnZoom,
  skinToneId,
  setSkinToneId,
  activeSkinTone,
  onBrandClick,
  onTuneVibeClick,
  onSelectFinger,
  onUndoFingerEdit,
  onUpdateActiveFinger,
  onOpenApplyAllModal,
  onImageSelectedForExtraction,
  onSampleExtractionDemo,
  onSelectExploreDesign,
  onCopyShareLink,
  onCustomerSignUpSubmit,
}: {
  customerRoute: CustomerRoute;
  setCustomerRoute: (route: CustomerRoute) => void;
  mobilePreview: boolean;
  userName: string;
  setUserName: (name: string) => void;
  userEmail?: string;
  userAvatarUrl?: string | null;
  setUserAvatarUrl?: (url: string | null) => void;
  userIsPro?: boolean;
  userCredits?: number;
  setUserCredits?: (credits: number) => void;
  supabaseUser?: any;
  onLogout?: () => void;
  preferredShape: NailShape;
  setPreferredShape?: (shape: NailShape) => void;
  activeSample?: ExploreDesignSet;
  activeSetId?: string;
  setActiveSetId?: (id: string) => void;
  onResetInspo?: () => void;
  activePhotoUrl: string;
  activeSetName: string;
  setActiveSetName: (name: string) => void;
  activePassportCode: string;
  orderedFingers: Finger[];
  selectedFinger: Finger;
  setSelectedFinger: (fk: Finger) => void;
  swapMode: boolean;
  setSwapMode: React.Dispatch<React.SetStateAction<boolean>>;
  swapFirstFinger: Finger | null;
  nails: Record<Finger, NailDesign>;
  setNails?: React.Dispatch<React.SetStateAction<Record<Finger, NailDesign>>>;
  setActivePhotoUrl?: (url: string) => void;
  aiStudioPrompt: string;
  setAiStudioPrompt: (prompt: string) => void;
  exploreDesigns: ExploreDesignSet[];
  setExploreDesigns: React.Dispatch<React.SetStateAction<ExploreDesignSet[]>>;
  exploreCategory: string;
  setExploreCategory: (category: string) => void;
  exploreSearch: string;
  setExploreSearch: (search: string) => void;
  isAnalyzing: boolean;
  extractionError?: string | null;
  setIsAnalyzing?: React.Dispatch<React.SetStateAction<boolean>>;
  handOrientation: 'left' | 'right';
  setHandOrientation: React.Dispatch<React.SetStateAction<'left' | 'right'>>;
  tryOnMode: 'camera' | 'upload' | 'sample';
  setTryOnMode: (mode: 'camera' | 'upload' | 'sample') => void;
  cameraStatus: 'idle' | 'starting' | 'live' | 'simulated' | 'captured';
  cameraErrorNote: string;
  capturedFrameUrl: string | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onStartLiveCamera: () => void;
  onCaptureCameraFrame: () => void;
  onCancelCamera: () => void;
  tryOnView: 'after' | 'before';
  setTryOnView: (view: 'after' | 'before') => void;
  synthesizedHandUrl?: string | null;
  setSynthesizedHandUrl?: (url: string | null) => void;
  customTryOnHandUrl: string | null;
  setCustomTryOnHandUrl: (url: string | null) => void;
  overlayScale: number;
  setOverlayScale: (scale: number) => void;
  overlayOffsetY: number;
  setOverlayOffsetY: (offset: number) => void;
  tryOnZoom: boolean;
  setTryOnZoom: React.Dispatch<React.SetStateAction<boolean>>;
  skinToneId: string;
  setSkinToneId: (id: string) => void;
  activeSkinTone: SkinTonePreset;
  onBrandClick: () => void;
  onTuneVibeClick: () => void;
  onSelectFinger: (fk: Finger) => void;
  onUndoFingerEdit: () => void;
  onUpdateActiveFinger: (patch: Partial<NailDesign>) => void;
  onOpenApplyAllModal: () => void;
  onImageSelectedForExtraction: (file: File) => void;
  onSampleExtractionDemo: () => void;
  onSelectExploreDesign: (id: string) => void;
  onCopyShareLink: () => void;
  onCustomerSignUpSubmit: () => void;
}) {
  const mobileNavMaskId = useId();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [isGuestFirstTry, setIsGuestFirstTry] = useState(false);
  const [aiCreationBaseImage, setAiCreationBaseImage] = useState<string | null>(null);
  const [autoApplyNonce, setAutoApplyNonce] = useState(0);
  const [askFriendsOpen, setAskFriendsOpen] = useState(false);
  const [askFriendsItems, setAskFriendsItems] = useState<CompareLookItem[]>([]);
  const studioShellRef = useRef<HTMLDivElement>(null);
  const [studioKeyboardViewport, setStudioKeyboardViewport] = useState<{ height: number; top: number } | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const shell = studioShellRef.current;
    if (customerRoute !== 'ai-create' || !viewport || !shell) return;

    let keyboardVisible = false;
    let heightOnFocus = viewport.height;
    const touchInput = window.matchMedia('(pointer: coarse)').matches;
    const composerIsFocused = () => document.activeElement instanceof HTMLTextAreaElement
      && shell.contains(document.activeElement);
    const updateViewport = () => {
      // Keep the composer pinned while the keyboard animates away after blur.
      const fullHeight = touchInput ? Math.max(window.innerHeight, heightOnFocus) : window.innerHeight;
      keyboardVisible = (composerIsFocused() || keyboardVisible)
        && Math.abs(viewport.scale - 1) < 0.01
        && fullHeight - viewport.height > 100;
      if (!keyboardVisible) {
        setStudioKeyboardViewport(null);
        return;
      }
      const height = Math.round(viewport.height);
      const top = Math.round(viewport.offsetTop);
      setStudioKeyboardViewport((previous) =>
        previous?.height === height && previous.top === top ? previous : { height, top }
      );
    };
    const handleFocus = () => {
      if (composerIsFocused() && !keyboardVisible) heightOnFocus = viewport.height;
      updateViewport();
    };

    viewport.addEventListener('resize', updateViewport);
    viewport.addEventListener('scroll', updateViewport);
    shell.addEventListener('focusin', handleFocus);
    return () => {
      viewport.removeEventListener('resize', updateViewport);
      viewport.removeEventListener('scroll', updateViewport);
      shell.removeEventListener('focusin', handleFocus);
      setStudioKeyboardViewport(null);
    };
  }, [customerRoute]);

  const studioViewport = customerRoute === 'ai-create' ? studioKeyboardViewport : null;

  const openAskFriends = async (overrideFirst?: { imageUrl: string; title: string }) => {
    const items: CompareLookItem[] = [];
    if (overrideFirst?.imageUrl) {
      items.push({
        id: `current-${Date.now()}`,
        imageUrl: overrideFirst.imageUrl,
        title: overrideFirst.title || 'Current Look',
      });
    } else if (synthesizedHandUrl) {
      items.push({
        id: 'current-synthesized',
        imageUrl: synthesizedHandUrl,
        title: activeSetName || 'Current Look',
      });
    }

    try {
      const supabase = getSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('try_on_history')
          .select('id, image_url, set_id')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(12);
        if (data) {
          for (const row of data) {
            if (items.some((x) => x.imageUrl === row.image_url)) continue;
            const matched = row.set_id ? exploreDesigns.find((d) => d.id === row.set_id) : undefined;
            items.push({
              id: row.id,
              imageUrl: row.image_url,
              title: matched?.title || 'Custom Look',
            });
          }
        }
      }
    } catch {
      // Fallback gracefully to local/curated looks
    }

    // Ensure at least 2 looks are always available for comparison
    const fallbacks: CompareLookItem[] = [
      { id: 'sample-glazed', imageUrl: '/assets/tryon_glazed_pearl.jpg', title: 'Glazed Pearl' },
      { id: 'sample-velvet', imageUrl: '/assets/tryon_rose_velvet.jpg', title: 'Rose Velvet' },
      { id: 'sample-french', imageUrl: '/assets/tryon_french_micro.jpg', title: 'Micro French' },
    ];
    for (const fb of fallbacks) {
      if (items.length >= 2) break;
      if (!items.some((x) => x.imageUrl === fb.imageUrl)) {
        items.push(fb);
      }
    }

    setAskFriendsItems(items);
    setAskFriendsOpen(true);
  };

  const favoritesCount = exploreDesigns.filter((d) => d.isSaved).length;

  // Whenever navigating away from Try-On, reset try-on state so it always starts fresh
  const prevCustomerRouteRef = useRef(customerRoute);
  useEffect(() => {
    if (prevCustomerRouteRef.current === 'ai-create' && customerRoute !== 'ai-create') {
      setAiCreationBaseImage(null);
    }
    if (prevCustomerRouteRef.current === 'tryon' && customerRoute !== 'tryon') {
      setSynthesizedHandUrl?.(null);
      setTryOnView?.('after');
      setAutoApplyNonce(0);
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('finglora_synthesized_hand_url');
        } catch {}
      }
    }
    prevCustomerRouteRef.current = customerRoute;
  }, [customerRoute, setSynthesizedHandUrl, setTryOnView]);

  // Unified route navigation that resets inspo when entering tryon without explicit card selection
  const handleNavToRoute = (route: CustomerRoute) => {
    setMobileMenuOpen(false);
    if (route === 'tryon') {
      setActivePhotoUrl?.('');
      setSynthesizedHandUrl?.(null);
      setTryOnView?.('before');
      setAutoApplyNonce(0);
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('finglora_synthesized_hand_url');
        } catch {}
      }
    }
    setCustomerRoute(route);
  };

  const handlePickExploreDesign = (id: string) => {
    onSelectExploreDesign(id);
    if (customTryOnHandUrl || capturedFrameUrl) {
      setAutoApplyNonce((n) => n + 1);
    }
  };

  return (
    <div
      ref={studioShellRef}
      style={studioViewport ? { height: studioViewport.height, top: studioViewport.top } : undefined}
      className={`flex flex-col bg-[#FAF9F6] ${
        customerRoute === 'ai-create'
          ? `h-[100dvh] overflow-hidden ${studioViewport ? 'fixed inset-x-0' : ''}`
          : 'min-h-screen'
      }`}
    >
      {/* Pinterest-Style Slim Left Rail for Desktop */}
      {!mobilePreview && (
        <CustomerSidebar
          currentRoute={customerRoute}
          onNavigate={handleNavToRoute}
          onBrandClick={onBrandClick}
          favoritesCount={favoritesCount}
          userName={userName}
          avatarUrl={userAvatarUrl}
          preferredShape={preferredShape}
          onExpandedChange={setIsSidebarExpanded}
          onOpenAskFriends={() => openAskFriends()}
        />
      )}

      {/* Mobile Top Header (hidden on desktop where left rail is present) */}
      <div className={`shrink-0 ${mobilePreview ? 'block' : 'md:hidden'}`}>
        <CustomerTopBar
          currentRoute={customerRoute}
          onNavigate={handleNavToRoute}
          onBrandClick={onBrandClick}
          favoritesCount={favoritesCount}
          userName={userName}
          avatarUrl={userAvatarUrl}
          preferredShape={preferredShape}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
          onOpenAskFriends={() => void openAskFriends()}
          onLogout={onLogout || onBrandClick}
        />
      </div>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 w-full transition-all duration-200 ease-out ${
          mobilePreview ? '' : isSidebarExpanded ? 'md:pl-52' : 'md:pl-16'
        } ${
          customerRoute === 'ai-create' ? 'min-h-0 overflow-hidden' : ''
        }`}
      >
        <main
          className={`flex-1 w-full ${
            customerRoute === 'ai-create'
              ? 'h-full p-0 bg-white overflow-hidden flex flex-col'
              : customerRoute === 'explore' || customerRoute === 'home' || customerRoute === 'profile' || customerRoute === 'favorites' || customerRoute === 'history'
              ? 'w-full p-0'
              : customerRoute === 'tryon'
              ? 'w-full max-w-[1700px] mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-4 pb-20 md:pb-8'
              : mobilePreview
              ? 'pb-20 px-4 pt-4'
              : 'min-h-[calc(100vh-4rem)] pb-20 md:pb-12 px-4 sm:px-6 lg:px-8 max-w-6xl xl:max-w-7xl mx-auto pt-4 sm:pt-6'
          }`}
        >
        <div
          className={`w-full ${
            customerRoute === 'ai-create'
              ? 'h-full flex-1 flex flex-col min-h-0'
              : 'w-full'
          }`}
        >
          {customerRoute === 'signup' && (
            <CustomerSignupView
              userName={userName}
              setUserName={setUserName}
              onSubmit={onCustomerSignUpSubmit}
              onContinueAsGuest={() => setCustomerRoute('home')}
              onSignInSuccess={() => setCustomerRoute('home')}
            />
          )}

          {customerRoute === 'home' && (
            <HomeHubView
              userName={userName}
              preferredShape={preferredShape}
              activeSample={activeSample}
              activePhotoUrl={activePhotoUrl}
              activeSetName={activeSetName}
              orderedFingers={orderedFingers}
              nails={nails}
              aiStudioPrompt={aiStudioPrompt}
              setAiStudioPrompt={setAiStudioPrompt}
              mobilePreview={mobilePreview}
              exploreDesigns={exploreDesigns}
              onSelectExploreDesign={(id) => {
                setAutoApplyNonce(0);
                onSelectExploreDesign(id);
              }}
              onTuneVibeClick={onTuneVibeClick}
              onSelectFinger={() => {
                setCustomerRoute('tryon');
              }}
              onTryOnClick={() => setCustomerRoute('tryon')}
              onCustomizeClick={() => setCustomerRoute('ai-create')}
              onUploadClick={() => setCustomerRoute('upload')}
              onExploreClick={(query?: string) => {
                if (query) {
                  setExploreSearch(query);
                }
                setCustomerRoute('explore');
              }}
              onFavoritesClick={() => setCustomerRoute('favorites')}
              onOpenAskFriends={() => openAskFriends()}
              onCreatePromptClick={(prompt) => {
                setAiStudioPrompt(prompt);
                setActiveSetName(prompt.slice(0, 32) || 'Custom AI Set');
                setCustomerRoute('ai-create');
              }}
              customTryOnHandUrl={customTryOnHandUrl}
              setCustomTryOnHandUrl={setCustomTryOnHandUrl}
            />
          )}

          {customerRoute === 'ai-create' && (
            <AiCreationView
              key={supabaseUser?.id ?? 'guest'}
              projectOwner={supabaseUser?.id ?? 'guest'}
              customTryOnHandUrl={customTryOnHandUrl}
              initialHandDesignUrl={aiCreationBaseImage}
              initialPrompt={aiStudioPrompt}
              hasMobileMenu={!studioViewport}
              onClearInitialPrompt={() => setAiStudioPrompt('')}
              nails={nails}
              setNails={setNails}
              onSignUpClick={() => setCustomerRoute('signup')}
              onBackToTryOn={() => setCustomerRoute('home')}
            />
          )}

          {customerRoute === 'explore' && (
            <ExploreGalleryView
              exploreDesigns={exploreDesigns}
              setExploreDesigns={setExploreDesigns}
              exploreCategory={exploreCategory}
              setExploreCategory={setExploreCategory}
              exploreSearch={exploreSearch}
              setExploreSearch={setExploreSearch}
              mobilePreview={mobilePreview}
              onUploadClick={() => setCustomerRoute('upload')}
              onSelectDesign={handlePickExploreDesign}
              onTryOnClick={() => setCustomerRoute('tryon')}
            />
          )}

          {customerRoute === 'upload' && (
            <UploadInspirationView
              isAnalyzing={isAnalyzing}
              extractionError={extractionError}
              exploreDesigns={exploreDesigns}
              onSelectExploreDesign={onSelectExploreDesign}
              onImageSelected={onImageSelectedForExtraction}
              onSampleDemoClick={onSampleExtractionDemo}
              onCancel={() => setIsAnalyzing?.(false)}
            />
          )}

          {customerRoute === 'tryon' && (
            <TryOnView
              tryOnMode={tryOnMode}
              setTryOnMode={setTryOnMode}
              cameraStatus={cameraStatus}
              cameraErrorNote={cameraErrorNote}
              capturedFrameUrl={capturedFrameUrl}
              videoRef={videoRef}
              onStartLiveCamera={onStartLiveCamera}
              onCaptureCameraFrame={onCaptureCameraFrame}
              onCancelCamera={onCancelCamera}
              tryOnView={tryOnView}
              setTryOnView={setTryOnView}
              synthesizedHandUrl={synthesizedHandUrl}
              setSynthesizedHandUrl={setSynthesizedHandUrl}
              handOrientation={handOrientation}
              setHandOrientation={setHandOrientation}
              customTryOnHandUrl={customTryOnHandUrl}
              setCustomTryOnHandUrl={setCustomTryOnHandUrl}
              overlayScale={overlayScale}
              setOverlayScale={setOverlayScale}
              overlayOffsetY={overlayOffsetY}
              setOverlayOffsetY={setOverlayOffsetY}
              tryOnZoom={tryOnZoom}
              setTryOnZoom={setTryOnZoom}
              skinToneId={skinToneId}
              setSkinToneId={setSkinToneId}
              activeSkinTone={activeSkinTone}
              orderedFingers={orderedFingers}
              nails={nails}
              setNails={setNails}
              mobilePreview={mobilePreview}
              onBackToStudioClick={() => setCustomerRoute('home')}
              onBackToHomeClick={() => setCustomerRoute('home')}
              exploreDesigns={exploreDesigns}
              onSelectExploreDesign={onSelectExploreDesign}
              activeSample={activeSample}
              activePhotoUrl={activePhotoUrl}
              activeSetName={activeSetName}
              onResetInspo={() => {
                setActivePhotoUrl?.('');
                setActiveSetId?.('');
                setSynthesizedHandUrl?.(null);
                setTryOnView?.('before');
                if (typeof window !== 'undefined') {
                  try {
                    localStorage.removeItem('finglora_synthesized_hand_url');
                  } catch {}
                }
                onResetInspo?.();
              }}
              onExploreClick={() => setCustomerRoute('explore')}
              onCustomizeWithAi={(handUrl: string) => {
                setAiCreationBaseImage(handUrl);
                setCustomerRoute('ai-create');
              }}
              onCreditPaywall={(isGuestFirst: boolean) => {
                setIsGuestFirstTry(isGuestFirst);
                setPaywallOpen(true);
              }}
              onSignUpClick={() => setCustomerRoute('signup')}
              onOpenAskFriends={(img: string, title: string) =>
                openAskFriends({ imageUrl: img, title })
              }
              autoApplyNonce={autoApplyNonce}
            />
          )}

          {(customerRoute === 'profile' || customerRoute === 'favorites' || customerRoute === 'history') && (
            <ProfileView
              userName={userName}
              setUserName={setUserName}
              userEmail={userEmail}
              userAvatarUrl={userAvatarUrl}
              setUserAvatarUrl={setUserAvatarUrl}
              userIsPro={userIsPro}
              userCredits={userCredits}
              supabaseUser={supabaseUser}
              preferredShape={preferredShape}
              setPreferredShape={setPreferredShape}
              skinToneId={skinToneId}
              setSkinToneId={setSkinToneId}
              activeSkinTone={activeSkinTone}
              activeSetName={activeSetName}
              nails={nails}
              orderedFingers={orderedFingers}
              exploreDesigns={exploreDesigns}
              setExploreDesigns={setExploreDesigns}
              onSelectExploreDesign={(id) => {
                handlePickExploreDesign(id);
                setCustomerRoute('tryon');
              }}
              onBackClick={() => setCustomerRoute('home')}
              onNavigateAiStudio={() => setCustomerRoute('ai-create')}
              onNavigateTryOn={() => setCustomerRoute('tryon')}
              onNavigateLookbook={() => setCustomerRoute('explore')}
              onTuneVibeClick={onTuneVibeClick}
              handOrientation={handOrientation}
              initialView={
                customerRoute === 'history'
                  ? 'history'
                  : customerRoute === 'favorites'
                  ? 'favorites'
                  : 'settings'
              }
              customTryOnHandUrl={customTryOnHandUrl}
              setCustomTryOnHandUrl={setCustomTryOnHandUrl}
              onLogout={onLogout || onBrandClick}
            />
          )}

          {customerRoute === 'passport' && (
            <PassportView
              activePassportCode={activePassportCode}
              activeSetName={activeSetName}
              orderedFingers={orderedFingers}
              nails={nails}
              activeSkinTone={activeSkinTone}
              handOrientation={handOrientation}
              onCopyShareLink={onCopyShareLink}
              onTryOnClick={() => setCustomerRoute('tryon')}
            />
          )}
        </div>
      </main>
      </div>

      {/* Mobile bottom navigation */}
      {!studioViewport && (() => {
        const activeNavRoute = customerRoute === 'upload' ? 'tryon' : customerRoute;

        const mobileNavTabs: {
          label: string;
          Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
          route: CustomerRoute;
        }[] = [
          { label: 'Try On', Icon: Hand, route: 'tryon' },
          { label: 'Explore', Icon: Compass, route: 'explore' },
          { label: 'Home', Icon: Home, route: 'home' },
          { label: 'Studio', Icon: Paintbrush, route: 'ai-create' },
          { label: 'History', Icon: GalleryHorizontalEnd, route: 'history' },
        ];
        const activeIndex = mobileNavTabs.findIndex(({ route }) => route === activeNavRoute);
        const ActiveIcon = mobileNavTabs[activeIndex]?.Icon;
        const activePosition = (Math.max(0, activeIndex) + 0.5) / mobileNavTabs.length;

        return (
          <nav
            className={`${mobilePreview ? 'block' : 'block md:hidden'} fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-[420px] px-3 py-1.5`}
            aria-label="Mobile Navigation"
          >
            <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full drop-shadow-[0_4px_10px_rgba(28,21,25,0.15)]">
              <defs>
                <clipPath id={`${mobileNavMaskId}-bounds`}>
                  <rect width="100%" height="100%" rx="22" />
                </clipPath>
                <filter id={`${mobileNavMaskId}-outline`}>
                  <feMorphology in="SourceAlpha" operator="erode" radius="1" result="inset" />
                  <feComposite in="SourceGraphic" in2="inset" operator="out" />
                </filter>
                <mask id={mobileNavMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
                  <rect width="100%" height="100%" fill="white" />
                  <path
                    d="M-39-4H39V0C29 0 28 10 22 18C17 25 9 29 0 29C-9 29-17 25-22 18C-28 10-29 0-39 0Z"
                    fill="black"
                    className="motion-safe:transition-[transform,opacity] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      transformBox: 'view-box',
                      transform: `translateX(calc(${activePosition * 100}% + ${12 - activePosition * 24}px))`,
                      opacity: ActiveIcon ? 1 : 0,
                    }}
                  />
                </mask>
                <mask id={`${mobileNavMaskId}-edge`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
                  <g filter={`url(#${mobileNavMaskId}-outline)`}>
                    <rect width="100%" height="100%" rx="22" fill="white" mask={`url(#${mobileNavMaskId})`} />
                  </g>
                </mask>
              </defs>
              <rect width="100%" height="100%" rx="22" fill="white" mask={`url(#${mobileNavMaskId})`} />
              <g mask={`url(#${mobileNavMaskId}-edge)`} clipPath={`url(#${mobileNavMaskId}-bounds)`}>
                <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <foreignObject width="100" height="100">
                    <div className="relative size-full overflow-hidden">
                      <div className="mobile-nav-border-sweep" />
                    </div>
                  </foreignObject>
                </svg>
              </g>
            </svg>
            <div className="relative grid grid-cols-5">
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute left-0 top-0 z-10 flex w-1/5 justify-center motion-safe:transition-[transform,opacity] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  ActiveIcon ? 'opacity-100' : 'opacity-0'
                }`}
                style={{ transform: `translateX(${Math.max(0, activeIndex) * 100}%)` }}
              >
                <span className="grid size-11 -translate-y-[59%] place-items-center rounded-full bg-berry text-white shadow-sm">
                  {ActiveIcon && <ActiveIcon className="size-5" strokeWidth={2.25} />}
                </span>
              </div>

              {mobileNavTabs.map((tab, index) => {
                const isActive = index === activeIndex;

                return (
                  <button
                    key={tab.route}
                    type="button"
                    onClick={() => handleNavToRoute(tab.route)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative flex min-h-12 min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10px] font-medium focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-300 ${
                      isActive ? 'font-semibold text-berry-dark' : 'text-stone-600 hover:text-stone-950'
                    }`}
                  >
                    <tab.Icon
                      aria-hidden="true"
                      className={`size-[18px] motion-safe:transition-opacity motion-safe:duration-150 ${isActive ? 'opacity-0' : 'opacity-100'}`}
                      strokeWidth={1.75}
                    />
                    <span className="leading-tight">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        );
      })()}

      {/* Credit Pricing Modal */}
      <CreditPricingModal
        isOpen={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        isGuestFirstTry={isGuestFirstTry}
        onSignUpClick={() => setCustomerRoute('signup')}
      />

      {/* Global Ask Friends Compare Modal */}
      {askFriendsOpen && (
        <ComparePollModal isOpen onClose={() => setAskFriendsOpen(false)} items={askFriendsItems} />
      )}
    </div>
  );
}
