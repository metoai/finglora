export const GUEST_FREE_CREDITS = 3;
export const FREE_SIGNUP_CREDITS = 3;

export const CREDIT_PACKS = [
  { id: 'pack-12', name: 'Mini', credits: 12, cents: 399 },
  { id: 'pack-35', name: 'Classic', credits: 35, cents: 999 },
  { id: 'pack-75', name: 'Deluxe', credits: 75, cents: 1899 },
] as const;

export const MONTHLY_PLANS = [
  { id: 'monthly-30', name: 'Essential', credits: 30, cents: 799 },
  { id: 'monthly-70', name: 'Signature', credits: 70, cents: 1599 },
  { id: 'monthly-150', name: 'Studio', credits: 150, cents: 2999 },
] as const;

export const MIN_CUSTOM_CREDITS = CREDIT_PACKS[0].credits;
export const MAX_CUSTOM_CREDITS = 300;
export const EXTRA_CUSTOM_CREDIT_CENTS = 34;

export function customPackPrice(credits: number): number | null {
  if (!Number.isInteger(credits) || credits < MIN_CUSTOM_CREDITS || credits > MAX_CUSTOM_CREDITS) {
    return null;
  }
  return CREDIT_PACKS[0].cents + (credits - MIN_CUSTOM_CREDITS) * EXTRA_CUSTOM_CREDIT_CENTS;
}

export function formatUsd(cents: number) {
  return '$' + (cents / 100).toFixed(2);
}
