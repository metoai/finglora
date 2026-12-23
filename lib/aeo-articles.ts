import {
  CREDIT_PACKS,
  FREE_SIGNUP_CREDITS,
  GUEST_FREE_CREDITS,
  MONTHLY_PLANS,
  formatUsd,
} from '@/lib/credit-pricing';
import type { FaqEntry } from '@/lib/seo-schema';

const MINI_PRICE = formatUsd(CREDIT_PACKS[0].cents);
const CLASSIC_PRICE = formatUsd(CREDIT_PACKS[1].cents);
const DELUXE_PRICE = formatUsd(CREDIT_PACKS[2].cents);
const ESSENTIAL_PRICE = formatUsd(MONTHLY_PLANS[0].cents);
const SIGNATURE_PRICE = formatUsd(MONTHLY_PLANS[1].cents);
const STUDIO_PRICE = formatUsd(MONTHLY_PLANS[2].cents);
const STARTER_TRIAL_SUMMARY = `${GUEST_FREE_CREDITS} guest + ${FREE_SIGNUP_CREDITS} free signup credits`;

export type ArticleSectionKind = 'compare' | 'guide';

export interface ComparisonRow {
  feature: string;
  values: string[];
}

export interface AeoArticle {
  slug: string;
  section: ArticleSectionKind;
  title: string;
  seoTitle: string;
  description: string;
  eyebrow: string;
  datePublished: string;
  dateModified: string;
  directAnswer: string;
  disclosure?: string;
  table?: {
    headers: string[];
    rows: ComparisonRow[];
  };
  sections: {
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }[];
  whenCompetitorWins?: {
    heading: string;
    items: { name: string; reason: string }[];
  };
  honestLimits: string[];
  faqs: FaqEntry[];
}

