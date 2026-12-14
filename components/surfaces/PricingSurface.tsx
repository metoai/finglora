'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, Crown, SlidersHorizontal } from 'lucide-react';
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
import { FREE_SIGNUP_CREDITS, getUserCreditStatus, isVipEmail } from '@/lib/services/credits';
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

/** Single-screen editorial pricing surface with segmented billing switcher and auth-gated popup details. */
export function PricingSurface() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null);
  const [billingTab, setBillingTab] = useState<'monthly' | 'packs'>('monthly');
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
        setBillingTab(isMonthlyOffer ? 'monthly' : 'packs');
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

  const isVip = isVipEmail(user?.email);

  return (
    <div className="flex min-h-dvh flex-col bg-[#fdfbf9] text-[#181216] selection:bg-berry/20">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            aria-label="Back to Finglora home"
            className="inline-flex items-center gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
          >
            <BrandLogoIcon size="sm" />
            <BrandLogo size="sm" showIcon={false} />
          </Link>

          <nav aria-label="Pricing navigation" className="flex items-center gap-2.5 text-xs font-medium">
            {authReady && user ? (
              <>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-stone-700">
                  <Crown className="size-3.5 text-berry" aria-hidden="true" />
                  <span>{isVip ? 'Unlimited previews' : `${creditsRemaining ?? FREE_SIGNUP_CREDITS} credits`}</span>
                </span>
                <Link
                  href="/"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-berry px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-berry-dark"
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

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-5 py-6 sm:px-8 sm:py-8">
        <div className="flex flex-col justify-between gap-4 border-b border-stone-200/80 pb-5 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-serif text-2xl font-normal tracking-tight text-[#181216] sm:text-3xl">
              Plans &amp; Credits
            </h1>
            <p className="mt-1 text-xs text-stone-600">
              1 credit per preview · New accounts start with {FREE_SIGNUP_CREDITS} free credits
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Pricing options"
            className="grid w-full grid-cols-2 rounded-full border border-stone-200 bg-white p-1 sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={billingTab === 'monthly'}
              onClick={() => setBillingTab('monthly')}
              className={`min-h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
                billingTab === 'monthly'
                  ? 'bg-[#181216] text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Monthly Plans
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billingTab === 'packs'}
              onClick={() => setBillingTab('packs')}
              className={`min-h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
                billingTab === 'packs'
                  ? 'bg-[#181216] text-white'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Credit Packs
            </button>
          </div>
        </div>

        {billingTab === 'monthly' ? (
          <section aria-label="Monthly Studio Plans" className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {MONTHLY_PLANS.map((plan, index) => {
              const popular = index === 1;
              const perCredit = formatUsd(Math.round(plan.cents / plan.credits));
              return (
                <article
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-3xl border p-5 transition-shadow hover:shadow-md ${
                    popular
                      ? 'border-berry bg-white shadow-sm ring-1 ring-berry/15'
                      : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-semibold text-[#181216]">{plan.name}</h2>
                      {popular && (
                        <span className="rounded-full bg-berry-soft px-2.5 py-0.5 text-[11px] font-semibold text-berry-dark">
                          Most popular
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="font-serif text-3xl font-normal text-[#181216] tabular-nums">
                        {formatUsd(plan.cents)}
                      </span>
                      <span className="text-xs text-stone-500">/ month</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-stone-700">
                      {plan.credits} credits / mo · {perCredit} each
                    </p>

                    <ul className="mt-4 space-y-1.5 border-t border-stone-100 pt-3.5 text-xs text-stone-600">
                      <li className="flex items-center gap-2">
                        <Check className="size-3.5 shrink-0 text-berry" aria-hidden="true" />
                        <span>All nail shapes &amp; studio finishes</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="size-3.5 shrink-0 text-berry" aria-hidden="true" />
                        <span>Inspo photo extraction &amp; Design Passports</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => openOfferPopup(plan.id, true)}
                    className={`mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-semibold transition-colors cursor-pointer ${
                      popular
                        ? 'bg-berry text-white hover:bg-berry-dark'
                        : 'border border-stone-200 bg-stone-50 text-stone-900 hover:border-berry/40 hover:bg-pink-50/40'
                    }`}
                  >
                    Select {plan.name}
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </section>
        ) : (
          <section aria-label="One-Time Credit Packs" className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CREDIT_PACKS.map((pack) => {
              const perCredit = formatUsd(Math.round(pack.cents / pack.credits));
              return (
                <article
                  key={pack.id}
                  className="flex flex-col justify-between rounded-3xl border border-stone-200/90 bg-white p-5 transition-shadow hover:shadow-md"
                >
                  <div>
                    <h2 className="text-base font-semibold text-[#181216]">{pack.name}</h2>
                    <div className="mt-3 flex items-baseline gap-1.5">
                      <span className="font-serif text-3xl font-normal text-[#181216] tabular-nums">
                        {formatUsd(pack.cents)}
                      </span>
                      <span className="text-xs text-stone-500">once</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-stone-700">
                      {pack.credits} credits · {perCredit} each
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openOfferPopup(pack.id, false)}
                    className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-4 text-xs font-semibold text-stone-900 transition-colors hover:border-berry/40 hover:bg-pink-50/40 cursor-pointer"
                  >
                    Select {pack.name}
                  </button>
                </article>
              );
            })}

            <article className="flex flex-col justify-between rounded-3xl border border-dashed border-stone-300 bg-white/80 p-5 transition-shadow hover:shadow-md">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#181216]">Custom Pack</h2>
                  <SlidersHorizontal className="size-4 text-berry" aria-hidden="true" />
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-serif text-3xl font-normal text-[#181216]">
                    From {formatUsd(CREDIT_PACKS[0].cents)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  {MIN_CUSTOM_CREDITS}&ndash;{MAX_CUSTOM_CREDITS} credits (+{formatUsd(EXTRA_CUSTOM_CREDIT_CENTS)}/extra)
                </p>
              </div>

              <button
                type="button"
                onClick={() => openOfferPopup('custom', false)}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 text-xs font-semibold text-stone-900 transition-colors hover:border-berry/40 hover:bg-pink-50/40 cursor-pointer"
              >
                Choose Amount
              </button>
            </article>
          </section>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          {user ? (
            <span>Signed in as {user.email ?? 'Member account'}</span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setPendingOfferAfterAuth(null);
                setAuthMode('signup');
                setAuthModalOpen(true);
              }}
              className="font-medium text-stone-700 underline decoration-stone-300 underline-offset-4 transition-colors hover:text-berry hover:decoration-berry cursor-pointer"
            >
              Claim {FREE_SIGNUP_CREDITS} free starter credits
            </button>
          )}
          <span>Cancel monthly plans anytime · Sign-in verified before checkout</span>
        </div>
      </main>

      <footer className="border-t border-stone-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs text-stone-500 sm:px-8">
          <p>&copy; {new Date().getFullYear()} Finglora</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/free-tryon" className="hover:text-berry">
              Free Try-On
            </Link>
            <Link href="/privacy" className="hover:text-berry">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-berry">
              Terms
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
