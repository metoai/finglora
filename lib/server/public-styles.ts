import { EXPLORE_CATEGORY_MAP } from '@/constants/explore-categories';
import { CURATED_EDITORIAL_DESIGNS } from '@/constants/nail-data';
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

const CATEGORY_COPY: Record<string, { headline: string; summary: string; tip: string }> = {
  'quiet-luxury-soap': {
    headline: 'Quiet Luxury Soap Nails',
    summary:
      'Sheer milky rose, translucent glass gel, and clean-cuticle minimalist finishes engineered to look healthy and understated on natural short-to-medium nails.',
    tip: 'Works especially well on short oval and squoval shapes when photographed in soft daylight.',
  },
  'velvet-cat-eye': {
    headline: 'Velvet Cat-Eye Nails',
    summary:
      'Magnetized velvet shimmer with soft metallic depth that shifts subtly under light without bulky 3D charms.',
    tip: 'Preview both oval and medium almond silhouettes on your hand before booking magnetized cat-eye gels.',
  },
  'modern-micro-french': {
    headline: 'Modern Micro French Tips',
    summary:
      'Ultra-thin hairline tips in classic ivory, espresso, cherry, or metallic foil over sheer neutral bases.',
    tip: 'Test hairline tip thickness against your real nail-bed length so the smile line never looks crowded.',
  },
  'chrome-metals': {
    headline: 'Isolated Chrome & Metallic Nails',
    summary:
      'Mirror chrome accents, molten gold rims, and silver isolated wave outlines paired with clean translucent gel.',
    tip: 'Use Finglora AI Studio to preview isolated silver vs 24k gold chrome against your exact skin undertone.',
  },
  'ribbed-glass-3d': {
    headline: 'Ribbed Glass & 3D Texture Nails',
    summary:
      'Sculpted clear water-ripple ridges, shell-groove builder gel, and luminous translucent 3D contours.',
    tip: 'Generate a #FGL Design Passport so your nail tech knows whether ridges go on every finger or accent nails only.',
  },
  'aura-airbrush': {
    headline: 'Aura Airbrush Nails',
    summary:
      'Soft gradient halo centers in blush pink, lavender, peach, or cherry diffusing smoothly toward neutral edges.',
    tip: 'Check halo contrast on deep, warm, and fair skin tones before deciding center pigment intensity.',
  },
  'dark-romantic-glitter': {
    headline: 'Dark Romantic Glitter & Bordeaux',
    summary:
      'Moody oxblood, obsidian velvet, plum sparkle, and evening metallic glitters designed for winter and formal events.',
    tip: 'Try short square vs tapered almond lengths to balance bold dark pigments cleanly on your fingers.',
  },
  'tortoiseshell-print': {
    headline: 'Tortoiseshell Nail Art',
    summary:
      'Layered amber jelly and espresso tortoiseshell marbling often paired with gold French rims or deep brown accents.',
    tip: 'Compare full-hand tortoiseshell vs two accent nails using an Ask Friends poll link.',
  },
  'jelly-plaid-editorial': {
    headline: 'Jelly Plaid & Editorial Tartan',
    summary:
      'Translucent syrup jellies layered with fine editorial plaid lines and tonal micro-checks.',
    tip: 'Share the visual #FGL Design Passport early—plaid linework typically requires Tier 2–3 salon art time.',
  },
  'celestial-botanical': {
    headline: 'Celestial & Botanical Jelly Nails',
    summary:
      'Dreamy sheer jellies featuring fine celestial stars, crescent accents, and pressed botanical details.',
    tip: 'Preview both oval and almond shapes to check how delicate motifs sit within your real nail width.',
  },
  glazed: {
    headline: 'Glazed Donut & Pearl Chrome Nails',
    summary:
      'Signature pearlescent chrome glaze layered over sheer vanilla, soft pink, or champagne bases.',
    tip: 'One of the most reliable finishes to preview in browser photos before asking for chrome powder at the salon.',
  },
  french: {
    headline: 'French Tip Nails',
    summary:
      'Crisp classic white, colored tip, cherry wine, and V-cut French manicures across every length.',
    tip: 'Compare curved classic smiles vs sharp V-tips directly on your bare-hand photo.',
  },
  coquette: {
    headline: 'Coquette & Ribbon Nails',
    summary:
      'Soft ballet pinks, pearl accents, micro-bows, and delicate lace-inspired finishes.',
    tip: 'Preview accent finger placement so delicate pearl motifs sit cleanly on ring or middle nails.',
  },
  velvet: {
    headline: 'Velvet & Aura Shimmer Nails',
    summary:
      'Plush crushed-velvet reflection gels and diffused shimmer gradients in jewel and neutral shades.',
    tip: 'Check warm burgundy vs cool rose velvet reflections against your real hand lighting.',
  },
  minimal: {
    headline: 'Clean Girl Minimal Nails',
    summary:
      'Neutral sheer washes, micro-dots, and effortless low-maintenance everyday manicures.',
    tip: 'Ideal for testing barely-there translucent pinks that match warm, olive, or deep undertones.',
  },
  'cat-eye': {
    headline: 'Cat-Eye & Magnetic 3D Nails',
    summary:
      'High-depth magnetic silk bands and dimensional glass cat-eye effects across curved nail silhouettes.',
    tip: 'Test shorter vs medium coffin shapes before picking dark vs champagne magnetic pigments.',
  },
  'cherry-mocha': {
    headline: 'Cherry Mocha & Espresso Nails',
    summary:
      'Rich black cherry, mahogany, and glossy dark chocolate shades for chic cold-weather or everyday wear.',
    tip: 'Compare glossy cherry mocha vs matte wine stiletto in AI Studio before your booking.',
  },
  'black-minimal': {
    headline: 'Noir & Minimal Black Nails',
    summary:
      'Jet-black high gloss, sheer smoke jelly, matte onyx, and crisp black micro-French designs.',
    tip: 'See whether crisp short square jet black or almond black tips flatter your knuckles most.',
  },
  'short-natural': {
    headline: 'Short & Natural Nails',
    summary:
      'Zero-extension everyday nail looks sculpted specifically for natural fingernail length.',
    tip: 'Great starting point if you work with your hands or want zero acrylic maintenance.',
  },
  'almond-coffin': {
    headline: 'Sculpted Almond & Coffin Extensions',
    summary:
      'Medium-to-long tapered almond and crisp ballerina coffin manicures for maximum elongation.',
    tip: 'Test short vs medium almond on your real fingers before committing to extension length.',
  },
};

export function getStyleMeta(categoryId: string) {
  const def = EXPLORE_CATEGORY_MAP[categoryId];
  const copy = CATEGORY_COPY[categoryId];
  if (!def || !copy) return null;
  return { ...def, ...copy };
}

export async function fetchPublicStyleLooks(categoryId: string): Promise<PublicStyleLook[]> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (supabaseUrl && anonKey) {
    try {
      const endpoint =
        `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/nail_sets` +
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
          return rows.map((row) => {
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

  return CURATED_EDITORIAL_DESIGNS.filter(
    (item) => item.category.toLowerCase() === categoryId.toLowerCase()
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
