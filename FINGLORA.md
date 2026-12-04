# Finglora — Complete Product, Architecture & Codebase Reference

> **Tagline:** *Create your nail moment* — *From saved inspo to your hand.*  
> **Domain:** AI-powered virtual nail try-on, conversational manicure studio, private friend polling, and nail technician Design Passports (`#FGL-XXXX`).

---

## 1. What Finglora Is

Finglora is a consumer manicure design and virtual try-on web application built with **Next.js 15 App Router**, **Supabase**, and **Google Vertex AI / Gemini** models. It bridges the gap between finding manicure inspiration (screenshots, Pinterest/Instagram photos, or text ideas) and knowing how the manicure actually looks on the user's real hand, skin tone, and preferred nail shape before visiting a salon.

### Core User Workflow
1. **Inspo -> Real Hand Preview (`/free-tryon`, `/tryon`, `/` Hero):** Upload or snap a photo of a bare hand, pick a curated style or upload an inspiration photo, and render the manicure photorealistically onto the user's hand (`gemini-3.1-flash-image` / `gemini-3-pro-image` / `gemini-2.5-flash-image`).
2. **Design & Refine via Chat (`/ai-create` Studio):** Request iterative changes in plain language (color tweaks, French tip thickness, almond/coffin/oval/square shapes, velvet/chrome/jelly finishes, 3D bows or floral art) directly on a starting hand photo, with local conversation projects saved in IndexedDB.
3. **Extract & Customize Per Finger (`/upload`):** Analyze an inspiration photo with multimodal AI (`/api/extract-nails`) into a structured 5-finger specification (`thumb`, `index`, `middle`, `ring`, `pinky`) covering shape, length, pattern, finish, base/accent hex colors, and per-nail notes.
4. **Ask Friends Privately (`/ask-friends`, `/poll/[id]`, `/ask-friends/results`):** Create 1-tap A/B voting poll links or downloadable Compare Cards (`"Which set should I get?"`). Friends vote anonymously on `/poll/[id]` (totals hidden), while only the poll creator sees tallies and percentages on their Finglora dashboard (`/ask-friends/results/[id]`).
5. **Show to Nail Tech (`/passport`, `/p/[code]`, `/look`):** Package any look into a `#FGL-XXXX` Design Passport or clean brief with shape, length, finish, hex palette, photo reference, email export, and step-by-step technician prep/art/curing steps (`utils/tech-formula.ts`).

---

## 2. Tech Stack & Key Dependencies

Verified from `package.json`:

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Framework | Next.js (App Router, React Strict Mode) | `^15.1.7` (`next.config.mjs`) |
| UI Runtime | React & React DOM | `^19.0.0` |
| Language | TypeScript (strict mode) | `^5.7.3` (`tsconfig.json`) |
| Styling | Tailwind CSS, `clsx`, `tailwind-merge` | `^3.4.17` (`tailwind.config.ts`, `app/globals.css`) |
| Motion & Micro-interactions | Framer Motion, Anime.js, Magic UI components | `framer-motion ^14.14.0`, `animejs ^4.5.0` |
| Icons | Lucide React | `^1.16.0` |
| Auth, Database & Storage | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | `^2.119.0` / `^0.12.7` |
| AI Vision & Image Generation | Google Vertex AI (`generateContent` REST endpoint) | `lib/server/vertex-pool.ts` |
| Image Processing | Sharp (resizing, mozjpeg compression, watermarking) | `^0.35.5` |
| Transactional Email | Resend | `^6.39.0` (`lib/services/email.ts`) |
| Bot Protection | Cloudflare Turnstile (guest try-on verification) | `lib/server/guest-tryon-protection.ts` |
| Billing (Staging Sandbox) | Dodo Payments Test Mode API & Webhooks | `lib/server/dodo-test-billing.ts` |
| 3D / Computer Vision | Three.js, MediaPipe Tasks Vision | `three ^0.187.0`, `@mediapipe/tasks-vision ^1.2.3` |

---

