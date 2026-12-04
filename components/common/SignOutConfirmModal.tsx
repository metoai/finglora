'use client';

import React, { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { signOutUser } from '@/lib/services/auth';

export interface SignOutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout?: () => void;
  onAfterSignOut?: () => void;
}

/**
 * Shared sign-out confirmation dialog across desktop sidebar, top bar, and profile settings.
 */
export function SignOutConfirmModal({
  isOpen,
  onClose,
  onLogout,
  onAfterSignOut,
}: SignOutConfirmModalProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSigningOut) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSigningOut, onClose]);

  if (!isOpen) return null;

  const handleConfirmSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOutUser();
    } catch (e) {
      console.warn('Sign out error:', e);
    } finally {
      setIsSigningOut(false);
    }
    onClose();
    onAfterSignOut?.();
    if (onLogout) {
      onLogout();
    } else if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={() => {
        if (!isSigningOut) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signout-dialog-title"
        className="bg-white rounded-2xl w-full max-w-xs p-5 shadow-xl border border-stone-200/80 text-center space-y-3.5 animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <LogOut className="w-5 h-5" />
        </div>

        <div className="space-y-1">
          <h3 id="signout-dialog-title" className="font-semibold text-stone-900 text-sm">
            Sign out?
          </h3>
          <p className="text-xs text-stone-500 leading-normal">
            Your saved manicures and hand photo are safely stored.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={isSigningOut}
            onClick={onClose}
            className="h-9 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer transition active:scale-95 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isSigningOut}
            onClick={handleConfirmSignOut}
            className="h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer transition active:scale-95 shadow-sm disabled:opacity-60"
          >
            {isSigningOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </div>
      </div>
    </div>
  );
}
