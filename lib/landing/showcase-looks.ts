export interface TryOnShowcaseLook {
  id: string;
  name: string;
  shortName: string;
  shape: string;
  length: string;
  finish: string;
  tryOnUrl: string;
  inspoUrl: string;
  prompt: string;
  techNote: string;
}

export const BARE_HAND_URL = '/assets/bare_hand.webp';
export const CHERRY_FRENCH_URL = '/assets/designs/french_cherry_wine_04.webp';

export const SHOWCASE_LOOKS: TryOnShowcaseLook[] = [
  {
    id: 'glazed-pearl',
    name: 'Glazed Pearl Chrome',
    shortName: 'Glazed Pearl',
    shape: 'Almond',
    length: 'Medium',
    finish: 'Mirror Glaze',
    tryOnUrl: '/assets/tryon_glazed_pearl.webp',
    inspoUrl: '/assets/designs/glazed_pearl_almond_01.webp',
    prompt: 'Paint medium almond nails with a translucent pearl chrome glaze.',
    techNote: 'Sheer neutral base with white pearl chrome powder and glossy top coat.',
  },
  {
    id: 'blush-french',
    name: 'Blush Micro French',
    shortName: 'Micro French',
    shape: 'Almond',
    length: 'Short',
    finish: 'Micro French',
    tryOnUrl: '/assets/tryon_french_micro.webp',
    inspoUrl: '/assets/designs/french_micro_almond_01.webp',
    prompt: 'Keep a milky pink builder base with an ultra-thin white French tip.',
    techNote: 'Ultra-fine bright white free-edge line over one coat of sheer blush builder gel.',
  },
  {
    id: 'rose-velvet',
    name: 'Rose Gold Velvet',
    shortName: 'Rose Velvet',
    shape: 'Oval',
    length: 'Short',
    finish: 'Velvet Cat-Eye',
    tryOnUrl: '/assets/tryon_rose_velvet.webp',
    inspoUrl: '/assets/designs/glazed_rosegold_square_04.webp',
    prompt: 'Apply warm rose-gold magnetic velvet polish on short oval nails.',
    techNote: 'Magnetize rose-gold velvet gel evenly across the center for soft depth.',
  },
  {
    id: 'coquette-ribbon',
    name: 'Dusty Rose Ribbon',
    shortName: 'Dusty Ribbon',
    shape: 'Coffin',
    length: 'Medium',
    finish: 'Coquette 3D',
    tryOnUrl: '/assets/tryon_dusty_ribbon.webp',
    inspoUrl: '/assets/designs/coquette_pearl_bow_01.webp',
    prompt: 'Dusty rose coffin nails with miniature white sculpted bow accents.',
    techNote: 'Opaque dusty rose base with small white 3D bows placed on thumb and ring nails.',
  },
];

export interface StudioPromptResult {
  id: string;
  imageUrl: string;
  title: string;
  shape: string;
  length: string;
  finish: string;
  reply: string;
}

/** Interprets natural-language nail prompts on the landing AI Studio chat demo. */
export function interpretStudioPrompt(rawPrompt: string, previousId: string): StudioPromptResult {
  const lower = rawPrompt.toLowerCase();

  if (/\b(bare|natural|clear|remove|reset|naked)\b/.test(lower)) {
    return {
      id: 'bare',
      imageUrl: BARE_HAND_URL,
      title: 'Bare hand',
      shape: 'Natural',
      length: 'Short',
      finish: 'Unpolished',
      reply: 'Cleared polish back to your bare hand photo.',
    };
  }

  if (/\b(cherry|red|burgundy|wine|crimson|ruby)\b/.test(lower)) {
    return {
      id: 'cherry-french',
      imageUrl: CHERRY_FRENCH_URL,
      title: 'Deep Cherry French',
      shape: 'Almond',
      length: 'Medium',
      finish: 'Cherry Gloss',
      reply: 'Painted deep cherry wine French tips with a high-gloss gel finish.',
    };
  }

  if (/\b(bow|ribbon|coquette|coffin|3d|charm|pearl bow|pink)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[3];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Applied dusty rose coffin tips with sculpted white ribbon bow accents.',
    };
  }

  if (/\b(french|tip|white|milky|sheer|minimal|clean)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[1];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Refined to a sheer milky base with crisp ultra-thin French tips.',
    };
  }

  if (/\b(velvet|gold|cat|rose|copper|bronze|amber|oval|warm|brown|espresso)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[2];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Switched to warm rose-gold velvet cat-eye shimmer on short oval nails.',
    };
  }

  if (/\b(pearl|glazed|chrome|silver|mirror|hailey|almond|glazed donut)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[0];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Applied mirror glazed pearl chrome on medium almond nails.',
    };
  }

  const currentIdx = SHOWCASE_LOOKS.findIndex((item) => item.id === previousId);
  const nextLook = SHOWCASE_LOOKS[(currentIdx + 1) % SHOWCASE_LOOKS.length];
  return {
    id: nextLook.id,
    imageUrl: nextLook.tryOnUrl,
    title: nextLook.name,
    shape: nextLook.shape,
    length: nextLook.length,
    finish: nextLook.finish,
    reply: `Applied "${rawPrompt.trim()}" using ${nextLook.name} (${nextLook.shape}, ${nextLook.finish}).`,
  };
}
