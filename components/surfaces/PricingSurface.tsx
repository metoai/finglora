'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Crown, Minus, Plus } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { AuthModal } from '@/components/common/AuthModal';
import { CreditPricingModal } from '@/components/common/CreditPricingModal';
import {
  CREDIT_PACKS,
  MONTHLY_PLANS,
  MIN_CUSTOM_CREDITS,
  MAX_CUSTOM_CREDITS,
  EXTRA_CUSTOM_CREDIT_CENTS,
  customPackPrice,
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

function clampCustomCredits(value: number): number {
  return Math.min(MAX_CUSTOM_CREDITS, Math.max(MIN_CUSTOM_CREDITS, value));
}

/** Single-screen editorial pricing page displaying Monthly Plans, Credit Packs, inline Custom stepper, and auth-gated popup details. */
export function PricingSurface() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<'monthly' | 'packs'>('monthly');
  const [customInput, setCustomInput] = useState(String(MIN_CUSTOM_CREDITS));
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState<PendingOffer>({
    id: MONTHLY_PLANS[1].id,
    monthly: true,
  });
  const [pendingOfferAfterAuth, setPendingOfferAfterAuth] = useState<PendingOffer | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');

  const parsedCustom = Number(customInput);
  const customCents = customPackPrice(parsedCustom);
  const safeCustomCredits = customCents !== null ? parsedCustom : MIN_CUSTOM_CREDITS;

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
      const creditsParam = Number(params.get('credits'));
      if (
        Number.isInteger(creditsParam) &&
        creditsParam >= MIN_CUSTOM_CREDITS &&
        creditsParam <= MAX_CUSTOM_CREDITS
      ) {
        setCustomInput(String(creditsParam));
      }
      const offerParam = params.get('offer');
      if (offerParam && isValidOfferId(offerParam)) {
        const isMonthlyOffer = MONTHLY_PLANS.some((plan) => plan.id === offerParam);
        setMobileTab(isMonthlyOffer ? 'monthly' : 'packs');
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

  const stepCustom = (delta: number) => {
    const base = Number.isFinite(parsedCustom) ? Math.round(parsedCustom) : MIN_CUSTOM_CREDITS;
    setCustomInput(String(clampCustomCredits(base + delta)));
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
    ? pendingOfferAfterAuth.id === 'custom'
      ? `/pricing?offer=custom&credits=${safeCustomCredits}`
      : `/pricing?offer=${encodeURIComponent(pendingOfferAfterAuth.id)}`
    : '/pricing';

  const isVip = isVipEmail(user?.email);

  return (
    <div className="flex min-h-dvh flex-col bg-[#fdfbf9] text-[#181216] selection:bg-berry/20">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            aria-label="Back to Finglora home"
            className="inline-flex items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-berry"
          >
            <BrandLogo size="sm" showIcon={false} />
          </Link>

          <nav aria-label="Pricing navigation" className="flex items-center gap-2.5 text-xs font-medium">
            {authReady && user ? (
              <>
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-stone-700">
                  <Crown className="size-3.5 text-berry" aria-hidden="true" />
                  <span>{isVip ? 'Unlimited previews' : `${creditsRemaining ?? FREE_SIGNUP_CREDITS} credits`}</span>
                </span>
                <a
                  href="/home"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-berry px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-berry-dark"
                >
                  Open Studio
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </a>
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

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-start md:justify-center px-5 py-5 sm:px-8 sm:py-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-200/80 pb-3">
          <h1 className="font-serif text-2xl font-normal tracking-tight text-[#181216]">
            Plans &amp; Credits
          </h1>
          <p className="text-xs text-stone-600">
            1 credit per preview ·{' '}
            {user ? (
              <span>Signed in as {user.email ?? 'Member'}</span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPendingOfferAfterAuth(null);
                  setAuthMode('signup');
                  setAuthModalOpen(true);
                }}
                className="font-semibold text-berry underline decoration-berry/40 underline-offset-4 hover:text-berry-dark cursor-pointer"
              >
                Claim {FREE_SIGNUP_CREDITS} free credits
              </button>
            )}
          </p>
        </div>

        {/* Mobile-only tab switcher; desktop displays both sections simultaneously */}
        <div
          role="tablist"
          aria-label="Pricing options"
          className="mt-4 grid w-full grid-cols-2 rounded-full border border-stone-200 bg-white p-1 md:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'monthly'}
            onClick={() => setMobileTab('monthly')}
            className={`min-h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
              mobileTab === 'monthly' ? 'bg-[#181216] text-white' : 'text-stone-600'
            }`}
          >
            Monthly Plans
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'packs'}
            onClick={() => setMobileTab('packs')}
            className={`min-h-9 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer ${
              mobileTab === 'packs' ? 'bg-[#181216] text-white' : 'text-stone-600'
            }`}
          >
            Credit Packs
          </button>
        </div>

        {/* Monthly Plans */}
        <section
          aria-labelledby="monthly-plans-heading"
          className={`${mobileTab === 'monthly' ? 'block' : 'hidden md:block'} mt-4`}
        >
          <div className="mb-2.5 flex items-baseline justify-between gap-2">
            <h2 id="monthly-plans-heading" className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
              Monthly Studio Plans
            </h2>
            <span className="text-[11px] text-stone-500">Cancel anytime</span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {MONTHLY_PLANS.map((plan, index) => {
              const popular = index === 1;
              const perCredit = formatUsd(Math.round(plan.cents / plan.credits));
              return (
                <article
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition-shadow hover:shadow-md ${
                    popular
                      ? 'border-berry bg-white shadow-xs ring-1 ring-berry/15'
                      : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#181216]">{plan.name}</h3>
                      {popular && (
                        <span className="rounded-full bg-berry-soft px-2 py-0.5 text-[10px] font-semibold text-berry-dark">
                          Popular
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <div>
                        <span className="font-serif text-2xl font-normal text-[#181216] tabular-nums">
                          {formatUsd(plan.cents)}
                        </span>
                        <span className="text-xs text-stone-500"> / mo</span>
                      </div>
                      <span className="text-xs font-medium text-stone-700">
                        {plan.credits} credits/mo
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-500">
                      {perCredit} each · All shapes &amp; inspo extraction
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openOfferPopup(plan.id, true)}
                    className={`mt-3.5 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      popular
                        ? 'bg-berry text-white hover:bg-berry-dark'
                        : 'border border-stone-200 bg-stone-50 text-stone-900 hover:border-berry/40 hover:bg-pink-50/40'
                    }`}
                  >
                    <span>Select {plan.name}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* One-Time Packs + Inline Custom Pack Stepper */}
        <section
          aria-labelledby="credit-packs-heading"
          className={`${mobileTab === 'packs' ? 'block' : 'hidden md:block'} mt-4 md:mt-5`}
        >
          <div className="mb-2.5 flex items-baseline justify-between gap-2">
            <h2 id="credit-packs-heading" className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
              One-Time Credit Packs
            </h2>
            <span className="text-[11px] text-stone-500">Pay once · Never expire</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CREDIT_PACKS.map((pack) => {
              const perCredit = formatUsd(Math.round(pack.cents / pack.credits));
              return (
                <article
                  key={pack.id}
                  className="flex flex-col justify-between rounded-2xl border border-stone-200/90 bg-white p-4 transition-shadow hover:shadow-md"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-[#181216]">{pack.name}</h3>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <div>
                        <span className="font-serif text-2xl font-normal text-[#181216] tabular-nums">
                          {formatUsd(pack.cents)}
                        </span>
                        <span className="text-xs text-stone-500"> once</span>
                      </div>
                      <span className="text-xs font-medium text-stone-700">
                        {pack.credits} credits
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-500">
                      {perCredit} per preview
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openOfferPopup(pack.id, false)}
                    className="mt-3.5 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-900 transition-colors hover:border-berry/40 hover:bg-pink-50/40 cursor-pointer"
                  >
                    Select {pack.name}
                  </button>
                </article>
              );
            })}

            <article className="flex flex-col justify-between rounded-2xl border border-stone-300 bg-white p-4 transition-shadow hover:shadow-md">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#181216]">Custom Pack</h3>
                  <span className="font-serif text-2xl font-normal text-[#181216] tabular-nums">
                    {customCents !== null ? formatUsd(customCents) : '—'}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center rounded-xl border border-stone-200 bg-stone-50 p-0.5">
                    <button
                      type="button"
                      aria-label="Decrease custom credits"
                      disabled={Number.isFinite(parsedCustom) && parsedCustom <= MIN_CUSTOM_CREDITS}
                      onClick={() => stepCustom(-1)}
                      className="grid size-8 place-items-center rounded-lg text-stone-700 transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="size-3.5" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      aria-label="Custom credits amount"
                      min={MIN_CUSTOM_CREDITS}
                      max={MAX_CUSTOM_CREDITS}
                      step={1}
                      inputMode="numeric"
                      value={customInput}
                      onChange={(event) => setCustomInput(event.target.value)}
                      onBlur={() => {
                        if (customInput.trim() === '' || !Number.isFinite(parsedCustom)) {
                          setCustomInput(String(safeCustomCredits));
                        } else {
                          setCustomInput(String(clampCustomCredits(Math.round(parsedCustom))));
                        }
                      }}
                      className="w-12 bg-transparent text-center text-xs font-semibold text-stone-900 tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      aria-label="Increase custom credits"
                      disabled={Number.isFinite(parsedCustom) && parsedCustom >= MAX_CUSTOM_CREDITS}
                      onClick={() => stepCustom(1)}
                      className="grid size-8 place-items-center rounded-lg text-stone-700 transition-colors hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <span className="text-xs font-medium text-stone-600">credits</span>
                </div>

                <p className="mt-1.5 text-[11px] text-stone-500">
                  {customCents !== null
                    ? `${formatUsd(Math.round(customCents / safeCustomCredits))} each · +${formatUsd(EXTRA_CUSTOM_CREDIT_CENTS)}/extra`
                    : `Pick ${MIN_CUSTOM_CREDITS}–${MAX_CUSTOM_CREDITS} credits`}
                </p>
              </div>

              <button
                type="button"
                disabled={customCents === null}
                onClick={() => openOfferPopup('custom', false)}
                className="mt-3.5 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-semibold text-stone-900 transition-colors hover:border-berry/40 hover:bg-pink-50/40 disabled:opacity-50 cursor-pointer"
              >
                {customCents !== null ? `Select ${safeCustomCredits} Credits` : 'Select Custom'}
              </button>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs text-stone-500 sm:px-8">
          <p>&copy; {new Date().getFullYear()} Finglora</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/free-tryon" className="hover:text-berry">
              Free Try-On
            </Link>
            <Link href="/guides" className="hover:text-berry">
              Guides
            </Link>
            <Link href="/compare" className="hover:text-berry">
              Compare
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
        initialCustomCredits={safeCustomCredits}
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
