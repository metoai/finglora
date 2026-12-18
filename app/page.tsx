'use client';

import React, { useState, useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import posthog from 'posthog-js';
import { useRouter } from 'next/navigation';
import { createPassportCode } from '@/utils/passport-code';
import {
  Smartphone,
  Menu,
  X,
  Compass,
  SlidersHorizontal,
  Home,
  Monitor,
  Layers,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import {
  ExploreDesignSet,
  Finger,
  NailDesign,
  NailShape,
  SkinTonePreset,
  ToastItem,
} from '@/types/nail';
import {
  FINGER_KEYS,
  FINGER_LABELS,
  HAND_SKIN_TONES,
  INITIAL_EXPLORE_DESIGNS,
  DEFAULT_EMPTY_NAILS,
  NAIL_FINISHES,
  NAIL_PATTERNS,
  COLOR_PALETTE,
} from '@/constants/nail-data';
import { ApplyAllModal } from '@/components/common/ApplyAllModal';
import { ToastContainer } from '@/components/common/ToastContainer';
import { AuthModal } from '@/components/common/AuthModal';
import { UpgradePromptModal } from '@/components/common/UpgradePromptModal';
import { LandingSurface } from '@/components/surfaces/LandingSurface';
import { OnboardingSurface } from '@/components/surfaces/OnboardingSurface';
import type { CustomerRoute } from '@/components/surfaces/customer/CustomerSidebar';
import { subscribeToAuthChanges, getCurrentUser, clearUserLocalSessionData, signOutUser } from '@/lib/services/auth';
import { fetchExploreSets, getCachedExploreSets, getSetByPassportCode, saveUserManicureSet } from '@/lib/services/sets';
import { ensureAndFetchUserProfile, updateUserProfile } from '@/lib/services/profile';
import { uploadTryOnCapture, uploadUserHandPhoto, uploadAppliedTryOnResult, downscaleImageForVision } from '@/lib/services/storage';
import { FREE_SIGNUP_CREDITS, grantSignupCreditBonus, syncCreditsFromProfile } from '@/lib/services/credits';
import { getRuntimeOrigin } from '@/lib/site';
const CustomerApp = dynamic(() => import('@/components/surfaces/customer/CustomerApp').then((module) => module.CustomerApp), {
  loading: () => (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-8" role="status">
      <span className="sr-only">Opening Finglora…</span>
      <div aria-hidden="true" className="h-8 w-36 rounded-lg bg-stone-100" />
      <div aria-hidden="true" className="aspect-[4/3] max-h-80 rounded-3xl bg-stone-100" />
      <div aria-hidden="true" className="h-11 rounded-xl bg-stone-100" />
    </div>
  ),
});

const STUDIO_ROUTE_MAP: Record<string, CustomerRoute> = {
  favorites: 'favorites',
  saved: 'favorites',
  tryon: 'tryon',
  'try-on': 'tryon',
  explore: 'explore',
  gallery: 'explore',
  upload: 'upload',
  'ai-create': 'ai-create',
  create: 'ai-create',
  studio: 'ai-create',
  'ask-friends': 'ask-friends',
  compare: 'ask-friends',
  passport: 'passport',
  history: 'history',
  profile: 'profile',
  account: 'profile',
  home: 'home',
};

function parseCustomerRouteFromPath(pathname: string): {
  isOnboarding: boolean;
  customerRoute: CustomerRoute | null;
  pollResultId: string | null;
} {
  const rawPath = pathname.replace(/^\/+|\/+$/g, '');
  const raw = rawPath.toLowerCase();
  if (raw === 'onboarding') {
    return { isOnboarding: true, customerRoute: null, pollResultId: null };
  }
  if (raw === 'ask-friends/results' || raw.startsWith('ask-friends/results/')) {
    const segments = rawPath.split('/');
    const idParam = segments[2] || '';
    return {
      isOnboarding: false,
      customerRoute: 'ask-friends-results',
      pollResultId: /^[a-zA-Z0-9]{8}$/.test(idParam) ? idParam : null,
    };
  }
  return {
    isOnboarding: false,
    customerRoute: STUDIO_ROUTE_MAP[raw] || null,
    pollResultId: null,
  };
}

export default function FingloraApp() {
  const router = useRouter();
  // Top-level Surface & Viewport State: defaults to Finglora mobile-first landing hero
  const [surface, setSurface] = useState<'landing' | 'onboarding' | 'customer'>('landing');
  const [mobilePreview, setMobilePreview] = useState(false);
  const [switcherMenuOpen, setSwitcherMenuOpen] = useState(false);
  const [customerRoute, setCustomerRoute] = useState<CustomerRoute>('home');
  const [activePollResultId, setActivePollResultId] = useState<string | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<any>(null);
  const [isPendingStudioGate, setIsPendingStudioGate] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  // Top-level Authentication Modal State
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signup' | 'signin'>('signup');

  // User & 2-Step Visual Onboarding State
  const [userName, setUserName] = useState('Elena');
  const [userEmail, setUserEmail] = useState<string>('');
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [userIsPro, setUserIsPro] = useState(false);
  const [userCredits, setUserCredits] = useState(FREE_SIGNUP_CREDITS);
  const [postSignupPromptOpen, setPostSignupPromptOpen] = useState(false);
  const [pendingPostSignupSetId, setPendingPostSignupSetId] = useState<string | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<1 | 2>(1);
  const [onboardingSelectedIds, setOnboardingSelectedIds] = useState<string[]>(['set-blush-daisy']);
  const [preferredShape, setPreferredShape] = useState<NailShape>('almond');
  const [aiStudioPrompt, setAiStudioPrompt] = useState('');

  // Explore Gallery State
  const [exploreDesigns, setExploreDesigns] = useState<ExploreDesignSet[]>(INITIAL_EXPLORE_DESIGNS);
  const [exploreCategory, setExploreCategory] = useState('All');
  const [exploreSearch, setExploreSearch] = useState('');

  // Active Five-Finger Set State (Persisted to localStorage)
  const [activeSetId, setActiveSetId] = useState('');
  const [activePassportCode, setActivePassportCode] = useState(INITIAL_EXPLORE_DESIGNS[0]?.passportCode || 'FGL-0001');
  const [activeSetName, setActiveSetName] = useState(INITIAL_EXPLORE_DESIGNS[0]?.title || 'Natural Manicure');
  const [activePhotoUrl, setActivePhotoUrl] = useState('');
  const [handOrientation, setHandOrientation] = useState<'left' | 'right'>('right');
  const [selectedFinger, setSelectedFinger] = useState<Finger>('ring');
  const [swapMode, setSwapMode] = useState(false);
  const [swapFirstFinger, setSwapFirstFinger] = useState<Finger | null>(null);
  const [nails, setNails] = useState<Record<Finger, NailDesign>>(() =>
    INITIAL_EXPLORE_DESIGNS[0]?.nails
      ? JSON.parse(JSON.stringify(INITIAL_EXPLORE_DESIGNS[0].nails))
      : JSON.parse(JSON.stringify(DEFAULT_EMPTY_NAILS))
  );
  const [fingerHistory, setFingerHistory] = useState<Partial<Record<Finger, NailDesign[]>>>({});
  const [showApplyAllModal, setShowApplyAllModal] = useState(false);
  const hasCustomSetEditsRef = useRef(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const extractionRequestRef = useRef<AbortController | null>(null);

  const cancelExtraction = () => {
    extractionRequestRef.current?.abort();
    extractionRequestRef.current = null;
    setIsAnalyzing(false);
  };

  useEffect(() => {
    if (surface !== 'customer' || customerRoute !== 'upload') {
      cancelExtraction();
      setExtractionError(null);
    }
  }, [surface, customerRoute]);

  useEffect(() => () => extractionRequestRef.current?.abort(), []);

  // Virtual Try-On & Live Camera State
  const [tryOnMode, setTryOnMode] = useState<'camera' | 'upload' | 'sample'>('camera');
  const [cameraStatus, setCameraStatus] = useState<
    'idle' | 'starting' | 'live' | 'simulated' | 'captured'
  >('idle');
  const [cameraErrorNote, setCameraErrorNote] = useState('');
  const [capturedFrameUrl, setCapturedFrameUrl] = useState<string | null>(null);
  const [overlayScale, setOverlayScale] = useState(100);
  const [overlayOffsetY, setOverlayOffsetY] = useState(0);
  const [skinToneId, setSkinToneId] = useState('warm-ivory');
  const [customTryOnHandUrl, setCustomTryOnHandUrl] = useState<string | null>(null);
  const [synthesizedHandUrl, setSynthesizedHandUrlState] = useState<string | null>(null);

  const setSynthesizedHandUrl = (url: string | null) => {
    setSynthesizedHandUrlState(url);
    if (typeof window !== 'undefined') {
      try {
        if (url) {
          localStorage.setItem('finglora_synthesized_hand_url', url);
        } else {
          localStorage.removeItem('finglora_synthesized_hand_url');
        }
      } catch {}
    }
  };

  const handleUpdateCustomHandPhoto = (url: string | null) => {
    setCustomTryOnHandUrl(url);
    setSynthesizedHandUrl(null);
    if (typeof window !== 'undefined') {
      try {
        if (url) {
          localStorage.setItem('finglora_user_hand_photo', url);
          localStorage.setItem('finglora_custom_hand_photo', url);
          if (!supabaseUser?.id) {
            localStorage.setItem('finglora_session_owner_id', 'guest');
            localStorage.setItem('finglora_guest_hand_pending', 'true');
          }
          setTryOnMode('upload');
        } else {
          localStorage.removeItem('finglora_user_hand_photo');
          localStorage.removeItem('finglora_custom_hand_photo');
          localStorage.removeItem('finglora_guest_hand_pending');
        }
      } catch {
        // ignore storage quota error
      }
    }

    // Persist to Supabase Storage and public.profiles database table
    const syncHandToSupabase = async () => {
      try {
        const activeUserId = supabaseUser?.id || (await getCurrentUser())?.id;
        if (!activeUserId) return;
        if (url) {
          const uploadedUrl = await uploadUserHandPhoto(url, activeUserId);
          if (uploadedUrl && uploadedUrl !== url) {
            setCustomTryOnHandUrl(uploadedUrl);
            if (typeof window !== 'undefined') {
              try {
                localStorage.setItem('finglora_user_hand_photo', uploadedUrl);
                localStorage.setItem('finglora_custom_hand_photo', uploadedUrl);
              } catch {}
            }
          }
          await updateUserProfile(activeUserId, { customHandUrl: uploadedUrl });
        } else {
          await updateUserProfile(activeUserId, { customHandUrl: null });
        }
      } catch (err) {
        console.warn('Supabase profile hand photo sync failed:', err);
      }
    };
    void syncHandToSupabase();
  };
  const [tryOnView, setTryOnView] = useState<'after' | 'before'>('after');
  const [tryOnZoom, setTryOnZoom] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);



  // Toast Notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = (text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  };

  const authSeqRef = useRef(0);
  const hydratedUserIdRef = useRef<string | null>(null);
  const hydratingAuthRef = useRef<{ userId: string; promise: Promise<void> } | null>(null);
  const supabaseUserRef = useRef<any>(null);
  const surfaceRef = useRef(surface);
  surfaceRef.current = surface;
  const pendingCustomerRouteRef = useRef<CustomerRoute | null>(null);
  const pendingPollResultIdRef = useRef<string | null>(null);

  const resetReactUserState = (reloadPublicSets = false) => {
    if (hydratedUserIdRef.current) {
      // Leaving an identified session: start the next visitor clean.
      posthog.reset();
    }
    hydratedUserIdRef.current = null;
    hydratingAuthRef.current = null;
    supabaseUserRef.current = null;
    clearUserLocalSessionData(false);
    setSupabaseUser(null);
    setUserEmail('');
    setUserName('Elena');
    setUserAvatarUrl(null);
    setUserIsPro(false);
    setUserCredits(FREE_SIGNUP_CREDITS);
    setPreferredShape('almond');
    setSkinToneId('warm-ivory');
    setHandOrientation('right');
    setCustomTryOnHandUrl(null);
    setSynthesizedHandUrlState(null);
    setCapturedFrameUrl(null);
    hasCustomSetEditsRef.current = false;
    cancelExtraction();
    setExtractionError(null);
    const initialSet = INITIAL_EXPLORE_DESIGNS[0];
    setActiveSetId('');
    setActivePassportCode(initialSet?.passportCode || '');
    setActiveSetName(initialSet?.title || 'Natural Manicure');
    setActivePhotoUrl('');
    setNails(initialSet?.nails || DEFAULT_EMPTY_NAILS);
    setFingerHistory({});
    setExploreDesigns(INITIAL_EXPLORE_DESIGNS);

    if (reloadPublicSets) {
      const seq = authSeqRef.current;
      fetchExploreSets().then((sets) => {
        if (seq === authSeqRef.current && sets.length > 0) {
          setExploreDesigns(sets);
        }
      }).catch(() => {});
    }
  };

  const hydrateAuthenticatedUser = async (authUser: any) => {
    if (!authUser?.id) return;
    const inFlight = hydratingAuthRef.current;
    if (inFlight && inFlight.userId === authUser.id) {
      return inFlight.promise;
    }
    if (hydratedUserIdRef.current === authUser.id && supabaseUserRef.current?.id === authUser.id) {
      return;
    }

    const run = (async () => {
      const seq = ++authSeqRef.current;

      let pendingGuestHand: string | null = null;
      let pendingGuestResult: string | null = null;
      let pendingGuestNails: any = null;
      if (typeof window !== 'undefined') {
        try {
          const previousOwner = window.localStorage.getItem('finglora_session_owner_id');
          const isGuestOwner = !previousOwner || previousOwner === 'guest';
          const hasPendingGuestHand =
            isGuestOwner && window.localStorage.getItem('finglora_guest_hand_pending') === 'true';

          if (hasPendingGuestHand) {
            pendingGuestHand =
              window.localStorage.getItem('finglora_user_hand_photo') ||
              window.localStorage.getItem('finglora_custom_hand_photo');
          }

          if (isGuestOwner) {
            const guestSynth = window.localStorage.getItem('finglora_synthesized_hand_url');
            if (guestSynth && guestSynth.startsWith('data:image/')) {
              pendingGuestResult = guestSynth;
            }
            const savedGuestSession = window.localStorage.getItem('finglora_session_v1');
            if (savedGuestSession) {
              const parsedGuest = JSON.parse(savedGuestSession);
              if (
                parsedGuest?.nails &&
                parsedGuest?.activePassportCode &&
                parsedGuest?.hasCustomEdits
              ) {
                pendingGuestNails = parsedGuest;
              }
            }
          }

          if (previousOwner !== authUser.id) {
            clearUserLocalSessionData(false);
            setCustomTryOnHandUrl(null);
            setSynthesizedHandUrlState(null);
            setCapturedFrameUrl(null);
          }
          window.localStorage.setItem('finglora_session_owner_id', authUser.id);
        } catch {
          // Ignore storage errors
        }
      }

      supabaseUserRef.current = authUser;
      setSupabaseUser(authUser);
      hydratedUserIdRef.current = authUser.id;
      try {
        // Switching directly between accounts: reset before identifying the new one.
        if (posthog.get_property('$user_state') === 'identified' && posthog.get_distinct_id() !== authUser.id) {
          posthog.reset();
        }
        const personProps: Record<string, string> = {};
        if (authUser.email) personProps.email = authUser.email;
        const authName = authUser.user_metadata?.full_name || authUser.user_metadata?.name;
        if (authName) personProps.name = authName;
        posthog.identify(authUser.id, personProps);
      } catch {
        // Analytics must never break sign-in
      }
      hasCustomSetEditsRef.current = false;

      const cachedSets = getCachedExploreSets(authUser.id);
      setExploreDesigns(cachedSets?.length ? cachedSets : INITIAL_EXPLORE_DESIGNS);
      const userSetsPromise = fetchExploreSets(authUser.id).catch(() => []);

      // Bound profile fetch so slow REST responses never trap users on "Opening Finglora..."
      const profile = await Promise.race([
        ensureAndFetchUserProfile(authUser).catch(() => null),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);
      if (seq !== authSeqRef.current) return;

      const verifiedEmail = profile?.email || authUser.email || '';
      setUserEmail(verifiedEmail);
      if (verifiedEmail && typeof window !== 'undefined') {
        try {
          localStorage.setItem('finglora_user_email', verifiedEmail);
        } catch {}
      }

      const metaName = authUser.user_metadata?.full_name || authUser.user_metadata?.name;
      const resolvedName =
        profile?.displayName ||
        metaName ||
        (verifiedEmail ? verifiedEmail.split('@')[0] : 'Elena');
      setUserName(resolvedName);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('finglora_user_display_name', resolvedName);
        } catch {}
      }

      const metaAvatar =
        authUser.user_metadata?.avatar_url || authUser.user_metadata?.picture || null;
      const resolvedAvatar = profile?.avatarUrl || metaAvatar || null;
      setUserAvatarUrl(resolvedAvatar);
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('finglora_custom_avatar_photo');
          if (resolvedAvatar) {
            localStorage.setItem('finglora_avatar_url', resolvedAvatar);
          } else {
            localStorage.removeItem('finglora_avatar_url');
          }
          window.dispatchEvent(new Event('finglora_avatar_updated'));
        } catch {}
      }

      const resolvedIsPro = Boolean(profile?.isPro);
      const resolvedCredits = profile?.credits ?? 0;
      setUserIsPro(resolvedIsPro);
      setUserCredits(resolvedCredits);
      if (!profile) {
        syncCreditsFromProfile(resolvedIsPro, resolvedCredits);
      }

      setPreferredShape(profile?.preferredShape || 'almond');
      setSkinToneId(profile?.skinToneId || 'warm-ivory');
      setHandOrientation(profile?.handOrientation || 'right');

      // Apply user's stored hand photo (or pending guest hand) immediately, migrating uploads asynchronously
      if (profile?.customHandUrl) {
        setCustomTryOnHandUrl(profile.customHandUrl);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('finglora_user_hand_photo', profile.customHandUrl);
            localStorage.setItem('finglora_custom_hand_photo', profile.customHandUrl);
            localStorage.removeItem('finglora_guest_hand_pending');
          } catch {}
        }
      } else if (pendingGuestHand) {
        setCustomTryOnHandUrl(pendingGuestHand);
      } else {
        setCustomTryOnHandUrl(null);
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('finglora_user_hand_photo');
            localStorage.removeItem('finglora_custom_hand_photo');
            localStorage.removeItem('finglora_synthesized_hand_url');
            localStorage.removeItem('finglora_ai_base_hand_image');
            localStorage.removeItem('finglora_guest_hand_pending');
          } catch {}
        }
      }

      // Send welcome email and prompt for plans once for newly created accounts only
      if (typeof window !== 'undefined') {
        const createdAtMs = authUser.created_at ? new Date(authUser.created_at).getTime() : 0;
        const isFreshAccount = createdAtMs > 0 && Date.now() - createdAtMs < 5 * 60 * 1000;
        if (isFreshAccount) {
          const welcomeKey = `finglora_welcome_sent_${authUser.id}`;
          if (verifiedEmail && !localStorage.getItem(welcomeKey)) {
            localStorage.setItem(welcomeKey, 'true');
            fetch('/api/email/welcome', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                email: verifiedEmail,
                name: resolvedName,
              }),
            }).catch((err) => console.warn('Welcome email error:', err));
          }
          const promptKey = `finglora_post_signup_prompt_seen_${authUser.id}`;
          if (!localStorage.getItem(promptKey)) {
            localStorage.setItem(promptKey, '1');
            window.setTimeout(() => {
              if (seq === authSeqRef.current) setPostSignupPromptOpen(true);
            }, 700);
          }
        }
      }

      // Finish catalog fetch and guest migrations asynchronously so Studio opens without blocking
      void (async () => {
        const userSets = await userSetsPromise;
        if (seq !== authSeqRef.current) return;
        if (userSets && userSets.length > 0) {
          setExploreDesigns(userSets);
        }

        if (!profile?.customHandUrl && pendingGuestHand) {
          try {
            const uploadedUrl = await uploadUserHandPhoto(pendingGuestHand, authUser.id);
            if (seq !== authSeqRef.current) return;
            const finalUrl = uploadedUrl || pendingGuestHand;
            await updateUserProfile(authUser.id, { customHandUrl: finalUrl });
            if (seq !== authSeqRef.current) return;
            setCustomTryOnHandUrl(finalUrl);
            if (typeof window !== 'undefined') {
              try {
                localStorage.setItem('finglora_user_hand_photo', finalUrl);
                localStorage.setItem('finglora_custom_hand_photo', finalUrl);
                localStorage.removeItem('finglora_guest_hand_pending');
              } catch {}
            }
          } catch (err) {
            console.warn('Guest hand migration failed:', err);
          }
        }

        if (seq !== authSeqRef.current) return;

        if (pendingGuestNails) {
          try {
            await saveUserManicureSet({
              userId: authUser.id,
              passportCode: pendingGuestNails.activePassportCode,
              title: pendingGuestNails.activeSetName || 'My Custom Set',
              photoUrl:
                pendingGuestNails.activePhotoUrl ||
                '/assets/designs/glazed_pearl_almond_01.webp',
              nails: pendingGuestNails.nails,
            });
          } catch {
            // ignore migration error
          }
        }

        if (seq !== authSeqRef.current) return;

        if (pendingGuestResult) {
          try {
            const uploadedTryOnUrl = await uploadAppliedTryOnResult({
              imageDataUrl: pendingGuestResult,
              userId: authUser.id,
              skinToneId: profile?.skinToneId || 'warm-ivory',
              mode: pendingGuestHand ? 'upload' : 'sample',
            });
            if (seq === authSeqRef.current && uploadedTryOnUrl) {
              setSynthesizedHandUrl(uploadedTryOnUrl);
            }
          } catch {
            // ignore migration error
          }
        }
      })();
    })();

    hydratingAuthRef.current = { userId: authUser.id, promise: run };
    try {
      await run;
    } finally {
      if (hydratingAuthRef.current?.promise === run) {
        hydratingAuthRef.current = null;
      }
    }
  };

  // Hydrate Design Session from localStorage (landing/onboarding hand only) and verified Supabase Auth on Mount
  useEffect(() => {
    let active = true;
    let authEventVersion = 0;
    let authEventTimer: ReturnType<typeof setTimeout> | undefined;

    // Instant paint for curated sets from sessionStorage/memory cache while auth bootstraps
    const initialCached = getCachedExploreSets();
    if (initialCached && initialCached.length > 0) {
      setExploreDesigns(initialCached);
    }

    const urlParams =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const initialParsed =
      typeof window !== 'undefined'
        ? parseCustomerRouteFromPath(window.location.pathname)
        : { isOnboarding: false, customerRoute: null, pollResultId: null };

    if (typeof window !== 'undefined' && urlParams?.get('signup') === '1') {
      setAuthModalMode('signup');
      setAuthModalOpen(true);
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('signup');
        window.history.replaceState(window.history.state, '', cleanUrl);
      } catch {}
    }

    if (typeof window !== 'undefined' && (urlParams?.get('billing') === 'return' || urlParams?.get('billing') === 'test-return')) {
      const paymentStatus = urlParams.get('status')?.toLowerCase();
      if (!paymentStatus || paymentStatus === 'succeeded' || paymentStatus === 'active') {
        showToast('Payment received! Your credit balance is syncing.');
      }
      try {
        const cleanUrl = new URL(window.location.href);
        ['billing', 'payment_id', 'subscription_id', 'status'].forEach((param) =>
          cleanUrl.searchParams.delete(param)
        );
        window.history.replaceState(window.history.state, '', cleanUrl);
      } catch {}
    }

    if (initialParsed.isOnboarding) {
      setSurface('onboarding');
    } else if (initialParsed.customerRoute) {
      pendingCustomerRouteRef.current = initialParsed.customerRoute;
      pendingPollResultIdRef.current = initialParsed.pollResultId;
      setIsPendingStudioGate(true);
    }

    const urlSetId = urlParams?.get('set') || null;
    const urlTitleRaw = urlParams?.get('title')?.trim().slice(0, 100) || null;
    const urlInspoImgRaw = urlParams?.get('inspo_img')?.trim().slice(0, 2048) || null;
    let urlInspoImg: string | null = null;
    if (urlInspoImgRaw) {
      if (urlInspoImgRaw.startsWith('/assets/')) {
        urlInspoImg = urlInspoImgRaw;
      } else {
        try {
          const parsedUrl = new URL(urlInspoImgRaw);
          if (parsedUrl.protocol === 'https:' && !parsedUrl.username && !parsedUrl.password) {
            urlInspoImg = parsedUrl.href;
          }
        } catch {}
      }
    }
    const urlShapeRaw = urlParams?.get('shape') || null;
    const validShapes: NailShape[] = ['almond', 'coffin', 'oval', 'square', 'stiletto'];
    const urlShape =
      urlShapeRaw && validShapes.includes(urlShapeRaw as NailShape)
        ? (urlShapeRaw as NailShape)
        : null;

    const preloadSharedLook = () => {
      if (urlShape) {
        setPreferredShape(urlShape);
      }
      const matchedSet = urlSetId
        ? INITIAL_EXPLORE_DESIGNS.find((s) => s.id === urlSetId) ||
          getCachedExploreSets()?.find((s) => s.id === urlSetId)
        : undefined;
      if (matchedSet) {
        hasCustomSetEditsRef.current = false;
        setActiveSetId(matchedSet.id);
        setActivePassportCode(matchedSet.passportCode);
        setActiveSetName(matchedSet.title);
        setActivePhotoUrl(matchedSet.photoUrl);
        const nextNails = JSON.parse(JSON.stringify(matchedSet.nails)) as Record<Finger, NailDesign>;
        if (urlShape) {
          FINGER_KEYS.forEach((f) => {
            if (nextNails[f]) nextNails[f].shape = urlShape;
          });
        }
        setNails(nextNails);
        showToast(`Loaded ${matchedSet.title}${urlShape ? ` (${urlShape})` : ''}`);
      } else if (urlInspoImg) {
        hasCustomSetEditsRef.current = false;
        setActiveSetId('');
        setActivePhotoUrl(urlInspoImg);
        setActiveSetName(urlTitleRaw || 'Shared Look');
        setSynthesizedHandUrl(null);
        setTryOnView('before');
        if (urlShape) {
          setNails((prev) => {
            const nextNails = JSON.parse(JSON.stringify(prev)) as Record<Finger, NailDesign>;
            FINGER_KEYS.forEach((f) => {
              if (nextNails[f]) nextNails[f].shape = urlShape;
            });
            return nextNails;
          });
        }
        showToast(`Loaded ${urlTitleRaw || 'Shared Look'}`);
      }
    };

    const finishStudioGate = () => {
      if (!active) return;
      setIsPendingStudioGate(false);
      setAuthChecked(true);
    };

    const openAuthenticatedCustomerSurface = (
      targetRoute: CustomerRoute,
      targetPollId: string | null = null,
      replaceUrl = true
    ) => {
      pendingCustomerRouteRef.current = null;
      pendingPollResultIdRef.current = null;
      if (targetPollId) setActivePollResultId(targetPollId);
      setCustomerRoute(targetRoute);
      surfaceRef.current = 'customer';
      setSurface('customer');
      if (replaceUrl && typeof window !== 'undefined') {
        const targetPath =
          targetRoute === 'home'
            ? '/'
            : targetRoute === 'ask-friends-results'
              ? targetPollId
                ? `/ask-friends/results/${encodeURIComponent(targetPollId)}`
                : '/ask-friends/results'
              : `/${targetRoute}`;
        if (window.location.pathname !== targetPath) {
          try {
            window.history.replaceState(
              { surface: 'customer', route: targetRoute },
              '',
              targetPath
            );
          } catch {}
        }
      }
    };

    const bootstrapSession = async () => {
      const version = authEventVersion;
      const verifiedUser = await getCurrentUser().catch(() => null);
      if (!active || version !== authEventVersion) return;

      const passportCode = urlParams?.get('passport') || urlParams?.get('code');

      if (verifiedUser) {
        await hydrateAuthenticatedUser(verifiedUser);
        if (!active || version !== authEventVersion) return;

        if (passportCode) {
          const foundSet = await getSetByPassportCode(passportCode).catch(() => null);
          if (!active || version !== authEventVersion) return;
          if (foundSet) {
            hasCustomSetEditsRef.current = false;
            setActiveSetId(foundSet.id);
            setActivePassportCode(foundSet.passportCode);
            setActiveSetName(foundSet.title);
            setActivePhotoUrl(foundSet.photoUrl);
            setNails(foundSet.nails);
            showToast(`Loaded Design Passport #${foundSet.passportCode}`);
            openAuthenticatedCustomerSurface('tryon');
            finishStudioGate();
            return;
          }
        }

        if (urlSetId || urlInspoImg || urlShape) {
          preloadSharedLook();
          openAuthenticatedCustomerSurface('tryon');
          finishStudioGate();
          return;
        }

        const targetRoute = pendingCustomerRouteRef.current || initialParsed.customerRoute;
        const targetPollId = pendingPollResultIdRef.current ?? initialParsed.pollResultId;
        if (targetRoute) {
          if (targetRoute === 'tryon') {
            setActiveSetId('');
            setActivePhotoUrl('');
            setSynthesizedHandUrl(null);
            setTryOnView('before');
          }
          openAuthenticatedCustomerSurface(targetRoute, targetPollId);
        }
        finishStudioGate();
        return;
      }

      const redirectUnauthenticatedGate = () => {
        if (urlSetId || urlInspoImg || urlShape) {
          preloadSharedLook();
          pendingCustomerRouteRef.current = 'tryon';
          try {
            window.history.replaceState({ surface: 'landing' }, '', '/');
          } catch {}
          surfaceRef.current = 'landing';
          setSurface('landing');
          setAuthModalMode('signup');
          setAuthModalOpen(true);
          return true;
        }
        const currentParsed =
          typeof window !== 'undefined'
            ? parseCustomerRouteFromPath(window.location.pathname)
            : { isOnboarding: false, customerRoute: null, pollResultId: null };
        if (currentParsed.customerRoute) {
          pendingCustomerRouteRef.current = currentParsed.customerRoute;
          pendingPollResultIdRef.current = currentParsed.pollResultId;
          try {
            window.history.replaceState({ surface: 'landing' }, '', '/');
          } catch {}
          surfaceRef.current = 'landing';
          setSurface('landing');
          setAuthModalMode('signup');
          setAuthModalOpen(true);
          return true;
        }
        return false;
      };

      // Unauthenticated visitor: never open guest Customer Studio dashboard
      finishStudioGate();

      if (passportCode) {
        router.replace(`/p/${encodeURIComponent(passportCode)}`);
        return;
      }

      redirectUnauthenticatedGate();

      // Unauthenticated visitor: restore local workspace ONLY if it belongs to guest
      try {
        const ownerId = window.localStorage.getItem('finglora_session_owner_id');
        if (ownerId && ownerId !== 'guest') {
          // Stale signed-out account leftovers — clear completely
          clearUserLocalSessionData(false);
        } else {
          const saved = window.localStorage.getItem('finglora_session_v1');
          if (saved && !urlSetId && !urlInspoImg) {
            const parsed = JSON.parse(saved);
            if (parsed.nails) setNails(parsed.nails);
            if (parsed.activeSetName) setActiveSetName(parsed.activeSetName);
            if (parsed.activeSetId) setActiveSetId(parsed.activeSetId);
            if (parsed.activePassportCode) setActivePassportCode(parsed.activePassportCode);
            if (parsed.activePhotoUrl) setActivePhotoUrl(parsed.activePhotoUrl);
            if (parsed.preferredShape && !urlShape) setPreferredShape(parsed.preferredShape);
            if (parsed.userName) setUserName(parsed.userName);
          }
          const savedHand =
            window.localStorage.getItem('finglora_user_hand_photo') ||
            window.localStorage.getItem('finglora_custom_hand_photo');
          if (savedHand) {
            setCustomTryOnHandUrl(savedHand);
          }
        }
      } catch {
        // Ignore storage errors
      }

      // Fetch public curated explore sets
      fetchExploreSets().then((sets) => {
        if (active && version === authEventVersion && sets.length > 0) {
          setExploreDesigns(sets);
        }
      }).catch(() => {});
    };

    void bootstrapSession().catch((error) => {
      finishStudioGate();
      console.warn('Could not restore the session:', error);
    });

    const redirectIfStillOnGatedPath = () => {
      if (typeof window === 'undefined') return;
      const currentParsed = parseCustomerRouteFromPath(window.location.pathname);
      if (!currentParsed.customerRoute) return;
      pendingCustomerRouteRef.current = currentParsed.customerRoute;
      pendingPollResultIdRef.current = currentParsed.pollResultId;
      try {
        window.history.replaceState({ surface: 'landing' }, '', '/');
      } catch {}
      setAuthModalMode('signup');
      setAuthModalOpen(true);
    };

    const subscription = subscribeToAuthChanges((event, session) => {
      if (!active || event === 'INITIAL_SESSION') return;
      if (event !== 'SIGNED_OUT' && session?.user?.id === hydratedUserIdRef.current) {
        if (pendingCustomerRouteRef.current && surfaceRef.current !== 'customer') {
          const targetRoute = pendingCustomerRouteRef.current;
          const targetPollId = pendingPollResultIdRef.current;
          openAuthenticatedCustomerSurface(targetRoute, targetPollId);
        }
        finishStudioGate();
        return;
      }

      const version = ++authEventVersion;
      clearTimeout(authEventTimer);

      if (event === 'SIGNED_OUT' || !session?.user) {
        authSeqRef.current++;
        pendingCustomerRouteRef.current = null;
        pendingPollResultIdRef.current = null;
        resetReactUserState(true);
        surfaceRef.current = 'landing';
        setSurface('landing');
        redirectIfStillOnGatedPath();
        finishStudioGate();
        return;
      }

      // Run Supabase calls after its auth callback returns.
      authEventTimer = setTimeout(async () => {
        try {
          const verifiedUser = await getCurrentUser().catch(() => null);
          if (!active || version !== authEventVersion) return;
          if (!verifiedUser || verifiedUser.id !== session.user.id) {
            authSeqRef.current++;
            resetReactUserState(true);
            surfaceRef.current = 'landing';
            setSurface('landing');
            redirectIfStillOnGatedPath();
            finishStudioGate();
            return;
          }
          await hydrateAuthenticatedUser(verifiedUser);
          if (!active || version !== authEventVersion) return;
          const pendingRoute = pendingCustomerRouteRef.current;
          const shouldOpenCustomer =
            Boolean(pendingRoute) ||
            Boolean(initialParsed.customerRoute) ||
            (event === 'SIGNED_IN' && surfaceRef.current !== 'customer');
          if (shouldOpenCustomer) {
            const targetRoute = pendingRoute || initialParsed.customerRoute || 'home';
            const targetPollId = pendingPollResultIdRef.current ?? initialParsed.pollResultId;
            openAuthenticatedCustomerSurface(targetRoute, targetPollId);
          }
          finishStudioGate();
        } catch (error) {
          if (active && version === authEventVersion) {
            finishStudioGate();
          }
          console.warn('Could not update the session:', error);
        }
      }, 0);
    });

    return () => {
      active = false;
      clearTimeout(authEventTimer);
      subscription?.unsubscribe();
    };
  }, []);

  // Persist Design Session to localStorage and debounced Supabase sync (only after real custom edits)
  useEffect(() => {
    try {
      const safeLocalPhotoUrl =
        activePhotoUrl && activePhotoUrl.startsWith('data:') && activePhotoUrl.length > 8192
          ? ''
          : activePhotoUrl;
      window.localStorage.setItem(
        'finglora_session_v1',
        JSON.stringify({
          nails,
          activeSetName,
          activeSetId,
          activePassportCode,
          activePhotoUrl: safeLocalPhotoUrl,
          preferredShape,
          userName,
          hasCustomEdits: hasCustomSetEditsRef.current,
        })
      );
    } catch {
      // Ignore storage quota errors
    }

    // Debounced sync to Supabase ONLY if user is authenticated AND actually customized a set
    if (supabaseUser?.id && hasCustomSetEditsRef.current) {
      const timer = setTimeout(() => {
        saveUserManicureSet({
          userId: supabaseUser.id,
          passportCode: activePassportCode,
          title: activeSetName,
          photoUrl: activePhotoUrl,
          nails,
          skinToneId,
        })
          .then((savedSet) => {
            hasCustomSetEditsRef.current = false;
            if (savedSet?.passportCode && savedSet.passportCode !== activePassportCode) {
              setActivePassportCode(savedSet.passportCode);
            }
          })
          .catch((err) => console.warn('Supabase auto-save skipped:', err.message));
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [nails, activeSetName, activeSetId, activePassportCode, activePhotoUrl, preferredShape, userName, supabaseUser, skinToneId]);

  // Camera Cleanup Helper
  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopCameraStream();
  }, []);

  useEffect(() => {
    if (cameraStatus === 'live' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraStatus, tryOnMode]);

  const startLiveCamera = async () => {
    stopCameraStream();
    setTryOnMode('camera');
    setCameraStatus('starting');
    setCameraErrorNote('');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('simulated');
      setCameraErrorNote('Camera API unavailable: Interactive Camera Simulator active');
      showToast('Using Interactive Camera Simulator');
      return;
    }

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setCameraStatus('live');
      showToast('Live camera active. Align your fingers with the guide.');
    } catch {
      setCameraStatus('simulated');
      setCameraErrorNote('Camera permission blocked: Interactive Camera Simulator active');
      showToast('Camera blocked: switched to Interactive Camera Simulator');
    }
  };

  const captureCameraFrame = () => {
    if (cameraStatus === 'live' && videoRef.current && videoRef.current.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const frame = canvas.toDataURL('image/jpeg', 0.92);
        setCapturedFrameUrl(frame);
        // Persist frame to Supabase Storage
        uploadTryOnCapture(frame, supabaseUser?.id).catch(() => {});
      }
    } else {
      setCapturedFrameUrl(null);
    }
    stopCameraStream();
    setCameraStatus('captured');
    setTryOnView('after');
    showToast('Hand captured! Five custom nails mapped onto your hand.');
  };

  const orderedFingers =
    handOrientation === 'left' ? [...FINGER_KEYS].reverse() : [...FINGER_KEYS];
  const activeSample = activeSetId
    ? exploreDesigns.find((d) => d.id === activeSetId) || INITIAL_EXPLORE_DESIGNS.find((d) => d.id === activeSetId)
    : undefined;
  const activeSkinTone: SkinTonePreset =
    HAND_SKIN_TONES.find((t) => t.id === skinToneId) || HAND_SKIN_TONES[1];

  // Handle browser Back/Forward navigation without allowing unauthenticated Customer Studio access
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = (e: PopStateEvent) => {
      const parsed = parseCustomerRouteFromPath(window.location.pathname);

      if (e.state?.surface === 'customer' || parsed.customerRoute) {
        const targetRoute = (e.state?.route as CustomerRoute | undefined) || parsed.customerRoute || 'home';
        const targetPollId =
          typeof e.state?.pollId === 'string'
            ? e.state.pollId
            : parsed.pollResultId;

        if (!supabaseUserRef.current) {
          pendingCustomerRouteRef.current = targetRoute;
          pendingPollResultIdRef.current = targetPollId || null;
          try {
            window.history.replaceState({ surface: 'landing' }, '', '/');
          } catch {}
          setSurface('landing');
          setAuthModalMode('signup');
          setAuthModalOpen(true);
          return;
        }

        if (typeof targetPollId === 'string' || targetPollId === null) {
          setActivePollResultId(targetPollId);
        }
        setCustomerRoute(targetRoute);
        setSurface('customer');
        return;
      }

      if (e.state?.surface === 'onboarding' || parsed.isOnboarding) {
        setSurface('onboarding');
        return;
      }

      setSurface('landing');
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Action Helpers
  const openCustomerRouteOrAuth = (
    route: CustomerRoute,
    mode: 'signup' | 'signin' = 'signup',
    pollResultId: string | null = null
  ) => {
    if (supabaseUserRef.current) {
      if (pollResultId) setActivePollResultId(pollResultId);
      navigateCustomer(route);
      return;
    }
    pendingCustomerRouteRef.current = route;
    pendingPollResultIdRef.current = pollResultId;
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const navigateCustomer = (route: CustomerRoute, updateUrl = true) => {
    if (!supabaseUserRef.current) {
      openCustomerRouteOrAuth(route);
      return;
    }

    if (customerRoute === 'tryon' && route !== 'tryon') {
      stopCameraStream();
      setSynthesizedHandUrl(null);
      setCapturedFrameUrl(null);
      setActiveSetId('');
      setActivePhotoUrl('');
      setTryOnView('after');
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('finglora_synthesized_hand_url');
        } catch {}
      }
    }
    setCustomerRoute(route);
    setSwapMode(false);
    setSwapFirstFinger(null);
    surfaceRef.current = 'customer';
    setSurface('customer');
    if (updateUrl && typeof window !== 'undefined') {
      const path =
        route === 'home'
          ? '/'
          : route === 'ask-friends-results'
            ? activePollResultId
              ? `/ask-friends/results/${encodeURIComponent(activePollResultId)}`
              : '/ask-friends/results'
            : `/${route}`;
      if (window.location.pathname !== path) {
        window.history.pushState(
          {
            surface: 'customer',
            route,
            ...(route === 'ask-friends-results' ? { pollId: activePollResultId } : {}),
          },
          '',
          path
        );
      }
    }
  };

  const openPollResultsPage = (pollId: string, updateUrl = true) => {
    if (!supabaseUserRef.current) {
      openCustomerRouteOrAuth('ask-friends-results', 'signup', pollId);
      return;
    }

    setActivePollResultId(pollId);
    setCustomerRoute('ask-friends-results');
    setSwapMode(false);
    setSwapFirstFinger(null);
    surfaceRef.current = 'customer';
    setSurface('customer');
    if (updateUrl && typeof window !== 'undefined') {
      const path = `/ask-friends/results/${encodeURIComponent(pollId)}`;
      if (window.location.pathname !== path) {
        window.history.pushState(
          { surface: 'customer', route: 'ask-friends-results', pollId },
          '',
          path
        );
      }
    }
  };

  const handleResetInspo = () => {
    setActiveSetId('');
    setActivePhotoUrl('');
    setSynthesizedHandUrl(null);
    setTryOnView('before');
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('finglora_synthesized_hand_url');
      } catch {}
    }
  };

  const navigateSurface = (nextSurface: 'landing' | 'onboarding' | 'customer', nextRoute?: CustomerRoute, updateUrl = true) => {
    if (nextSurface === 'customer' && !supabaseUserRef.current) {
      openCustomerRouteOrAuth(nextRoute || 'home');
      return;
    }

    if (nextSurface !== 'customer' || (customerRoute === 'tryon' && nextRoute && nextRoute !== 'tryon')) {
      stopCameraStream();
      setSynthesizedHandUrl(null);
      setCapturedFrameUrl(null);
      setActiveSetId('');
      setActivePhotoUrl('');
      setTryOnView('after');
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem('finglora_synthesized_hand_url');
        } catch {}
      }
    }
    surfaceRef.current = nextSurface;
    setSurface(nextSurface);
    if (nextRoute) setCustomerRoute(nextRoute);
    if (updateUrl && typeof window !== 'undefined') {
      let path = '/';
      if (nextSurface === 'onboarding') path = '/onboarding';
      else if (nextSurface === 'customer') path = (nextRoute || customerRoute) === 'home' ? '/' : `/${nextRoute || customerRoute}`;
      if (window.location.pathname !== path) {
        window.history.pushState({ surface: nextSurface, route: nextRoute || customerRoute }, '', path);
      }
    }
  };

  const completeAuthenticatedNavigation = async () => {
    const verifiedUser = supabaseUserRef.current || (await getCurrentUser().catch(() => null));
    if (verifiedUser) {
      await hydrateAuthenticatedUser(verifiedUser);
    }
    if (!supabaseUserRef.current) {
      setIsPendingStudioGate(false);
      setAuthChecked(true);
      showToast('Please verify your session and sign in again.');
      return;
    }
    const targetRoute = pendingCustomerRouteRef.current || 'home';
    const targetPollId = pendingPollResultIdRef.current;
    pendingCustomerRouteRef.current = null;
    pendingPollResultIdRef.current = null;
    if (targetPollId) setActivePollResultId(targetPollId);
    surfaceRef.current = 'customer';
    setIsPendingStudioGate(false);
    setAuthChecked(true);
    navigateCustomer(targetRoute);
  };

  const handleAuthSignUpSuccess = ({ name, email }: { name: string; email: string }) => {
    const chosenName = (name || '').trim() || (email ? email.split('@')[0] : 'Elena');
    setUserName(chosenName);
    if (typeof window !== 'undefined' && email) {
      try {
        localStorage.setItem('finglora_user_email', email);
        localStorage.setItem('finglora_user_display_name', chosenName);
      } catch {}
    }
    grantSignupCreditBonus();
    posthog.capture('user_signed_up', { method: 'email_password' });
    showToast(`Account created, ${chosenName}! ${FREE_SIGNUP_CREDITS} Free Try-On Credits added.`);
    void completeAuthenticatedNavigation();
  };

  const handleAuthSignInSuccess = (user?: { email?: string }) => {
    const email = user?.email || '';
    if (email && typeof window !== 'undefined') {
      try {
        localStorage.setItem('finglora_user_email', email);
      } catch {}
    }
    posthog.capture('user_logged_in');
    showToast('Welcome back! Loading your profile...');
    void completeAuthenticatedNavigation();
  };

  const handleSignOutReset = async () => {
    posthog.capture('user_signed_out');
    try {
      await signOutUser();
    } catch {
      // ignore signOut network errors, still reset local state
    }
    authSeqRef.current++;
    pendingCustomerRouteRef.current = null;
    pendingPollResultIdRef.current = null;
    resetReactUserState(true);
    navigateSurface('landing');
    showToast('Signed out cleanly.');
  };

  const handleExtractInspiration = async (file: File) => {
    cancelExtraction();
    setExtractionError(null);
    if ((file.type && !file.type.startsWith('image/')) || file.type === 'image/svg+xml' || !file.size) {
      setExtractionError('Choose a photo that clearly shows the nails.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setExtractionError('Choose a photo smaller than 20 MB.');
      return;
    }

    const controller = new AbortController();
    extractionRequestRef.current = controller;
    setIsAnalyzing(true);
    const timeout = setTimeout(() => controller.abort(), 35_000);

    try {
      const imageBase64 = await downscaleImageForVision(file, 1280, 0.9);
      if (extractionRequestRef.current !== controller) return;
      if (!imageBase64) throw new Error('Could not open this photo. Try a JPG, PNG, or WebP image.');

      const response = await fetch('/api/extract-nails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, generateImages: false }),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (extractionRequestRef.current !== controller) return;

      if (!response.ok || !result?.success) {
        const message = response.status === 429
          ? 'Finglora is busy. Give it a moment, then try again.'
          : response.status === 422
            ? 'We couldn’t see enough nail detail. Try a closer, well-lit photo.'
            : 'We couldn’t read the design this time. Try again or choose another photo.';
        throw new Error(message);
      }

      const extracted = result.data?.nails;
      if (!extracted || !FINGER_KEYS.every((finger) => extracted[finger])) {
        throw new Error('We couldn’t read the full design. Try a photo that shows more of the nails.');
      }

      const nextNails = { ...DEFAULT_EMPTY_NAILS };
      for (const finger of FINGER_KEYS) {
        nextNails[finger] = { ...DEFAULT_EMPTY_NAILS[finger], ...extracted[finger], status: 'detected' };
      }

      hasCustomSetEditsRef.current = false;
      setActiveSetId(`custom-${crypto.randomUUID()}`);
      setActivePassportCode(createPassportCode());
      setActiveSetName((typeof result.data.title === 'string' && result.data.title.trim()) || 'Custom Inspo Look');
      setActivePhotoUrl(imageBase64);
      setSynthesizedHandUrl(null);
      setNails(nextNails);
      setFingerHistory({});
      setSelectedFinger('ring');
      setTryOnView('before');
      posthog.capture('inspiration_photo_analyzed', {
        inferred_finger_count: Array.isArray(result.data.inferredFingers) ? result.data.inferredFingers.length : 0,
      });
      if (Array.isArray(result.data.inferredFingers) && result.data.inferredFingers.length > 0) {
        showToast('Some nails were hidden. Finglora will use the visible nails as a guide.');
      }
      navigateCustomer('tryon');
    } catch (error) {
      if (extractionRequestRef.current !== controller) return;
      setExtractionError(controller.signal.aborted
        ? 'This took a little too long. Please try again.'
        : error instanceof TypeError
          ? 'Could not connect. Check your connection and try again.'
          : error instanceof Error ? error.message : 'Could not read this photo. Please try again.');
    } finally {
      clearTimeout(timeout);
      if (extractionRequestRef.current === controller) {
        extractionRequestRef.current = null;
        setIsAnalyzing(false);
      }
    }
  };

  const handleOnboardingSelectSet = (setId: string, customUrl?: string) => {
    const found = exploreDesigns.find((d) => d.id === setId) || exploreDesigns[0];
    hasCustomSetEditsRef.current = Boolean(customUrl);
    setActiveSetId(found.id);
    setActivePassportCode(found.passportCode);
    setActiveSetName(customUrl ? 'Custom Inspo Look' : found.title);
    setActivePhotoUrl(customUrl || found.photoUrl);
    setSynthesizedHandUrl(null);
    const cloned = JSON.parse(JSON.stringify(found.nails)) as Record<Finger, NailDesign>;
    FINGER_KEYS.forEach((fk) => {
      cloned[fk].shape = preferredShape;
    });
    setNails(cloned);
  };

  const handleOnboardingTryOnCamera = () => {
    if (!supabaseUserRef.current) {
      openCustomerRouteOrAuth('tryon');
      return;
    }
    setSurface('customer');
    setCustomerRoute('tryon');
    startLiveCamera();
    showToast('Live AR Camera active! Custom nails mapped to hand.');
  };

  const handleOnboardingTryOnHandPhoto = (customUrl?: string) => {
    if (customUrl) setCustomTryOnHandUrl(customUrl);
    if (!supabaseUserRef.current) {
      openCustomerRouteOrAuth('tryon');
      return;
    }
    setSurface('customer');
    setCustomerRoute('tryon');
    setTryOnMode(customUrl ? 'upload' : 'sample');
    showToast('Virtual Try-On ready! Previewing on hand.');
  };

  const completeVisualOnboarding = (skipped = false) => {
    const chosenId =
      pendingPostSignupSetId || onboardingSelectedIds[0] || exploreDesigns[0].id;
    const matched =
      exploreDesigns.find((d) => d.id === chosenId) || exploreDesigns[0];
    setActiveSetId(matched.id);
    setActivePassportCode(matched.passportCode);
    setActiveSetName(matched.title);
    setActivePhotoUrl(matched.photoUrl);
    setSynthesizedHandUrl(null);
    const cloned = JSON.parse(JSON.stringify(matched.nails)) as Record<Finger, NailDesign>;
    FINGER_KEYS.forEach((fk) => {
      cloned[fk].shape = preferredShape;
    });
    setNails(cloned);
    setFingerHistory({});
    setSelectedFinger('ring');
    setPendingPostSignupSetId(null);
    setOnboardingStep(1);
    showToast(
      skipped
        ? `Welcome ${userName}! Your curated studio is ready.`
        : `Curated "${matched.title}" in your ${preferredShape} shape!`
    );
    navigateCustomer('home');
  };

  const handleSelectFinger = (fk: Finger) => {
    if (swapMode) {
      if (!swapFirstFinger) {
        setSwapFirstFinger(fk);
        showToast(`Selected ${FINGER_LABELS[fk]}. Tap another finger to swap.`);
        return;
      }
      if (swapFirstFinger === fk) {
        setSwapFirstFinger(null);
        return;
      }
      hasCustomSetEditsRef.current = true;
      setNails((prev) => ({
        ...prev,
        [swapFirstFinger]: { ...prev[fk], finger: swapFirstFinger },
        [fk]: { ...prev[swapFirstFinger], finger: fk },
      }));
      showToast(`Swapped ${FINGER_LABELS[swapFirstFinger]} and ${FINGER_LABELS[fk]}`);
      setSwapMode(false);
      setSwapFirstFinger(null);
      setSelectedFinger(fk);
      return;
    }
    setSelectedFinger(fk);
  };

  const updateActiveFinger = (patch: Partial<NailDesign>) => {
    hasCustomSetEditsRef.current = true;
    setFingerHistory((prev) => ({
      ...prev,
      [selectedFinger]: [...(prev[selectedFinger] || []), JSON.parse(JSON.stringify(nails[selectedFinger]))],
    }));
    setNails((prev) => ({
      ...prev,
      [selectedFinger]: { ...prev[selectedFinger], ...patch, status: 'edited' },
    }));
  };

  const undoFingerEdit = () => {
    const stack = fingerHistory[selectedFinger] || [];
    if (stack.length === 0) {
      showToast(`No recent changes to undo on ${FINGER_LABELS[selectedFinger]}`);
      return;
    }
    const previous = stack[stack.length - 1];
    hasCustomSetEditsRef.current = true;
    setFingerHistory((prev) => ({
      ...prev,
      [selectedFinger]: stack.slice(0, -1),
    }));
    setNails((prev) => ({ ...prev, [selectedFinger]: previous }));
    showToast(`Undid last edit on ${FINGER_LABELS[selectedFinger]}`);
  };



  const applySelectedToAllFive = () => {
    const source = nails[selectedFinger];
    const updated = {} as Record<Finger, NailDesign>;
    FINGER_KEYS.forEach((fk) => {
      updated[fk] = { ...JSON.parse(JSON.stringify(source)), finger: fk, status: 'edited' };
    });
    hasCustomSetEditsRef.current = true;
    setNails(updated);
    setShowApplyAllModal(false);
    showToast(`Applied ${FINGER_LABELS[selectedFinger]} style to all 5 nails`);
  };

  const copyShareLink = () => {
    const origin = getRuntimeOrigin();
    const url = `${origin}/p/${activePassportCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    posthog.capture('passport_link_copied');
    showToast(`Copied shareable link: ${url}`);
  };


  return (
    <div
      data-auth-checked={authChecked ? 'true' : 'false'}
      className={`min-h-screen ${
        surface === 'landing' ? 'bg-white' : 'bg-[#FFFAF8]'
      } text-[#281720] font-sans selection:bg-[#E0246A]/20`}
    >
      {/* Frame Wrapper */}
      <div
        className={
          mobilePreview
            ? 'max-w-[412px] mx-auto my-6 rounded-[38px] border-[10px] border-[#281720] shadow-2xl overflow-x-hidden min-h-[812px] relative bg-white'
            : surface === 'landing'
            ? 'min-h-screen bg-white'
            : 'min-h-screen bg-[#FFFAF8]'
        }
      >
        {isPendingStudioGate && (
          <div className="min-h-screen flex items-center justify-center bg-white px-4" role="status">
            <div className="text-center space-y-3">
              <div className="w-8 h-8 mx-auto rounded-full border-2 border-stone-200 border-t-[#E0246A] animate-spin" />
              <p className="text-xs font-medium text-stone-500">Opening Finglora…</p>
            </div>
          </div>
        )}

        {!isPendingStudioGate && surface === 'landing' && (
          <LandingSurface
            exploreDesigns={exploreDesigns}
            mobilePreview={mobilePreview}
            isAuthenticated={Boolean(supabaseUser)}
            onOnboardingClick={() => navigateSurface('onboarding')}
            onExploreClick={() => openCustomerRouteOrAuth('home')}
            onTryOnClick={() => router.push('/free-tryon')}
            onOpenStudio={() => openCustomerRouteOrAuth('ai-create')}
            onOpenAskFriends={() => openCustomerRouteOrAuth('ask-friends')}
            onOpenPassport={() => openCustomerRouteOrAuth('passport')}
            onSignInClick={() => {
              if (supabaseUserRef.current) {
                navigateCustomer('home');
                return;
              }
              pendingCustomerRouteRef.current = null;
              pendingPollResultIdRef.current = null;
              setAuthModalMode('signin');
              setAuthModalOpen(true);
            }}
            onSignUpClick={() => {
              if (supabaseUserRef.current) {
                navigateCustomer('home');
                return;
              }
              pendingCustomerRouteRef.current = null;
              pendingPollResultIdRef.current = null;
              setAuthModalMode('signup');
              setAuthModalOpen(true);
            }}
            onStudioClick={() => openCustomerRouteOrAuth('tryon')}
            onSelectNail={(fk) => {
              setSelectedFinger(fk);
              navigateSurface('onboarding');
            }}
            onSaveAndCustomize={(setId) => {
              setPendingPostSignupSetId(setId);
              navigateSurface('onboarding');
            }}
          />
        )}

        {!isPendingStudioGate && surface === 'onboarding' && (
          <OnboardingSurface
            userName={userName}
            preferredShape={preferredShape}
            setPreferredShape={setPreferredShape}
            exploreDesigns={exploreDesigns}
            mobilePreview={mobilePreview}
            onSelectInspoSet={handleOnboardingSelectSet}
            onSkipToAtelier={() => openCustomerRouteOrAuth('home')}
            onContinueToStudio={() => openCustomerRouteOrAuth('tryon')}
            onBrandClick={() => navigateSurface('landing')}
            onSaveHandPhoto={handleUpdateCustomHandPhoto}
          />
        )}

        {!isPendingStudioGate && surface === 'customer' && Boolean(supabaseUser) && (
          <CustomerApp
            customerRoute={customerRoute}
            setCustomerRoute={navigateCustomer}
            activePollResultId={activePollResultId}
            onOpenPollResults={openPollResultsPage}
            mobilePreview={mobilePreview}
            userName={userName}
            setUserName={setUserName}
            userEmail={supabaseUser?.email || userEmail}
            userAvatarUrl={userAvatarUrl}
            setUserAvatarUrl={setUserAvatarUrl}
            userIsPro={userIsPro}
            userCredits={userCredits}
            setUserCredits={setUserCredits}
            supabaseUser={supabaseUser}
            onLogout={handleSignOutReset}
            preferredShape={preferredShape}
            setPreferredShape={setPreferredShape}
            activeSample={activeSample}
            activeSetId={activeSetId}
            setActiveSetId={setActiveSetId}
            onResetInspo={handleResetInspo}
            activePhotoUrl={activePhotoUrl}
            setActivePhotoUrl={setActivePhotoUrl}
            activeSetName={activeSetName}
            setActiveSetName={setActiveSetName}
            activePassportCode={activePassportCode}
            orderedFingers={orderedFingers}
            selectedFinger={selectedFinger}
            setSelectedFinger={setSelectedFinger}
            swapMode={swapMode}
            setSwapMode={setSwapMode}
            swapFirstFinger={swapFirstFinger}
            nails={nails}
            setNails={setNails}
            aiStudioPrompt={aiStudioPrompt}
            setAiStudioPrompt={setAiStudioPrompt}
            exploreDesigns={exploreDesigns}
            setExploreDesigns={setExploreDesigns}
            exploreCategory={exploreCategory}
            setExploreCategory={setExploreCategory}
            exploreSearch={exploreSearch}
            setExploreSearch={setExploreSearch}
            isAnalyzing={isAnalyzing}
            extractionError={extractionError}
            setIsAnalyzing={(analyzing) => {
              if (analyzing) setIsAnalyzing(true);
              else cancelExtraction();
            }}
            handOrientation={handOrientation}
            setHandOrientation={setHandOrientation}
            tryOnMode={tryOnMode}
            setTryOnMode={setTryOnMode}
            cameraStatus={cameraStatus}
            cameraErrorNote={cameraErrorNote}
            capturedFrameUrl={capturedFrameUrl}
            videoRef={videoRef}
            onStartLiveCamera={startLiveCamera}
            onCaptureCameraFrame={captureCameraFrame}
            onCancelCamera={() => {
              stopCameraStream();
              setCameraStatus('idle');
            }}
            tryOnView={tryOnView}
            setTryOnView={setTryOnView}
            synthesizedHandUrl={synthesizedHandUrl}
            setSynthesizedHandUrl={setSynthesizedHandUrl}
            customTryOnHandUrl={customTryOnHandUrl}
            setCustomTryOnHandUrl={handleUpdateCustomHandPhoto}
            overlayScale={overlayScale}
            setOverlayScale={setOverlayScale}
            overlayOffsetY={overlayOffsetY}
            setOverlayOffsetY={setOverlayOffsetY}
            tryOnZoom={tryOnZoom}
            setTryOnZoom={setTryOnZoom}
            skinToneId={skinToneId}
            setSkinToneId={setSkinToneId}
            activeSkinTone={activeSkinTone}
            onBrandClick={() => navigateSurface('landing')}
            onTuneVibeClick={() => navigateSurface('onboarding')}
            onSelectFinger={handleSelectFinger}
            onUndoFingerEdit={undoFingerEdit}
            onUpdateActiveFinger={updateActiveFinger}
            onOpenApplyAllModal={() => setShowApplyAllModal(true)}
            onImageSelectedForExtraction={handleExtractInspiration}
            onSampleExtractionDemo={() => {
              const sample = exploreDesigns[0];
              setActiveSetId(sample.id);
              setActivePhotoUrl(sample.photoUrl);
              setActiveSetName(sample.title);
            }}
            onSelectExploreDesign={(id) => {
              const allSets = exploreDesigns.length > 0 ? exploreDesigns : INITIAL_EXPLORE_DESIGNS;
              const found =
                allSets.find((d) => d.id === id || d.photoUrl === id) ||
                INITIAL_EXPLORE_DESIGNS.find((d) => d.id === id || d.photoUrl === id);
              if (found) {
                hasCustomSetEditsRef.current = false;
                setActiveSetId(found.id);
                setActivePhotoUrl(found.photoUrl);
                setActiveSetName(found.title);
                setActivePassportCode(found.passportCode || 'FGL-0001');
                if (found.nails) {
                  setNails(JSON.parse(JSON.stringify(found.nails)));
                }
                setSynthesizedHandUrl(null);
                navigateCustomer('tryon');
              } else if (id && (id.startsWith('data:') || id.startsWith('http') || id.startsWith('blob:') || id.startsWith('/'))) {
                hasCustomSetEditsRef.current = true;
                setActiveSetId(`custom-${Date.now()}`);
                setActivePhotoUrl(id);
                setActiveSetName('Custom Inspo Look');
                setActivePassportCode(createPassportCode());
                setSynthesizedHandUrl(null);
                navigateCustomer('tryon');
              } else {
                const fallback = allSets[0] || INITIAL_EXPLORE_DESIGNS[0];
                if (fallback) {
                  hasCustomSetEditsRef.current = false;
                  setActiveSetId(fallback.id);
                  setActivePhotoUrl(fallback.photoUrl);
                  setActiveSetName(fallback.title);
                  setActivePassportCode(fallback.passportCode || 'FGL-0001');
                  if (fallback.nails) {
                    setNails(JSON.parse(JSON.stringify(fallback.nails)));
                  }
                  setSynthesizedHandUrl(null);
                  navigateCustomer('tryon');
                }
              }
            }}
            onCopyShareLink={copyShareLink}
            onCustomerSignUpSubmit={() => {
              grantSignupCreditBonus();
              showToast(`Account created, ${userName}! ${FREE_SIGNUP_CREDITS} try-on credits unlocked.`);
              setPostSignupPromptOpen(true);
              navigateCustomer(customTryOnHandUrl ? 'tryon' : 'home');
            }}
          />
        )}
      </div>

      {/* Apply to All Modal */}
      {showApplyAllModal && (
        <ApplyAllModal
          fingerLabel={FINGER_LABELS[selectedFinger]}
          onCancel={() => setShowApplyAllModal(false)}
          onConfirm={applySelectedToAllFive}
        />
      )}

      {/* Test Dock disabled */}
      {false && (
        <div className="fixed bottom-20 right-4 md:bottom-5 md:left-5 md:right-auto z-40 select-none">
        {switcherMenuOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs md:static md:bg-transparent md:p-0 md:mb-2.5">
            <div className="w-full max-w-sm sm:w-88 bg-[#18181B]/95 backdrop-blur-2xl border border-white/15 rounded-2xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.5)] space-y-3.5 text-white animate-in fade-in slide-in-from-bottom-2 duration-150">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-[#E0246A] flex items-center justify-center text-white text-[10px] font-bold">
                    F
                  </span>
                  <div>
                    <span className="font-serif text-xs tracking-wider uppercase font-medium text-white block leading-none">
                      Preview Navigator
                    </span>
                    <span className="text-[9.5px] text-white/50 block mt-0.5">
                      Surface switcher & device toggle
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSwitcherMenuOpen(false)}
                  className="text-white/60 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
                  aria-label="Close switcher"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Surface options list */}
              <div className="space-y-1.5">
                {(
                  [
                    {
                      id: 'landing' as const,
                      label: 'Landing',
                      desc: 'Camera try-on, photo upload & featured styles',
                      icon: Compass,
                    },
                    {
                      id: 'onboarding' as const,
                      label: 'Style Setup',
                      desc: 'Design pick, shape selection & live try-on',
                      icon: SlidersHorizontal,
                    },
                    {
                      id: 'customer' as const,
                      label: 'Customer Studio',
                      desc: '5-finger customizer, live try-on & favorites',
                      icon: Home,
                    },
                  ]
                ).map((tab) => {
                  const active = surface === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        if (tab.id !== 'customer') stopCameraStream();
                        setSurface(tab.id);
                        setSwitcherMenuOpen(false);
                      }}
                      className={`w-full p-2.5 rounded-xl text-left transition flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-[#E0246A] text-white font-medium shadow-sm'
                          : 'bg-white/[0.04] text-white/80 hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            active ? 'bg-white/20' : 'bg-white/[0.08]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold leading-tight truncate">
                            {tab.label}
                          </div>
                          <div
                            className={`text-[10px] leading-tight mt-0.5 truncate ${
                              active ? 'text-white/85' : 'text-white/50'
                            }`}
                          >
                            {tab.desc}
                          </div>
                        </div>
                      </div>
                      {active && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 font-bold shrink-0 ml-2">
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Frame Viewport Toggle */}
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-white/60">Device frame:</span>
                <button
                  type="button"
                  onClick={() => setMobilePreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-white/[0.14] text-white transition border border-white/10 cursor-pointer"
                >
                  {mobilePreview ? (
                    <>
                      <Monitor className="w-3.5 h-3.5 text-[#E0246A]" />
                      <span>Mobile Frame (Active)</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-3.5 h-3.5 text-white/70" />
                      <span>Full Desktop</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Capsule Button Launcher */}
        <button
          type="button"
          onClick={() => setSwitcherMenuOpen((v) => !v)}
          className="group px-3 py-2 md:px-3.5 rounded-full bg-[#18181B]/95 hover:bg-[#18181B] text-white border border-white/15 shadow-[0_8px_24px_-4px_rgba(0,0,0,0.35)] backdrop-blur-xl flex items-center gap-2 transition-all duration-200 hover:scale-[1.03] cursor-pointer"
          title="Switch test surfaces (Landing, Onboarding, Customer Studio)"
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E0246A] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#E0246A]" />
          </span>
          <Layers className="w-3.5 h-3.5 text-[#E0246A]" />
          <span className="text-xs font-medium text-white/90 capitalize hidden sm:inline">
            {surface === 'onboarding'
              ? 'Style Setup'
              : surface === 'landing'
              ? 'Landing'
              : 'Customer Studio'}
          </span>
          <span className="text-[10px] text-white/40 border-l border-white/15 pl-2 group-hover:text-white/70 transition hidden sm:inline">
            Test Dock
          </span>
          {switcherMenuOpen ? (
            <ChevronDown className="w-3 h-3 text-white/50" />
          ) : (
            <ChevronUp className="w-3 h-3 text-white/50" />
          )}
        </button>
      </div>
      )}

      {/* Global Authentication Modal (Sign Up & Sign In with Google & Email) */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authModalMode}
        onSignUpSuccess={handleAuthSignUpSuccess}
        onSignInSuccess={handleAuthSignInSuccess}
      />

      {/* Minimal Post-Signup Plans & Credits Prompt */}
      <UpgradePromptModal
        isOpen={postSignupPromptOpen}
        mode="post-signup"
        freeCredits={FREE_SIGNUP_CREDITS}
        onSkip={() => setPostSignupPromptOpen(false)}
      />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} />
    </div>
  );
}
