'use client';

import React from 'react';
import {
  Home,
  Compass,
  Hand,
  Paintbrush,
  Heart,
  User,
  Settings,
  GalleryHorizontalEnd,
  Columns2,
  LogOut,
} from 'lucide-react';
import { Finger, NailDesign, NailShape } from '@/types/nail';
import { BrandLogoIcon } from '@/components/common/BrandLogo';
import { SignOutConfirmModal } from '@/components/common/SignOutConfirmModal';

export type CustomerRoute =
  | 'home'
  | 'explore'
  | 'upload'
  | 'tryon'
  | 'ai-create'
  | 'ask-friends'
  | 'ask-friends-results'
  | 'passport'
  | 'profile'
  | 'favorites'
  | 'history'
  | 'signup';

export interface CustomerSidebarProps {
  currentRoute: CustomerRoute;
  onNavigate: (route: CustomerRoute) => void;
  onBrandClick: () => void;
  favoritesCount?: number;
  userName?: string;
  avatarUrl?: string | null;
  preferredShape?: NailShape;
  activeSetName?: string;
  activePhotoUrl?: string;
  nails?: Record<Finger, NailDesign>;
  onExpandedChange?: (expanded: boolean) => void;
  onOpenAskFriends?: () => void;
  onLogout?: () => void;
  onSignOutClick?: () => void;
}

