import { EXPLORE_CATEGORIES, EXPLORE_CATEGORY_MAP, type ExploreCategoryDef } from '@/constants/explore-categories';
import { CURATED_EDITORIAL_DESIGNS } from '@/constants/nail-data';
import type { FaqEntry } from '@/lib/seo-schema';
import type { NailShape } from '@/types/nail';

export interface PublicStyleLook {
  id: string;
  passportCode: string;
  title: string;
  category: string;
  photoUrl: string;
  likesCount: number;
  shape: NailShape;
  finish: string;
}

export interface EditorialNoteBlock {
  heading: string;
  paragraphs: readonly string[];
}

export interface SeasonalStyleDef {
  id: string;
  label: string;
  group: 'seasonal';
  passportCodes: readonly string[];
  fallbackCategories: readonly string[];
}

export const SEASONAL_STYLE_CATEGORIES: readonly SeasonalStyleDef[] = [
  {
    id: 'christmas',
    label: 'Christmas Nails',
    group: 'seasonal',
    passportCodes: [
      'FGL-4001',
      'FGL-6003',
      'FGL-4005',
      'FGL-10183',
      'FGL-10162',
      'FGL-10010',
      'FGL-2005',
      'FGL-10191',
      'FGL-3001',
      'FGL-10137',
    ],
    fallbackCategories: ['Velvet', 'Glazed', 'Coquette', 'French'],
  },
  {
    id: 'christmas-red-velvet',
    label: 'Red Velvet & Emerald Christmas',
    group: 'seasonal',
    passportCodes: [
      'FGL-4001',
      'FGL-4002',
      'FGL-4003',
      'FGL-4004',
      'FGL-4005',
      'FGL-6003',
      'FGL-2004',
      'FGL-10162',
      'FGL-10166',
      'FGL-10169',
    ],
    fallbackCategories: ['Velvet', 'Cherry Mocha', 'Cat-Eye'],
  },
  {
    id: 'christmas-gold-champagne',
    label: 'Champagne, Gold & Silver Holiday',
    group: 'seasonal',
    passportCodes: [
      'FGL-10010',
      'FGL-10112',
      'FGL-10137',
      'FGL-2005',
      'FGL-10197',
      'FGL-10191',
      'FGL-10193',
      'FGL-10131',
      'FGL-3001',
      'FGL-10008',
    ],
    fallbackCategories: ['Glazed', 'Chrome Metals', 'Coquette'],
  },
  {
    id: 'christmas-plaid-short',
    label: 'Short Christmas & Tartan Plaid',
    group: 'seasonal',
    passportCodes: [
      'FGL-10183',
      'FGL-10182',
      'FGL-10190',
      'FGL-10161',
      'FGL-10114',
      'FGL-10199',
      'FGL-10122',
      'FGL-10104',
      'FGL-3003',
      'FGL-9003',
    ],
    fallbackCategories: ['Short & Natural', 'Minimal', 'French'],
  },
];

export const SEASONAL_STYLE_MAP: Record<string, SeasonalStyleDef> = Object.fromEntries(
  SEASONAL_STYLE_CATEGORIES.map((c) => [c.id, c])
);

export const ALL_PUBLIC_STYLE_CATEGORIES: ReadonlyArray<ExploreCategoryDef | SeasonalStyleDef> = [
  ...EXPLORE_CATEGORIES,
  ...SEASONAL_STYLE_CATEGORIES,
];

interface StyleCategoryCopy {
  headline: string;
  summary: string;
  tip: string;
  bestShapes: string;
  salonRequest: string;
  wearNotes: string;
  editorialNotes?: readonly EditorialNoteBlock[];
  guideSlug: string;
  guideLabel: string;
  faqs: readonly FaqEntry[];
}