## 3. Brand, Visual & Motion System

- **Colors (`tailwind.config.ts`, `components/surfaces/LandingSurface.tsx`, `app/globals.css`):**
  - Primary Canvas / Ground: `#FCFAF8` (studio stone white), secondary cream sections `#F6F2EE`, elevated card surfaces `#FFFFFF`.
  - Deep Ink Text: `#181216` with neutral stone secondary scale (`stone-500`–`stone-800`).
  - Brand Lacquer Accent (`berry`): `#E0246A` (`berry-dark: #BE185D`, `berry-soft: #FDF2F8`, text-contrast berry `#B51652`).
- **Typography:**
  - Editorial Serif: `Playfair Display` / `Cormorant Garamond` (italic display headings on landing & cards).
  - UI Sans: `DM Sans` / `Plus Jakarta Sans`.
- **Motion Craft (`components/surfaces/EditorialBox.tsx`, `LandingSurface.tsx`, `LandingProductSections.tsx`):**
  - Custom atelier easing curve `FINGLORA_EASE = [0.22, 1, 0.36, 1]` and `<MotionConfig reducedMotion="user">` across surfaces.
  - Scroll-linked physics (`useScroll`, `useTransform`, `useSpring`): sticky frosted header (`sticky top-0`) with a 2px berry lacquer reading-progress bar, Hero column exit parallax, and GPU-composited differential `y`/`scale` parallax across landing sections (while keeping sections at `opacity: 1` so hash jumps never render blank).
  - Editorial accents in `EditorialBox.tsx`: `LacquerUnderline` (self-drawing SVG brush stroke), `CurvedInspoArrow`, and `InkSparkTicks`.
- **PWA Support (`public/manifest.json`, `public/sw.js`, `public/offline.html`, `components/common/PWAInstallBanner.tsx`):**
  - Installable standalone mobile web app (`display: "standalone"`, `orientation: "portrait"`, theme color `#E0246A`).

---

## 4. Routing & Product Surfaces

### A. Single-Page Customer Orchestrator & Clean URL Rewrites
`next.config.mjs` rewrites clean customer paths directly to `app/page.tsx`, where `FingloraApp` synchronizes state with `window.history.pushState`:
- **Rewritten Clean Routes:** `/home`, `/explore`, `/tryon`, `/try-on`, `/upload`, `/ai-create`, `/create`, `/ask-friends`, `/ask-friends/results`, `/ask-friends/results/:id`, `/compare`, `/favorites`, `/history`, `/passport`, `/profile`, `/onboarding`.
- **3 Top-Level Surfaces inside `app/page.tsx`:**
  1. **Landing (`components/surfaces/LandingSurface.tsx` & `LandingProductSections.tsx`):**
     - **Playable Hero:** Editorial headline, 4 staggered draggable/clickable Polaroid inspo cards (`Glazed Pearl`, `Micro French`, `Rose Velvet`, `Dusty Ribbon` from `lib/landing/showcase-looks.ts`), bare-hand drop stage with sweep reveal, and minimalist icon-only scroll anchor (`#ai-studio`).
     - **AI Studio (`#ai-studio`):** Autonomous self-playing loop cycling natural-language manicure edits in chat synced with berry scan-beam reveals across identical-pose hand photos (no manual input or template chips needed).
     - **Ask Friends (`#friends`):** Minimalist editorial A/B Compare Card (`"Which set should I get?"`) paired with an unboxed hairline Private Dashboard Tally preview.
     - **Show to Nail Tech (`#tech`):** Structured Salon Brief card with preset selector and one-click clipboard copy.
  2. **Onboarding (`components/surfaces/OnboardingSurface.tsx`):** 2-step calibration selecting favorite aesthetic sets and default nail shape (`preferredShape`).
  3. **Customer Dashboard (`components/surfaces/customer/CustomerApp.tsx`):** Navigation via `CustomerSidebar.tsx` (`home`, `explore`, `tryon`, `upload`, `ai-create`, `ask-friends`, `ask-friends-results`, `passport`, `favorites`, `history`, `profile`, `signup`).

