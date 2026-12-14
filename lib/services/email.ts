import { Resend } from 'resend';
import { CREDIT_PACKS, MONTHLY_PLANS, formatUsd } from '@/lib/credit-pricing';
import { SITE_DOMAIN, SITE_URL } from '@/lib/site';

let _resendClient: Resend | null = null;

export function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  if (!_resendClient) {
    _resendClient = new Resend(apiKey);
  }
  return _resendClient;
}

export const DEFAULT_CONTACT_EMAIL = 'hello@finglora.com';
export const DEFAULT_NOREPLY_EMAIL = 'noreply@finglora.com';

export const DEFAULT_FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || `Finglora <${DEFAULT_CONTACT_EMAIL}>`;

export const DEFAULT_SYSTEM_FROM_EMAIL =
  process.env.RESEND_NOREPLY_EMAIL || `Finglora <${DEFAULT_NOREPLY_EMAIL}>`;

export const DEFAULT_REPLY_TO_EMAIL =
  process.env.RESEND_REPLY_TO_EMAIL || DEFAULT_CONTACT_EMAIL;

function escapeHtml(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]!);
}

function httpsImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Clean SaaS Email Base Wrapper
 */
function emailLayout(title: string, bodyContent: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #FAF8F6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #181216; line-height: 1.6;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FAF8F6; padding: 36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 520px; background: #ffffff; border-radius: 16px; border: 1px solid #EAE4DF; overflow: hidden; text-align: left;" cellspacing="0" cellpadding="0">

          <!-- Header: Brand Logo on Guaranteed White Bar (Light + Dark Themes) -->
          <tr>
            <td bgcolor="#ffffff" style="background-color: #ffffff; background-image: linear-gradient(#ffffff, #ffffff); padding: 20px 28px 14px; border-bottom: 1px solid #F2ECE7;">
              <a href="${SITE_URL}" style="display: inline-block; text-decoration: none;">
                <img src="${SITE_URL}/assets/finglora-wordmark-header.png" alt="Finglora" width="136" height="52" style="display: block; border: 0; outline: none; width: 136px; height: auto;" />
              </a>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 28px 32px 32px;">
              ${bodyContent}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background: #FAF8F6; border-top: 1px solid #F2ECE7; font-size: 12px; color: #78716C; text-align: left;">
              Finglora &bull; Virtual Manicure Studio<br>
              <a href="${SITE_URL}" style="color: #78716C; text-decoration: underline;">${escapeHtml(SITE_DOMAIN)}</a>
              &nbsp;&bull;&nbsp;
              <a href="mailto:${DEFAULT_CONTACT_EMAIL}" style="color: #78716C; text-decoration: underline;">${DEFAULT_CONTACT_EMAIL}</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * 1. Welcome Email Template
 */
export function getWelcomeEmailHtml(name: string = 'there') {
  const cleanName = typeof name === 'string' && name.trim() ? name.trim() : 'there';

  const content = `
    <p style="font-size: 16px; font-weight: 600; color: #181216; margin: 0 0 14px;">
      Hi ${escapeHtml(cleanName)},
    </p>

    <p style="font-size: 15px; color: #44403C; margin: 0 0 24px;">
      Welcome to Finglora. Your account is ready, and we added <strong>10 free virtual try-on credits</strong> so you can preview any nail look on your own hand.
    </p>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 0 24px;">
      <tr>
        <td align="left">
          <a href="${SITE_URL}" style="display: inline-block; background-color: #E0246A; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 26px; border-radius: 999px;">
            Open Finglora
          </a>
        </td>
      </tr>
    </table>

    <p style="font-size: 13px; color: #78716C; margin: 0;">
      Questions or feedback? Simply reply to this email.
    </p>
  `;

  return emailLayout('Welcome to Finglora', content);
}

/**
 * 2. Salon Recipe / Nail Tech Specification Email
 */
export function getPassportEmailHtml(params: {
  recipientName?: string;
  passportCode: string;
  designName: string;
  shape: string;
  length?: string;
  colors?: string[];
  imageUrl?: string;
  fingerDetails?: Array<{ finger: string; color: string; finish?: string }>;
}) {
  const {
    recipientName = 'there',
    passportCode,
    designName,
    shape,
    length = 'Medium',
    colors: suppliedColors = ['#F9E9E9', '#E0246A'],
    imageUrl: suppliedImageUrl,
  } = params;
  const colors = Array.isArray(suppliedColors)
    ? suppliedColors.filter((color) => typeof color === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)).slice(0, 5)
    : [];
  const imageUrl = httpsImageUrl(suppliedImageUrl);

  const content = `
    <div style="margin-bottom: 20px;">
      <span style="display: inline-block; background: #FDF2F8; border: 1px solid #FCE7F3; color: #E0246A; font-size: 12px; font-weight: 700; font-family: monospace; padding: 4px 10px; border-radius: 6px; margin-bottom: 8px;">
        ${escapeHtml(passportCode)}
      </span>
      <h2 style="font-size: 20px; font-weight: 700; color: #181216; margin: 4px 0 6px;">
        ${escapeHtml(designName)}
      </h2>
      <p style="font-size: 14px; color: #57534E; margin: 0;">
        Prepared for ${escapeHtml(recipientName)}. Show this specification sheet to your nail technician at your appointment.
      </p>
    </div>

    ${
      imageUrl
        ? `<div style="margin-bottom: 24px; text-align: center;">
            <img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(designName)}" style="width: 100%; max-height: 280px; object-fit: cover; border-radius: 10px; border: 1px solid #EAE4DF;" />
           </div>`
        : ''
    }

    <!-- Specifications Table -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: #FAF8F6; border: 1px solid #EAE4DF; border-radius: 10px; margin-bottom: 24px;">
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; color: #78716C;">Recipe Code</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; font-weight: 600; font-family: monospace; color: #181216; text-align: right;">${escapeHtml(passportCode)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; color: #78716C;">Silhouette Shape</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; font-weight: 600; text-transform: capitalize; color: #181216; text-align: right;">${escapeHtml(shape)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; color: #78716C;">Length</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; font-weight: 600; text-transform: capitalize; color: #181216; text-align: right;">${escapeHtml(length)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; font-size: 13px; color: #78716C;">Palette Swatches</td>
        <td style="padding: 10px 14px; font-size: 13px; font-weight: 600; color: #181216; text-align: right;">
          ${colors
            .map(
              (c) =>
                `<span style="display: inline-block; width: 14px; height: 14px; border-radius: 50%; background-color: ${c}; border: 1px solid rgba(0,0,0,0.15); vertical-align: middle; margin-left: 4px;"></span> <span style="font-family: monospace; font-size: 11px; color: #57534E;">${c}</span>`
            )
            .join(' &nbsp;')}
        </td>
      </tr>
    </table>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 0 20px;">
      <tr>
        <td align="left">
          <a href="${SITE_URL}" style="display: inline-block; background-color: #E0246A; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 26px; border-radius: 999px;">
            Open in Finglora
          </a>
        </td>
      </tr>
    </table>

    <p style="font-size: 13px; color: #78716C; margin: 0;">
      Tip: You can show this email directly to your nail technician at your chair.
    </p>
  `;

  return emailLayout(`Salon Recipe: ${passportCode}`, content);
}

