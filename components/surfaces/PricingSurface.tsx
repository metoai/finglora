'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Crown, SlidersHorizontal, Sparkles } from 'lucide-react';
import { BrandLogo, BrandLogoIcon } from '@/components/common/BrandLogo';
import { AuthModal } from '@/components/common/AuthModal';
import { CreditPricingModal } from '@/components/common/CreditPricingModal';
import {
  CREDIT_PACKS,
  MONTHLY_PLANS,
  MIN_CUSTOM_CREDITS,
  MAX_CUSTOM_CREDITS,
  EXTRA_CUSTOM_CREDIT_CENTS,
  formatUsd,
} from '@/lib/credit-pricing';
import { getCurrentUser, subscribeToAuthChanges } from '@/lib/services/auth';
import { FREE_SIGNUP_CREDITS, getUserCreditStatus } from '@/lib/services/credits';
import { ensureAndFetchUserProfile } from '@/lib/services/profile';
import type { User } from '@supabase/supabase-js';

type PendingOffer = {
  id: string;
  monthly: boolean;
};

function isValidOfferId(value: string): boolean {
  return (
    value === 'custom' ||
    CREDIT_PACKS.some((pack) => pack.id === value) ||
    MONTHLY_PLANS.some((plan) => plan.id === value)
  );
}