### B. Dedicated App Router Pages
| Route | File | Purpose |
| --- | --- | --- |
| `/` | `app/page.tsx` | Marketing landing, onboarding wizard, and customer dashboard shell |
| `/free-tryon` | `app/free-tryon/page.tsx` | Standalone 3-step guest free try-on funnel (`FreeTryOn.tsx`) |
| `/look` | `app/look/page.tsx` | Shared read-only manicure summary card rendered from URL params (`cap`, `img`, `t`, `s`, `l`, `f`, `c`, `n`) with deep link to `/tryon` |
| `/p/[code]` | `app/p/[code]/page.tsx` | Public Design Passport viewer looking up `nail_sets` by `#FGL-XXXX` code |
| `/poll/[id]` | `app/poll/[id]/page.tsx` | Public 1-tap A/B voting page (`PollVoteClient.tsx`) — voting only, hides counts/results |
| `/ops-9f3k-vault` | `app/ops-9f3k-vault/page.tsx` | Hidden Admin Ops Console (`AdminPortal.tsx`, `SupportInbox.tsx`) |
| `/auth/callback` | `app/auth/callback/route.ts` | Supabase OAuth / email verification callback handler |

---

## 5. Key Subsystems & Features

### 1. Customer Studio Views (`components/surfaces/customer/`)
- **`HomeHubView.tsx`:** Starting hub with natural-language prompt entry to jump into AI Studio, bare hand capture/upload controls (`HandCameraCaptureModal.tsx`, `HandPhotoGuidance.tsx`), and browsable style categories.
- **`TryOnView.tsx`:** Full virtual try-on flow supporting live WebRTC camera capture, custom hand upload, curated sets (`CURATED_EDITORIAL_DESIGNS` in `constants/nail-data.ts`), local result caching (`lib/services/tryon-cache.ts`), before/after comparison, social sharing (`SocialShareModal.tsx`), editorial card downloads (`lib/services/editorial-export.ts`), and technician briefs (`ShowToTechModal.tsx`).
- **`AiCreationView.tsx`:** Conversational AI studio (`studioEdit: 'create' | 'refine'`). Edits starting or previously generated hand photos in place, maintains session history in IndexedDB (`finglora-studio` database via `lib/services/studio-projects.ts` with `projects` & `summaries` stores), and supports refining colors/shapes without losing untouched fingers.
- **`UploadInspirationView.tsx`:** Uploads inspiration screenshots/photos, downscales (`downscaleImageForVision`), and calls `/api/extract-nails` to decompose the look into 5 finger designs.
- **`ExploreGalleryView.tsx` & `SavedLookCard.tsx`:** Category-filtered inspiration catalog (`Glazed`, `French`, `Aura`, `Minimal`) synced with Supabase `nail_sets` and user favorites (`user_favorites`).
- **`AskFriendsView.tsx` & `AskFriendsResultsView.tsx`:** Creates shareable `/poll/[id]` voting links and custom Compare Cards (`AskFriendsCard.tsx`), maintains generated link history via Supabase RPCs + owner cookies + localStorage (`lib/polls/client-history.ts`), and shows poll breakdowns privately inside the dashboard.
- **`PassportView.tsx`:** Generates `#FGL-XXXX` Design Passports, 5-finger visual breakdowns, email dispatch (`/api/email/passport`), and nail technician guide previews (`utils/tech-formula.ts` generates Prep, Base, Art/Pattern, and Finish/LED cure phases for `solid`, `classic-french`, `heart-french`, `ombre-french`, `aura`, `floral`, `chrome-swirl`, `glitter-ombre`, and `minimal-line`).
- **`ProfileView.tsx` & `CreditPricingModal.tsx`:** Manages user preferences (`skin_tone_id`, `hand_orientation`, `preferred_shape`, `preferred_length`, `custom_hand_url`), credit balance, credit purchase options, and user support submission (`SupportForm.tsx`).