/**
 * 3. Low Credits Reminder Email
 */
export function getLowCreditsEmailHtml(params: {
  name?: string;
  remainingCredits: number;
}) {
  const { name = 'there', remainingCredits = 1 } = params;
  const cleanName = typeof name === 'string' && name.trim() ? name.trim() : 'there';
  const creditWord = remainingCredits === 1 ? 'credit' : 'credits';

  const content = `
    <p style="font-size: 16px; font-weight: 600; color: #181216; margin: 0 0 14px;">
      Hi ${escapeHtml(cleanName)},
    </p>

    <p style="font-size: 18px; font-weight: 700; color: #181216; line-height: 1.35; margin: 0 0 12px;">
      You have ${remainingCredits} try-on ${creditWord} left.
    </p>

    <p style="font-size: 15px; color: #44403C; margin: 0 0 24px;">
      When you want to preview another nail set on your hand, you can pick up a credit pack from <strong>${formatUsd(CREDIT_PACKS[0].cents)}</strong> or switch to a monthly plan from <strong>${formatUsd(MONTHLY_PLANS[0].cents)}/mo</strong> in your profile.
    </p>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 0 24px;">
      <tr>
        <td align="left">
          <a href="${SITE_URL}/profile" style="display: inline-block; background-color: #E0246A; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 26px; border-radius: 999px;">
            Add credits
          </a>
        </td>
      </tr>
    </table>

    <p style="font-size: 13px; color: #78716C; margin: 0;">
      Your saved looks and salon recipes stay available in your account anytime.
    </p>
  `;

  return emailLayout('Your Try-On Credits on Finglora', content);
}

/**
 * 4. Subscription Confirmation & Receipt Email
 */
export function getSubscriptionReceiptEmailHtml(params: {
  name?: string;
  planName: string;
  amountPaid: string;
  period: string;
  dateStr?: string;
}) {
  const {
    name = 'there',
    planName,
    amountPaid,
    period,
    dateStr = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  } = params;

  const content = `
    <div style="margin-bottom: 22px;">
      <p style="font-size: 13px; font-weight: 600; color: #181216; margin: 0 0 8px;">
        <span style="display: inline-block; width: 18px; height: 18px; line-height: 18px; text-align: center; border-radius: 999px; background-color: #181216; color: #ffffff; font-size: 11px; vertical-align: middle; margin-right: 6px;">&#10003;</span>
        <span style="vertical-align: middle;">Payment confirmed</span>
      </p>
      <h2 style="font-size: 20px; font-weight: 700; color: #181216; margin: 0 0 6px;">
        Your Finglora receipt
      </h2>
      <p style="font-size: 14px; color: #57534E; margin: 0;">
        Hi ${escapeHtml(name)}, thank you for your Finglora subscription.
      </p>
    </div>

    <!-- Receipt Table -->
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background: #FAF8F6; border: 1px solid #EAE4DF; border-radius: 10px; margin-bottom: 24px;">
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; color: #78716C;">Plan</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; font-weight: 600; color: #181216; text-align: right;">${escapeHtml(planName)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; color: #78716C;">Billing Period</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; font-weight: 600; color: #181216; text-align: right;">${escapeHtml(period)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; color: #78716C;">Date</td>
        <td style="padding: 10px 14px; border-bottom: 1px solid #F2ECE7; font-size: 13px; font-weight: 600; color: #181216; text-align: right;">${escapeHtml(dateStr)}</td>
      </tr>
      <tr>
        <td style="padding: 10px 14px; font-size: 13px; color: #78716C;">Total Paid</td>
        <td style="padding: 10px 14px; font-size: 14px; font-weight: 700; color: #E0246A; text-align: right;">${escapeHtml(amountPaid)}</td>
      </tr>
    </table>

    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 0 0 20px;">
      <tr>
        <td align="left">
          <a href="${SITE_URL}" style="display: inline-block; background-color: #E0246A; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 26px; border-radius: 999px;">
            Go to Finglora
          </a>
        </td>
      </tr>
    </table>

    <p style="font-size: 13px; color: #78716C; margin: 0;">
      You can manage your subscription or view your past receipts in your Profile settings anytime.
    </p>
  `;

  return emailLayout('Finglora Subscription Receipt', content);
}