const CATEGORY_COPY: Record<string, StyleCategoryCopy> = {
  'quiet-luxury-soap': {
    headline: 'Quiet Luxury Soap Nails',
    summary:
      'Sheer milky rose and translucent glass gel finishes engineered to look healthy and understated on natural short nails.',
    tip: 'Works especially well on short oval and squoval shapes when photographed in soft daylight.',
    bestShapes: 'Short oval, soft squoval, and rounded square lengths flush with the fingertip keep soap manicures looking clean and unforced.',
    salonRequest: 'Ask for structured Russian-style cuticle prep paired with two thin coats of translucent milky-pink BIAB or syrup gel and a high-shine glass top coat.',
    wearNotes: 'Because the base closely matches natural nail-bed tone, regrowth stays nearly invisible for 2.5 to 3 weeks without a harsh ridge line.',
    guideSlug: 'how-to-preview-nail-shapes-on-your-hand',
    guideLabel: 'How to match soap nail length to your cuticle curve',
    faqs: [
      {
        question: 'What is the difference between soap nails and classic sheer French?',
        answer: 'Soap nails skip any bright white painted tip line and use an ultra-sheer, watery pink or milky builder gel across the whole nail for a freshly moisturized, glossy natural look.',
      },
      {
        question: 'Should soap nails be opaque enough to hide the free edge?',
        answer: 'Usually no. One to two translucent syrup coats let roughly 20-30% of the natural smile line show through softly. Use Finglora AI Studio to compare one vs two coats against your skin tone.',
      },
    ],
  },
  'velvet-cat-eye': {
    headline: 'Velvet Cat-Eye Nails',
    summary:
      'Magnetized velvet shimmer with soft metallic depth that shifts subtly under light without bulky 3D charms.',
    tip: 'Preview both oval and medium almond silhouettes on your hand before booking magnetized cat-eye gels.',
    bestShapes: 'Medium almond, oval, and gentle squoval nails create enough curved C-arch for magnetic silk particles to catch multi-directional light.',
    salonRequest: 'Request fine glass-bead magnetic gel over a neutral or deep jelly undercoat, polarized around the perimeter so the velvet glow fills the entire nail.',
    wearNotes: 'Velvet magnetic finishes hide minor surface scuffs well and hold mirror depth for 2-3 weeks when sealed with a thicker non-wipe builder top coat.',
    guideSlug: 'salon-nail-brief-for-nail-techs',
    guideLabel: 'How to specify cat-eye sweep & base depth for your nail tech',
    faqs: [
      {
        question: 'Does velvet cat-eye require an underlying solid color coat?',
        answer: 'Dark or saturated jelly bases boost three-dimensional velvet contrast dramatically, whereas applying magnetic gel directly over sheer pink creates an airy champagne glass effect.',
      },
      {
        question: 'How is velvet magnetization different from a single cat-eye stripe?',
        answer: 'Instead of pulling magnetic pigment into one sharp diagonal beam, the tech pushes pigment evenly from all four sidewalls toward the center for plush, suede-like radiance.',
      },
    ],
  },
  'modern-micro-french': {
    headline: 'Modern Micro French Tips',
    summary:
      'Ultra-thin hairline tips in classic ivory, espresso, cherry, or metallic foil over sheer neutral bases.',
    tip: 'Test hairline tip thickness against your real nail-bed length so the smile line never looks crowded.',
    bestShapes: 'Short squoval, crisp short square, and tapered short-to-medium almond keep ultra-thin tip lines balanced without shrinking visual finger length.',
    salonRequest: 'Specify a 0.5mm-1mm hairline French tip hand-painted with a liner brush over one coat of sheer neutral BIAB matching your nail bed.',
    wearNotes: 'Free-edge wear can show faster on high-contrast dark tips; capping the edge carefully with hard gel top coat keeps hairline corners crisp through week three.',
    guideSlug: 'browser-nail-try-on-pinterest-to-hand',
    guideLabel: 'Previewing Pinterest micro-French thickness on your real nail width',
    faqs: [
      {
        question: 'How wide should a modern micro-French tip be on short nails?',
        answer: 'Aim for roughly 1mm along the natural free edge: wide enough for crisp color payoff without cutting your nail bed visually in half.',
      },
      {
        question: 'Which tip color works best besides stark opaque white?',
        answer: 'Espresso brown, black cherry, butter yellow, and brushed metallic gold foil give strong modern contrast while looking softer than bright titanium white.',
      },
    ],
  },
  'chrome-metals': {
    headline: 'Isolated Chrome & Metallic Nails',
    summary:
      'Mirror chrome accents, molten gold rims, and silver isolated wave outlines paired with clean translucent gel.',
    tip: 'Use Finglora AI Studio to preview isolated silver vs 24k gold chrome against your exact skin undertone.',
    bestShapes: 'Medium almond, coffin, and clean oval silhouettes give sculpted metallic outlines room to curve cleanly along sidewalls or cuffs.',
    salonRequest: 'Ask for matte-buffed sheer base underneath, sculpted non-wipe gel lines where chrome belongs, mirror powder burnished cleanly, and encapsulated top coat.',
    wearNotes: 'Pure edge chrome without builder encapsulation can wear off slightly faster at fingertip corners; double-sealing the free edge prevents early metallic dulling.',
    guideSlug: 'how-to-let-friends-vote-on-nail-sets',
    guideLabel: 'Comparing silver vs molten gold chrome sets with Ask Friends',
    faqs: [
      {
        question: 'Why do nail techs apply matte coat before isolated chrome designs?',
        answer: 'Matte surface texture keeps mirror chrome powder from sticking anywhere except the raised glossy no-wipe gel linework you want metallic.',
      },
      {
        question: 'How do I stop edge chrome from chipping after a week?',
        answer: 'Ask your technician to gently buff a tiny hairline along the very tip, apply bonder just on the edge, and cure a full wrap-around layer of flexible gel top coat.',
      },
    ],
  },
  'ribbed-glass-3d': {
    headline: 'Ribbed Glass & 3D Texture Nails',
    summary:
      'Sculpted clear water-ripple ridges, shell-groove builder gel, and luminous translucent 3D contours.',
    tip: 'Generate a #FGL Design Passport so your nail tech knows whether ridges go on every finger or accent nails only.',
    bestShapes: 'Medium almond, oval, and short-medium stiletto provide clean length for vertical shell fluting or horizontal water-drop texture without feeling bulky.',
    salonRequest: 'Request thick clear sculpting gel or potted non-wipe rhinestone gel piped over syrup jelly or pearl chrome before curing tactile ridges cleanly.',
    wearNotes: '3D ridges add minor snag potential with knitwear; keeping high-relief texture on two accent nails per hand improves everyday typing and hair washing.',
    guideSlug: 'salon-nail-brief-for-nail-techs',
    guideLabel: 'Writing clear accent-nail placement specs for your tech',
    faqs: [
      {
        question: 'Should ribbed 3D texture cover all ten nails or accent nails?',
        answer: 'Putting raised grooves on 2-4 accent nails (commonly ring and index or thumb) delivers editorial drama while keeping high-contact index/thumb tips smooth.',
      },
      {
        question: 'Do clear 3D ripples stain from hair dye or self-tanner?',
        answer: 'Cured non-wipe sculpting gels resist yellowing well, especially when wiped cleanly with alcohol after curing, though bright turmeric or dark denim can tint matte bases.',
      },
    ],
  },
  'aura-airbrush': {
    headline: 'Aura Airbrush Nails',
    summary:
      'Soft gradient halo centers in blush pink, lavender, peach, or cherry diffusing smoothly toward neutral edges.',
    tip: 'Check halo contrast on deep, warm, and fair skin tones before deciding center pigment intensity.',
    bestShapes: 'Oval, soft round, and medium almond frame centered radial color blooms evenly without cutting off the halo edges.',
    salonRequest: 'Ask for true cosmetic airbrush pigment spray or dual-bloom sponge ombre layered over a sheer neutral base and sealed with builder top coat.',
    wearNotes: 'Soft outer edges mean grow-out looks gentle through week three; well-sealed airbrush paint avoids lifting along the free edge when capped properly.',
    guideSlug: 'browser-nail-try-on-pinterest-to-hand',
    guideLabel: 'Testing aura halo intensity on your exact skin tone',
    faqs: [
      {
        question: 'Is airbrush machine spray better than blooming gel or sponge tapping?',
        answer: 'Airbrush machines produce the smoothest mist transition without stipple dots, while potted Korean cream ombre gels offer crisp control when capped thickly in clear top coat.',
      },
      {
        question: 'Can I pair aura centers with silver chrome stars or micro tips?',
        answer: 'Yes. Fine silver starbursts or micro-French outlines layered atop a flushed blush center remain one of the highest-requested 2026 salon combos.',
      },
    ],
  },
  'dark-romantic-glitter': {
    headline: 'Dark Romantic Glitter & Bordeaux',
    summary:
      'Moody oxblood, obsidian velvet, plum sparkle, and evening metallic glitters designed for winter and formal events.',
    tip: 'Try short square vs tapered almond lengths to balance bold dark pigments cleanly on your fingers.',
    bestShapes: 'Short crisp square creates high-fashion editorial edge in dark oxblood, while medium almond softens black-cherry and fine micro-shimmer glitters.',
    salonRequest: 'Specify two thin opaque coats of deep burgundy or plum-noir gel topped with fine cosmic flash glitter or a dark jelly-glass top layer.',
    wearNotes: 'Dark colors show pale nail regrowth near the cuticle faster around day 14, so crisp clean-cuticle painting maximizes how long the set looks fresh.',
    guideSlug: 'how-to-preview-nail-shapes-on-your-hand',
    guideLabel: 'Balancing dark pigment shades with short square vs almond lengths',
    faqs: [
      {
        question: 'Why do dark burgundy or black-plum nails look harsher on some nail lengths?',
        answer: 'High-contrast dark polish emphasizes overall nail silhouette strongly; wide square extensions can read heavy, whereas tapered squoval or almond keeps proportions sleek.',
      },
      {
        question: 'Does reflective flash glitter feel gritty on top?',
        answer: 'Chunky flakes need a layer of clear builder overlay before top coat so the finished surface cures completely glass-smooth without catching clothing.',
      },
    ],
  },
  'tortoiseshell-print': {
    headline: 'Tortoiseshell Nail Art',
    summary:
      'Layered amber jelly and espresso tortoiseshell marbling often paired with gold French rims or deep brown accents.',
    tip: 'Compare full-hand tortoiseshell vs two accent nails using an Ask Friends poll link.',
    bestShapes: 'Short-to-medium oval, squoval, and rounded almond give warm amber layering enough surface area for translucent espresso mottling.',
    salonRequest: 'Ask for multi-layer tortoiseshell blooming: translucent golden-amber glass base cured between scattered caramel, espresso, and crisp black jelly blobs.',
    wearNotes: 'Because tortoiseshell uses pigmented glass gels, minor surface wear stays hidden; solid warm brown or gold accents complement regrowth nicely.',
    guideSlug: 'how-to-let-friends-vote-on-nail-sets',
    guideLabel: 'Poll friends on full tortoiseshell vs two accent nails',
    faqs: [
      {
        question: 'Why does layered jelly tortoiseshell look deeper than printed stickers?',
        answer: 'Curing translucent amber jelly between three staggered layers of brown and dark espresso blobs creates realistic depth resembling authentic acetate glasses.',
      },
      {
        question: 'What accent colors pair best with tortoiseshell if I skip a full set?',
        answer: 'Solid espresso brown, forest moss, creamy ivory, or thin gold French tips give cohesive contrast without overwhelming the eye.',
      },
    ],
  },
  'jelly-plaid-editorial': {
    headline: 'Jelly Plaid & Editorial Tartan',
    summary:
      'Translucent syrup jellies layered with fine editorial plaid lines and tonal micro-checks.',
    tip: 'Share the visual #FGL Design Passport early. Plaid linework usually needs Tier 2-3 salon art time.',
    bestShapes: 'Short square, squoval, and clean rounded nails give vertical and horizontal check lines straight geometry without pinching near pointed tips.',
    salonRequest: 'Request sheer colored jelly syrup (cherry, matcha, or mocha tint) crossed with ultra-fine semi-sheer striping gel and crisp metallic micro-accents.',
    wearNotes: 'Hand-drawn plaid checks take extra salon booking time (often +25-40 minutes); sending your Design Passport when scheduling keeps appointments on time.',
    guideSlug: 'salon-nail-brief-for-nail-techs',
    guideLabel: 'How to share detailed plaid art specs before your salon slot',
    faqs: [
      {
        question: 'Why does jelly plaid suit rounded or square nails better than sharp stiletto?',
        answer: 'Parallel check lines stay visually true across wider square or squoval nail plates, whereas steep stiletto tapers compress vertical stripes awkwardly.',
      },
      {
        question: 'How long should I book for hand-painted editorial plaid?',
        answer: 'Book a Tier 2 or Tier 3 nail art add-on (roughly 30 extra minutes) for all-over plaid, or opt for two plaid accent fingers paired with sheer jelly.',
      },
    ],
  },
  'celestial-botanical': {
    headline: 'Celestial & Botanical Jelly Nails',
    summary:
      'Dreamy sheer jellies featuring fine celestial stars, crescent accents, and pressed botanical details.',
    tip: 'Preview both oval and almond shapes to check how delicate motifs sit within your real nail width.',
    bestShapes: 'Medium oval and classic almond elongate delicate crescent moons, four-point stars, and fine foliage clusters gracefully.',
    salonRequest: 'Ask for sheer rosewater or lilac milk jelly paired with delicate gold-foil starbursts or encapsulated pressed floral wisps under clear top coat.',
    wearNotes: 'Metal charm stars snag faster than hand-painted foil or encapsulated stickers. Sealing flat decals under builder gel keeps edges smooth.',
    guideSlug: 'browser-nail-try-on-pinterest-to-hand',
    guideLabel: 'Testing delicate star and floral scale on your actual hand',
    faqs: [
      {
        question: 'Are hand-painted stars better than flat metallic nail stickers?',
        answer: 'Ultra-thin metallic foil stickers sealed under two top-coat layers deliver razor-sharp chrome glint without adding any thickness.',
      },
      {
        question: 'Do sheer celestial bases pick up stains over three weeks?',
        answer: 'High-gloss non-wipe top coats keep sheer lilac or milk bases crisp for 2-3 weeks when rinsed after hair color or dark makeup application.',
      },
    ],
  },
  glazed: {
    headline: 'Glazed Donut & Pearl Chrome Nails',
    summary:
      'Signature pearlescent chrome glaze layered over sheer vanilla, soft pink, or champagne bases.',
    tip: 'One of the most reliable finishes to preview in browser photos before asking for chrome powder at the salon.',
    bestShapes: 'Medium almond is the classic signature silhouette for pearl glazed donut nails, though clean short oval also gives a wearable everyday sheen.',
    salonRequest: 'Specify one coat of sheer milky-pink or neutral sheer gel cured before burnishing fine translucent white-pearl chrome powder onto a slightly warm non-wipe top coat.',
    wearNotes: 'Buffing the underside edge subtly and sealing twice keeps pearlescent sheen from flaking at high-use index tips.',
    guideSlug: 'live-ar-vs-ai-photo-nail-try-on-realism',
    guideLabel: 'Why photo AI renders pearl chrome glaze better than live camera filters',
    faqs: [
      {
        question: 'How does sheer white chrome differ from mirror silver chrome?',
        answer: 'Translucent pearl powder lets your underlying blush, champagne, or vanilla base glow softly through a satin iridescence instead of turning metallic silver.',
      },
      {
        question: 'Can I put pearl glaze over neutral nude instead of sheer white?',
        answer: 'Yes. Champagne peach, ballet pink, and soft cocoa bases warm up pearlescent powder cleanly across medium and deep skin undertones.',
      },
    ],
  },
  french: {
    headline: 'French Tip Nails',
    summary:
      'Crisp classic white, colored tip, cherry wine, and V-cut French manicures across every length.',
    tip: 'Compare curved classic smiles vs sharp V-tips directly on your bare-hand photo.',
    bestShapes: 'Short squoval suits crisp shallow smiles, oval flatters deep contoured French curves, and medium almond fits dramatic V-cut tips.',
    salonRequest: 'Indicate exact base shade (warm ivory vs cool rosy sheer), smile-line depth (high vs shallow curve), and tip tone (soft ivory white vs opaque bright white).',
    wearNotes: 'French manicures age gracefully because the base mimics natural pink nail beds, hiding 2-3 weeks of growth at the cuticle.',
    guideSlug: 'how-to-preview-nail-shapes-on-your-hand',
    guideLabel: 'Matching classic French curve depth to short vs long fingers',
    faqs: [
      {
        question: 'Should short nail beds pick a shallow smile or deep V-cut French?',
        answer: 'A slightly deeper smile line or high slim tip elongates short nail beds visually, whereas thick flat horizontal stripes can make short fingers feel wider.',
      },
      {
        question: 'Why do soft ivory tips sometimes photograph more naturally than stark white?',
        answer: 'Milky off-white tips harmonize warmly with neutral bases without harsh stark contrast indoors.',
      },
    ],
  },
  coquette: {
    headline: 'Coquette & Ribbon Nails',
    summary:
      'Soft ballet pinks, pearl accents, micro-bows, and delicate lace-inspired finishes.',
    tip: 'Preview accent finger placement so delicate pearl motifs sit cleanly on ring or middle nails.',
    bestShapes: 'Tapered almond, ballerina coffin, and soft round lengths highlight delicate micro-bows, milky lace detail, and petite half-pearls elegantly.',
    salonRequest: 'Ask for rosy jelly or ballet-slipper neutral base topped with hand-painted satin ribbon linework and tiny flat-back pearls anchored in clear resin.',
    wearNotes: 'Half-pearls and 3D bows wear longest when ringed around their perimeter with builder gel rather than glued strictly on top of cured polish.',
    guideSlug: 'how-to-let-friends-vote-on-nail-sets',
    guideLabel: 'Picking ribbon placement before booking with Ask Friends',
    faqs: [
      {
        question: 'Do 3D nail bows and pearls pop off during normal work?',
        answer: 'Small flat-back pearls embedded into hard builder gel hold through three weeks of regular wear, while oversized raised bows catch on pockets and hair.',
      },
      {
        question: 'How do I keep coquette sets chic rather than overly busy?',
        answer: 'Restrict 3D bows or pearls to two fingers per hand and keep remaining nails in clean matching rosy jelly or micro-French tips.',
      },
    ],
  },
  velvet: {
    headline: 'Velvet & Aura Shimmer Nails',
    summary:
      'Plush crushed-velvet reflection gels and diffused shimmer gradients in jewel and neutral shades.',
    tip: 'Check warm burgundy vs cool rose velvet reflections against your real hand lighting.',
    bestShapes: 'Oval and medium almond amplify curved velvet light reflections cleanly across the nail apex without flat dead zones.',
    salonRequest: 'Ask for ultra-fine crushed velvet magnetic gel in rose quartz, sage, sapphire, or garnet magnetized around the perimeter for an all-over plush shimmer.',
    wearNotes: 'Fine micro-shimmer particles conceal minor edge scratches cleanly and look lively indoors as well as under direct sunlight.',
    guideSlug: 'live-ar-vs-ai-photo-nail-try-on-realism',
    guideLabel: 'How Finglora maps directional shimmer onto hand photos',
    faqs: [
      {
        question: 'What base shade makes champagne or rose velvet pop on darker skin tones?',
        answer: 'Warm bronze-sheer, deep mauve, or berry jelly bases anchor bright champagne shimmer cleanly without washing out rich undertones.',
      },
      {
        question: 'Can velvet shimmer be matte instead of glossy?',
        answer: 'Glossy glass top coats enhance the 3D optical depth dramatically, whereas matte top coats flatten the holographic shift into soft brushed satin.',
      },
    ],
  },
  minimal: {
    headline: 'Clean Girl Minimal Nails',
    summary:
      'Neutral sheer washes, micro-dots, and effortless low-maintenance everyday manicures.',
    tip: 'Ideal for testing barely-there translucent pinks that match warm, olive, or deep undertones.',
    bestShapes: 'Short rounded, natural squoval, and slim oval lengths deliver polished cleanliness with minimal snagging or breakage.',
    salonRequest: 'Ask for a structured neutral builder manicure (BIAB) matched to your skin tone plus a single tiny gold micro-dot or subtle milky gloss.',
    wearNotes: 'Minimal neutral builders remain the lowest-maintenance salon style, well suited to healthcare, typing, hospitality, and simple 3-week fills.',
    guideSlug: 'finglora-at-a-glance',
    guideLabel: 'Testing bare neutral shades across undertones in Finglora',
    faqs: [
      {
        question: 'How do I avoid chalky sheer pinks on olive or warm undertones?',
        answer: 'Choose sheer neutral-peach or warm biscuit beige BIAB rather than cool lilac-pink bases, and preview both directly on your daylight hand photo.',
      },
      {
        question: 'Is builder gel better than regular gel polish for minimal short sets?',
        answer: 'Yes. A thin structured builder base keeps thin natural nail tips from splitting and still looks natural.',
      },
    ],
  },
  'cat-eye': {
    headline: 'Cat-Eye & Magnetic 3D Nails',
    summary:
      'High-depth magnetic silk bands and dimensional glass cat-eye effects across curved nail silhouettes.',
    tip: 'Test shorter vs medium coffin shapes before picking dark vs champagne magnetic pigments.',
    bestShapes: 'Medium almond, coffin, and sculpted oval provide clear real estate to sweep diagonal streaks, crescent halos, or glass-orb magnetic gleams.',
    salonRequest: 'Request cylindrical or dual-bar neodymium magnet manipulation over opaque noir, emerald, or ruby jelly topped with crystal magnetic gel.',
    wearNotes: 'Magnetic iron-oxide pigments hold vibrancy indefinitely inside cured gel and pair naturally with glass-jelly overlays.',
    guideSlug: 'salon-nail-brief-for-nail-techs',
    guideLabel: 'Exporting magnetic streak direction notes in your salon brief',
    faqs: [
      {
        question: 'How can I tell my tech whether I want a diagonal streak or full velvet glow?',
        answer: 'Bring visual reference plus your #FGL Salon Brief specifying either a crisp diagonal ribbon, centered halo, or full-plate perimeter velvet sweep.',
      },
      {
        question: 'Why does cat-eye look flat in dim rooms unless layered properly?',
        answer: 'High-contrast dark base coats and bright fine silver magnetic dust keep the shimmer band crisp even under soft ambient indoor lighting.',
      },
    ],
  },
  'cherry-mocha': {
    headline: 'Cherry Mocha & Espresso Nails',
    summary:
      'Rich black cherry, mahogany, and glossy dark chocolate shades for chic cold-weather or everyday wear.',
    tip: 'Compare glossy cherry mocha vs matte wine stiletto in AI Studio before your booking.',
    bestShapes: 'Short clean square nails make black-cherry espresso look timeless and ultra-refined, while sleek medium almond creates dramatic vamp elegance.',
    salonRequest: 'Specify a warm red-undertone black-cherry vs cool cocoa espresso creme gel layered in two thin saturated coats for deep mirror gloss.',
    wearNotes: 'Pure cremes chip less visibly at corners when finished with a thick self-leveling gloss top coat; moisturizing cuticles daily prevents dark edges from highlighting dryness.',
    guideSlug: 'browser-nail-try-on-pinterest-to-hand',
    guideLabel: 'Testing cherry mocha vs chocolate brown on your skin tone',
    faqs: [
      {
        question: 'Should warm skin tones lean toward black cherry or cool espresso?',
        answer: 'Warm olive and golden undertones glow beside red-based mahogany and spiced cherry mocha, while neutral and cool undertones shine against rich dark espresso.',
      },
      {
        question: 'Does glossy or matte cherry mocha hold up better for three weeks?',
        answer: 'Glossy gel stays cleaner longer; dark matte finishes tend to develop shiny friction spots on the tips after 7-10 days of hand washing and lotions.',
      },
    ],
  },
  'black-minimal': {
    headline: 'Noir & Minimal Black Nails',
    summary:
      'Jet-black high gloss, sheer smoke jelly, matte onyx, and crisp black micro-French designs.',
    tip: 'See whether crisp short square jet black or almond black tips flatter your knuckles most.',
    bestShapes: 'Short razor-crisp square, tidy squoval, and clean short stiletto bring architectural edge to stark black without appearing overly heavy.',
    salonRequest: 'Ask for intensely pigmented one-coat black gel cured thoroughly under full LED output (or translucent smoke-black jelly for sheer depth).',
    wearNotes: 'Black polish requires slightly longer or thinner coat curing so dark pigment does not wrinkle inside the UV/LED lamp.',
    guideSlug: 'how-to-preview-nail-shapes-on-your-hand',
    guideLabel: 'Choosing between short black square and tapered almond',
    faqs: [
      {
        question: 'What is sheer black jelly ("pantyhose nails") compared to opaque onyx?',
        answer: 'Sheer smoke jelly lets your natural nail show slightly through translucent charcoal ink, softer and cleaner than solid opaque lacquer.',
      },
      {
        question: 'How do matte black nails with glossy black French tips stay defined?',
        answer: 'Techs finish the full nail in velvet-matte top coat first, then hand-paint only the curved French tip in glossy non-wipe top gel.',
      },
    ],
  },
  'short-natural': {
    headline: 'Short & Natural Nails',
    summary:
      'Zero-extension everyday nail looks sculpted specifically for natural fingernail length.',
    tip: 'Great starting point if you work with your hands or want zero acrylic maintenance.',
    bestShapes: 'Short round following your fingertip pad and neat softly beveled squoval give maximum break resistance with natural proportion.',
    salonRequest: 'Request natural-nail structured BIAB overlay (no tips or forms) with delicate micro-art, sheer gloss, or bold clean short creme.',
    wearNotes: 'Without overhanging extensions, stress at the apex stays low, cutting down lifting and letting natural nails grow evenly beneath protective gel.',
    guideSlug: 'how-to-preview-nail-shapes-on-your-hand',
    guideLabel: 'Finding the cleanest short shape for natural fingers',
    faqs: [
      {
        question: 'Can detailed nail art still fit on short natural nails?',
        answer: 'Yes. Micro-French lines, chrome cuffs, glazed pearl, aura gradients, and small tortoiseshell or cherry details scale cleanly onto short plates.',
      },
      {
        question: 'Do short round or squoval nails make fingers look longer?',
        answer: 'Gentle rounded oval slightly above the fingertip pad narrows and lengthens visually, whereas flat straight edges look crisp and structured.',
      },
    ],
  },
  'almond-coffin': {
    headline: 'Sculpted Almond & Coffin Extensions',
    summary:
      'Medium-to-long tapered almond and crisp ballerina coffin manicures for maximum elongation.',
    tip: 'Test short vs medium almond on your real fingers before committing to extension length.',
    bestShapes: 'Almond tapers smoothly from sidewalls into a soft rounded peak; coffin/ballerina tapers toward a sharp flat squared-off tip for graphic art.',
    salonRequest: 'Specify full-cover Gel-X soft gel tips or hard sculpted forms with balanced apex support, choosing short, medium, or long extension grade.',
    wearNotes: 'Extension length adds bending stress at the free edge; getting fills every 2.5-3 weeks keeps the stress point centered safely over your nail bed.',
    guideSlug: 'how-to-preview-nail-shapes-on-your-hand',
    guideLabel: 'Comparing medium almond vs tapered coffin on your hand',
    faqs: [
      {
        question: 'Which lasts longer with heavy typing: almond or flat coffin?',
        answer: 'Tapered almond resists corner snags and hairline fractures slightly better because it eliminates sharp right-angle tip corners.',
      },
      {
        question: 'Are Gel-X extensions safer than traditional acrylic tips for medium lengths?',
        answer: 'Soft gel full-cover extensions soak off gently without heavy filing damage and flex comfortably for natural-looking medium almond and coffin silhouettes.',
      },
    ],
  },
  christmas: {
    headline: 'Christmas Nails',
    summary:
      'Ruby velvet, evergreen magnetic shimmer, champagne chrome, and cozy berry tartan looks you can preview on your hand before salon rush week.',
    tip: 'If you book around Dec 19 to 23, pick a look that still reads clean in early January so it does not feel outdated by New Year weekend.',
    bestShapes:
      'Medium almond and short squoval carry holiday reds, greens, and metallic rims without pinching linework or chipping corners while you wrap gifts.',
    salonRequest:
      'Decide up front whether you want all ten fingers painted solid velvet or two patterned accent nails with sheer milky bases on the rest.',
    wearNotes:
      'Deep reds show nail regrowth near the cuticle around day 10 to 12. If you want your set to coast past Jan 5, anchor the cuticles with sheer blush or clear negative-space framing.',
    editorialNotes: [
      {
        heading: 'How to pick a Christmas set that lasts past Dec 26',
        paragraphs: [
          'The biggest mistake people make around Dec 20 is booking literal candy canes, bright cartoon reindeer, or neon red tips across all ten fingers, then wanting them gone four days later when work starts back up.',
          'Deep cranberry velvet, pine-green cat-eye, warm champagne swirls, and sheer tortoiseshell tartan scratch the holiday itch completely while looking normal at dinner on Jan 3. Put a screenshot on your own bare hand first so you see whether dark wine or soft milky gold flatters your skin tone better under normal lighting.',
        ],
      },
      {
        heading: 'Salon rush-week reality check',
        paragraphs: [
          'Most nail studios run tight 45-to-60 minute gel slots the week before Christmas. Walking in with an uncropped Pinterest collage forces your tech to guess shapes and skim curing time.',
          'Keep any hand-painted plaid or tiny gold star foil on just your ring and middle fingers, and leave the remaining nails in one unified sheer or velvet shade. You save twenty minutes in the chair and get cleaner cuticle sealing.',
        ],
      },
    ],
    guideSlug: 'nail-shape-color-by-finger-skin-tone',
    guideLabel: 'Match holiday reds, greens & champagne tones to your skin undertone',
    faqs: [
      {
        question: 'Which Christmas nail colors do not clash with winter outfits?',
        answer:
          'Deep oxblood burgundy, emerald cat-eye, milky ivory with gold wire tips, and sheer champagne shimmer pair cleanly with black coats, cream knits, and gold jewelry without looking overly bright.',
      },
      {
        question: 'Can I preview Christmas designs on my own hand without downloading an app?',
        answer:
          'Yes. Open finglora.com/free-tryon in Safari or Chrome, snap or upload a bare-hand photo, and try any seasonal look directly on your fingers.',
      },
    ],
  },
  'christmas-red-velvet': {
    headline: 'Red Velvet & Emerald Christmas',
    summary:
      'Crushed ruby magnetic velvet, bordeaux glass gloss, and pine emerald gemstone nails built for warm holiday dinner light.',
    tip: 'Ask your tech to tilt the hand magnet toward the cuticle and sidewalls so dark ruby lights up cleanly instead of reading flat brown.',
    bestShapes:
      'Almond, oval, and tapered coffin catch curved magnetic reflections across the nail apex way better than completely flat square plates.',
    salonRequest:
      'Ask for a dark black or jelly-plum base coat underneath ruby or emerald cat-eye pigment, topped with a glass-clear builder gel cap.',
    wearNotes:
      'True dark crimson stains dry cuticles if polish floods the skin edge. Dabbing a tiny drop of cuticle oil daily prevents lifting around the sidewalls when winter air dries your hands out.',
    editorialNotes: [
      {
        heading: 'Why ruby velvet looks totally different in candlelight vs salon LEDs',
        paragraphs: [
          'Under harsh overhead nail-desk lamps, cheap red magnetic polish sometimes looks dusty or coppery. Step outside or sit under warm yellow dining bulbs and a true ruby velvet set suddenly shifts into deep silk satin.',
          'The secret is what sits underneath. Pure red magnetic gel painted straight over clear rubber base often pulls translucent pink along the edges. Putting one thin coat of deep cherry-black jelly down first locks the velvet shimmer inside a rich jewel backdrop.',
        ],
      },
      {
        heading: 'Emerald vs burgundy if you wear silver or gold rings',
        paragraphs: [
          'Warm blue-toned merlot and cherry-black gloss lean cozy beside gold bands and warm beige sweaters. Pine emerald magnetic velvet looks sharper next to white gold, platinum, and crisp black eveningwear.',
          'If you keep going back and forth between the two, render both shades onto a single bare-hand photo and drop the link into an Ask Friends poll before your booking.',
        ],
      },
    ],
    guideSlug: 'salon-nail-brief-for-nail-techs',
    guideLabel: 'Exact wording so your tech mixes rich ruby velvet instead of brick orange',
    faqs: [
      {
        question: 'How do I stop Christmas red nails from looking too orange on warm skin?',
        answer:
          'Stick to blue-based cranberry, garnet, or cherry mocha syrup shades rather than coral-reds. Testing on a bare-hand photo under natural window light shows immediately whether the red warms up or cools down your knuckles.',
      },
      {
        question: 'Does velvet cat-eye take longer to remove after the holidays?',
        answer:
          'Standard magnetic gel soaks off in roughly the same 10 to 15 minutes as normal color gel as long as it is not buried under heavy hard builder acrylic.',
      },
    ],
  },
  'christmas-gold-champagne': {
    headline: 'Champagne, Gold & Silver Holiday',
    summary:
      'Milky gold swirls, isolated silver foil rims, pearl champagne velvet, and star-charms designed to carry from Christmas Eve straight through New Year night.',
    tip: 'If you wear wool sweaters or tights a lot in December, skip sharp 3D gems near the cuticle and choose flat gold foil or isolated chrome drips instead.',
    bestShapes:
      'Almond, slim oval, and clean squoval give isolated chrome ribbons and thin double-gold French tips room to breathe.',
    salonRequest:
      'Request matte top coat buffed smooth before tracing non-wipe clear gel for isolated gold chrome drips, or milky ivory jelly under crushed champagne sparkle.',
    wearNotes:
      'Sheer champagne, pearl white, and isolated metallic drips hide two weeks of nail growth far better than solid opaque dark greens or reds.',
    editorialNotes: [
      {
        heading: 'The one set that handles both Christmas and New Year Eve',
        paragraphs: [
          'Most people do not want to pay for two separate $70 salon trips six days apart. Translucent champagne velvet, milky gold crescents, and brushed silver chrome solve that cleanly because nothing about them expires on Dec 26.',
          'When you pick a warm milky pink or sheer porcelain base near your skin depth, even two weeks of growth near the cuticle blends right in while the metallic tips still catch party lights on Dec 31.',
        ],
      },
      {
        heading: 'Flat metallic vs 3D pearl bows when wearing winter knits',
        paragraphs: [
          'Sculpted 3D pearl ribbon charms look adorable in photos, though tiny gaps under the edges can catch thick knit sleeves, fleece, and sheer tights the second you reach into a bag.',
          'If you love bow and star details without daily snags, ask for hand-painted fine-line ribbon art or embedded gold leaf sealed completely flush under glossy top coat.',
        ],
      },
    ],
    guideSlug: 'how-to-let-friends-vote-on-nail-sets',
    guideLabel: 'Compare milky gold chrome vs champagne velvet with a quick poll',
    faqs: [
      {
        question: 'Why does isolated gold chrome stick to the whole nail sometimes?',
        answer:
          'Chrome powder clings wherever uncured sheen or slick residue lingers. Techs apply a matte top coat first, cure it, trace the gold swirl using non-wipe gel, rub chrome only onto that raised line, brush away dust, and lock it in with glossy top coat.',
      },
      {
        question: 'Does silver chrome or gold chrome flatter cool vs warm undertones?',
        answer:
          'Liquid platinum and pewter silver pop against cool rosy undertones, while warm champagne gold and bronze pearl harmonize with olive, neutral-warm, and deep skin.',
      },
    ],
  },
  'christmas-plaid-short': {
    headline: 'Short Christmas & Tartan Plaid',
    summary:
      'Short squoval tartan plaid jellies, delicate red micro-French tips, cocoa shorties, and tidy winter accents built for busy hands.',
    tip: 'Keep plaid accents on two nails per hand so fine horizontal checks look intentional and do not triple your salon appointment bill.',
    bestShapes:
      'Short square, soft squoval, and clean rounded shorties straight past the fingertip keep horizontal tartan stripes even and crisp.',
    salonRequest:
      'Ask for sheer berry or caramel jelly base coats on short nails with ultra-thin striping brush plaid on the ring fingers and plain glossy nails elsewhere.',
    wearNotes:
      'Avoid matte top coats on short holiday sets if you are cooking berry sauces, peeling clementines, or unwrapping dark dyed ribbons. Matte gel grabs stains quickly, whereas high-gloss wipe-top cleans with soap in seconds.',
    editorialNotes: [
      {
        heading: 'Why short nails wear tartan plaid better than long stilettos',
        paragraphs: [
          'Tartan check relies on straight intersecting lines. On long narrow stiletto or pointy almond tips, those vertical lines slam together near the point and warp the grid pattern.',
          'On short squoval or clean rounded nails, your nail plate creates a balanced square canvas where thin cream, berry, and metallic gold plaid lines sit cleanly without crowding.',
        ],
      },
      {
        heading: 'Built for luggage, tape guns, and holiday dishes',
        paragraphs: [
          'Long extensions are tough when you are tearing packing tape, scraping baked roasting pans, or hauling carry-on handles through winter travel. Short structured builder gel gives natural nails real snap resistance at fingertip length.',
          'Pairing sheer rose micro-French or dark cherry espresso shorties with two tartan check accent nails keeps things festive while leaving zero annoying overhangs.',
        ],
      },
    ],
    guideSlug: 'browser-nail-try-on-pinterest-to-hand',
    guideLabel: 'Test short plaid and micro-French ratios directly on your fingers',
    faqs: [
      {
        question: 'Can nail techs paint tartan plaid on very short natural nails?',
        answer:
          'Yes. As long as your tech uses a fine 7mm or 9mm liner brush and semi-sheer syrup colors instead of thick opaque paint, crisp check lines look super neat even on zero-length short nails.',
      },
      {
        question: 'Will dark shorties chip fast while wrapping gifts and cooking?',
        answer:
          'Ask your tech to cap the free tip edge cleanly with flexible rubber base or builder gel rather than hard brittle lacquer, which keeps dark shades chip-free for two to three weeks.',
      },
    ],
  },
};