### 2. Visual, AR & 3D Rendering Modules
- **`NailCanvasPreview.tsx` & `EditorialHandVisual.tsx` (`components/visuals/`):** Procedural CSS micro-geometry nails (`almond`, `coffin`, `oval`, `square`, `stiletto`) and SVG editorial hands across 4 skin tone presets (`HAND_SKIN_TONES`: `Porcelain Rose`, `Warm Honey`, `Golden Caramel`, `Rich Espresso`).
- **`lib/pbr/NailPBREngine.ts` & `PBRNailCanvas.tsx`:** Parametric Three.js dual-curved 3D nail mesh builder (`create3DNailGeometry` with transverse C-curve and apex arch) paired with canvas-generated PBR textures (`NailTextureGenerator.ts`).
- **`lib/vision/hand-tracker.ts`:** MediaPipe `HandLandmarker` GPU/CPU wrapper extracting `FingertipAnchor` coordinates (`tipX/Y`, `dipX/Y`, `angleDeg`, `scale`) for real-time fingertip tracking.

### 3. Credits, Guest Quota & Sandbox Billing (`lib/credit-pricing.ts`, `lib/services/credits.ts`)
- **Free Allowances:**
  - Unauthenticated Guests: **1 free preview** (`MAX_GUEST_FREE_TRYONS` / `GUEST_FREE_CREDITS = 1`) protected by signed HttpOnly cookies, Cloudflare Turnstile (`guestChallengeToken`), distributed Supabase lease reservation (`reserve_free_guest_tryons`, daily site cap defaulting to `GUEST_TRYON_DAILY_LIMIT = 100`), or bypassed automatically on localhost (`isLocalUnlimitedTryOn`).
  - Signed-Up Accounts: **10 complimentary credits** (`FREE_SIGNUP_CREDITS = 10`).
- **Fixed Credit Packs (`CREDIT_PACKS`):** `Mini` (12 credits / `$3.99`), `Classic` (35 credits / `$9.99`), `Deluxe` (75 credits / `$18.99`).
- **Custom Credit Packs:** `12` to `300` credits (`$3.99` base + `$0.34` per additional credit via `customPackPrice`).
- **Monthly Subscriptions (`MONTHLY_PLANS`):** `Essential` (30 credits / `$7.99`), `Signature` (70 credits / `$15.99`), `Studio` (150 credits / `$29.99`).
- **Dodo Test Billing:** Sandbox checkout creation (`POST /api/billing/checkout`) and idempotent payment webhook (`POST /api/billing/dodo-webhook`) writing credit grants on staging deployments.

---

## 6. Backend API Endpoints (`app/api/`)

### AI & Image Endpoints
| Endpoint | Methods | Purpose & Key Mechanics |
| --- | --- | --- |
| `/api/extract-nails` | `POST` | Analyzes a hand photo into structured 5-finger JSON (`status`, `title`, `nails`, `inferredFingers`) via Vertex failover (`gemini-3-flash-preview` -> `gemini-3.1-flash-lite` -> `gemini-3.1-pro-preview`). Signed-in users can request `generateImages: true` (`gemini-3.1-flash-image` -> `gemini-3-pro-image`). |
| `/api/generate-nail-art` | `POST` | Generates virtual try-ons (`mode: 'hand-tryon'`), 5-nail studio sets (`mode: '5-nail-set'`), or chat studio edits (`studioEdit: 'create' | 'refine'`). Failovers across `gemini-3.1-flash-image` -> `gemini-3-pro-image` -> `gemini-2.5-flash-image`. Atomically reserves 1 user credit (`consume_tryon_credit`) or guest lease before calling Vertex and refunds automatically on provider failure (`admin_refund_tryon_credit`). Applies corner branding watermark (`brandTryOnImage`) and mozjpeg compression (`optimizeGeneratedImageOutput`). |
| `/api/guest-tryon` | `POST` | Initializes guest quota session cookie and returns Cloudflare Turnstile public site key config when guest previews are available. |