export function CustomerSidebar({
  currentRoute,
  onNavigate,
  onBrandClick,
  favoritesCount = 0,
  userName = 'Flora',
  avatarUrl = null,
  onExpandedChange,
  onOpenAskFriends,
  onLogout,
  onSignOutClick,
}: CustomerSidebarProps) {
  const isHomeActive = currentRoute === 'home';
  const isExploreActive = currentRoute === 'explore';
  const isTryOnActive = currentRoute === 'tryon' || currentRoute === 'upload';
  const isStudioActive = currentRoute === 'ai-create';
  const isAskFriendsActive =
    currentRoute === 'ask-friends' || currentRoute === 'ask-friends-results';
  const isFavoritesActive = currentRoute === 'favorites';
  const isHistoryActive = currentRoute === 'history';
  const isProfileActive = currentRoute === 'profile';

  const nameParts = (userName || '').trim().split(/\s+/).filter(Boolean);
  const userInitials =
    nameParts.length >= 2
      ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
      : nameParts[0]
      ? nameParts[0].slice(0, 2).toUpperCase()
      : 'FL';

  const [avatarLoadError, setAvatarLoadError] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = React.useState(false);

  React.useEffect(() => {
    setAvatarLoadError(false);
  }, [avatarUrl]);

  React.useEffect(() => {
    onExpandedChange?.(isHovered);
  }, [isHovered, onExpandedChange]);

  return (
    <>
    <aside
      className="hidden md:flex w-16 flex-col fixed inset-y-0 left-0 bg-white border-r border-stone-200/60 py-3.5 px-2.5 justify-between items-start z-40 select-none"
      aria-label="Studio Navigation"
    >
      {/* Top: Brand Logo (fixed icon) */}
      <div className="w-11 flex items-center justify-center">
        <button
          type="button"
          onClick={onBrandClick}
          className="w-10 h-10 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200/80 flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-2xs p-1"
          title="Finglora Home"
        >
          <BrandLogoIcon size="md" className="w-7 h-7" />
        </button>
      </div>

      {/* Center: Menu Bar (only this container expands on hover) */}
      <nav
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`flex flex-col gap-1.5 transition-all duration-200 ease-out overflow-hidden ${
          isHovered
            ? 'w-44 bg-[#E0246A] border border-[#BE185D]/30 rounded-2xl shadow-xl p-1.5 -ml-1.5'
            : 'w-11'
        }`}
      >
        {/* Home */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`w-full h-11 px-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
            isHomeActive
              ? isHovered
                ? 'text-[#E0246A] font-semibold bg-white shadow-2xs'
                : 'text-stone-950 font-semibold bg-stone-100'
              : isHovered
              ? 'text-white/90 hover:text-white hover:bg-white/15'
              : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
          }`}
          title="Home"
          aria-label="Home"
        >
          <Home className="w-5.5 h-5.5 shrink-0" strokeWidth={isHomeActive ? 2.25 : 1.75} />
          <span
            className={`text-sm whitespace-nowrap transition-opacity duration-150 ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Home
          </span>
        </button>

        {/* Explore */}
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className={`w-full h-11 px-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
            isExploreActive
              ? isHovered
                ? 'text-[#E0246A] font-semibold bg-white shadow-2xs'
                : 'text-stone-950 font-semibold bg-stone-100'
              : isHovered
              ? 'text-white/90 hover:text-white hover:bg-white/15'
              : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
          }`}
          title="Explore Manicures"
          aria-label="Explore Manicures"
        >
          <Compass className="w-5.5 h-5.5 shrink-0" strokeWidth={isExploreActive ? 2.25 : 1.75} />
          <span
            className={`text-sm whitespace-nowrap transition-opacity duration-150 ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Explore
          </span>
        </button>

        {/* Try On */}
        <button
          type="button"
          onClick={() => onNavigate('tryon')}
          className={`w-full h-11 px-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
            isTryOnActive
              ? isHovered
                ? 'text-[#E0246A] font-semibold bg-white shadow-2xs'
                : 'text-[#E0246A] font-semibold bg-[#FDE8EF]'
              : isHovered
              ? 'text-white/90 hover:text-white hover:bg-white/15'
              : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
          }`}
          title="Virtual Try-On"
          aria-label="Virtual Try-On"
        >
          <Hand className="w-5.5 h-5.5 shrink-0" strokeWidth={isTryOnActive ? 2.25 : 1.75} />
          <span
            className={`text-sm whitespace-nowrap transition-opacity duration-150 ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Try On
          </span>
        </button>

        {/* AI Studio */}
        <button
          type="button"
          onClick={() => onNavigate('ai-create')}
          className={`w-full h-11 px-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
            isStudioActive
              ? isHovered
                ? 'text-[#E0246A] font-semibold bg-white shadow-2xs'
                : 'text-stone-950 font-semibold bg-stone-100'
              : isHovered
              ? 'text-white/90 hover:text-white hover:bg-white/15'
              : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
          }`}
          title="AI Studio"
          aria-label="AI Studio"
        >
          <Paintbrush className="w-5.5 h-5.5 shrink-0" strokeWidth={isStudioActive ? 2.25 : 1.75} />
          <span
            className={`text-sm whitespace-nowrap transition-opacity duration-150 ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            AI Studio
          </span>
        </button>

        {/* Saved */}
        <button
          type="button"
          onClick={() => onNavigate('favorites')}
          className={`w-full h-11 px-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer relative ${
            isFavoritesActive
              ? isHovered
                ? 'text-[#E0246A] font-semibold bg-white shadow-2xs'
                : 'text-stone-950 font-semibold bg-stone-100'
              : isHovered
              ? 'text-white/90 hover:text-white hover:bg-white/15'
              : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
          }`}
          title="Saved Looks"
          aria-label="Saved Looks"
        >
          <div className="relative shrink-0">
            <Heart
              className="w-5.5 h-5.5"
              strokeWidth={isFavoritesActive ? 2.25 : 1.75}
              fill={isFavoritesActive ? 'currentColor' : 'none'}
            />
            {favoritesCount > 0 && (
              <span
                className={`absolute -top-1.5 -right-1.5 px-1 min-w-3.5 h-3.5 rounded-full bg-[#E0246A] text-white text-[9px] font-bold flex items-center justify-center transition-opacity ${
                  isHovered ? 'opacity-0' : 'opacity-100'
                }`}
              >
                {favoritesCount}
              </span>
            )}
          </div>
          <span
            className={`text-sm whitespace-nowrap transition-opacity duration-150 flex-1 text-left ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Saved
          </span>
          {favoritesCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold transition-opacity duration-150 ${
                isFavoritesActive ? 'bg-[#E0246A] text-white' : 'bg-white text-[#E0246A]'
              } ${isHovered ? 'opacity-100' : 'opacity-0'}`}
            >
              {favoritesCount}
            </span>
          )}
        </button>

        {/* Try-On History */}
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className={`w-full h-11 px-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
            isHistoryActive
              ? isHovered
                ? 'text-[#E0246A] font-semibold bg-white shadow-2xs'
                : 'text-stone-950 font-semibold bg-stone-100'
              : isHovered
              ? 'text-white/90 hover:text-white hover:bg-white/15'
              : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
          }`}
          title="Try-On History"
          aria-label="Try-On History"
        >
          <GalleryHorizontalEnd
            className="w-5.5 h-5.5 shrink-0"
            strokeWidth={isHistoryActive ? 2.25 : 1.75}
          />
          <span
            className={`text-sm whitespace-nowrap transition-opacity duration-150 ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            History
          </span>
        </button>

        {/* Ask Friends */}
        <button
          type="button"
          onClick={() => (onOpenAskFriends ? onOpenAskFriends() : onNavigate('ask-friends'))}
          aria-current={isAskFriendsActive ? 'page' : undefined}
          className={`w-full h-11 px-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
            isAskFriendsActive
              ? isHovered
                ? 'text-[#E0246A] font-semibold bg-white shadow-2xs'
                : 'text-stone-950 font-semibold bg-stone-100'
              : isHovered
              ? 'text-white/90 hover:text-white hover:bg-white/15'
              : 'text-stone-600 hover:text-stone-950 hover:bg-stone-100'
          }`}
          title="Ask Friends"
          aria-label="Ask Friends"
        >
          <Columns2 className="w-5.5 h-5.5 shrink-0" strokeWidth={isAskFriendsActive ? 2.25 : 1.75} />
          <span
            className={`text-sm font-semibold whitespace-nowrap transition-opacity duration-150 ${
              isHovered ? 'opacity-100' : 'opacity-0'
            }`}
          >
            Ask Friends
          </span>
        </button>
      </nav>

      {/* Bottom: Profile, Settings & Sign Out */}
      <div className="w-11 flex flex-col items-center gap-1.5">
        {/* User Profile */}
        <div className="relative group/rail">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className={`w-9 h-9 rounded-full overflow-hidden flex items-center justify-center text-xs font-semibold transition cursor-pointer border ${
              isProfileActive
                ? 'border-[#E0246A] ring-2 ring-[#E0246A]/20 bg-[#FDE8EF]'
                : 'border-stone-200 bg-stone-100 hover:border-stone-300'
            }`}
            title="Profile"
            aria-label="Profile"
          >
            {avatarUrl && !avatarLoadError ? (
              <img
                src={avatarUrl}
                alt={userName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                onError={() => setAvatarLoadError(true)}
              />
            ) : (
              <span className="text-stone-700">{userInitials}</span>
            )}
          </button>
          <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-[#1F1A1C] text-white text-xs font-medium shadow-md whitespace-nowrap opacity-0 group-hover/rail:opacity-100 group-focus-within/rail:opacity-100 transition-opacity duration-150">
            Profile
          </span>
        </div>

        {/* Settings */}
        <div className="relative group/rail">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:text-stone-950 hover:bg-stone-100 transition cursor-pointer"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-5 h-5" strokeWidth={1.75} />
          </button>
          <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-[#1F1A1C] text-white text-xs font-medium shadow-md whitespace-nowrap opacity-0 group-hover/rail:opacity-100 group-focus-within/rail:opacity-100 transition-opacity duration-150">
            Settings
          </span>
        </div>

        <div className="w-6 h-px bg-stone-200/80 my-0.5" aria-hidden="true" />

        {/* Sign Out */}
        <div className="relative group/rail">
          <button
            type="button"
            onClick={() => (onSignOutClick ? onSignOutClick() : setIsSignOutModalOpen(true))}
            data-testid="desktop-sidebar-signout"
            className="w-9 h-9 rounded-full flex items-center justify-center text-stone-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="w-[18px] h-[18px]" strokeWidth={1.85} />
          </button>
          <span className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1 rounded-lg bg-[#1F1A1C] text-white text-xs font-medium shadow-md whitespace-nowrap opacity-0 group-hover/rail:opacity-100 group-focus-within/rail:opacity-100 transition-opacity duration-150">
            Sign Out
          </span>
        </div>
      </div>
    </aside>

    {!onSignOutClick && (
      <SignOutConfirmModal
        isOpen={isSignOutModalOpen}
        onClose={() => setIsSignOutModalOpen(false)}
        onLogout={onLogout}
      />
    )}
    </>
  );
}