export function getStyleMeta(categoryId: string) {
  const def = EXPLORE_CATEGORY_MAP[categoryId] || SEASONAL_STYLE_MAP[categoryId];
  const copy = CATEGORY_COPY[categoryId];
  if (!def || !copy) return null;
  return { ...def, ...copy };
}

export async function fetchPublicStyleLooks(categoryId: string): Promise<PublicStyleLook[]> {
  const seasonal = SEASONAL_STYLE_MAP[categoryId];
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseUrl && anonKey) {
    try {
      const endpoint = seasonal
        ? `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/nail_sets` +
          `?select=id,passport_code,title,category,photo_url,likes_count,nails` +
          `&is_curated=eq.true&passport_code=in.(${seasonal.passportCodes.map((c) => encodeURIComponent(c)).join(',')})` +
          `&limit=24`
        : `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/nail_sets` +
          `?select=id,passport_code,title,category,photo_url,likes_count,nails` +
          `&is_curated=eq.true&category=eq.${encodeURIComponent(categoryId)}` +
          `&order=likes_count.desc&limit=24`;

      const res = await fetch(endpoint, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        next: { revalidate: 3600 },
      });

      if (res.ok) {
        const rows = (await res.json()) as Array<{
          id: string;
          passport_code: string;
          title: string;
          category: string;
          photo_url: string;
          likes_count: number;
          nails?: Record<string, { shape?: string; finish?: string }>;
        }>;

        if (Array.isArray(rows) && rows.length > 0) {
          const orderedRows = seasonal
            ? [...rows].sort(
                (a, b) =>
                  seasonal.passportCodes.indexOf(a.passport_code) -
                  seasonal.passportCodes.indexOf(b.passport_code)
              )
            : rows;

          return orderedRows.map((row) => {
            const firstFinger = row.nails?.index || row.nails?.thumb || Object.values(row.nails || {})[0];
            return {
              id: row.id,
              passportCode: row.passport_code,
              title: row.title,
              category: row.category,
              photoUrl: row.photo_url,
              likesCount: row.likes_count || 0,
              shape: (firstFinger?.shape as NailShape) || 'almond',
              finish: firstFinger?.finish || 'glossy',
            };
          });
        }
      }
    } catch {
      // Fallback safely to static editorial bundle below
    }
  }

  return CURATED_EDITORIAL_DESIGNS.filter((item) =>
    seasonal
      ? seasonal.fallbackCategories.some((cat) => cat.toLowerCase() === item.category.toLowerCase())
      : item.category.toLowerCase() === categoryId.toLowerCase()
  )
    .slice(0, 12)
    .map((item) => {
      const firstFinger = item.nails.index || item.nails.thumb;
      return {
        id: item.id,
        passportCode: item.passportCode,
        title: item.title,
        category: item.category,
        photoUrl: item.photoUrl,
        likesCount: item.likes || 0,
        shape: firstFinger?.shape || 'almond',
        finish: firstFinger?.finish || 'glossy',
      };
    });
}