### Ask Friends Polls
| Endpoint | Methods | Purpose & Key Mechanics |
| --- | --- | --- |
| `/api/polls` | `GET`, `POST` | `POST` validates/stores Option A & B images/titles, generates an 8-char short ID, creates the row via `create_nail_poll` RPC, and attaches a signed HttpOnly owner cookie (`POLL_OWNER_COOKIE_NAME`). `GET` returns polls owned by the signed-in user (`list_user_nail_polls`) and/or owner cookie IDs (`list_guest_nail_polls_by_ids`). |
| `/api/polls/[id]/vote` | `POST` | Public endpoint recording an anonymous Option A or B vote on `nail_polls`. |
| `/api/polls/[id]/results` | `GET` | Private creator-only endpoint fetching full poll imagery and tallies via `get_owner_nail_poll`, enforcing matching Supabase `user_id` or signed owner cookie (`401`/`403` otherwise). |

### Billing, Email, Support & Admin
| Endpoint | Purpose |
| --- | --- |
| `/api/billing/checkout`, `/api/billing/dodo-webhook` | Sandbox Dodo Payments checkout URL generation (`test.checkout.dodopayments.com`) & signed webhook credit fulfillment |
| `/api/email/welcome`, `/api/email/passport`, `/api/email/receipt`, `/api/email/low-credits` | Resend transactional HTML emails (`lib/services/email.ts`) |
| `/api/support` | Public/authenticated support ticket submission (`lib/server/support.ts`) |
| `/api/admin/auth`, `stats`, `users`, `sets`, `support`, `email`, `system` | Server-authenticated admin endpoints behind `ADMIN_SECRET_KEY` / `ADMIN_SESSION_SECRET` / `ADMIN_RPC_SECRET` powering `/ops-9f3k-vault` |

---

## 7. Supabase Database, RPCs & Security

### Core Public Tables (`types/database.types.ts`)
- `profiles`: `id`, `email`, `display_name`, `avatar_url`, `credits`, `is_pro`, `preferred_shape`, `preferred_length`, `skin_tone_id`, `hand_orientation`, `custom_hand_url`. Protected by `protect_profile_billing_columns` trigger against client-side privilege/credit escalation.
- `nail_sets`: `id`, `user_id`, `passport_code`, `title`, `subtitle`, `category`, `photo_url`, `backdrop`, `chair_minutes`, `skin_tone_id`, `nails` (JSONB 5-finger map), `likes_count`, `is_curated`, `is_public`.
- `try_on_history`: `id`, `user_id`, `set_id`, `image_url`, `mode`, `skin_tone_id`, `overlay_scale`, `overlay_offset_y`.
- `user_favorites`: Composite bookmark relationship (`user_id`, `set_id`).
- `ai_creations`: Persisted prompt records (`user_id`, `prompt`, `palette`, `response_summary`, `generated_set_id`).
- `nail_polls`: `id`, `user_id`, `image_a_url`, `image_b_url`, `title_a`, `title_b`, `votes_a`, `votes_b`, `created_at`.

### Server-Enforced RPCs & Security Design
- **Migrations (`supabase/migrations/`):** Progressive hardening including RLS policies, private secrets (`private.app_secrets`), atomic credit RPCs (`get_tryon_credit_access`, `consume_tryon_credit`, `admin_refund_tryon_credit`), guest reservation tracking (`20261203120000_reserve_free_guest_tryons.sql`), owner poll isolation (`20261202140000_owner_poll_results.sql`), and `REVOKE EXECUTE` from `anon` on server-only RPCs (`20261202130000_revoke_anon_server_rpcs.sql`) authenticated via `p_admin_secret`.
- **Network & Request Guards (`lib/server/api-guard.ts`, `ai-image-input.ts`, `next.config.mjs`):**
  - Browser origin validation (`isAllowedBrowserOrigin`), distributed Supabase rate limiting (`checkDistributedRateLimit`), in-flight deduplication (`coalesceInFlight`), SSRF-safe HTTPS image fetching (`safeFetchRemoteImageBase64`), and strict response headers (`X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Permissions-Policy: camera=(self)`).

