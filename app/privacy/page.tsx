import type { Metadata } from 'next';
import { LegalPageShell, type LegalSection } from '@/components/surfaces/LegalPageShell';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Privacy Policy | Finglora';
const PAGE_DESCRIPTION =
  'How Finglora collects, uses, protects, and lets you manage your hand photos, nail designs, and account information.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: '/privacy',
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/privacy`,
    siteName: SITE_NAME,
    type: 'website',
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
};

const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    title: 'Information We Collect',
    paragraphs: [
      'When you create an account via email or Sign In with Google, we receive your name, email address, and basic authentication identifiers managed through Supabase Auth.',
      'When you use Virtual Try-On, AI Studio, or Design Passports, you may upload bare-hand photos, nail inspiration images, and manicure customization preferences.',
      'For guest previews and service protection, we use a signed quota cookie (fgl_guest_tryon), Cloudflare Turnstile verification signals, and standard request metadata (such as IP-based rate-limit counters). If you purchase credits or a subscription, payments are processed by our payment provider — Finglora does not store raw payment card numbers.',
    ],
  },
  {
    title: 'How We Use Your Information',
    paragraphs: [
      'We use your photos and prompts exclusively to generate nail try-on previews, edit AI Studio manicures, create shareable Design Passports (#FGL), and operate anonymous Ask Friends polls when you choose to share a poll link.',
      'We send essential account verification, welcome, receipt, and low-credit notifications via email (hello@finglora.com). We never sell your hand photos, personal details, or manicure designs to third-party advertisers.',
    ],
  },
  {
    title: 'Third-Party Infrastructure & AI Processing',
    paragraphs: [
      'Finglora relies on trusted infrastructure providers strictly to operate the service: Vercel (web hosting), Supabase (authentication and encrypted database/storage), Google Vertex AI / Gemini models (on-demand image try-on and nail art generation), Cloudflare Turnstile (bot protection), Resend (transactional email delivery), and Dodo Payments (billing).',
      'Images sent for AI generation are transmitted solely to render your requested manicure preview.',
    ],
  },
  {
    title: 'Sharing, Retention & Your Controls',
    paragraphs: [
      'Your saved hand profile, favorites, and design history remain private to your account unless you intentionally share a Design Passport (/p/...) or Ask Friends poll (/poll/...) URL.',
      'You can update or clear saved hand photos from your profile or request permanent account and data deletion at any time by contacting support@finglora.com.',
    ],
  },
  {
    title: 'Updates & Contact',
    paragraphs: [
      'We may update this Privacy Policy as Finglora evolves and will reflect the latest revision date at the top of this page.',
      'For privacy questions or data deletion requests, contact support@finglora.com or hello@finglora.com.',
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      eyebrow="Legal · Finglora"
      title="Privacy Policy"
      updatedAt="December 11, 2026"
      activePage="privacy"
      sections={PRIVACY_SECTIONS}
    />
  );
}