/** Public pricing directory displaying packs, monthly studio plans, and auth-gated popup checkout details. */
export function PricingSurface() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<PendingOffer>({
    id: MONTHLY_PLANS[1].id,
    monthly: true,
  });
  const [pendingOfferAfterAuth, setPendingOfferAfterAuth] = useState<PendingOffer | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');

  const syncUserAndCredits = async (currentUser: User | null) => {
    setUser(currentUser);
    if (!currentUser) {
      setCreditsRemaining(null);
      return;
    }
    const profile = await ensureAndFetchUserProfile(currentUser).catch(() => null);
    setCreditsRemaining(profile?.credits ?? getUserCreditStatus(true).credits);
  };

  useEffect(() => {
    let active = true;

    void getCurrentUser()
      .then((currentUser) => {
        if (!active) return;
        return syncUserAndCredits(currentUser);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const subscription = subscribeToAuthChanges((_event, session) => {
      if (!active) return;
      void syncUserAndCredits((session?.user as User | undefined) ?? null);
    });

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const offerParam = params.get('offer');
      if (offerParam && isValidOfferId(offerParam)) {
        const isMonthlyOffer = MONTHLY_PLANS.some((plan) => plan.id === offerParam);
        setSelectedOffer({ id: offerParam, monthly: isMonthlyOffer });
        setModalOpen(true);
      }
    }

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const openOfferPopup = (id: string, monthly: boolean) => {
    setSelectedOffer({ id, monthly });
    setModalOpen(true);
  };

  const handleRequireAuth = (offerId: string, monthly: boolean) => {
    setPendingOfferAfterAuth({ id: offerId, monthly });
    setModalOpen(false);
    setAuthMode('signin');
    setAuthModalOpen(true);
  };

  const handleAuthComplete = async () => {
    const refreshed = await getCurrentUser();
    await syncUserAndCredits(refreshed);
    setAuthModalOpen(false);

    if (pendingOfferAfterAuth) {
      setSelectedOffer(pendingOfferAfterAuth);
      setPendingOfferAfterAuth(null);
      setModalOpen(true);
    }
  };

  const redirectNext = pendingOfferAfterAuth
    ? `/pricing?offer=${encodeURIComponent(pendingOfferAfterAuth.id)}`
    : '/pricing';

  return (
    <div className="min-h-screen bg-[#fdfbf9] text-[#181216] selection:bg-berry/20">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            aria-label="Back to Finglora home"
            className="inline-flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
          >
            <BrandLogoIcon size="sm" />
            <BrandLogo size="sm" showIcon={false} />
          </Link>

          <nav aria-label="Pricing navigation" className="flex items-center gap-2.5 sm:gap-3 text-xs font-medium">
            {authReady && user ? (
              <>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-stone-700">
                  <Crown className="size-3.5 text-berry" aria-hidden="true" />
                  <span>{creditsRemaining ?? FREE_SIGNUP_CREDITS} credits</span>
                </span>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-full bg-berry px-3.5 py-2 font-semibold text-white transition-colors hover:bg-berry-dark"
                >
                  Open Studio
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPendingOfferAfterAuth(null);
                    setAuthMode('signin');
                    setAuthModalOpen(true);
                  }}
                  className="inline-flex min-h-9 items-center rounded-full border border-stone-200 bg-white px-3.5 py-1.5 font-semibold text-stone-800 transition-colors hover:border-berry/40 hover:text-berry cursor-pointer"
                >
                  Sign In
                </button>
                <Link
                  href="/"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 font-semibold text-stone-800 transition-colors hover:border-berry/40 hover:text-berry"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Home
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="max-w-2xl border-b border-stone-200/80 pb-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-berry">
            Plans &amp; Credits
          </p>
          <h1 className="mt-2.5 font-serif text-3xl font-normal tracking-tight text-[#181216] sm:text-5xl">
            Simple credits for every manicure preview
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-stone-600 sm:text-base">
            Every preview uses 1 credit. New accounts begin with{' '}
            <strong className="font-semibold text-stone-900">{FREE_SIGNUP_CREDITS} free credits</strong>{' '}
            &mdash; add a one-time pack or pick a monthly studio plan anytime. Select any option below to inspect details.
          </p>
        </div>

        {/* Starter / signed-in summary strip */}
        <section
          aria-label="Free starter allowance"
          className="mt-8 flex flex-col justify-between gap-4 rounded-3xl border border-stone-200/80 bg-white p-5 sm:flex-row sm:items-center sm:p-6"
        >
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-pink-50 text-berry">
              <Sparkles className="size-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                {user
                  ? `Signed in (${user.email ?? 'Member account'}) · ${creditsRemaining ?? FREE_SIGNUP_CREDITS} credits ready`
                  : `Start with ${FREE_SIGNUP_CREDITS} complimentary credits`}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-stone-600">
                {user
                  ? 'Purchases add directly to your signed-in balance. Click any plan or pack card to view full details.'
                  : 'Create a free account to claim your starter credits, save hand profiles, and check out anytime.'}
              </p>
            </div>
          </div>
          {!user && (
            <button
              type="button"
              onClick={() => {
                setPendingOfferAfterAuth(null);
                setAuthMode('signup');
                setAuthModalOpen(true);
              }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#181216] px-5 text-xs font-semibold text-white transition-colors hover:bg-stone-800 cursor-pointer"
            >
              Claim {FREE_SIGNUP_CREDITS} Free Credits
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </section>

        {/* Monthly Plans */}
        <section aria-labelledby="monthly-plans-heading" className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="monthly-plans-heading" className="font-serif text-2xl font-normal text-[#181216]">
                Monthly Studio Plans
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                Best per-preview value with automatic monthly credit refreshes.
              </p>
            </div>
            <span className="text-xs font-medium text-stone-500">Cancel anytime</span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {MONTHLY_PLANS.map((plan, index) => {
              const popular = index === 1;
              const perCredit = formatUsd(Math.round(plan.cents / plan.credits));
              return (
                <article
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-3xl border p-6 transition-shadow hover:shadow-md ${
                    popular
                      ? 'border-berry bg-white shadow-sm ring-1 ring-berry/15'
                      : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#181216]">{plan.name}</h3>
                      {popular && (
                        <span className="rounded-full bg-berry-soft px-2.5 py-0.5 text-[11px] font-semibold text-berry-dark">
                          Most popular
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-baseline gap-1.5">
                      <span className="font-serif text-3xl font-normal text-[#181216]">
                        {formatUsd(plan.cents)}
                      </span>
                      <span className="text-xs text-stone-500">/ month</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-stone-700">
                      {plan.credits} AI credits each month ({perCredit}/preview)
                    </p>

                    <ul className="mt-5 space-y-2 border-t border-stone-100 pt-4 text-xs text-stone-600">
                      <li className="flex items-center gap-2">
                        <Check className="size-3.5 shrink-0 text-berry" aria-hidden="true" />
                        <span>All nail shapes, lengths &amp; studio finishes</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="size-3.5 shrink-0 text-berry" aria-hidden="true" />
                        <span>Extract &amp; apply designs from inspiration photos</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="size-3.5 shrink-0 text-berry" aria-hidden="true" />
                        <span>Shareable Salon Design Passports &amp; Polls</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => openOfferPopup(plan.id, true)}
                    className={`mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-semibold transition-colors cursor-pointer ${
                      popular
                        ? 'bg-berry text-white hover:bg-berry-dark'
                        : 'border border-stone-200 bg-stone-50 text-stone-900 hover:border-berry/40 hover:bg-pink-50/40'
                    }`}
                  >
                    View Plan Details
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* One-time Packs */}
        <section aria-labelledby="credit-packs-heading" className="mt-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="credit-packs-heading" className="font-serif text-2xl font-normal text-[#181216]">
                One-Time Credit Packs
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                Top up once whenever you need extra previews. No subscription required.
              </p>
            </div>
            <span className="text-xs font-medium text-stone-500">Pay once</span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CREDIT_PACKS.map((pack) => {
              const perCredit = formatUsd(Math.round(pack.cents / pack.credits));
              return (
                <article
                  key={pack.id}
                  className="flex flex-col justify-between rounded-3xl border border-stone-200/90 bg-white p-5 transition-shadow hover:shadow-md"
                >
                  <div>
                    <h3 className="text-base font-semibold text-[#181216]">{pack.name}</h3>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="font-serif text-3xl font-normal text-[#181216]">
                        {formatUsd(pack.cents)}
                      </span>
                      <span className="text-xs text-stone-500">once</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-stone-700">
                      {pack.credits} credits ({perCredit}/preview)
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openOfferPopup(pack.id, false)}
                    className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-xs font-semibold text-stone-900 transition-colors hover:border-berry/40 hover:bg-pink-50/40 cursor-pointer"
                  >
                    View Pack Details
                  </button>
                </article>
              );
            })}

            <article className="flex flex-col justify-between rounded-3xl border border-dashed border-stone-300 bg-white/80 p-5 transition-shadow hover:shadow-md">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#181216]">Custom Pack</h3>
                  <SlidersHorizontal className="size-4 text-berry" aria-hidden="true" />
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-serif text-3xl font-normal text-[#181216]">
                    From {formatUsd(CREDIT_PACKS[0].cents)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  Pick {MIN_CUSTOM_CREDITS}&ndash;{MAX_CUSTOM_CREDITS} credits (+{formatUsd(EXTRA_CUSTOM_CREDIT_CENTS)} per extra credit).
                </p>
              </div>

              <button
                type="button"
                onClick={() => openOfferPopup('custom', false)}
                className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-900 transition-colors hover:border-berry/40 hover:bg-pink-50/40 cursor-pointer"
              >
                Choose Amount
              </button>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-3 px-5 py-8 text-xs text-stone-500 sm:flex-row sm:items-center sm:px-8">
          <p>&copy; {new Date().getFullYear()} Finglora. Virtual AI Nail Studio.</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/free-tryon" className="hover:text-berry">
              Free Try-On
            </Link>
            <Link href="/privacy" className="hover:text-berry">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-berry">
              Terms of Service
            </Link>
            <a href="mailto:hello@finglora.com" className="hover:text-berry">
              hello@finglora.com
            </a>
          </div>
        </div>
      </footer>

      <CreditPricingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        email={user?.email ?? ''}
        initialOfferId={selectedOffer.id}
        initialMonthly={selectedOffer.monthly}
        isAuthenticated={Boolean(user)}
        onRequireAuth={handleRequireAuth}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authMode}
        redirectNext={redirectNext}
        onSignUpSuccess={() => {
          void handleAuthComplete();
        }}
        onSignInSuccess={() => {
          void handleAuthComplete();
        }}
      />
    </div>
  );
}