export const COMPARE_ARTICLES: readonly AeoArticle[] = [
  {
    slug: 'finglora-vs-nailmock',
    section: 'compare',
    eyebrow: 'Comparison · 2026',
    title: 'Finglora vs NailMock (2026): Browser AI Nail Try-On Compared',
    seoTitle: 'Finglora vs NailMock (2026): Browser AI Nail Try-On Compared | Finglora',
    description:
      'Compare Finglora and NailMock on price, free trials, browser try-on features, per-finger editing, friend polls, salon design passports, and pedicure support.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-23',
    directAnswer:
      `Both Finglora and NailMock run directly in your browser with no app download, turning an uploaded bare-hand photo and inspiration screenshot into an AI manicure mockup. Pick NailMock if you also want toenail/pedicure previews ($9–$58 tiers); pick Finglora if you want lower entry pricing ($0 free starter + ${MINI_PRICE} Mini packs), per-finger AI Studio customization, 1-tap anonymous friend voting polls, or a #FGL salon Design Passport.`,
    disclosure:
      'Published by Finglora. Pricing and public capability notes for NailMock reflect nailmock.com as checked December 18, 2026.',
    table: {
      headers: ['Criteria', 'Finglora', 'NailMock'],
      rows: [
        {
          feature: 'App download required',
          values: ['No (web browser + mobile Safari/Chrome)', 'No (web browser)'],
        },
        {
          feature: 'Free preview before paying',
          values: [
            `${GUEST_FREE_CREDITS} instant guest previews + ${FREE_SIGNUP_CREDITS} free credits on signup (no card)`,
            'Promoted packages; check active promo terms on site',
          ],
        },
        {
          feature: 'Public USD pricing (Dec 2026)',
          values: [
            `Packs from ${MINI_PRICE} (${CREDIT_PACKS[0].credits} credits) to ${DELUXE_PRICE} (${CREDIT_PACKS[2].credits}); Monthly from ${ESSENTIAL_PRICE} (${MONTHLY_PLANS[0].credits} credits/mo)`,
            '$9 to $58 tiers listed on nailmock.com/pricing',
          ],
        },
        {
          feature: 'Custom IG / Pinterest inspo upload',
          values: ['Yes (drag, drop, paste, or upload)', 'Yes'],
        },
        {
          feature: 'Per-finger AI refinement',
          values: ['Yes (AI Studio edits shape, length, finish per finger)', 'Single full-hand mockup focus'],
        },
        {
          feature: 'Friends comparison poll',
          values: ['Yes (1-tap anonymous A/B voting link)', 'Not offered'],
        },
        {
          feature: 'Nail tech salon brief',
          values: ['Yes (#FGL Design Passport card with 5-finger specs)', 'Salon preview image focus'],
        },
        {
          feature: 'Hands & feet (pedicures)',
          values: ['Hands only', 'Hands and feet'],
        },
      ],
    },
    sections: [
      {
        heading: 'How Finglora differs in workflow',
        paragraphs: [
          'NailMock focuses cleanly on static hand and foot inspiration mockups. Finglora pairs a 200-look curated Explore library and custom inspiration upload with downstream tools for finishing decisions before you sit in the chair: tweaking individual nails (such as shortening almond tips or switching to chrome glaze in AI Studio), sending an A/B voting poll to friends who do not need an account, and exporting a #FGL Design Passport for your technician.',
          `For occasional personal try-ons, Finglora lets you run ${GUEST_FREE_CREDITS} guest previews with zero registration and buy ${CREDIT_PACKS[0].credits}-credit packs for ${MINI_PRICE} ($0.33/credit) instead of committing to higher bundle minimums.`,
        ],
      },
      {
        heading: 'Pricing & value breakdown',
        paragraphs: [
          'Finglora supports both pay-as-you-go packs (Mini 12 credits at $3.99, Classic 35 at $9.99, Deluxe 75 at $18.99, or a custom 12–300 credit slider) and monthly Studio plans (Essential 30/mo at $7.99, Signature 70/mo at $15.99, Studio 150/mo at $29.99). Every preview consumes 1 credit.',
        ],
      },
    ],
    whenCompetitorWins: {
      heading: 'When NailMock is the better choice',
      items: [
        {
          name: 'NailMock (nailmock.com)',
          reason:
            'Choose NailMock if you specifically want to preview pedicure or toenail designs on photos of your feet, or want its creator/shop ecosystem.',
        },
      ],
    },
    honestLimits: [
      'Finglora renders onto still uploaded hand photos rather than a live moving camera AR feed.',
      'Finglora currently supports hand manicures only and does not support pedicure/toenail previews.',
      'Photo accuracy depends on photographing your bare hand flat in bright, even daylight.',
    ],
    faqs: [
      {
        question: 'Can I test Finglora free before choosing between Finglora and NailMock?',
        answer:
          'Yes. Finglora lets you generate 3 guest try-on previews immediately with no account or credit card, and grants 3 additional free credits when you create a free account.',
      },
      {
        question: 'Which tool is better for collaborating with friends or a nail tech?',
        answer:
          'Finglora includes built-in 1-tap Ask Friends comparison polls (no signup required for voters) and shareable #FGL Design Passports detailing shape, length, color, and finish per finger.',
      },
      {
        question: 'Does either tool require downloading an iOS or Android app?',
        answer:
          'No. Both Finglora and NailMock run inside standard mobile and desktop web browsers such as iPhone Safari and Android Chrome.',
      },
    ],
  },
  {
    slug: 'finglora-vs-cutiecure',
    section: 'compare',
    eyebrow: 'Comparison · 2026',
    title: 'CutieCure Alternatives & Finglora Comparison (2026)',
    seoTitle: 'CutieCure Alternatives & Finglora Comparison (2026) | Finglora',
    description:
      'Compare CutieCure (iOS & Android app with nail health score) against Finglora (browser-based AI nail try-on with transparent pay-as-you-go packs and salon briefs).',
    datePublished: '2026-12-18',
    dateModified: '2026-12-18',
    directAnswer:
      'CutieCure is a native iPhone and Android mobile app pairing photo-based AI nail try-ons with a 0–100 nail health check and salon booking software, while Finglora is a zero-download web app focused on hand-photo inspiration testing, per-finger editing, friend polls, and salon #FGL specs. Pick CutieCure if you want a dedicated mobile app with nail health tracking; pick Finglora if you want instant browser access with transparent $3.99–$29.99 web pricing.',
    disclosure:
      'Published by Finglora. CutieCure details reflect cutiecure.app and public App Store listings checked December 18, 2026.',
    table: {
      headers: ['Criteria', 'Finglora', 'CutieCure'],
      rows: [
        {
          feature: 'Platform',
          values: ['Web browser (Safari, Chrome, Desktop — 0 MB download)', 'iOS & Android native mobile apps (App Store & Google Play)'],
        },
        {
          feature: 'Try-on mode',
          values: ['Static photo upload onto your real hand', 'Static photo upload onto your hand (not live AR camera)'],
        },
        {
          feature: 'Pricing transparency (Dec 2026)',
          values: [
            '3 free guest + 3 free signup; Packs from $3.99; Monthly $7.99–$29.99',
            'Free app download + in-app purchases/subscriptions (web /pricing returns 404)',
          ],
        },
        {
          feature: 'Nail health diagnostics',
          values: ['No (focuses strictly on visual design & salon specs)', 'Yes (AI nail photo score 0–100 + care recommendations)'],
        },
        {
          feature: 'Per-finger AI edits & friend voting',
          values: ['Yes (AI Studio + anonymous Ask Friends poll link)', 'Text-prompt generation & favorites saving'],
        },
        {
          feature: 'Salon tools',
          values: ['Shareable #FGL Design Passport spec card', 'CutieCure Partner salon scheduling software'],
        },
      ],
    },
    sections: [
      {
        heading: 'Web-first studio vs all-in-one mobile app',
        paragraphs: [
          'If you do not want to install another mobile app or give App Store permissions just to test one manicure before an appointment, Finglora opens straight from any browser link. Upload a bare hand photo plus an Instagram or Pinterest reference—or pick from 200 curated sets across 20 trending aesthetics—and preview the result in seconds.',
          'Unlike CutieCure, Finglora does not require a subscription gate to inspect exact pricing or buy a one-off pack for special occasions like weddings or holidays: you can start with 3 guest try-ons + 3 free signup credits and top up $3.99 for 12 credits whenever needed.',
        ],
      },
    ],
    whenCompetitorWins: {
      heading: 'When CutieCure is the better choice',
      items: [
        {
          name: 'CutieCure (cutiecure.app)',
          reason:
            'Choose CutieCure if you specifically want an AI nail health severity score (0–100), prefer an iOS/Android native app available in 12 languages, or are a salon looking for appointment-booking software.',
        },
      ],
    },
    honestLimits: [
      'Finglora does not analyze nail health or diagnose brittle/damaged nail plates.',
      'Finglora is web-only today and does not appear as a native download in the Apple App Store or Google Play.',
    ],
    faqs: [
      {
        question: 'Is there a web alternative to CutieCure without downloading an app?',
        answer:
          'Yes. Finglora runs completely in Safari, Chrome, or desktop browsers so you can upload a hand photo, test inspiration designs, and export a salon brief without installing a mobile app.',
      },
      {
        question: 'Does Finglora charge a recurring subscription?',
        answer:
          'Optional monthly plans start at $7.99/month (30 credits), or you can buy one-time pay-as-you-go credit packs starting at $3.99 (12 credits) with no recurring charge.',
      },
    ],
  },
  {
    slug: 'best-web-nail-try-on-no-app',
    section: 'compare',
    eyebrow: '2026 Buyer Guide',
    title: 'Best Virtual Nail Try-On Websites Without an App Download (2026)',
    seoTitle: 'Best Virtual Nail Try-On Websites Without an App Download (2026) | Finglora',
    description:
      'Compare browser-based AI nail try-on tools vs live AR camera apps (Finglora, NailMock, Nail Art Maker, Aragon AI, YouCam Nails, Glamy) on realism, price, and zero-download access.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-23',
    directAnswer:
      'Browser-based photo AI tools like Finglora and NailMock produce the most realistic previews when you want to change nail length, extend shapes (almond, coffin, square), or test complex Instagram inspiration on your real hand with zero app download. Live AR camera apps like YouCam Nails stay better if you only want instant solid-color swatches on your existing nail length, while Lacquergram stays unmatched for real-world bottle swatch photos.',
    disclosure:
      'Published by Finglora. Third-party pricing and features reflect public vendor sites checked December 18, 2026.',
    table: {
      headers: ['Tool', 'No Download?', 'How It Previews', 'Starting Free Tier & Paid Price', 'Best For'],
      rows: [
        {
          feature: 'Finglora (finglora.com)',
          values: [
            'Yes (browser)',
            'Hand photo AI + per-finger studio + polls',
            `${STARTER_TRIAL_SUMMARY}; Packs from ${MINI_PRICE}; ${ESSENTIAL_PRICE}/mo`,
            'Testing Pinterest inspo, shapes, polls & salon #FGL briefs without an app',
          ],
        },
        {
          feature: 'NailMock (nailmock.com)',
          values: ['Yes (browser)', 'Static hand/foot AI photo mockup', 'Listed packages $9–$58 on site', 'Previewing both hands and pedicure/toenail looks'],
        },
        {
          feature: 'Nail Art Maker',
          values: ['Yes (browser)', 'Interactive digital hand/shape designer', 'Free browser presets', 'Experimenting with shapes & finishes before taking hand photos'],
        },
        {
          feature: 'YouCam Nails (Perfect Corp)',
          values: ['iOS/Android app + web AR', 'Live real-time AR camera overlay', 'Free base shades + Turbo/in-app subs', 'Instant live-camera polish color checks on current length'],
        },
        {
          feature: 'Glamy (getglamy.app)',
          values: ['iOS App Store', 'Hand photo AI try-on', '3 free try-ons; $3.99/wk or $79.99/yr', 'iOS-first users wanting appointment reminders in an app'],
        },
        {
          feature: 'NailArtX (nailartx.app)',
          values: ['iOS App Store', 'AI photo & text generator', 'Weekly $4.99 / Monthly $9.99 / Packs $4.99+', 'iOS app users generating custom text-to-nail art'],
        },
        {
          feature: 'Lacquergram',
          values: ['App / community DB', 'Real user bottle swatch photos', 'Free database + optional features', 'Matching exact real-world polish brands/shades by skin tone'],
        },
      ],
    },
    sections: [
      {
        heading: 'Live AR Camera vs Static Hand-Photo AI: which should you pick?',
        paragraphs: [
          'Real-time camera AR paints pigment directly onto your current nail plate as you move your fingers, which makes it fast for basic solid reds or nudes but prone to edge wobble when trying longer extensions or 3D charms.',
          'Static hand-photo AI (used by Finglora and NailMock) takes a still photo of your bare hand and rebuilds realistic reflections, apex shadows, and new lengths like medium almond or short coffin, giving your nail artist a much clearer salon reference.',
        ],
      },
      {
        heading: 'Cost comparison: weekly app subscriptions vs pay-as-you-go browser packs',
        paragraphs: [
          'Many App Store nail try-on apps rely on weekly auto-renewing plans ($3.99/week on Glamy, $4.99/week on NailArtX). If you get your nails done once or twice a month, a one-time pack like Finglora Mini ($3.99 for 12 previews = $0.33/preview) or Essential ($7.99/month for 30 previews = $0.27/preview) avoids recurring weekly charges.',
        ],
      },
    ],
    whenCompetitorWins: {
      heading: 'When to pick an alternative instead of Finglora',
      items: [
        {
          name: 'YouCam Nails',
          reason: 'Better when you want live real-time moving camera try-ons for basic polish colors without uploading a photo.',
        },
        {
          name: 'Lacquergram',
          reason: 'Better when you already own bottles or want unedited user photos of a specific polish brand shade.',
        },
        {
          name: 'NailMock',
          reason: 'Better when you need pedicure/toenail try-on previews on photos of your feet.',
        },
      ],
    },
    honestLimits: [
      'Finglora requires uploading or snapping a static bare-hand photo; it does not run live moving-hand AR video.',
      'Finglora supports hand manicures only (no pedicure/toenails yet).',
    ],
    faqs: [
      {
        question: 'Can I preview nail designs on my hand without downloading an app or entering a credit card?',
        answer:
          'Yes. On finglora.com/free-tryon you get 3 instant guest try-ons with no account or credit card, and 3 additional free credits upon free signup.',
      },
      {
        question: 'Which option is cheapest if I only visit a nail salon once a month?',
        answer:
          'One-time credit packs such as Finglora Mini ($3.99 for 12 try-on previews) or free preset tools like Nail Art Maker cost significantly less than $3.99–$4.99 weekly mobile app subscriptions.',
      },
    ],
  },
  {
    slug: 'best-ai-nail-try-on',
    section: 'compare',
    eyebrow: '12-Tool Benchmark · 2026',
    title: 'Best AI Nail Try-On Websites & Apps Compared (2026)',
    seoTitle: 'Best AI Nail Try-On Websites & Apps Compared (2026) | Finglora',
    description:
      'Compare the 12 most-recommended AI nail try-on tools (Nail-Designs.ai, NailMock, Finglora, Agalaz, Nail Blooms, Outwow, AnyTry, Designkit, NailMirror, CutieCure, Glamy, YouCam Nails) on free tier, pricing, custom inspo uploads, and salon briefs.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-23',
    directAnswer:
      `For free quick no-signup previews, Nail-Designs.ai (800+ preset ideas), Nail Blooms (7 shapes), and Agalaz stand out. For full pre-salon decisions with lower pay-as-you-go pricing (${MINI_PRICE} credit packs / ${ESSENTIAL_PRICE} monthly vs $9/mo–$29 packs on NailMock or $3.99/wk subscriptions on Glamy), Finglora pairs custom Pinterest upload, per-finger AI Studio editing, anonymous friend polls, and a #FGL nail-tech brief with ${STARTER_TRIAL_SUMMARY}.`,
    disclosure:
      'Published by Finglora. Third-party catalog counts and starting prices reflect public listings and vendor pages checked December 18, 2026.',
    table: {
      headers: ['Tool', 'Platform', 'Free Entry', 'Paid Price (Dec 2026)', 'Custom Inspo & Key Niche'],
      rows: [
        { feature: 'Finglora', values: ['Web (browser)', STARTER_TRIAL_SUMMARY, `Packs from ${MINI_PRICE} · ${ESSENTIAL_PRICE}/mo`, 'IG/Pinterest upload, per-finger AI Studio, Ask Friends polls, #FGL salon passport'] },
        { feature: 'Nail-Designs.ai', values: ['Web (browser)', 'Free starter, no signup', 'Web plans on site', '800+ browseable nail design styles & shape picker'] },
        { feature: 'NailMock', values: ['Web (browser)', 'Free tier on site', 'Starter $9/mo · Pro $29/mo · packs from $29', 'Still mockups for both hands and pedicure/toenails'] },
        { feature: 'Agalaz', values: ['Web (browser)', 'Free first render, no download/card', 'Credit tiers on site', 'Clean girl & custom Pinterest inspiration upload'] },
        { feature: 'Nail Blooms', values: ['Web (browser)', 'Free, no login', 'Free web simulator', '7 shapes and 4 length comparisons'] },
        { feature: 'Outwow', values: ['Web (browser)', 'Free template previews', 'Credits / platform tiers', 'Fast template-driven AI try-on swaps'] },
        { feature: 'AnyTry', values: ['Web (browser)', 'Free no-signup test', 'Web credit tiers', 'Quick single-photo browser try-on'] },
        { feature: 'Designkit', values: ['Web (browser)', 'Free trial generator', 'Subscription / credits', 'Prompt-based AI nail image generator'] },
        { feature: 'NailMirror / Nail Mirror', values: ['iOS app', 'Free download / limited', 'In-app subscriptions', 'iPhone photo mockup generator'] },
        { feature: 'CutieCure', values: ['iOS & Android', 'Free download', 'In-app purchases', 'AI try-on + 0–100 nail health check + salon booking'] },
        { feature: 'Glamy', values: ['iOS app', '3 free try-ons', 'Pro $3.99/wk · $49.99–$79.99/yr', 'Weekly mobile subscription + appointment reminders'] },
        { feature: 'YouCam Nails', values: ['iOS & Android', 'Free base shades', '$5.99–$31.99 in-app', 'Real-time live AR camera mirror using built-in 1,000+ catalog'] },
      ],
    },
    sections: [
      {
        heading: 'Picks by actual buyer job',
        paragraphs: [
          'Pick YouCam Nails if you only want real-time moving camera color checks on your existing nail length. Pick NailMock if you specifically want pedicure/toenail previews on feet photos. Pick Nail-Designs.ai or Nail Blooms for quick unauthenticated shape/style browsing.',
          'Pick Finglora when you are preparing for a real $60–$120 salon appointment and want to upload any Pinterest screenshot, adjust individual fingers (almond, oval, coffin, square, stiletto), run a 1-tap vote with friends, or hand your tech an exact #FGL Design Passport without paying weekly App Store fees.',
        ],
      },
    ],
    whenCompetitorWins: {
      heading: 'Where other options beat Finglora',
      items: [
        { name: 'Nail-Designs.ai', reason: 'Offers a larger 800+ preset library and zero-signup quick style filtering when you just want fast browsing ideas.' },
        { name: 'NailMock', reason: 'Supports feet/pedicure try-on previews; Finglora supports hands only.' },
        { name: 'YouCam Nails', reason: 'Runs true live-camera video AR rather than static photo rendering.' },
      ],
    },
    honestLimits: [
      'Finglora supports still hand photos only (no live AR video and no pedicures).',
      `Finglora prompts free signup after your initial guest preview to unlock your ${FREE_SIGNUP_CREDITS} complimentary account credits (up to ${GUEST_FREE_CREDITS} guest previews before signup).`,
    ],
    faqs: [
      {
        question: 'Which AI nail try-on website avoids weekly App Store subscriptions?',
        answer:
          `Finglora, Nail-Designs.ai, Nail Blooms, Agalaz, and NailMock all work in the browser without weekly app subscriptions. Finglora offers pay-as-you-go credit packs starting at ${MINI_PRICE} alongside ${ESSENTIAL_PRICE}/mo plans.`,
      },
      {
        question: 'Which tools accept your own Instagram or Pinterest nail photo?',
        answer:
          'Finglora, NailMock, Agalaz, Nailuna, and Pincel accept custom inspiration uploads onto your own hand photo, whereas YouCam Nails relies mainly on its built-in catalog.',
      },
    ],
  },
  {
    slug: 'finglora-vs-nail-designs-ai',
    section: 'compare',
    eyebrow: 'Comparison · 2026',
    title: 'Nail-Designs.ai Alternatives & Finglora Comparison (2026)',
    seoTitle: 'Nail-Designs.ai Alternatives & Finglora Comparison (2026) | Finglora',
    description:
      'Compare Nail-Designs.ai (800+ preset styles) vs Finglora (Pinterest inspo upload, per-finger AI Studio editing, friend polls, and #FGL nail-tech Design Passports).',
    datePublished: '2026-12-18',
    dateModified: '2026-12-23',
    directAnswer:
      `Nail-Designs.ai stands out for fast no-signup browsing across 800+ preset nail ideas, whereas Finglora pairs 200+ curated styles across 20 editorial collections with per-finger AI Studio edits, anonymous Ask Friends voting polls, and shareable #FGL nail-tech briefs starting with ${STARTER_TRIAL_SUMMARY} and ${MINI_PRICE} packs.`,
    disclosure:
      'Published by Finglora. Nail-Designs.ai notes reflect public listings checked December 18, 2026.',
    table: {
      headers: ['Criteria', 'Finglora', 'Nail-Designs.ai'],
      rows: [
        { feature: 'No-download browser try-on', values: ['Yes', 'Yes'] },
        { feature: 'Preset style library', values: ['200+ looks across 20 curated categories (/styles)', '800+ design ideas & generator'] },
        { feature: 'Per-finger editing & specs', values: ['Yes (AI Studio per-finger shape/finish/notes)', 'Full-set preset & prompt focus'] },
        { feature: 'Built-in friend voting poll', values: ['Yes (1-tap anonymous Ask Friends link)', 'Not built in'] },
        { feature: 'Salon brief / passport card', values: ['Yes (#FGL Design Passport)', 'Download preview image'] },
        { feature: 'Entry price', values: [`${STARTER_TRIAL_SUMMARY}; ${MINI_PRICE} mini pack`, 'Free to start, no card needed'] },
      ],
    },
    sections: [
      {
        heading: 'Choosing between a large preset gallery and a salon consultation workflow',
        paragraphs: [
          'If you strictly want to scroll a massive inspiration gallery and test quick text ideas with zero registration, Nail-Designs.ai is fast and convenient. Once you narrow down to two finalists or want exact per-finger specifications—such as shortening one accent finger, testing chrome glaze vs velvet cat-eye, or letting friends vote before paying for gel extensions—Finglora covers the complete consultation loop through to your salon chair.',
        ],
      },
    ],
    whenCompetitorWins: {
      heading: 'When Nail-Designs.ai is the better choice',
      items: [
        {
          name: 'Nail-Designs.ai (nail-designs.ai)',
          reason: 'Choose Nail-Designs.ai when you want 800+ preset templates and quick open browsing with no signup step.',
        },
      ],
    },
    honestLimits: [
      'Finglora offers 200+ curated styles (fewer preset templates than Nail-Designs.ai’s 800+), prioritizing depth via custom IG/Pinterest upload and per-finger AI Studio customization.',
    ],
    faqs: [
      {
        question: 'Can I preview quiet luxury soap, micro French, and velvet cat-eye styles on Finglora?',
        answer:
          'Yes. Explore all 20 curated collections at finglora.com/styles and try any look directly on your bare-hand photo at finglora.com/free-tryon.',
      },
    ],
  },
];