---

## 8. Repository Structure Highlights

```text
Finglora/
├── app/
│   ├── api/                 # AI extraction/try-on, polls, Dodo billing, Resend emails, support, admin
│   ├── auth/callback/       # Supabase OAuth / email auth callback
│   ├── free-tryon/          # 3-step guest try-on funnel
│   ├── look/                # Shared query-param manicure card
│   ├── ops-9f3k-vault/      # Admin console page
│   ├── p/[code]/            # Public Design Passport lookup (#FGL-XXXX)
│   ├── poll/[id]/           # Public anonymous Ask Friends A/B voting page
│   ├── layout.tsx, page.tsx, globals.css
├── components/
│   ├── common/              # BrandLogo, AuthModal, CreditPricingModal, ShowToTechModal, AskFriendsCard, PWAInstallBanner
│   ├── surfaces/
│   │   ├── customer/        # HomeHubView, TryOnView, AiCreationView, ExploreGalleryView, UploadInspirationView, AskFriendsView, AskFriendsResultsView, PassportView, ProfileView, FreeTryOn
│   │   ├── admin/           # AdminPortal, SupportInbox
│   │   ├── LandingSurface.tsx, LandingProductSections.tsx, EditorialBox.tsx, OnboardingSurface.tsx, PollVoteClient.tsx
│   ├── visuals/             # NailCanvasPreview, EditorialHandVisual, InspirationPhotoCard, PBRNailCanvas
│   └── magicui/             # ShimmerButton, BorderBeam, ShineBorder, Marquee, AnimatedGradientText
├── constants/nail-data.ts   # Curated editorial sets, shapes, lengths, finishes, patterns, skin tones, palette
├── lib/
│   ├── landing/             # Showcase looks for interactive hero & landing sections
│   ├── pbr/ & vision/       # Three.js 3D nail engine & MediaPipe hand tracker
│   ├── polls/               # Client poll history helpers
│   ├── server/              # Vertex AI failover pool, Sharp branding watermark, quota/rate-limits, billing/auth helpers
│   ├── services/            # Auth, credits, sets, storage, try-on LRU/local cache, Resend email, export, Studio IndexedDB
│   └── supabase/            # Browser, server, and middleware Supabase clients
├── public/assets/           # Brand icons, try-on samples, curated manicure photos (`designs/`), story/chat templates
├── supabase/migrations/     # Authoritative PostgreSQL schema, RLS, billing & poll RPCs
├── types/                   # `nail.ts` domain interfaces & `database.types.ts` Supabase schema
├── next.config.mjs          # App Router rewrites, remote image domains, CSP headers
└── test_suite.mjs           # Smoke & API validation test runner
```

---

## 9. Environment Variables & Commands

### Key Environment Variables (`.env.example`)
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`
- **Vertex AI / Gemini:** `GEMINI_API_KEY`, `VERTEX_API_KEY_2`
- **Guest Free Try-On & Turnstile:** `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `GUEST_TRYON_DAILY_LIMIT`
- **Email & Admin:** `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `ADMIN_SECRET_KEY`, `ADMIN_RPC_SECRET`, `ADMIN_SESSION_SECRET`
- **Dodo Staging Billing:** `DODO_TEST_API_KEY`, `DODO_TEST_WEBHOOK_KEY`, `DODO_TEST_PURCHASE_SIGNING_KEY`, `DODO_TEST_BUSINESS_ID`, `DODO_TEST_SUPABASE_SERVICE_ROLE_KEY`, `DODO_TEST_PRODUCT_*`

### Development & Verification Commands
```bash
npm run dev          # Start Next.js development server
npm run build        # Production build
npm run lint         # Next.js lint check
npx tsc --noEmit     # Strict TypeScript verification
node test_suite.mjs  # End-to-end route & API guard smoke tests (requires server running)
```