const CONFIGURED_IMAGE_HOSTS = new Set([
  'xwfazcaxniogiyyaovau.supabase.co',
  'images.unsplash.com',
]);

/** Returns true when an image URL is local or served from a configured Next.js image host. */
export function isOptimizedImageSrc(src: string): boolean {
  if (src.startsWith('/')) return true;
  try {
    return CONFIGURED_IMAGE_HOSTS.has(new URL(src).hostname);
  } catch {
    return false;
  }
}

export interface CuratedPassportSummary {
  passportCode: string;
  category: string;
}

/** Fetches curated #FGL passport codes for sitemap generation via anon Supabase REST. */
export async function fetchCuratedPassportSummaryList(): Promise<CuratedPassportSummary[]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseUrl && anonKey) {
    try {
      const endpoint =
        `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/nail_sets` +
        `?select=passport_code,category&is_curated=eq.true&order=passport_code.asc&limit=500`;
      const res = await fetch(endpoint, {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        next: { revalidate: 3600 },
      });

      if (res.ok) {
        const rows = (await res.json()) as Array<{ passport_code: string; category: string }>;
        if (Array.isArray(rows) && rows.length > 0) {
          const seen = new Set<string>();
          const result: CuratedPassportSummary[] = [];
          for (const row of rows) {
            const code = row.passport_code?.trim();
            if (!code || seen.has(code)) continue;
            seen.add(code);
            result.push({ passportCode: code, category: row.category });
          }
          return result;
        }
      }
    } catch {
      // Fall back to static curated bundle below
    }
  }

  return CURATED_EDITORIAL_DESIGNS.map((item) => ({
    passportCode: item.passportCode,
    category: item.category,
  }));
}
