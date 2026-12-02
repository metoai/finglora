'use client';

import { SupportForm } from '@/components/common/SupportForm';
import { AskFriendsCard } from '@/components/common/AskFriendsCard';
import { SavedLookCard } from './SavedLookCard';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import ComparePollModal from '@/components/common/ComparePollModal';
import {
  ArrowLeft,
  User,
  Check,
  Heart,
  ChevronRight,
  Bell,
  HelpCircle,
  LogOut,
  Hand,
  X,
  Mail,
  ShieldCheck,
  Camera,
  UploadCloud,
  Search,
  Sparkles,
  Crown,
  Settings,
  History,
  RotateCcw,
  ExternalLink,
  Dices,
  Maximize2,
  Download,
  Share2,
} from 'lucide-react';
import Link from 'next/link';
import {
  ExploreDesignSet,
  Finger,
  NailDesign,
  NailShape,
  SkinTonePreset,
} from '@/types/nail';
import {
  NAIL_SHAPES,
  CURATED_EDITORIAL_DESIGNS,
} from '@/constants/nail-data';
import { signOutUser, getCurrentUser } from '@/lib/services/auth';
import { isAuthorizedAdmin } from '@/lib/services/admin';
import { toggleSetFavorite } from '@/lib/services/favorites';
import { updateUserProfile } from '@/lib/services/profile';
import { downscaleImageForVision, uploadUserAvatar } from '@/lib/services/storage';
import { isVipEmail, getUserCreditStatus } from '@/lib/services/credits';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { HandCameraCaptureModal } from '@/components/common/HandCameraCaptureModal';
import { CREDIT_PACKS, formatUsd } from '@/lib/credit-pricing';
import { CreditPricingModal } from '@/components/common/CreditPricingModal';
import { SocialShareModal } from '@/components/common/SocialShareModal';
import { ShowToTechModal } from '@/components/common/ShowToTechModal';
import { HandPhotoGuidance, validateHandImageFile } from '@/components/common/HandPhotoGuidance';
import { downloadEditorialImage, shareToStoryOrSocial } from '@/lib/services/editorial-export';
import { buildSharedLookUrl, buildSimpleTechSummary, SimpleTechSummary } from '@/lib/services/share-look';

interface ProfileViewProps {
  userName: string;
  setUserName: (name: string) => void;
  userEmail?: string;
  userAvatarUrl?: string | null;
  setUserAvatarUrl?: (url: string | null) => void;
  userIsPro?: boolean;
  userCredits?: number;
  supabaseUser?: any;
  preferredShape?: NailShape;
  setPreferredShape?: (shape: NailShape) => void;
  skinToneId?: string;
  setSkinToneId?: (id: string) => void;
  activeSkinTone?: SkinTonePreset;
  activeSetName?: string;
  nails?: Record<Finger, NailDesign>;
  orderedFingers?: Finger[];
  exploreDesigns?: ExploreDesignSet[];
  setExploreDesigns?: React.Dispatch<React.SetStateAction<ExploreDesignSet[]>>;
  onSelectExploreDesign?: (id: string) => void;
  onBackClick: () => void;
  onNavigateAiStudio?: () => void;
  onNavigateTryOn?: () => void;
  onNavigateLookbook?: () => void;
  onTuneVibeClick?: () => void;
  handOrientation?: 'left' | 'right';
  initialView?: 'settings' | 'favorites' | 'history';
  customTryOnHandUrl?: string | null;
  setCustomTryOnHandUrl?: (url: string | null) => void;
  onLogout?: () => void;
}

