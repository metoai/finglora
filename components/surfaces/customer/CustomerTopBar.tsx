'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Home,
  Compass,
  Hand,
  Paintbrush,
  Heart,
  User,
  Menu,
  X,
  ChevronRight,
  Bell,
  Palette,
  Check,
  LogOut,
  GalleryHorizontalEnd,
  Columns2,
} from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { signOutUser } from '@/lib/services/auth';
import { NailShape } from '@/types/nail';
import { CustomerRoute } from './CustomerSidebar';

export interface CustomerTopBarProps {
  currentRoute: CustomerRoute;
  onNavigate: (route: CustomerRoute) => void;
  onBrandClick: () => void;
  onOpenAskFriends: () => void;
  onLogout?: () => void;
  favoritesCount?: number;
  userName?: string;
  avatarUrl?: string | null;
  preferredShape?: NailShape;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export function CustomerTopBar({
  currentRoute,
  onNavigate,
  onBrandClick,
  onOpenAskFriends,
  favoritesCount = 0,
  userName = 'Flora',
  avatarUrl = null,
  preferredShape = 'almond',
  mobileMenuOpen,
  setMobileMenuOpen,
  onLogout,
}: CustomerTopBarProps) {
  const routeBreadcrumbs: Record<CustomerRoute, string> = {
    home: 'Home',
    explore: 'Explore',
    tryon: 'Try On',
    'ai-create': 'AI Studio',
    passport: 'Passport',
    upload: 'Try On',
    favorites: 'Saved',
    history: 'Try-On History',
    profile: 'Profile',
    signup: 'Create Account',
  };

  const navLinks: {
    id: CustomerRoute;
    label: string;
    Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', Icon: Home },
    { id: 'tryon', label: 'Try On', Icon: Hand },
    { id: 'history', label: 'Try-On History', Icon: GalleryHorizontalEnd },
    { id: 'explore', label: 'Explore', Icon: Compass },
    { id: 'ai-create', label: 'AI Studio', Icon: Paintbrush },
    {
      id: 'favorites',
      label: 'Saved',
      Icon: Heart,
      badge: favoritesCount > 0 ? favoritesCount : undefined,
    },
  ];

  const allDrawerItems: {
    id: CustomerRoute;
    label: string;
    Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    badge?: number;
  }[] = [
    {
      id: 'favorites',
      label: 'Saved',
      Icon: Heart,
      badge: favoritesCount > 0 ? favoritesCount : undefined,
    },
    { id: 'profile', label: 'Profile & Settings', Icon: User },
  ];

  const nameParts = (userName || '').trim().split(/\s+/).filter(Boolean);
  const userInitials =
    nameParts.length >= 2
      ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
      : nameParts[0]
      ? nameParts[0].slice(0, 2).toUpperCase()
      : 'FL';

  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuPanelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const dismissOutside = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (mobileMenuButtonRef.current?.contains(target) || mobileMenuPanelRef.current?.contains(target)) return;
      setMobileMenuOpen(false);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMobileMenuOpen(false);
      mobileMenuButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [mobileMenuOpen, setMobileMenuOpen]);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);

  interface TopBarNotification {
    id: string;
    title: string;
    description: string;
    time: string;
    read: boolean;
    type: 'silhouette' | 'trend' | 'hand' | 'studio';
    route?: CustomerRoute;
  }

  const defaultNotifications: TopBarNotification[] = [
    {
      id: 'notif-1',
      title: 'Studio Ready',
      description: `Your ${preferredShape} shape is set and ready to try on any look.`,
      time: 'Just now',
      read: false,
      type: 'silhouette',
      route: 'tryon',
    },
    {
      id: 'notif-2',
      title: 'Trending Looks Added',
      description: 'Glazed Chrome & Micro French sets added to explore.',
      time: '1h ago',
      read: false,
      type: 'trend',
      route: 'explore',
    },
    {
      id: 'notif-3',
      title: 'Hand Photo Saved',
      description: 'Your hand is saved for 1-tap virtual try-on anytime.',
      time: 'Today',
      read: true,
      type: 'hand',
      route: 'tryon',
    },
  ];

  const [notifications, setNotifications] = useState<TopBarNotification[]>(defaultNotifications);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedRead = localStorage.getItem('finglora_notifications_read_ids');
        const readIds: string[] = savedRead ? JSON.parse(savedRead) : [];
        setNotifications(
          defaultNotifications.map((n) => ({
            ...n,
            read: readIds.includes(n.id) || n.read,
          }))
        );
      } catch {
        // Fallback to default state
      }
    }
  }, [currentRoute, preferredShape]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllAsRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem(
        'finglora_notifications_read_ids',
        JSON.stringify(updated.map((n) => n.id))
      );
    }
  };

  const handleNotificationClick = (notif: TopBarNotification) => {
    const updated = notifications.map((n) =>
      n.id === notif.id ? { ...n, read: true } : n
    );
    setNotifications(updated);
    if (typeof window !== 'undefined') {
      try {
        const savedRead = localStorage.getItem('finglora_notifications_read_ids');
        const readIds: string[] = savedRead ? JSON.parse(savedRead) : [];
        if (!readIds.includes(notif.id)) {
          readIds.push(notif.id);
          localStorage.setItem(
            'finglora_notifications_read_ids',
            JSON.stringify(readIds)
          );
        }
      } catch {
        // Safe ignore
      }
    }
    setIsNotificationsOpen(false);
    if (notif.route) {
      onNavigate(notif.route);
    }
  };

  return (
    <>
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[rgba(31,26,28,0.06)] shadow-2xs select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBrandClick}
            className="flex items-center text-left focus:outline-none cursor-pointer group"
            aria-label="Finglora Home"
          >
            <BrandLogo size="sm" />
          </button>

          {/* Mobile active breadcrumb */}
          <div className="md:hidden flex items-center gap-1.5 text-xs">
            <span className="text-[#8C8085]/60 font-mono">/</span>
            <span className="font-semibold text-stone-900">
              {routeBreadcrumbs[currentRoute] || 'Home'}
            </span>
          </div>
        </div>

        {/* Center: Desktop Luxury Segmented Navigation Pills */}
        <nav className="hidden md:flex items-center bg-stone-100/80 p-1 rounded-full border border-stone-200/60 shadow-2xs">
          {navLinks.map(({ id, label, Icon, badge }) => {
            const active =
              currentRoute === id ||
              (id === 'tryon' && (currentRoute === 'tryon' || currentRoute === 'upload')) ||
              (id === 'ai-create' && currentRoute === 'ai-create');

            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-150 flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-white text-stone-950 font-semibold shadow-xs'
                    : 'text-stone-600 hover:text-stone-950 hover:bg-white/60'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 transition-colors ${
                    active ? (id === 'tryon' ? 'text-[#E0246A]' : 'text-stone-900') : 'text-stone-500'
                  }`}
                  strokeWidth={active ? 2 : 1.75}
                />
                <span>{label}</span>

                {badge !== undefined && (
                  <span
                    className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full leading-tight ${
                      active
                        ? 'bg-[#FDE8EF] text-[#E0246A] font-semibold'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {badge}
                  </span>
                )}

                {active && id === 'tryon' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E0246A]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Actions, Silhouette Pill & Profile */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Silhouette Badge (Desktop) */}
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100/90 hover:bg-stone-200/70 border border-stone-200/70 text-xs font-medium text-stone-700 transition cursor-pointer"
            title="Your Preferred Silhouette"
          >
            <span className="w-2 h-2 rounded-full bg-[#E0246A] ring-2 ring-pink-100 shrink-0" />
            <span className="capitalize">{preferredShape}</span>
          </button>

          {/* Quick Action Try On (Desktop only when not on Try On) */}
          {currentRoute !== 'tryon' && currentRoute !== 'upload' && (
            <button
              type="button"
              onClick={() => onNavigate('tryon')}
              className="hidden sm:inline-flex items-center gap-1.5 h-8.5 px-3.5 rounded-full bg-[#E0246A] hover:bg-[#BE185D] text-white text-xs font-semibold shadow-xs transition active:scale-95 cursor-pointer"
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Try On</span>
            </button>
          )}

          {/* Notification Button (Desktop) */}
          <button
            type="button"
            onClick={() => setIsNotificationsOpen((prev) => !prev)}
            className={`hidden md:flex relative w-8.5 h-8.5 rounded-full items-center justify-center transition border active:scale-95 cursor-pointer ${
              isNotificationsOpen
                ? 'border-[#E0246A] bg-[#FDE8EF] text-[#E0246A]'
                : 'border-stone-200/80 bg-white text-stone-700 hover:border-stone-300 hover:text-[#E0246A] hover:bg-stone-50'
            }`}
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#E0246A] ring-2 ring-white" />
            )}
          </button>

          {/* Avatar / Profile Button (Desktop) */}
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className={`hidden md:flex w-8.5 h-8.5 rounded-full overflow-hidden items-center justify-center text-xs font-semibold transition cursor-pointer border ${
              currentRoute === 'profile'
                ? 'border-[#E0246A] ring-2 ring-[#E0246A]/20 bg-[#FDE8EF] text-[#E0246A]'
                : 'border-stone-200/80 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50'
            }`}
            title="Profile & Settings"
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
              userInitials
            )}
          </button>

          {/* Mobile Right Controls */}
          <div className="md:hidden flex items-center gap-1.5">
            {/* Working Notification Button (Mobile - Replaced old fav button) */}
            <button
              type="button"
              onClick={() => setIsNotificationsOpen((prev) => !prev)}
              className={`relative w-9 h-9 rounded-full flex items-center justify-center transition border active:scale-95 cursor-pointer shadow-2xs ${
                isNotificationsOpen
                  ? 'border-[#E0246A] bg-[#FDE8EF] text-[#E0246A]'
                  : 'border-[#F0DFE4] bg-white text-[#18181B] hover:text-[#E0246A] hover:border-[#E0246A]'
              }`}
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E0246A] ring-2 ring-white" />
              )}
            </button>

            {/* Mobile Menu Toggle Button */}
            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className={`grid size-10 cursor-pointer place-items-center rounded-[14px] border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry motion-safe:transition-transform motion-safe:active:scale-95 ${
                mobileMenuOpen ? 'border-berry bg-berry text-white' : 'border-stone-200 bg-white text-stone-800 hover:bg-pink-50 hover:text-berry-dark'
              }`}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls={mobileMenuOpen ? 'mobile-navigation-dropdown' : undefined}
            >
              {mobileMenuOpen ? (
                <X aria-hidden="true" className="size-4" />
              ) : (
                <Menu aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-navigation-dropdown"
          ref={mobileMenuPanelRef}
          aria-label="More navigation"
          className="absolute right-3 top-full mt-2 w-72 max-w-[calc(100%-1.5rem)] max-h-[calc(100dvh-9rem)] space-y-1 overflow-y-auto rounded-[24px] border border-stone-200 bg-white p-2 shadow-[0_12px_36px_rgba(28,21,25,0.14)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 motion-safe:duration-150 md:hidden"
        >
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAskFriends();
            }}
            className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[17px] bg-berry-soft px-2.5 text-left text-sm font-semibold text-berry-dark hover:bg-pink-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-[11px_11px_7px_7px] bg-berry text-white">
              <Columns2 aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </span>
            <span className="flex-1">Ask Friends</span>
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>

          {allDrawerItems.map(({ id, label, Icon, badge }) => {
            const active = currentRoute === id;

            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  onNavigate(id);
                  setMobileMenuOpen(false);
                }}
                className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 text-left text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry ${
                  active ? 'bg-pink-50 text-berry-dark' : 'text-stone-800 hover:bg-stone-50'
                }`}
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-[11px_11px_7px_7px] ${
                  active ? 'bg-pink-100' : 'bg-stone-100 text-stone-600'
                }`}>
                  <Icon aria-hidden="true" className="size-4" strokeWidth={active ? 2 : 1.75} />
                </span>
                <span className="flex-1">{label}</span>
                {badge !== undefined && (
                  <span className="rounded-full bg-berry-soft px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-berry-dark">
                    {badge}
                  </span>
                )}
                <ChevronRight aria-hidden="true" className="size-4 text-stone-400" />
              </button>
            );
          })}

          <div className="border-t border-stone-100 pt-1">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsSignOutModalOpen(true);
              }}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 text-left text-sm font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
            >
              <span className="grid size-8 shrink-0 place-items-center">
                <LogOut aria-hidden="true" className="size-4" />
              </span>
              <span className="flex-1">Sign Out</span>
              <ChevronRight aria-hidden="true" className="size-4 text-rose-400" />
            </button>
          </div>
        </nav>
      )}

    </header>

    {/* Notifications Popover - Rendered outside header so it drops cleanly below the top bar on mobile & desktop */}
    {isNotificationsOpen && (
      <div
        className="fixed inset-0 z-[100] flex items-start justify-end pt-16 sm:pt-[72px] px-3 sm:px-6 pb-4 bg-black/20 backdrop-blur-[1px] animate-in fade-in duration-150"
        onClick={() => setIsNotificationsOpen(false)}
      >
        <div
          className="w-full max-w-[360px] bg-white rounded-2xl shadow-[0_18px_48px_rgba(24,20,22,0.14)] border border-stone-200/90 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150 flex flex-col max-h-[75vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between bg-white">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm text-stone-900">
                Notifications
              </h3>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#FDE8EF] text-[#E0246A] text-[10px] font-semibold leading-none">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-[11px] font-medium text-stone-500 hover:text-[#E0246A] transition cursor-pointer"
                >
                  Mark read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsNotificationsOpen(false)}
                className="w-7 h-7 rounded-full bg-stone-100 hover:bg-stone-200/80 text-stone-500 hover:text-stone-800 flex items-center justify-center cursor-pointer transition active:scale-95"
                aria-label="Close notifications"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="overflow-y-auto divide-y divide-stone-100">
            {notifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-400">
                All caught up
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={`w-full px-4 py-3.5 transition cursor-pointer flex items-start gap-3 text-left group ${
                    item.read
                      ? 'bg-white hover:bg-stone-50'
                      : 'bg-[#FDF2F8]/50 hover:bg-[#FDF2F8]/85'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center mt-0.5 transition-colors ${
                      item.read
                        ? 'bg-stone-100 text-stone-500'
                        : 'bg-[#FDE8EF] text-[#E0246A]'
                    }`}
                  >
                    {item.type === 'silhouette' && <Hand className="w-4 h-4" strokeWidth={1.75} />}
                    {item.type === 'trend' && <Compass className="w-4 h-4" strokeWidth={1.75} />}
                    {item.type === 'hand' && <Check className="w-4 h-4" strokeWidth={2} />}
                    {item.type === 'studio' && <Palette className="w-4 h-4" strokeWidth={1.75} />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <h4
                          className={`text-xs truncate ${
                            item.read ? 'font-medium text-stone-700' : 'font-semibold text-stone-900'
                          }`}
                        >
                          {item.title}
                        </h4>
                        {!item.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#E0246A] shrink-0" />
                        )}
                      </div>
                      <span className="text-[10px] text-stone-400 shrink-0 tabular-nums">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <ChevronRight className="w-3.5 h-3.5 text-stone-300 group-hover:text-stone-500 shrink-0 self-center transition-colors" />
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 border-t border-stone-100 bg-stone-50/50 text-center">
            <button
              type="button"
              onClick={() => {
                setIsNotificationsOpen(false);
                onNavigate('profile');
              }}
              className="text-[11px] font-medium text-stone-500 hover:text-stone-900 transition cursor-pointer"
            >
              Manage alert preferences in Settings →
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Sign Out Confirmation Modal - Rendered outside header to prevent mobile clipping */}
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
                if (onLogout) {
                  onLogout();
                } else {
                  window.location.href = '/';
                }
              }}
              className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer transition active:scale-95 shadow-xs"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
