import type { Metadata } from 'next';
import { LegalPageShell, type LegalSection } from '@/components/surfaces/LegalPageShell';
import { DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL } from '@/lib/site';

const PAGE_TITLE = 'Terms of Service | Finglora';
const PAGE_DESCRIPTION =
  'Terms governing Finglora virtual nail try-on previews, AI Studio tools, account credits, subscriptions, and acceptable use.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: '/terms',
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/terms`,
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

const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    title: 'Acceptance of Terms',
    paragraphs: [
      'By accessing or using finglora.com ("Finglora"), including Free Virtual Try-On, AI Studio, Design Passports, and Ask Friends polls, you agree to be bound by these Terms of Service and our Privacy Policy.',
    ],
  },
  {
    title: 'Service Description & AI Previews',
    paragraphs: [
      'Finglora lets users visualize nail polish shades, lengths, finishes, and designs on hand photos before visiting a salon. All generated images are digital visual previews for inspiration and planning; actual physical salon outcomes depend on your nail technician, materials, lighting, and natural nail shape.',
    ],
  },
  {
    title: 'User Content & Acceptable Use',
    paragraphs: [
      'You retain ownership of the photos you upload. You represent that you have permission to upload any hand photo or inspiration image you submit, and grant Finglora a limited license to process, render, and store your images solely to deliver the service.',
      'You agree not to upload unlawful, harmful, or infringing content, scrape or reverse-engineer our endpoints, automate bulk free try-on requests, or circumvent device, Turnstile, or rate-limit protections.',
    ],
  },
  {
    title: 'Credits, Subscriptions & Billing',
    paragraphs: [
      'New visitors may access limited free guest previews, and signed-in accounts receive complimentary starter credits subject to change. Optional one-time credit packs and monthly subscription plans list USD reference pricing and may display and bill in your local currency at checkout via our payment partner.',
      'Monthly subscriptions renew automatically unless canceled prior to the next billing date through your account settings or by contacting support. If a confirmed payment fails to credit your account due to a technical issue, or for billing/refund inquiries, reach out to hello@finglora.com.',
    ],
  },
  {
    title: 'Limitation of Liability & Contact',
    paragraphs: [
      'Finglora is provided on an "as available" basis without warranties of uninterrupted availability. To the fullest extent permitted by law, Finglora is not liable for indirect or consequential damages arising from salon appointments or service interruptions.',
      'Questions about these Terms can be sent to hello@finglora.com.',
    ],
  },
];

export default function TermsOfServicePage() {
  return (
    <LegalPageShell
      eyebrow="Legal · Finglora"
      title="Terms of Service"
      updatedAt="December 11, 2026"
      activePage="terms"
      sections={TERMS_SECTIONS}
    />
  );
}