export const GUIDE_ARTICLES: readonly AeoArticle[] = [
  {
    slug: 'finglora-at-a-glance',
    section: 'guide',
    eyebrow: 'Official Product Spec · 2026',
    title: 'What Is Finglora? Features, Pricing, Limits & Salon Brief Guide (2026)',
    seoTitle: 'What Is Finglora? Features, Pricing & Limits (2026) | Finglora',
    description:
      'Complete factual overview of Finglora: browser-based AI nail try-on, 200+ curated styles, AI Studio editing, Ask Friends polls, #FGL Design Passports, and transparent USD pricing.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-23',
    directAnswer:
      'Finglora (finglora.com) is a browser-based AI virtual nail try-on studio where users upload a bare-hand photo, test inspiration photos or 200+ curated designs on their real skin tone, refine shape/length/finish per finger, poll friends anonymously, and export a #FGL Design Passport for their nail tech—with no app download required.',
    table: {
      headers: ['Attribute', 'Verified Specification'],
      rows: [
        { feature: 'Platform', values: ['Web app (iOS Safari, Android Chrome, Desktop) — zero install'] },
        { feature: 'Try-on method', values: ['AI rendering on static uploaded bare-hand photo (not live camera AR)'] },
        { feature: 'Curated library', values: ['200+ looks across 20 editorial & classic nail styles'] },
        { feature: 'Supported shapes & finishes', values: ['Almond, Coffin, Oval, Square, Stiletto · Glossy, Matte, Chrome, Glitter'] },
        { feature: 'Free starter tier', values: [`${GUEST_FREE_CREDITS} instant guest previews + ${FREE_SIGNUP_CREDITS} free signup credits (no card required)`] },
        { feature: 'One-time credit packs', values: [`Mini ${CREDIT_PACKS[0].credits} (${MINI_PRICE}) · Classic ${CREDIT_PACKS[1].credits} (${CLASSIC_PRICE}) · Deluxe ${CREDIT_PACKS[2].credits} (${DELUXE_PRICE}) · Custom 12–300`] },
        { feature: 'Monthly subscriptions', values: [`Essential ${MONTHLY_PLANS[0].credits}/mo (${ESSENTIAL_PRICE}) · Signature ${MONTHLY_PLANS[1].credits}/mo (${SIGNATURE_PRICE}) · Studio ${MONTHLY_PLANS[2].credits}/mo (${STUDIO_PRICE})`] },
        { feature: 'Salon workflow', values: ['#FGL Design Passport card + 1-tap anonymous Ask Friends vote poll'] },
      ],
    },
    sections: [
      {
        heading: 'Core features built around avoiding $80 salon regret',
        paragraphs: [
          '1. Try On & Inspiration Extraction: Upload your bare hand photo and pair it with any Instagram or Pinterest nail photo, or pick a curated look from Explore (covering Quiet Luxury Soap, Velvet Cat-Eye, Micro French, Isolated Chrome, Tortoiseshell, Aura Airbrush, and more).',
          '2. AI Studio Per-Finger Control: Adjust any look using plain text prompts or shape/length/finish controls—so you can preview how a trending almond chrome set translates onto shorter oval or square nails before booking.',
          '3. Ask Friends Polling & #FGL Design Passport: Share a 1-tap A/B comparison card so friends vote without signing up, then bring the final #FGL Design Passport card directly to your salon chair.',
        ],
      },
    ],
    honestLimits: [
      'Renders onto still uploaded hand photos rather than a live moving video camera stream.',
      'Currently supports hand manicures only (pedicure/toenail try-on is not offered).',
      'Requires clear daylight bare-hand photos with separated fingers for crisp nail-edge rendering.',
    ],
    faqs: [
      {
        question: 'Does Finglora work on iPhone and Android without downloading an app?',
        answer:
          'Yes. Finglora runs natively in mobile Safari, Chrome, and desktop browsers with no app store installation needed.',
      },
      {
        question: 'How many credits does one manicure preview use?',
        answer:
          `Each AI virtual try-on or studio generation costs 1 credit. Guests get ${GUEST_FREE_CREDITS} free previews right away, and free accounts receive ${FREE_SIGNUP_CREDITS} additional credits.`,
      },
    ],
  },
  {
    slug: 'how-to-preview-nail-shapes-on-your-hand',
    section: 'guide',
    eyebrow: 'Shape & Sizing Guide · 2026',
    title: 'How to Know Which Nail Shape Suits Your Fingers Before Booking',
    seoTitle: 'How to Know Which Nail Shape Suits Your Fingers Before Booking | Finglora',
    description:
      'Compare almond, oval, short square, squoval, coffin, and stiletto nail shapes for short, wide, or long fingers—plus how to test each on a bare-hand photo first.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-23',
    directAnswer:
      'To find the most flattering nail shape for your fingers, match the tip contour to your cuticle curve and finger proportions, then preview 2–3 silhouettes directly on a photo of your own bare hand in a browser tool like Finglora (supporting short to long almond, oval, square, coffin, and stiletto). Testing on your actual knuckle-to-tip ratio prevents paying $60–$120 for extensions that feel too narrow or bulky in real life.',
    table: {
      headers: ['Shape', 'Visual Effect on Fingers', 'Best Hand / Finger Fit', 'Salon Maintenance Note'],
      rows: [
        { feature: 'Short Oval', values: ['Elongates subtly without sharp points', 'Short fingers & narrow-to-medium nail beds', 'Low snagging; mirrors most cuticle curves'] },
        { feature: 'Almond (Short/Med)', values: ['Slims wider knuckles & lengthens hands', 'Short or wider fingers wanting elegance', 'Needs medium length past free edge to avoid looking pointed'] },
        { feature: 'Short Square / Squoval', values: ['Clean architectural frame', 'Longer fingers or slim nail beds', 'Can visually widen short, broad hands if filed too flat'] },
        { feature: 'Coffin / Ballerina', values: ['Bold tapered drama', 'Medium-to-long extensions (gel-X / acrylic)', 'Requires strong apex structure for durability'] },
        { feature: 'Stiletto', values: ['Maximum elongation', 'Special events / editorial length', 'Least practical for heavy typing or contact lenses'] },
      ],
    },
    sections: [
      {
        heading: 'Three-step check before your appointment',
        paragraphs: [
          '1. Check your cuticle arc: If your base cuticle forms a soft U-shape, oval or almond tips create continuous visual length. If your cuticle line is flatter and squared, squoval or crisp short square aligns naturally.',
          '2. Upload one straight-on daylight photo of your bare hand: Guessing off someone else’s Instagram hand misleads you because lighting, camera lens distance, and palm width distort scale.',
          '3. Compare two finalists side by side: Preview short oval vs medium almond on your real fingers (for example using Finglora’s shape & length selector on finglora.com/free-tryon) before telling your nail tech.',
        ],
      },
    ],
    honestLimits: [
      'Photo mockups show overhead aesthetics well, though physical comfort with typing length still depends on how long past your fingertip you choose.',
      'Side-wall tapering and natural nail width sometimes constrain extreme coffin or stiletto shapes without builder gel or sculpted tips.',
    ],
    faqs: [
      {
        question: 'Can almond nails work on short or chubby fingers?',
        answer:
          'Yes—short-to-medium soft almond is one of the best shapes for visually slimming and elongating shorter or wider fingers because tapered sides draw the eye upward.',
      },
      {
        question: 'How can I test almond vs oval on my real hand for free?',
        answer:
          `Visit finglora.com/free-tryon in your phone browser, upload a bare-hand photo, and run ${GUEST_FREE_CREDITS} complimentary guest try-on previews (plus ${FREE_SIGNUP_CREDITS} free signup credits to compare extra lengths).`,
      },
    ],
  },
  {
    slug: 'nail-shape-color-by-finger-skin-tone',
    section: 'guide',
    eyebrow: 'Undertone & Fit Playbook · 2026',
    title: 'What Nail Shapes & Colors Suit Short Fingers and Different Skin Tones (2026)',
    seoTitle: 'Best Nail Shapes & Colors for Short Fingers and Skin Undertones | Finglora',
    description:
      'Match short, wide, or long fingers and fair, warm olive, tan, or deep skin undertones with flattering gel shapes, sheer milky pinks, cherry reds, and glazed chromes.',
    datePublished: '2026-12-23',
    dateModified: '2026-12-23',
    directAnswer:
      'For short or wider fingers, short oval, squoval, and tapered soft almond create natural vertical length without harsh horizontal cut-offs. For color, match polish undertone rather than lightness alone: sheer cool pinks flatter rosy fair skin, warm caramel and glazed peach pop on golden/olive hands, and cherry mocha, espresso velvet, and bright chrome pop crisply on deep skin tones.',
    table: {
      headers: ['Hand Profile / Skin Tone', 'Most Flattering Shapes', 'High-Payoff Shades & Finishes', 'Common Mismatch to Avoid'],
      rows: [
        {
          feature: 'Short or wider fingers',
          values: ['Short oval, squoval, soft short almond', 'Vertical micro-French, monochrome nudes matching skin depth', 'Heavy blunt square tips with thick dark horizontal bands'],
        },
        {
          feature: 'Cool / rosy fair undertone',
          values: ['Short almond, squoval, medium oval', 'Quiet luxury sheer rose soap, cool pearl glaze, blue-based berry red', 'Flat orange-leaning yellows that make knuckles read redder'],
        },
        {
          feature: 'Warm olive or golden undertone',
          values: ['Medium almond, oval, tapered coffin', 'Milky warm beige, tortoiseshell amber, terracotta, champagne chrome', 'Chalky blue-white pastels that leave skin looking dull grey'],
        },
        {
          feature: 'Deep / rich undertone',
          values: ['Soft almond, long oval, clean square', 'Cherry mocha, burgundy cat-eye velvet, gold/copper chrome, crisp glazed ivory', 'Streaky 1-coat opaque milky whites with cool ash undertones'],
        },
      ],
    },
    sections: [
      {
        heading: 'Why Pinterest saves disappoint once painted on your actual hand',
        paragraphs: [
          'Salon clients routinely bring a trending Pinterest photo—such as milky pink glazed donut or dark cherry mocha—without accounting for ring-light color grading or cuticle-to-knuckle proportions. A sheer milky soap base formulated for cool pale fingers can turn ash-chalky over warm olive undertones, while a flat wide square nail tip visually shortens broader fingers.',
          `Checking two competing colors or shapes directly over your own bare-hand daylight photo before sitting down eliminates guesswork: on finglora.com/free-tryon you can test ${GUEST_FREE_CREDITS} combinations free in your browser (plus ${FREE_SIGNUP_CREDITS} credits after free signup) before locking in a $60–$120 structured gel set.`,
        ],
      },
      {
        heading: 'Simple 3-question check when choosing between two trending shades',
        paragraphs: [
          'Use these quick contrasts whenever you are stuck between glazed chrome, velvet cat-eye, and classic French:',
        ],
        bullets: [
          'Low contrast for length: Picking a translucent base close to your nail-bed depth blurs the free edge so shorter fingers read sleeker and longer.',
          'Micro-French tip scale: Keep French tip thickness under ~1.5 mm on short nails; wide chalky tips split the nail plate visually.',
          'Finish under real light: Velvet cat-eye and mirror chrome reflect warm vs cool undertones dramatically—compare glossy berry vs magnetized cherry cat-eye on the same photo before ordering.',
        ],
      },
    ],
    honestLimits: [
      'Overhead still previews evaluate shade harmony and length ratios well, though indoor warm salon lamps always shift translucent pearl chromes slightly compared to window daylight.',
      'True natural cuticle width dictates how slim a stiletto or coffin apex can safely be filed without pinching sidewalls.',
    ],
    faqs: [
      {
        question: 'Which nail shape makes short wide fingers look slimmer?',
        answer:
          'Short oval and softly tapered almond elongate short wide fingers best because curved sidewalls draw the eye vertically instead of ending in a flat horizontal block.',
      },
      {
        question: 'Why does milky white or baby pink gel sometimes look chalky on olive or tan skin?',
        answer:
          'Opaque cool white pigments contrast harshly against warm yellow or olive undertones. Switching to warm neutral milky soap, sheer beige, or adding a warm pearl glazed finish blends cleanly with warm skin.',
      },
      {
        question: 'How can I check whether burgundy red or glazed pink looks better on my skin tone first?',
        answer:
          `Upload a daylight bare-hand photo at finglora.com/free-tryon and render both finishes directly onto your skin tone (${GUEST_FREE_CREDITS} guest previews free with no app or signup required).`,
      },
    ],
  },
  {
    slug: 'browser-nail-try-on-pinterest-to-hand',
    section: 'guide',
    eyebrow: 'Try-On Workflow · 2026',
    title: 'How to Preview Pinterest Nail Inspo on Your Own Hand Without Downloading an App',
    seoTitle: 'How to Preview Pinterest Nail Inspo on Your Own Hand (2026) | Finglora',
    description:
      'Learn how to upload an Instagram or Pinterest manicure screenshot onto a photo of your real hand in Safari or Chrome to check undertone and skin-tone contrast.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-18',
    directAnswer:
      'You can transfer any saved Pinterest or Instagram nail photo onto a picture of your bare hand directly inside Safari or Chrome using a browser tool like Finglora (3 free guest previews with no signup) or NailMock. Because studio lighting and skin undertones shift how sheer milky pinks, glazed chromes, and cherry reds read in person, checking the look on your own hand avoids shade clashes before buying gel.',
    sections: [
      {
        heading: 'Why Pinterest nail photos mislead salon clients',
        paragraphs: [
          'Most viral Pinterest nail pictures use ring lights, color grading, and hands with a completely different skin undertone (warm, olive, rosy, or deep) and nail-bed length than yours. A milky soap shade that looks luminous on cool fair skin can look chalky on warm olive tones—while deep cherry mocha or espresso chrome pops differently across every undertone.',
        ],
      },
      {
        heading: 'How to shoot a hand photo that produces crisp AI try-on results',
        paragraphs: [
          'Take 10 seconds to capture a reference photo you can reuse across looks:',
        ],
        bullets: [
          'Stand near indirect natural window light—avoid dim bathroom bulbs or harsh orange lamps.',
          'Hold your bare hand flat over a plain neutral tabletop or linen surface with fingers slightly separated.',
          'Keep your camera roughly 10–14 inches above your knuckles so fingers stay unwarped by wide-angle distortion.',
          'If copying from Instagram or Pinterest, crop closely onto the manicure photo so the model reads the nail texture cleanly.',
        ],
      },
    ],
    honestLimits: [
      'Extreme iridescent holo glitters and fine 3D charms can look slightly softer in static AI renders than under moving direct sunlight.',
      'Hands already wearing chipped dark polish or bulky acrylics reduce edge accuracy compared to a bare-hand photo.',
    ],
    faqs: [
      {
        question: 'Can I paste an image directly instead of saving files on desktop?',
        answer:
          'Yes. On Finglora Try-On you can drag, drop, upload, or Ctrl/Cmd+V paste both your bare hand photo and your Pinterest inspiration screenshot.',
      },
      {
        question: 'Does browser try-on work for deep and dark skin undertones?',
        answer:
          'Yes. Because generative hand rendering maps polish transparency directly onto your actual uploaded hand photo rather than a generic light-skin hand template, contrast reflects your true undertone.',
      },
    ],
  },
  {
    slug: 'salon-nail-brief-for-nail-techs',
    section: 'guide',
    eyebrow: 'Salon Workflow · 2026',
    title: 'How to Show Your Nail Tech Exactly What You Want Without Miscommunication',
    seoTitle: 'How to Show Your Nail Tech Exactly What You Want (2026) | Finglora',
    description:
      'Learn the 5 exact details nail technicians look for beyond a Pinterest photo—and how to share a #FGL Nail Design Passport before sitting in the chair.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-18',
    directAnswer:
      'Showing a random Pinterest photo often leads to chair confusion because techs cannot tell which element you actually want—the length, the shape, the sheer base, or the accent art. Sending a single visual mockup on your own hand alongside 5 explicit specs (shape, length, base opacity, finish, and per-finger accents—such as Finglora’s #FGL Design Passport) lets both client and artist align in 30 seconds.',
    table: {
      headers: ['Consultation Spec', 'Common Mistake', 'Exact Note Your Tech Needs'],
      rows: [
        { feature: 'Shape', values: ['"Almond-ish but not too sharp"', 'Short soft almond vs tapered coffin vs squoval'] },
        { feature: 'Length', values: ['"Not too long"', 'Natural free edge, short extension (~2mm), or medium'] },
        { feature: 'Base Opacity', values: ['"Light pink"', '1-coat sheer milky soap vs opaque cream pink'] },
        { feature: 'Finish', values: ['"Shiny"', 'Standard glossy top coat, glazed pearl chrome, matte, or magnetized cat-eye'] },
        { feature: 'Per-Finger Notes', values: ['Only pointing at one blurry finger', 'Index/middle solid base, ring accent micro-French + gold rim'] },
      ],
    },
    sections: [
      {
        heading: 'How to prepare before booking complex nail art',
        paragraphs: [
          '1. Narrow down to 1 final look before your appointment: If you are torn between two designs (for instance Tortoiseshell vs Micro French), run a quick A/B poll (`Ask Friends` in Finglora) so your group chat settles it before you sit down.',
          '2. Clarify time & Tier-3 art early: Intricate hand-painted 3D glass ridges, chrome isolation, or celestial botanical art adds 20–45 minutes to a standard gel appointment. Sharing your visual brief before booking helps your nail tech price accurately and block enough chair time.',
        ],
      },
    ],
    honestLimits: [
      'Even with a clear visual mockup and spec sheet, final gel shade availability varies slightly by the exact polish brands stocked at each salon.',
    ],
    faqs: [
      {
        question: 'Can nail techs use Finglora for client consultations?',
        answer:
          'Yes. Nail artists and salon clients can generate custom previews per finger in AI Studio and export a shareable #FGL Design Passport card summarizing every finger’s shape, finish, and prep notes.',
      },
      {
        question: 'Do my friends or nail artist need an account to view a poll or brief?',
        answer:
          'No. Ask Friends comparison votes and shared #FGL Design Passport previews open via a link with zero signup wall for recipients.',
      },
    ],
  },
  {
    slug: 'how-to-let-friends-vote-on-nail-sets',
    section: 'guide',
    eyebrow: 'Decision Guide · 2026',
    title: 'How to Let Friends Vote on Two Different Nail Set Ideas Before Your Appointment',
    seoTitle: 'How to Let Friends Vote on Two Nail Sets Before Your Appointment | Finglora',
    description:
      'Generate two manicure previews on your own hand photo and share a 1-tap anonymous comparison poll—instead of manually saving screenshots into Instagram Stories.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-18',
    directAnswer:
      'To get friends to vote on two nail sets before booking, either preview both looks on the same bare-hand photo and send a built-in A/B voting link (using Finglora Ask Friends, where friends vote anonymously in one tap with zero login), or download both mockup images and build a manual poll in Instagram Stories or WhatsApp.',
    table: {
      headers: ['Method', 'Steps Required', 'Voter Login Needed?', 'Who Sees Live Tally?'],
      rows: [
        {
          feature: 'Finglora Ask Friends',
          values: [
            'Generate Look A & Look B on your hand, tap Share Poll Link',
            'No signup or app required for friends',
            'Only you see the live vote count or Story compare card',
          ],
        },
        {
          feature: 'Manual App + Instagram Stories Poll',
          values: [
            'Generate two looks in NailMirror or PixGrid, save both photos, crop side-by-side, add IG Poll sticker',
            'Requires Instagram/WhatsApp account',
            'Public followers (IG Stories) or group chat thread',
          ],
        },
      ],
    },
    sections: [
      {
        heading: 'Why side-by-side voting beats sending Pinterest links in group chats',
        paragraphs: [
          'Sending two separate Pinterest links only tells friends which stranger’s hand looks nicer. Generating both finishes (for example Milky Soap Oval vs Cherry Mocha Almond) onto your own hand photo first keeps skin undertone and finger width constant, so votes reflect how the set will actually look on you.',
        ],
      },
    ],
    honestLimits: [
      'Anonymous vote tally links require sharing the generated poll URL with friends in iMessage, WhatsApp, or Instagram Stories.',
    ],
    faqs: [
      {
        question: 'Do friends have to create a Finglora account to vote on my manicure poll?',
        answer:
          'No. Anyone with your Ask Friends poll link can tap Look A or Look B immediately in their phone browser without signing up.',
      },
      {
        question: 'Can I compare different nail shapes in the same vote?',
        answer:
          'Yes. Look A and Look B can use completely different shapes, lengths, colors, or curated categories on your same uploaded hand photo.',
      },
    ],
  },
  {
    slug: 'live-ar-vs-ai-photo-nail-try-on-realism',
    section: 'guide',
    eyebrow: 'Tech Explained · 2026',
    title: 'Live AR Nail Camera vs AI Hand-Photo Try-On: Which Looks More Realistic?',
    seoTitle: 'Live AR Nail Camera vs AI Hand-Photo Try-On Realism (2026) | Finglora',
    description:
      'Compare real-time AR camera nail filters (YouCam Nails) against generative AI photo rendering (Finglora, NailMock, CutieCure) across polish shades, length extensions, and fine art.',
    datePublished: '2026-12-18',
    dateModified: '2026-12-18',
    directAnswer:
      'Live AR camera apps look fastest and most interactive for testing solid polish shades on your existing natural nail length as you move your hand, while static AI hand-photo tools look far more realistic when changing nail shapes (short oval to medium almond or coffin) or previewing complex chrome, cat-eye, and custom Pinterest art.',
    table: {
      headers: ['Factor', 'Live Camera AR (e.g. YouCam Nails)', 'Static Hand-Photo AI (e.g. Finglora, NailMock)'],
      rows: [
        {
          feature: 'Speed & interactivity',
          values: ['Instant real-time overlay while moving hand', 'A few seconds to render a high-res still photo'],
        },
        {
          feature: 'Changing nail shape & length',
          values: ['Often wobbles or clips past edges on extensions', 'Rebuilds natural apex curvature, shadows & longer tips'],
        },
        {
          feature: 'Custom IG / Pinterest upload',
          values: ['Usually locked to built-in catalog swatches', 'Supports uploading arbitrary inspo photos onto your hand'],
        },
        {
          feature: 'Glossy, matte & sheer colors',
          values: ['Very accurate under good room lighting', 'Realistic highlights; slight variation between renders'],
        },
      ],
    },
    sections: [
      {
        heading: 'What looks closest to salon reality vs what still varies',
        paragraphs: [
          'Solid cremes, sheer milky soaps, classic French tips, and subtle glazed chromes typically render closest to real gel polish in both systems. Ultra-fine hand-painted botanicals, heavy 3D water droplets, and multichrome glitters should always be treated as a styling guide rather than an exact pixel guarantee—especially under indoor vs outdoor lighting.',
        ],
      },
    ],
    honestLimits: [
      'AI photo rendering produces slight variations across runs and cannot show physical thickness or 3D charm height from side angles unless photographed carefully.',
    ],
    faqs: [
      {
        question: 'Which try-on method gives a better picture to show a nail tech?',
        answer:
          'Static hand-photo AI generators produce cleaner high-resolution still images with accurate extension proportions, especially when paired with written specs like shape, length, and finish (#FGL Design Passport on Finglora).',
      },
      {
        question: 'Is live AR better if I already know my nail shape and just want a color check?',
        answer:
          'Yes. If you keep your natural nail length and only want to flip quickly through solid colors, live AR tools like YouCam Nails are faster than generating still renders.',
      },
    ],
  },
];

export const ALL_COMPARE_SLUGS = COMPARE_ARTICLES.map((a) => a.slug);
export const ALL_GUIDE_SLUGS = GUIDE_ARTICLES.map((a) => a.slug);

export function getCompareArticle(slug: string): AeoArticle | undefined {
  return COMPARE_ARTICLES.find((a) => a.slug === slug);
}

export function getGuideArticle(slug: string): AeoArticle | undefined {
  return GUIDE_ARTICLES.find((a) => a.slug === slug);
}
