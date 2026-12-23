import {
  CREDIT_PACKS,
  FREE_SIGNUP_CREDITS,
  GUEST_FREE_CREDITS,
  MAX_CUSTOM_CREDITS,
  MIN_CUSTOM_CREDITS,
  MONTHLY_PLANS,
} from '@/lib/credit-pricing';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

function toDollars(cents: number): string {
  return (cents / 100).toFixed(2);
}

function getVerifiedSocialProfiles(): string[] {
  const raw = process.env.NEXT_PUBLIC_SOCIAL_PROFILES?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => /^https?:\/\//i.test(item));
}

/** Builds Organization JSON-LD describing Finglora for search and answer engines. */
export function buildOrganizationSchema() {
  const sameAs = getVerifiedSocialProfiles();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/assets/finglora-o-icon.png`,
    description:
      'Browser-based AI virtual nail try-on web app, per-finger AI Studio customization, anonymous friend voting polls, and #FGL salon Design Passports.',
    email: 'hello@finglora.com',
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'hello@finglora.com',
      contactType: 'customer support',
    },
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

/** Builds WebSite JSON-LD anchoring the root domain. */
export function buildWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
  };
}

/** Builds SoftwareApplication JSON-LD with live browser pricing derived from credit-pricing.ts. */
export function buildSoftwareApplicationSchema() {
  const highestMonthlyPrice = toDollars(MONTHLY_PLANS[MONTHLY_PLANS.length - 1].cents);

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#software`,
    name: SITE_NAME,
    url: SITE_URL,
    isAccessibleForFree: true,
    provider: {
      '@id': `${SITE_URL}/#organization`,
    },
    applicationCategory: 'LifestyleApplication',
    applicationSubCategory: 'Virtual Nail Try-On & AI Manicure Studio',
    operatingSystem: 'Web Browser (iOS Safari, Android Chrome, Desktop)',
    browserRequirements: 'Modern HTML5 web browser. No native app download required.',
    screenshot: `${SITE_URL}${DEFAULT_OG_IMAGE.url}`,
    description:
      'Browser-based AI virtual nail try-on web app. Upload an existing Pinterest, Instagram, or camera-roll nail photo alongside a bare-hand photo to transfer that exact manicure design, shade, shape, and nail art onto your own hand. Also customize individual nails in AI Studio, run anonymous friend voting polls, and share #FGL Nail Design Passports with a nail technician.',
    featureList: [
      'Upload an existing Pinterest or Instagram nail photo alongside a bare-hand photo and transfer that exact design, polish, shape, and nail art onto your hand in seconds',
      '200+ curated manicure sets across 20 editorial and classic styles',
      'AI Studio per-finger refinement for shape (almond, coffin, oval, square, stiletto), length, and finish (glossy, matte, chrome, glitter)',
      '1-tap Ask Friends anonymous voting polls for comparing two nail looks',
      '#FGL Nail Design Passport salon spec card for zero chair miscommunication',
    ],
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: '0.00',
      highPrice: highestMonthlyPrice,
      offerCount: CREDIT_PACKS.length + MONTHLY_PLANS.length + 1,
      offers: [
        {
          '@type': 'Offer',
          name: 'Free Starter Preview',
          price: '0.00',
          priceCurrency: 'USD',
          description: `${GUEST_FREE_CREDITS} instant guest try-ons without signing up, plus ${FREE_SIGNUP_CREDITS} complimentary credits when you create a free account.`,
          url: `${SITE_URL}/free-tryon`,
        },
        ...CREDIT_PACKS.map((pack) => ({
          '@type': 'Offer',
          name: `${pack.name} Credit Pack (${pack.credits} credits)`,
          price: toDollars(pack.cents),
          priceCurrency: 'USD',
          description: `One-time purchase for ${pack.credits} virtual nail try-on previews (${MIN_CUSTOM_CREDITS}-${MAX_CUSTOM_CREDITS} custom credits also available).`,
          url: `${SITE_URL}/pricing?offer=${pack.id}`,
        })),
        ...MONTHLY_PLANS.map((plan) => ({
          '@type': 'Offer',
          name: `${plan.name} Monthly Studio (${plan.credits} credits/mo)`,
          price: toDollars(plan.cents),
          priceCurrency: 'USD',
          description: `Monthly recurring studio plan with ${plan.credits} AI nail preview credits per billing cycle.`,
          url: `${SITE_URL}/pricing?offer=${plan.id}`,
        })),
      ],
    },
  };
}

/** Builds OfferCatalog JSON-LD for the dedicated Pricing page. */
export function buildPricingCatalogSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    name: 'Finglora Plans & Credit Packs',
    url: `${SITE_URL}/pricing`,
    numberOfItems: CREDIT_PACKS.length + MONTHLY_PLANS.length + 1,
    itemListElement: [
      {
        '@type': 'Offer',
        name: `Starter (${GUEST_FREE_CREDITS} guest + ${FREE_SIGNUP_CREDITS} free signup credits)`,
        price: '0.00',
        priceCurrency: 'USD',
        url: `${SITE_URL}/free-tryon`,
      },
      ...CREDIT_PACKS.map((pack) => ({
        '@type': 'Offer',
        name: `${pack.name} Pack — ${pack.credits} credits`,
        price: toDollars(pack.cents),
        priceCurrency: 'USD',
        url: `${SITE_URL}/pricing?offer=${pack.id}`,
      })),
      ...MONTHLY_PLANS.map((plan) => ({
        '@type': 'Offer',
        name: `${plan.name} Monthly — ${plan.credits} credits/month`,
        price: toDollars(plan.cents),
        priceCurrency: 'USD',
        url: `${SITE_URL}/pricing?offer=${plan.id}`,
      })),
    ],
  };
}

/** Builds FAQPage JSON-LD only from questions visibly rendered on the page. */
export function buildFaqSchema(faqs: readonly FaqEntry[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

/** Builds Article JSON-LD for guide and comparison pages. */
export function buildArticleSchema({
  title,
  description,
  path,
  datePublished,
  dateModified,
}: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
  dateModified: string;
}) {
  const url = `${SITE_URL}${path}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    image: `${SITE_URL}${DEFAULT_OG_IMAGE.url}`,
    url,
    datePublished,
    dateModified,
    author: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/assets/finglora-o-icon.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
  };
}

/** Builds BreadcrumbList JSON-LD for deep guide and comparison pages. */
export function buildBreadcrumbSchema(items: readonly BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}
