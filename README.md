# Finglora 💅

> **Create your nail moment** — From inspiration on hands to your hands. Customize each individual finger, try them on live or with samples, and share a clean Design Passport with your technician.

---

## 📁 Modular Project Structure

The project has been refactored into a clean, maintainable architecture:

```
Desktop/Finglora/
├── app/
│   ├── globals.css                       # Tailwind CSS base & custom utilities
│   ├── layout.tsx                        # Root HTML & metadata layout
│   └── page.tsx                          # App state & surface orchestration
├── components/
│   ├── common/                           # Shared UI primitives
│   │   ├── BrandLogo.tsx                 # Finglora logo & tagline badge
│   │   ├── ApplyAllModal.tsx             # 5-finger overwrite confirmation dialog
│   │   └── ToastContainer.tsx            # Floating reactive notifications
│   ├── magicui/                          # Free Magic UI animated components
│   │   ├── animated-gradient-text.tsx   # Smooth animated gradient text & badge
│   │   ├── border-beam.tsx               # Traveling border beam light effect
│   │   ├── marquee.tsx                   # Infinite scrolling marquee ticker
│   │   ├── shimmer-button.tsx            # Shimmering interactive CTA button
│   │   └── shine-border.tsx              # Rotating border shine effect
│   ├── visuals/                          # Hand & nail SVG rendering
│   │   ├── NailCanvasPreview.tsx         # Procedural individual SVG nail
│   │   ├── EditorialHandVisual.tsx       # 5-finger hand illustration & geometry
│   │   └── InspirationPhotoCard.tsx      # Photo card with detection pins
│   └── surfaces/                         # Application views
│       ├── LandingSurface.tsx            # Marketing landing page
│       ├── OnboardingSurface.tsx         # 2-step style calibration wizard
│       ├── customer/                     # Customer web app
│       │   ├── CustomerApp.tsx           # Customer layout & route container
│       │   ├── CustomerSidebar.tsx       # Desktop side nav & active set mini-view
│       │   ├── CustomerSignupView.tsx    # Customer registration form
│       │   ├── HomeHubView.tsx           # Home hub & prompt generator
│       │   ├── ExploreGalleryView.tsx    # Inspiration gallery with filters
│       │   ├── UploadInspirationView.tsx # Photo upload & extraction animation
│       │   ├── StudioView.tsx            # 5-finger editor, color palette, swapping
│       │   ├── TryOnView.tsx             # Live camera, photo upload, sample hand
│       │   └── PassportView.tsx          # Design Passport shareable view
├── constants/
│   └── nail-data.ts                      # Shapes, lengths, finishes, palettes, sample sets
├── types/
│   └── nail.ts                           # Domain TypeScript interfaces & types
└── utils/
    └── tech-formula.ts                   # Nail art layer step & curing algorithm
```

---

## 🚀 Getting Started

Run the development server:

```bash
cd ~/Desktop/Finglora
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 🛠 Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript (Strict mode)
- **Styling**: Tailwind CSS
- **Animated Components**: Magic UI (Free tier: ShimmerButton, BorderBeam, Marquee, AnimatedGradientText, ShineBorder)
- **Transitions & Physics**: Framer Motion & Anime.js
- **Icons**: Lucide React
- **MCP Integration**: Mobbin MCP configured in `.mcp.json`

## Free Try On setup

Apply the `reserve_free_guest_tryons` Supabase migration before deploying the guest flow. Configure the server-only `SUPABASE_SERVICE_ROLE_KEY` and a stable `ADMIN_SESSION_SECRET`.

Create a managed Cloudflare Turnstile widget for the site's hostnames. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` from that widget. Keep test keys on isolated development or test environments. Production guest generation requires real keys.

`GUEST_TRYON_DAILY_LIMIT` defaults to 100 guest generation starts per UTC day. A failed generation releases the visitor's reservation while still counting against the site's daily AI budget.

## Dodo Payments sandbox

Use a separate Supabase staging project. Apply the profile and credit migrations there, including `20261202010000_dodo_test_credit_grants.sql`. Point the test deployment at that project's URL and public key. Leave the Dodo test settings unset in production.

In Dodo **Test Mode**, create USD products using the amounts in `lib/credit-pricing.ts`. Use one-time digital products for the fixed packs, monthly subscriptions with no trial for the monthly plans, and a one-time **Pay What You Want** product with a $3.99 minimum for the custom pack. Set prices before tax; Adaptive Currency and per-product Purchasing Power Parity (PPP) are supported on fixed packs and subscriptions (Dodo does not support PPP on Pay What You Want products). Map the resulting product IDs to the matching `DODO_TEST_PRODUCT_*` settings in `.env.example`.

Configure a test webhook for `payment.succeeded` at `https://<staging-site>/api/billing/dodo-webhook`. Set the Dodo test API key, webhook signing key, and business ID in the test deployment's server environment. Give `DODO_TEST_PURCHASE_SIGNING_KEY` a separate random value and set `DODO_TEST_SUPABASE_SERVICE_ROLE_KEY` to the staging project's service-role key. Set `NEXT_PUBLIC_SITE_URL` to the staging site. Keep all secret values in the server environment.

Sign in to Finglora on the staging site, open **Profile → View plans & credits**, and select **Open Dodo test checkout**. Test a fixed pack, a custom amount, and a monthly purchase and renewal. Each paid payment ID should add its credits once. Use a new test account or reset its starting credit balance before testing.