export function ProfileView({
  userName,
  setUserName,
  userEmail: propUserEmail,
  userAvatarUrl: propUserAvatarUrl,
  setUserAvatarUrl: propSetUserAvatarUrl,
  userIsPro: propUserIsPro,
  userCredits: propUserCredits,
  supabaseUser,
  preferredShape = 'almond',
  setPreferredShape,
  exploreDesigns = [],
  setExploreDesigns,
  onSelectExploreDesign,
  onBackClick,
  onNavigateTryOn,
  onNavigateLookbook,
  initialView = 'settings',
  customTryOnHandUrl,
  setCustomTryOnHandUrl,
  onLogout,
}: ProfileViewProps) {
  // Navigation inside Profile: 'settings' | 'favorites' | 'history'
  const [currentView, setCurrentView] = useState<'settings' | 'favorites' | 'history'>(initialView);

  useEffect(() => {
    if (initialView) {
      setCurrentView(initialView);
    }
  }, [initialView]);

  // Luxury Editorial Monogram Initials (e.g. "VC" or user initials on refined bordeaux badge)
  const userInitials = useMemo(() => {
    const name = (userName || 'Client').trim();
    if (!name) return 'VC';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }, [userName]);

  // Google OAuth / user metadata avatar if available
  const authMetadataAvatar =
    supabaseUser?.user_metadata?.avatar_url || supabaseUser?.user_metadata?.picture || null;

  const [customAvatarPhoto, setCustomAvatarPhoto] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  // Reset local preview when active authenticated user changes
  useEffect(() => {
    setCustomAvatarPhoto(null);
    setImageError(false);
  }, [supabaseUser?.id, propUserAvatarUrl]);

  const avatarUrl = useMemo(() => {
    if (customAvatarPhoto) return customAvatarPhoto;
    if (propUserAvatarUrl) return propUserAvatarUrl;
    if (authMetadataAvatar) return authMetadataAvatar;
    return null;
  }, [customAvatarPhoto, propUserAvatarUrl, authMetadataAvatar]);

  // Reset imageError when avatarUrl changes
  useEffect(() => {
    setImageError(false);
  }, [avatarUrl]);

  const profilePicFileInputRef = useRef<HTMLInputElement>(null);

  const handleCustomAvatarSelected = async (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setCustomAvatarPhoto(dataUrl);
      if (!supabaseUser?.id && typeof window !== 'undefined') {
        try {
          localStorage.setItem('finglora_avatar_url', dataUrl);
          window.dispatchEvent(new Event('finglora_avatar_updated'));
        } catch {}
      }
    };
    reader.readAsDataURL(file);

    try {
      const user = await getCurrentUser();
      if (user?.id) {
        const uploadedUrl = await uploadUserAvatar(file, user.id);
        await updateUserProfile(user.id, { avatarUrl: uploadedUrl });
        setCustomAvatarPhoto(uploadedUrl);
        propSetUserAvatarUrl?.(uploadedUrl);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('finglora_avatar_url', uploadedUrl);
            window.dispatchEvent(new Event('finglora_avatar_updated'));
          } catch {}
        }
        showToast('Profile picture updated');
      } else {
        showToast('Profile photo updated for guest session');
      }
    } catch (err) {
      console.warn('Avatar upload failed:', err);
      showToast('Could not upload avatar to cloud storage');
    }
  };

  // Verified email for signed-in accounts; guest indicator when signed out
  const [userEmail, setUserEmail] = useState(() => {
    if (supabaseUser?.email) return supabaseUser.email;
    if (propUserEmail) return propUserEmail;
    return '';
  });

  useEffect(() => {
    if (supabaseUser?.email) {
      setUserEmail(supabaseUser.email);
    } else if (propUserEmail) {
      setUserEmail(propUserEmail);
    } else if (!supabaseUser?.id) {
      setUserEmail('');
    }
  }, [propUserEmail, supabaseUser?.id, supabaseUser?.email]);

  const guestCreditStatus = useMemo(() => getUserCreditStatus(), [userEmail, supabaseUser?.id]);
  const isUserPro = supabaseUser?.id ? Boolean(propUserIsPro) : guestCreditStatus.isPro;
  const isUserVip = Boolean(supabaseUser?.id && isUserPro && isVipEmail(userEmail));
  const displayCredits = supabaseUser?.id
    ? typeof propUserCredits === 'number'
      ? propUserCredits
      : guestCreditStatus.credits
    : guestCreditStatus.credits;
  const accountId: string | undefined = supabaseUser?.id;
  const [unlimitedTestAccountId, setUnlimitedTestAccountId] = useState<string | null>(null);
  const hasUnlimitedTestPreviews = Boolean(accountId && unlimitedTestAccountId === accountId);

  useEffect(() => {
    if (!accountId || currentView !== 'settings') return;

    let active = true;
    void (async () => {
      const { data, error } = await getSupabaseBrowserClient().rpc('get_tryon_credit_access');
      if (active) setUnlimitedTestAccountId(!error && data?.unlimited_test === true ? accountId : null);
    })().catch(() => {
      if (active) setUnlimitedTestAccountId(null);
    });

    return () => { active = false; };
  }, [accountId, currentView]);

  const showAdminConsoleLink = Boolean(supabaseUser?.id && isAuthorizedAdmin(userEmail));

  // Modals
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [isHandModalOpen, setIsHandModalOpen] = useState(false);
  const [isCameraCaptureOpen, setIsCameraCaptureOpen] = useState(false);
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false);
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);
  const handPhotoTriggerRef = useRef<HTMLButtonElement>(null);
  const handPhotoCloseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isHandModalOpen || currentView !== 'settings') return;

    const trigger = handPhotoTriggerRef.current;
    handPhotoCloseRef.current?.focus();
    return () => trigger?.focus();
  }, [isHandModalOpen, currentView]);

  // Inputs
  const [nameInput, setNameInput] = useState(userName);
  const [emailInput, setEmailInput] = useState(userEmail);

  // Notifications toggle
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  // Favorite filter & search
  const [favoriteCategory, setFavoriteCategory] = useState<string>('All');
  const [favoriteSearch, setFavoriteSearch] = useState<string>('');

  // Try-On History State
  interface TryOnHistoryRecord {
    id: string;
    image_url: string;
    mode: string;
    set_id: string | null;
    skin_tone_id: string | null;
    created_at: string;
  }
  const [tryOnHistory, setTryOnHistory] = useState<TryOnHistoryRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [historyRetry, setHistoryRetry] = useState(0);
  const [fullscreenHistoryItem, setFullscreenHistoryItem] = useState<TryOnHistoryRecord | null>(null);
  const [shareHistoryItem, setShareHistoryItem] = useState<TryOnHistoryRecord | null>(null);
  const [techCardItem, setTechCardItem] = useState<TryOnHistoryRecord | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);

  const getMatchedHistoryDesign = (item: TryOnHistoryRecord) =>
    item.set_id
      ? exploreDesigns?.find((d) => d.id === item.set_id) ||
        CURATED_EDITORIAL_DESIGNS.find((d) => d.id === item.set_id)
      : undefined;

  const getHistoryTechSummary = (item: TryOnHistoryRecord): SimpleTechSummary => {
    const matchedDesign = getMatchedHistoryDesign(item);

    if (matchedDesign?.nails) {
      return buildSimpleTechSummary(matchedDesign.nails, matchedDesign.title);
    }

    const shapeLabel = (preferredShape || 'almond').charAt(0).toUpperCase() + (preferredShape || 'almond').slice(1);
    return {
      title: matchedDesign?.title || 'Applied Manicure',
      shape: shapeLabel,
      length: 'Medium',
      finish: 'High-Gloss Gel',
      technique: 'Custom manicure try-on (match photo length & apex)',
      colors: [],
      description: `${shapeLabel} shape · High-Gloss Gel`,
    };
  };

  const downloadHistoryItemPhoto = async (item: TryOnHistoryRecord) => {
    const summary = getHistoryTechSummary(item);
    try {
      await downloadEditorialImage(item.image_url, {
        designTitle: summary.title,
        filename: `finglora-tryon-${item.id.slice(0, 6)}.jpg`,
      });
      showToast('Photo downloaded with Finglora watermark');
      return;
    } catch {
      // fallback to raw download if canvas export is unavailable
    }

    try {
      const res = await fetch(item.image_url, { mode: 'cors', credentials: 'omit' });
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `finglora-tryon-${item.id.slice(0, 6)}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
      showToast('Photo downloaded');
    } catch {
      window.open(item.image_url, '_blank');
    }
  };

  const handleShareHistoryItem = async (item: TryOnHistoryRecord) => {
    try {
      const summary = getHistoryTechSummary(item);
      const res = await shareToStoryOrSocial(item.image_url, {
        designTitle: summary.title,
        filename: `finglora-tryon-${item.id.slice(0, 6)}.jpg`,
        storyAspect: true,
      });
      if (res.mode === 'dialog') {
        setShareHistoryItem(item);
      } else if (res.mode === 'shared') {
        showToast('Opening share options...');
      }
    } catch {
      setShareHistoryItem(item);
    }
  };

  useEffect(() => {
    if (currentView !== 'history') return;

    let isMounted = true;
    const controller = new AbortController();
    const fetchHistory = async () => {
      setLoadingHistory(true);
      setHistoryError(false);
      try {
        const client = getSupabaseBrowserClient();
        const user = await getCurrentUser();
        if (!isMounted) return;
        if (user?.id) {
          const { data, error } = await client
            .from('try_on_history')
            .select('id,image_url,mode,set_id,skin_tone_id,created_at')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(100)
            .abortSignal(controller.signal);

          if (error) throw error;
          if (isMounted) setTryOnHistory(data || []);
          return;
        }

        // Local fallback ONLY when viewing as guest
        if (typeof window !== 'undefined' && isMounted) {
          try {
            const localItem = localStorage.getItem('finglora_synthesized_hand_url');
            if (localItem) {
              setTryOnHistory([
                {
                  id: 'local-active-tryon',
                  image_url: localItem,
                  mode: 'Local Studio',
                  set_id: null,
                  skin_tone_id: null,
                  created_at: new Date().toISOString(),
                },
              ]);
            } else {
              setTryOnHistory([]);
            }
          } catch {
            setTryOnHistory([]);
          }
        }
      } catch (err) {
        if (!isMounted) return;
        console.warn('Could not load online try-on history:', err);
        setTryOnHistory([]);
        setHistoryError(true);
      } finally {
        if (isMounted) setLoadingHistory(false);
      }
    };

    fetchHistory();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [supabaseUser?.id, currentView, historyRetry]);

  // File input ref for hand photo upload
  const handFileInputRef = useRef<HTMLInputElement | null>(null);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2400);
  };

  useEffect(() => {
    setNameInput(userName);
  }, [userName]);

  useEffect(() => {
    if (initialView) {
      setCurrentView(initialView);
    }
  }, [initialView]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (cleanName) {
      setUserName(cleanName);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('finglora_user_display_name', cleanName);
        } catch {}
      }
    }
    if (!supabaseUser?.id && emailInput.trim()) {
      setUserEmail(emailInput.trim());
    }
    setIsEditProfileOpen(false);
    showToast('Profile updated');

    try {
      const user = await getCurrentUser();
      if (user?.id && cleanName) {
        await updateUserProfile(user.id, { displayName: cleanName });
      }
    } catch (err) {
      console.warn('Profile sync skipped:', err);
    }
  };

  // Upload hand photo once
  const handleHandPhotoSelected = async (file: File) => {
    const check = await validateHandImageFile(file);
    if (!check.valid) {
      showToast(check.reason);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = reader.result as string;
      const optimized = await downscaleImageForVision(rawDataUrl, 1280, 0.88).catch(() => rawDataUrl);
      if (setCustomTryOnHandUrl) {
        setCustomTryOnHandUrl(optimized);
      }
      showToast('Hand photo saved — ready for 1-tap try-on');
    };
    reader.readAsDataURL(file);
  };

  const handleCameraHandCaptured = async (dataUrl: string) => {
    if (setCustomTryOnHandUrl) {
      setCustomTryOnHandUrl(dataUrl);
    }
    showToast('Hand photo saved — ready for 1-tap try-on');
  };

  const handleRemoveHandPhoto = () => {
    if (!window.confirm('Remove your saved hand photo? You can add a new one anytime.')) return;

    if (setCustomTryOnHandUrl) {
      setCustomTryOnHandUrl(null);
    }
    showToast('Hand photo removed');
  };

  const savedDesigns = exploreDesigns.filter((design) => design.isSaved);
  const savedCategories = [...new Set(['All', ...savedDesigns.map((design) => design.category).filter(Boolean)])];
  const activeCategory = savedCategories.includes(favoriteCategory) ? favoriteCategory : 'All';
  const savedQuery = favoriteSearch.trim().toLowerCase();
  const hasSavedFilters = activeCategory !== 'All' || Boolean(savedQuery);
  const filteredFavorites = savedDesigns.filter((design) => {
    const matchesCategory = activeCategory === 'All' || design.category === activeCategory;
    const middle = design.nails?.middle;
    return matchesCategory && [design.title, design.category, middle?.finish, middle?.shape]
      .some((value) => value?.toLowerCase().includes(savedQuery));
  });
  const recommendations = (exploreDesigns.length ? exploreDesigns : CURATED_EDITORIAL_DESIGNS)
    .filter((design) => !design.isSaved)
    .slice(0, 4);

  const handleToggleFavorite = async (look: ExploreDesignSet) => {
    if (!setExploreDesigns) return;

    const nextSaved = !look.isSaved;
    setExploreDesigns((prev) => (prev.length ? prev : CURATED_EDITORIAL_DESIGNS)
      .map((design) => (design.id === look.id ? { ...design, isSaved: nextSaved } : design)));
    showToast(nextSaved ? 'Saved to your looks' : 'Removed from Saved');
    try {
      const user = await getCurrentUser();
      if (user?.id) await toggleSetFavorite(user.id, look.id, nextSaved);
    } catch (err) {
      console.warn('Favorite sync skipped:', err);
    }
  };

  // -------------------------------------------------------------------------
  // VIEW: TRY-ON HISTORY TAB (User past applied manicures)
  // -------------------------------------------------------------------------
  if (currentView === 'history') {
    return (
      <>
      <div
        className={`w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-28 sm:pb-32 md:pb-12 text-stone-900 select-none animate-in fade-in duration-200 ${
          tryOnHistory.length === 0 && !loadingHistory && !historyError
            ? 'min-h-[calc(100dvh-5.5rem)] flex flex-col items-center justify-center'
            : 'space-y-5 sm:space-y-6'
        }`}
      >
        {/* Toast */}
        {toastMessage && (
          <div className="fixed top-5 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
            <div className="bg-[#181416] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-xl border border-white/10 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
              <Check className="w-3.5 h-3.5 text-[#E0246A]" />
              <span>{toastMessage}</span>
            </div>
          </div>
        )}

        {/* History Grid or Empty State */}
        {loadingHistory ? (
          <div role="status" className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
            <span className="sr-only">Loading your try-on photos</span>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} aria-hidden="true" className="overflow-hidden rounded-2xl border border-stone-200 bg-white motion-safe:animate-pulse">
                <div className="aspect-[3/4] bg-stone-100" />
                <div className="p-3"><div className="h-3 w-2/3 rounded-full bg-stone-100" /></div>
              </div>
            ))}
          </div>
        ) : historyError ? (
          <div role="alert" className="rounded-2xl border border-stone-200 bg-white p-4 text-sm text-stone-700">
            <p>Could not load your try-on photos.</p>
            <button type="button" onClick={() => setHistoryRetry((value) => value + 1)} className="min-h-10 font-semibold text-berry-dark hover:underline">
              Try Again
            </button>
          </div>
        ) : tryOnHistory.length > 0 ? (
          <>
            {tryOnHistory.length >= 2 && (
              <AskFriendsCard
                onCompare={() => setCompareOpen(true)}
                photos={[tryOnHistory[0].image_url, tryOnHistory[1].image_url]}
              />
            )}
            {compareOpen && (
              <ComparePollModal
                isOpen
                onClose={() => setCompareOpen(false)}
                items={tryOnHistory.map((h) => ({
                  id: h.id,
                  imageUrl: h.image_url,
                  title: getMatchedHistoryDesign(h)?.title || 'Custom Look',
                }))}
              />
            )}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {tryOnHistory.map((item) => (
              <div
                key={item.id}
                className="group relative bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-2xs hover:shadow-md transition-all duration-300 flex flex-col"
              >
                {/* Photo Display */}
                <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden">
                  <img
                    src={item.image_url}
                    alt="Applied Try-On"
                    loading="lazy"
                    decoding="async"
                    onClick={() => setFullscreenHistoryItem(item)}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-103 cursor-pointer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-80 pointer-events-none" />

                  {/* Mode Badge */}
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-mono border border-white/10">
                    {item.mode || 'Virtual Try-On'}
                  </span>

                  {/* Card Top-Right Actions: Share, Download & Fullscreen */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShareHistoryItem(item);
                      }}
                      className="w-7 h-7 rounded-full bg-white/90 text-stone-800 flex items-center justify-center shadow-xs hover:bg-white cursor-pointer transition"
                      title="Share Look"
                      aria-label="Share Look"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadHistoryItemPhoto(item);
                      }}
                      className="w-7 h-7 rounded-full bg-white/90 text-stone-800 flex items-center justify-center shadow-xs hover:bg-white cursor-pointer transition"
                      title="Download Photo"
                      aria-label="Download Photo"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFullscreenHistoryItem(item);
                      }}
                      className="w-7 h-7 rounded-full bg-white/90 text-stone-800 flex items-center justify-center shadow-xs hover:bg-white cursor-pointer transition"
                      title="Open Fullscreen"
                      aria-label="Open Fullscreen"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Card Details & Actions */}
                <div className="p-3 space-y-2 flex-1 flex flex-col justify-between bg-white">
                  <div className="space-y-0.5">
                    <span className="text-[11px] font-medium text-stone-700 block truncate">
                      {getHistoryTechSummary(item).title}
                    </span>
                    <span className="text-[10px] text-stone-400 block font-mono">
                      {new Date(item.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => setTechCardItem(item)}
                      className="w-full h-8 rounded-xl bg-[#FAF7F2] hover:bg-stone-100 border border-stone-200/80 text-stone-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                    >
                      <Hand className="w-3.5 h-3.5 text-[#E0246A]" />
                      <span>Show to Tech</span>
                    </button>

                    {item.set_id && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectExploreDesign?.(item.set_id!);
                        }}
                        className="w-full h-8 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#E0246A]" />
                        <span>Re-Apply Look</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          </>
        ) : (
          /* Empty History State - Centered in viewport */
          <div className="w-full flex-1 flex items-center justify-center p-2">
            <div className="w-full max-w-sm sm:max-w-md bg-white rounded-3xl p-7 sm:p-12 border border-stone-200 text-center space-y-4 shadow-sm mx-auto animate-in fade-in zoom-in-95 duration-200">
              <div className="w-14 h-14 rounded-3xl bg-[#FDF2F8] border border-[#FCE7F3] text-[#E0246A] flex items-center justify-center mx-auto shadow-2xs">
                <Camera className="w-7 h-7 text-[#E0246A]" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-serif font-medium text-stone-900">
                  No Try-On Photos Yet
                </h3>
                <p className="text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                  Your saved manicure previews will appear here.
                </p>
              </div>

              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => onNavigateTryOn?.()}
                  className="h-10 px-5 rounded-full bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-semibold transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs active:scale-95"
                >
                  <Camera className="w-4 h-4" />
                  <span>Launch Virtual Try-On</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* In-App Fullscreen Lightbox */}
      {fullscreenHistoryItem && (
        <div
          onClick={() => setFullscreenHistoryItem(null)}
          className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between gap-2">
              <span className="text-xs text-white/75 font-mono truncate">
                {new Date(fullscreenHistoryItem.created_at).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const target = fullscreenHistoryItem;
                    setFullscreenHistoryItem(null);
                    setTechCardItem(target);
                  }}
                  className="h-9 px-3 rounded-full bg-white text-stone-900 hover:bg-stone-100 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer active:scale-95"
                >
                  <Hand className="w-3.5 h-3.5 text-[#E0246A]" />
                  <span>Show to Tech</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleShareHistoryItem(fullscreenHistoryItem)}
                  className="h-9 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer active:scale-95"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadHistoryItemPhoto(fullscreenHistoryItem)}
                  className="h-9 px-3 rounded-full bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-sm active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreenHistoryItem(null)}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
                  aria-label="Close fullscreen preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="w-full rounded-3xl overflow-hidden bg-stone-950 border border-white/10 shadow-2xl">
              <img
                src={fullscreenHistoryItem.image_url}
                alt="Applied Try-On Fullscreen"
                className="w-full max-h-[78vh] object-contain mx-auto"
              />
            </div>
          </div>
        </div>
      )}

      {/* Show to Tech 1-Tap Fullscreen Salon Card */}
      {techCardItem && (() => {
        const matched = getMatchedHistoryDesign(techCardItem);
        const techSummary = getHistoryTechSummary(techCardItem);
        return (
          <ShowToTechModal
            isOpen={Boolean(techCardItem)}
            onClose={() => setTechCardItem(null)}
            imageUrl={techCardItem.image_url}
            inspoImageUrl={matched?.photoUrl}
            summary={techSummary}
            shareUrl={buildSharedLookUrl(techCardItem.image_url, techSummary)}
            onShareClick={() => {
              const target = techCardItem;
              setTechCardItem(null);
              handleShareHistoryItem(target);
            }}
          />
        );
      })()}

      {/* History Social Share Modal */}
      {shareHistoryItem && (() => {
        const techSummary = getHistoryTechSummary(shareHistoryItem);
        return (
          <SocialShareModal
            isOpen={Boolean(shareHistoryItem)}
            onClose={() => setShareHistoryItem(null)}
            imageUrl={shareHistoryItem.image_url}
            designTitle={techSummary.title}
            techSummary={techSummary}
            shareUrl={buildSharedLookUrl(shareHistoryItem.image_url, techSummary)}
            onDownloadFallback={() => downloadHistoryItemPhoto(shareHistoryItem)}
          />
        );
      })()}
    </>
    );
  }

  // -------------------------------------------------------------------------
  // VIEW: FAVORITES / SAVED DESIGNS TAB
  // -------------------------------------------------------------------------
  if (currentView === 'favorites') {
    const showRecommendations = !hasSavedFilters && savedDesigns.length < 6 && recommendations.length > 0;
    const gridClass = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5';

    return (
      <div className="mx-auto w-full max-w-6xl space-y-5 px-4 pb-28 pt-5 text-stone-900 sm:px-6 sm:pt-7 md:pb-12 lg:px-8">
        {toastMessage && (
          <div role="status" className="pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-center px-4">
            <div className="flex items-center gap-2 rounded-full bg-[#181416] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
              <Check aria-hidden="true" className="size-4 text-pink-300" />
              {toastMessage}
            </div>
          </div>
        )}

        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
          <h1 className="font-serif text-[28px] leading-tight text-stone-950 sm:text-4xl">Saved looks</h1>
          {savedDesigns.length > 0 && (
            <p className="pb-0.5 text-xs tabular-nums text-stone-600 sm:text-sm">
              {savedDesigns.length} {savedDesigns.length === 1 ? 'look' : 'looks'}
            </p>
          )}
        </header>

        {savedDesigns.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {savedCategories.length > 2 && (
              <div role="group" aria-label="Filter by style" className="flex min-w-0 flex-wrap gap-1.5">
                {savedCategories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={activeCategory === category}
                    onClick={() => setFavoriteCategory(category)}
                    className={`min-h-10 rounded-full border px-3 text-xs font-semibold capitalize focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry ${
                      activeCategory === category
                        ? 'border-pink-200 bg-berry-soft text-berry-dark'
                        : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            )}
            <div className="relative w-full min-w-0 sm:ml-auto sm:max-w-64">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-500" />
              <input
                type="search"
                aria-label="Search saved looks"
                value={favoriteSearch}
                onChange={(event) => setFavoriteSearch(event.target.value)}
                placeholder="Search saved looks"
                className="min-h-11 w-full rounded-full border border-stone-200 bg-white pl-10 pr-4 text-sm placeholder:text-stone-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
              />
            </div>
          </div>
        )}

        {filteredFavorites.length > 0 ? (
          <div className={gridClass}>
            {filteredFavorites.map((look, index) => (
              <SavedLookCard
                key={look.id}
                look={look}
                index={index}
                onTryOn={onSelectExploreDesign ? () => onSelectExploreDesign(look.id) : undefined}
                onToggleSaved={setExploreDesigns ? () => void handleToggleFavorite(look) : undefined}
              />
            ))}
          </div>
        ) : savedDesigns.length > 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <p className="text-sm font-semibold text-stone-900">No looks match your filters.</p>
            <button
              type="button"
              onClick={() => {
                setFavoriteSearch('');
                setFavoriteCategory('All');
              }}
              className="min-h-11 rounded-lg text-sm font-semibold text-berry-dark hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3.5 rounded-2xl border border-pink-100 bg-[#FFF7FA] p-4 sm:p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-pink-100 bg-white text-berry-dark">
              <Heart aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-stone-950">No saved looks yet</h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">Tap the heart on a look to keep it here.</p>
            </div>
          </div>
        )}

        {showRecommendations && (
          <section aria-labelledby="saved-discover-title" className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 id="saved-discover-title" className="font-serif text-xl leading-tight text-stone-950 sm:text-2xl">
                Find your next look
              </h2>
              {onNavigateLookbook && (
                <button
                  type="button"
                  onClick={onNavigateLookbook}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg text-xs font-semibold text-berry-dark hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
                >
                  Explore all <ChevronRight aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
            <div className={gridClass}>
              {recommendations.map((look, index) => (
                <SavedLookCard
                  key={look.id}
                  look={look}
                  index={index}
                  onTryOn={onSelectExploreDesign ? () => onSelectExploreDesign(look.id) : undefined}
                  onToggleSaved={setExploreDesigns ? () => void handleToggleFavorite(look) : undefined}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // VIEW: MAIN PROFILE VIEW (Clean Profile Card + Account Settings)
  // -------------------------------------------------------------------------
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6 pb-28 sm:pb-32 md:pb-12 space-y-6 text-stone-900 animate-in fade-in duration-200">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-4 inset-x-0 z-50 flex justify-center pointer-events-none px-4">
          <div className="bg-stone-900 text-white text-xs font-medium px-4 py-2 rounded-full shadow-xl border border-stone-800 flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <Check className="w-3.5 h-3.5 text-[#E0246A]" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Balanced 2-Column Grid on Desktop (50/50 single-screen layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* ===================================================================
            LEFT COLUMN (6 Cols): Identity, Hand Photo Station & Atelier Guarantee
            =================================================================== */}
        <div className="lg:col-span-6 space-y-4 sm:space-y-5">
          {/* Card 1: Client Atelier Identity */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-stone-200/80 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                {/* Profile Picture with hover overlay */}
                <div className="relative shrink-0 group">
                  <div
                    onClick={() => profilePicFileInputRef.current?.click()}
                    className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden border border-stone-200/80 bg-[#FDF2F8] shadow-xs flex items-center justify-center cursor-pointer transition-all duration-200 group-hover:scale-102 group-hover:shadow-md relative"
                    title={customAvatarPhoto ? 'Click to change photo' : 'Click to upload custom picture'}
                  >
                    {!imageError && avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={userName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={() => setImageError(true)}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-[#E0246A] to-rose-400 text-white font-serif font-bold text-lg sm:text-xl">
                        {userInitials}
                      </div>
                    )}
                  </div>

                  {/* Quick Dice Randomizer Overlay */}
                  <button
                    type="button"
                    onClick={async () => {
                      const seed = Math.random().toString(36).substring(2, 10);
                      const newUrl = `https://api.dicebear.com/9.x/lorelei/svg?seed=${seed}&backgroundColor=fde8ef,faf7f2,f4efeb`;
                      setCustomAvatarPhoto(newUrl);
                      propSetUserAvatarUrl?.(newUrl);
                      if (supabaseUser?.id) {
                        await updateUserProfile(supabaseUser.id, { avatarUrl: newUrl }).catch(() => {});
                      }
                      showToast('New avatar generated');
                    }}
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg bg-white border border-stone-200 shadow-xs flex items-center justify-center text-stone-600 hover:text-[#E0246A] transition cursor-pointer"
                    title="Randomize avatar"
                  >
                    <Dices className="w-3 h-3" />
                  </button>
                </div>

                {/* Identity Info */}
                <div className="min-w-0 space-y-1">
                  <h2 className="text-base sm:text-lg font-semibold text-stone-900 truncate leading-tight">
                    {userName}
                  </h2>
                  <p className="text-xs text-stone-500 font-mono truncate max-w-[200px] sm:max-w-xs">
                    {userEmail || 'Guest studio session'}
                  </p>
                  <div className="pt-0.5">
                    {isUserVip ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-pink-50 text-[#E0246A] border border-[#FCE7F3] text-[10px] font-semibold inline-flex items-center gap-1">
                        <Crown className="w-2.5 h-2.5 fill-[#E0246A]" />
                        <span>VIP Tier</span>
                      </span>
                    ) : isUserPro ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-pink-50 text-[#E0246A] border border-[#FCE7F3] text-[10px] font-semibold inline-flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>Member</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200 text-[10px] font-medium inline-flex items-center gap-1">
                        <span>Free Plan</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const seed = Math.random().toString(36).substring(2, 10);
                    const newUrl = `https://api.dicebear.com/9.x/lorelei/svg?seed=${seed}&backgroundColor=fde8ef,faf7f2,f4efeb`;
                    setCustomAvatarPhoto(newUrl);
                    propSetUserAvatarUrl?.(newUrl);
                    if (supabaseUser?.id) {
                      await updateUserProfile(supabaseUser.id, { avatarUrl: newUrl }).catch(() => {});
                    }
                    showToast('New avatar generated');
                  }}
                  className="h-9 px-3.5 rounded-xl border border-stone-200/80 hover:border-pink-300 bg-pink-50/60 hover:bg-pink-50 text-[#E0246A] text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 shadow-2xs"
                  title="Generate random avatar"
                >
                  <Dices className="w-3.5 h-3.5" />
                  <span>Randomize</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNameInput(userName);
                    setEmailInput(userEmail);
                    setIsEditProfileOpen(true);
                  }}
                  className="h-9 px-4 rounded-xl border border-stone-200/80 hover:bg-stone-50 text-xs font-semibold text-stone-700 transition cursor-pointer flex items-center justify-center active:scale-95 shadow-2xs"
                >
                  Edit
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-pink-50 text-berry">
                <Crown aria-hidden="true" className="size-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-stone-900">Try-on credits</p>
                <p className="text-xs text-stone-600">
                  {hasUnlimitedTestPreviews ? 'Unlimited test previews' : `${displayCredits} remaining`}
                </p>
              </div>
            </div>
            {!hasUnlimitedTestPreviews && (
              <>
                <button
                  type="button"
                  onClick={() => setIsPaywallOpen(true)}
                  className="min-h-11 rounded-xl bg-berry px-3 text-xs font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
                >
                  View Plans &amp; Credits
                </button>
                <p className="w-full text-xs text-stone-600">Monthly plans and one-time packs. Packs start at {formatUsd(CREDIT_PACKS[0].cents)}.</p>
              </>
            )}
          </div>

          <section
            aria-labelledby="profile-hand-photo-title"
            className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-stone-200/80 bg-white p-5 sm:p-6"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {customTryOnHandUrl ? (
                <img
                  src={customTryOnHandUrl}
                  alt=""
                  width={44}
                  height={52}
                  className="h-[52px] w-11 shrink-0 rounded-xl border border-stone-200 bg-stone-50 object-cover"
                />
              ) : (
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-pink-50 text-berry">
                  <Hand aria-hidden="true" className="size-4" />
                </div>
              )}
              <div>
                <h2 id="profile-hand-photo-title" className="text-sm font-semibold text-stone-900">Your Hand Photo</h2>
                <p className="text-xs text-stone-600">
                  {customTryOnHandUrl ? 'Ready for try-on' : 'Save a photo for try-on'}
                </p>
              </div>
            </div>
            <button
              type="button"
              ref={handPhotoTriggerRef}
              onClick={() => setIsHandModalOpen(true)}
              className="min-h-11 shrink-0 rounded-xl border border-stone-200 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
            >
              {customTryOnHandUrl ? 'View Photo' : 'Add Photo'}
            </button>
          </section>

          {/* Card 3: Support, Privacy & Sign Out */}
          <div className="bg-white rounded-3xl p-2 sm:p-2.5 border border-stone-200/80 shadow-2xs divide-y divide-stone-100">
            {/* Help & Support */}
            <button
              type="button"
              onClick={() => setIsSupportModalOpen(true)}
              className="w-full h-11 px-3.5 rounded-2xl hover:bg-stone-50 transition flex items-center justify-between cursor-pointer group active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <div className="text-left min-w-0">
                  <span className="text-xs font-semibold text-stone-900 group-hover:text-[#E0246A] transition-colors block leading-tight">
                    Help & Support
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                <span>Write to us</span>
                <ChevronRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-stone-700 transition-colors" />
              </div>
            </button>

            {/* Camera & Data Privacy */}
            <button
              type="button"
              onClick={() => setIsPrivacyModalOpen(true)}
              className="w-full h-11 px-3.5 rounded-2xl hover:bg-stone-50 transition flex items-center justify-between cursor-pointer group active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-left min-w-0">
                  <span className="text-xs font-semibold text-stone-900 group-hover:text-[#E0246A] transition-colors block leading-tight">
                    Camera & Data Privacy
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                <span>Private on-device</span>
                <ChevronRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-stone-700 transition-colors" />
              </div>
            </button>


            {/* Sign Out */}
            <button
              type="button"
              onClick={() => setIsSignOutModalOpen(true)}
              className="w-full h-11 px-3.5 rounded-2xl hover:bg-red-50/70 transition flex items-center justify-between cursor-pointer group active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-red-600">Sign Out</span>
              </div>
              <ChevronRight className="w-4 h-4 text-red-400 group-hover:text-red-600 transition-colors" />
            </button>
          </div>
        </div>

        {/* ===================================================================
            RIGHT COLUMN (6 Cols): Saved Moodboard Shortcut & Studio Preferences
            =================================================================== */}
        <div className="lg:col-span-6 space-y-4 sm:space-y-5">
          {/* Card 1: Saved Looks Shortcut to Full Moodboard */}
          <button
            type="button"
            onClick={() => setCurrentView('favorites')}
            className="w-full p-4 sm:p-5 rounded-3xl bg-white hover:bg-stone-50/80 border border-stone-200/80 shadow-2xs flex items-center justify-between gap-3 transition group cursor-pointer active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-pink-50 text-[#E0246A] flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5 fill-[#E0246A]" />
              </div>
              <div className="text-left min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-stone-900 group-hover:text-[#E0246A] transition-colors leading-tight">
                    Saved Looks
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FDF2F8] text-[#E0246A] border border-[#FCE7F3]">
                    {savedDesigns.length}
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Your bookmarked nail styles
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-[#E0246A] shrink-0">
              <span>Moodboard</span>
              <ChevronRight className="w-4 h-4" />
            </div>
          </button>

          {/* Card 2: Notifications Preferences */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-stone-200/80 shadow-2xs">
            <div className="w-full flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center shrink-0">
                  <Bell className="w-4.5 h-4.5" />
                </div>
                <div className="text-left min-w-0">
                  <span className="text-xs font-semibold text-stone-900 block leading-tight">
                    Seasonal Drops & Updates
                  </span>
                  <span className="text-[11px] text-stone-500 block mt-0.5">
                    New drops, colors & studio updates
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNotificationsEnabled(!notificationsEnabled);
                  showToast(!notificationsEnabled ? 'Notifications enabled' : 'Notifications muted');
                }}
                className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer focus:outline-none shrink-0 ${
                  notificationsEnabled ? 'bg-[#E0246A]' : 'bg-stone-200'
                }`}
                aria-label="Toggle notifications"
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform transform ${
                    notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {isHandModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="hand-photo-dialog-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') setIsHandModalOpen(false);
            }}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-sm space-y-4 overflow-y-auto overscroll-contain rounded-3xl border border-stone-200/80 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="hand-photo-dialog-title" className="font-serif text-lg font-semibold text-stone-900">Your Hand Photo</h2>
              <button
                type="button"
                ref={handPhotoCloseRef}
                onClick={() => setIsHandModalOpen(false)}
                aria-label="Close hand photo"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-700 hover:bg-stone-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>

            {customTryOnHandUrl ? (
              <img
                src={customTryOnHandUrl}
                alt="Your saved hand photo"
                width={300}
                height={400}
                className="aspect-[3/4] max-h-[50dvh] w-full rounded-2xl border border-stone-200 bg-stone-50 object-contain"
              />
            ) : (
              <HandPhotoGuidance />
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handFileInputRef.current?.click()}
                className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border border-stone-200 px-2 py-1 text-center text-xs font-semibold text-stone-800 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                <UploadCloud aria-hidden="true" className="size-4 shrink-0 text-berry" />
                {customTryOnHandUrl ? 'Replace Photo' : 'Upload Photo'}
              </button>
              <button
                type="button"
                onClick={() => setIsCameraCaptureOpen(true)}
                className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl bg-berry px-2 py-1 text-center text-xs font-semibold text-white hover:bg-berry-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                <Camera aria-hidden="true" className="size-4 shrink-0" />
                Take Photo
              </button>
            </div>

            {customTryOnHandUrl && (
              <button
                type="button"
                onClick={handleRemoveHandPhoto}
                className="mx-auto block min-h-11 rounded-xl px-3 text-xs font-medium text-red-700 hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
              >
                Remove Photo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Always-mounted file input for Hand Photo Upload (accessible from both Settings card and Modal) */}
      <input
        type="file"
        ref={handFileInputRef}
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) {
            handleHandPhotoSelected(file);
          }
        }}
      />

      {/* ---------------------------------------------------------------------
          MODAL: EDIT ACCOUNT DETAILS
          --------------------------------------------------------------------- */}
      {isEditProfileOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-stone-200/80 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-stone-900">Account Details</h3>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1">
                  Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    required
                    placeholder="Your name"
                    className="w-full pl-9 pr-3 h-10 rounded-xl border border-stone-200 text-xs sm:text-sm text-stone-900 focus:outline-none focus:border-[#E0246A] focus:ring-1 focus:ring-[#E0246A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-500 uppercase tracking-wider mb-1">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    readOnly={Boolean(supabaseUser?.id)}
                    placeholder={supabaseUser?.id ? '' : 'Guest studio session (optional)'}
                    className={`w-full pl-9 pr-3 h-10 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none ${
                      supabaseUser?.id
                        ? 'bg-stone-50 text-stone-500 cursor-not-allowed'
                        : 'text-stone-900 focus:border-[#E0246A] focus:ring-1 focus:ring-[#E0246A]'
                    }`}
                  />
                </div>
                {supabaseUser?.id && (
                  <p className="text-[10px] text-stone-400 mt-1">
                    Verified sign-in email cannot be changed here.
                  </p>
                )}
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditProfileOpen(false)}
                  className="flex-1 h-9 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 h-9 rounded-xl bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------
          MODAL: ATELIER SUPPORT
          --------------------------------------------------------------------- */}
      {isSupportModalOpen && (
        <SupportForm email={userEmail} onClose={() => setIsSupportModalOpen(false)} />
      )}

      {/* ---------------------------------------------------------------------
          MODAL: CAMERA & DATA PRIVACY
          --------------------------------------------------------------------- */}
      {isPrivacyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-stone-200/80 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-semibold text-stone-900">Privacy & Security</h3>
              <button
                type="button"
                onClick={() => setIsPrivacyModalOpen(false)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-stone-600 leading-relaxed">
              <p>
                Camera frames and hand photos used for Virtual Try-On are processed securely on your device and are never shared with third parties.
              </p>
              <p>
                Your design passports, saved hand photo, and bespoke favorites remain private to your Finglora account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsPrivacyModalOpen(false)}
              className="w-full h-10 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold cursor-pointer transition active:scale-95"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Sign Out Confirmation Modal */}
      {isSignOutModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setIsSignOutModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-xs p-5 shadow-xl border border-stone-200/80 text-center space-y-3.5 animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <LogOut className="w-5 h-5" />
            </div>

            <div className="space-y-1">
              <h3 className="font-semibold text-stone-900 text-sm">
                Sign out?
              </h3>
              <p className="text-xs text-stone-500 leading-normal">
                Your saved manicures and hand photo are safely stored.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsSignOutModalOpen(false)}
                className="h-9 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer transition active:scale-95"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={async () => {
                  setIsSignOutModalOpen(false);
                  try {
                    await signOutUser();
                  } catch (e) {
                    console.warn('Sign out error:', e);
                  }
                  showToast('Signed out successfully');
                  if (onLogout) onLogout();
                }}
                className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer transition active:scale-95 shadow-xs"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Hand Camera Capture Modal */}
      <HandCameraCaptureModal
        isOpen={isCameraCaptureOpen}
        onClose={() => setIsCameraCaptureOpen(false)}
        onCaptureHand={handleCameraHandCaptured}
        onUploadFileFallback={(file) => handleHandPhotoSelected(file)}
      />

      {/* Credit Pricing Modal */}
      <CreditPricingModal
        isOpen={isPaywallOpen}
        onClose={() => setIsPaywallOpen(false)}
        email={userEmail}
      />
    </div>
  );
}
