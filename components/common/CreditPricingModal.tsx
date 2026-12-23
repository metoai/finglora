'use client';

import { useEffect, useId, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import {
  CREDIT_PACKS,
  MONTHLY_PLANS,
  MIN_CUSTOM_CREDITS,
  MAX_CUSTOM_CREDITS,
  EXTRA_CUSTOM_CREDIT_CENTS,
  customPackPrice,
  formatUsd,
} from '@/lib/credit-pricing';
import { FREE_SIGNUP_CREDITS } from '@/lib/services/credits';
import { SupportForm } from '@/components/common/SupportForm';

export function CreditPricingModal({
  isOpen,
  onClose,
  isGuestFirstTry = false,
  guestDailyLimitReached = false,
  onSignUpClick,
  onSignInClick,
  email = '',
  initialOfferId = null,
  initialMonthly,
  initialCustomCredits,
  isAuthenticated = true,
  onRequireAuth,
}: {
  isOpen: boolean;
  onClose: () => void;
  isGuestFirstTry?: boolean;
  guestDailyLimitReached?: boolean;
  onSignUpClick?: () => void;
  onSignInClick?: () => void;
  email?: string;
  initialOfferId?: string | null;
  initialMonthly?: boolean;
  initialCustomCredits?: number;
  isAuthenticated?: boolean;
  onRequireAuth?: (selectedOfferId: string, monthly: boolean) => void;
}) {
  const titleId = useId();
  const [monthly, setMonthly] = useState(Boolean(initialMonthly));
  const [selectedPack, setSelectedPack] = useState<string>(CREDIT_PACKS[0].id);
  const [selectedPlan, setSelectedPlan] = useState<string>(MONTHLY_PLANS[0].id);
  const [customCredits, setCustomCredits] = useState(String(initialCustomCredits ?? MIN_CUSTOM_CREDITS));
  const [supportMessage, setSupportMessage] = useState('');
  const [checkoutMode, setCheckoutMode] = useState<'live' | 'test' | null>(null);
  const [openingCheckout, setOpeningCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const showSignUp = isGuestFirstTry && Boolean(onSignUpClick);

  useEffect(() => {
    if (!isOpen) return;
    if (
      typeof initialCustomCredits === 'number' &&
      Number.isInteger(initialCustomCredits) &&
      initialCustomCredits >= MIN_CUSTOM_CREDITS &&
      initialCustomCredits <= MAX_CUSTOM_CREDITS
    ) {
      setCustomCredits(String(initialCustomCredits));
    }
    if (initialOfferId) {
      const matchedMonthly = MONTHLY_PLANS.find((plan) => plan.id === initialOfferId);
      if (matchedMonthly) {
        setMonthly(true);
        setSelectedPlan(matchedMonthly.id);
        return;
      }
      if (initialOfferId === 'custom' || CREDIT_PACKS.some((pack) => pack.id === initialOfferId)) {
        setMonthly(false);
        setSelectedPack(initialOfferId);
        return;
      }
    }
    if (initialMonthly !== undefined) {
      setMonthly(initialMonthly);
    }
  }, [isOpen, initialOfferId, initialMonthly, initialCustomCredits]);

  useEffect(() => {
    if (!isOpen || showSignUp) return;
    const controller = new AbortController();
    fetch('/api/billing/checkout', { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.enabled === true) {
          setCheckoutMode(data.mode === 'test' ? 'test' : 'live');
        } else {
          setCheckoutMode(null);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isOpen, showSignUp]);

  if (!isOpen) return null;

  if (isGuestFirstTry && onSignUpClick) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
        <div className="relative w-full max-w-md rounded-3xl bg-[#FFF5F8] border border-pink-200 shadow-2xl p-6 sm:p-8 text-center space-y-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pricing"
            className="absolute top-4 right-4 p-2 rounded-full text-stone-400 hover:text-stone-700 hover:bg-pink-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E0246A]/10 border border-[#E0246A]/20 flex items-center justify-center text-[#E0246A] shadow-inner">
            <Sparkles className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full bg-[#E0246A]/10 text-[#E0246A] text-xs font-semibold tracking-wide">
              {guestDailyLimitReached ? 'No Free Previews Left' : 'Free Preview Used'}
            </span>
            <h2 className="font-serif text-2xl font-medium text-stone-900 tracking-tight">
              {guestDailyLimitReached
                ? `Sorry — Sign Up for ${FREE_SIGNUP_CREDITS} Free Try-Ons`
                : `Save Your Hand & Get ${FREE_SIGNUP_CREDITS} Free Try-Ons`}
            </h2>
            <p className="text-xs text-stone-600 max-w-xs mx-auto leading-relaxed">
              {guestDailyLimitReached
                ? `Sorry, there are no free guest previews left today. Sign up for a free account in seconds to get ${FREE_SIGNUP_CREDITS} free try-ons and save your hand photo.`
                : `Sorry, your free guest previews are used. Sign up for a free account in seconds to get ${FREE_SIGNUP_CREDITS} free try-ons and save your hand photo.`}
            </p>
          </div>

          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSignUpClick();
              }}
              className="w-full h-12 rounded-2xl bg-[#E0246A] hover:bg-[#BE185D] text-white font-medium text-sm shadow-md shadow-[#E0246A]/25 transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-2"
            >
              <span>Sign Up &amp; Get {FREE_SIGNUP_CREDITS} Free Try-Ons</span>
              <ArrowRight className="w-4 h-4 text-white" />
            </button>

            {onSignInClick && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSignInClick();
                }}
                className="w-full h-10 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Already have an account? Sign In
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="text-xs text-stone-500 hover:text-stone-800 transition-colors cursor-pointer pt-1"
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    );
  }


  if (supportMessage) {
    return (
      <SupportForm email={email} initialMessage={supportMessage} onClose={() => setSupportMessage('')} />
    );
  }

  const options = monthly ? MONTHLY_PLANS : CREDIT_PACKS;
  const selectedId = monthly ? selectedPlan : selectedPack;
  const selected = options.find((option) => option.id === selectedId);
  const isCustom = !monthly && selectedPack === 'custom';
  const credits = isCustom ? Number(customCredits) : selected?.credits ?? 0;
  const cents = isCustom ? customPackPrice(credits) : selected?.cents ?? null;
  const select = monthly ? setSelectedPlan : setSelectedPack;

  async function openCheckout() {
    if (cents === null || openingCheckout) return;
    setCheckoutError('');
    setOpeningCheckout(true);
    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offer: selectedId, ...(isCustom ? { credits } : {}) }),
      });
      const result = await response.json();
      if (response.status === 401 && onRequireAuth) {
        setOpeningCheckout(false);
        onRequireAuth(selectedId, monthly);
        return;
      }
      if (!response.ok || typeof result.url !== 'string') throw new Error(result.error || 'Checkout is unavailable.');
      window.location.assign(result.url);
    } catch (error) {
      setCheckoutError(error instanceof Error ? error.message : 'Checkout is unavailable.');
      setOpeningCheckout(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-3 sm:p-5">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl border border-pink-100 bg-[#FFF8FA] p-4 shadow-2xl sm:max-h-[calc(100dvh-2.5rem)] sm:p-6"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="font-serif text-2xl font-semibold leading-tight text-stone-900">Plans &amp; credits</h2>
            <p className="mt-1 text-xs text-stone-600">One credit creates one manicure preview.</p>
          </div>
          <button type="button" aria-label="Close pricing" onClick={onClose} disabled={openingCheckout} className="grid size-10 shrink-0 place-items-center rounded-full text-stone-600 hover:bg-pink-100 disabled:opacity-50 cursor-pointer">
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <div aria-label="Billing type" role="group" className="my-4 grid grid-cols-2 gap-1 rounded-xl border border-stone-200 bg-white p-1">
          {[false, true].map((billingMonthly) => (
            <button
              key={String(billingMonthly)}
              type="button"
              aria-pressed={monthly === billingMonthly}
              onClick={() => setMonthly(billingMonthly)}
              className="min-h-10 rounded-lg px-2 text-xs font-semibold text-stone-600 aria-pressed:bg-stone-900 aria-pressed:text-white cursor-pointer"
            >
              {billingMonthly ? 'Monthly plans' : 'Credit packs'}
            </button>
          ))}
        </div>

        <p className="mb-2 text-xs text-stone-600">
          {monthly ? 'A set number of credits with each monthly payment.' : 'Pay once. Use your credits whenever you like.'}
        </p>
        <div className="space-y-2">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={option.id === selectedId}
              onClick={() => select(option.id)}
              className="flex min-h-14 w-full items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-left hover:border-pink-300 aria-pressed:border-berry aria-pressed:bg-berry-soft cursor-pointer"
            >
              <span>
                <span className="block text-sm font-semibold text-stone-900">{option.name}</span>
                <span className="block text-xs text-stone-600">{option.credits} credits{monthly ? ' each month' : ''}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm font-semibold text-stone-900">{formatUsd(option.cents)}{monthly ? ' / mo' : ''}</span>
                <span className="block text-[11px] text-stone-600">About {formatUsd(option.cents / option.credits)} / credit</span>
              </span>
            </button>
          ))}
          {!monthly && (
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white has-[button[aria-pressed=true]]:border-berry">
              <button
                type="button"
                aria-pressed={isCustom}
                onClick={() => setSelectedPack('custom')}
                className="flex min-h-12 w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold text-stone-900 aria-pressed:bg-berry-soft cursor-pointer"
              >
                <span>Custom pack</span>
                <span>From {formatUsd(CREDIT_PACKS[0].cents)}</span>
              </button>
              {isCustom && (
                <div className="space-y-2 border-t border-pink-100 px-3 py-2.5">
                  <label className="flex items-center justify-between gap-2 text-xs font-medium text-stone-700">
                    <span>Choose {MIN_CUSTOM_CREDITS}-{MAX_CUSTOM_CREDITS} credits</span>
                    <input
                      type="number"
                      min={MIN_CUSTOM_CREDITS}
                      max={MAX_CUSTOM_CREDITS}
                      step={1}
                      inputMode="numeric"
                      value={customCredits}
                      aria-invalid={cents === null}
                      onChange={(event) => setCustomCredits(event.target.value)}
                      className="w-20 rounded-lg border border-stone-300 px-2 py-1.5 text-right text-base text-stone-900 focus:border-berry focus:outline-none"
                    />
                  </label>
                  <p className="text-xs text-stone-600">
                    {cents === null ? 'Enter a whole number in the range above.' : `Each credit above ${MIN_CUSTOM_CREDITS} adds ${formatUsd(EXTRA_CUSTOM_CREDIT_CENTS)}.`}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="mt-4 space-y-2.5 border-t border-pink-100 pt-3">
          {cents !== null && (
            <div className="flex items-baseline justify-between gap-2 text-sm font-semibold text-stone-900" aria-live="polite">
              <span>{credits} credits{monthly ? ' each month' : ''}</span>
              <span>{formatUsd(cents)}{monthly ? ' / month' : ' once'}</span>
            </div>
          )}
          <button
            type="button"
            disabled={cents === null || openingCheckout}
            onClick={() => {
              if (cents === null) return;
              if (!isAuthenticated && onRequireAuth) {
                onRequireAuth(selectedId, monthly);
                return;
              }
              if (checkoutMode) { void openCheckout(); return; }
              setSupportMessage(`Hi Finglora, I’d like to know when the ${isCustom ? 'custom credit pack' : selected?.name} option will be available (${credits} credits for ${formatUsd(cents)}${monthly ? ' per month' : ' one time'}).`);
            }}
            className="min-h-11 w-full rounded-xl bg-berry px-4 text-sm font-semibold text-white hover:bg-berry-dark disabled:opacity-50 cursor-pointer"
          >
            {openingCheckout
              ? 'Opening checkout…'
              : !isAuthenticated
                ? 'Sign in to continue'
                : checkoutMode === 'live'
                  ? 'Continue to Checkout'
                  : checkoutMode === 'test'
                    ? 'Open Dodo test checkout'
                    : 'Ask about availability'}
          </button>
          {checkoutError && <p role="alert" className="text-center text-xs text-rose-700">{checkoutError}</p>}
          <p className="text-center text-xs text-stone-600">
            {!isAuthenticated
              ? 'Sign in with your account before purchasing.'
              : checkoutMode === 'live'
                ? 'Secure payment via Dodo Payments · Local currency shown at checkout.'
                : checkoutMode === 'test'
                  ? 'Test mode. Use a Dodo test card.'
                  : 'Online checkout is coming soon.'}
          </p>
        </footer>
      </section>
    </div>
  );
}
