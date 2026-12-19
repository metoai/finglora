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

export const BARE_HAND_URL = '/assets/showcase/clean-hand.webp';
export const CHERRY_FRENCH_URL = '/assets/showcase/tryon-bordeaux.webp';

export const SHOWCASE_LOOKS: TryOnShowcaseLook[] = [
  {
    id: 'velvet-bordeaux',
    name: 'Velvet Bordeaux Gold',
    shortName: 'Bordeaux Gold',
    shape: 'Stiletto',
    length: 'Long',
    finish: 'Matte & Gold Rim',
    tryOnUrl: '/assets/showcase/tryon-bordeaux.webp',
    inspoUrl: '/assets/showcase/inspo-bordeaux.webp',
    prompt: 'Deep matte bordeaux stiletto nails outlined with a fine gold hairline tip.',
    techNote: 'Matte burgundy gel base with delicate metallic gold chrome outline along the free edge.',
  },
  {
    id: 'obsidian-gloss',
    name: 'Obsidian Gloss Square',
    shortName: 'Obsidian Gloss',
    shape: 'Square',
    length: 'Short',
    finish: 'Mirror Black',
    tryOnUrl: '/assets/showcase/tryon-obsidian.webp',
    inspoUrl: '/assets/showcase/inspo-obsidian.webp',
    prompt: 'Short crisp square nails finished in liquid high-gloss jet black.',
    techNote: 'Opaque jet black gel in two thin coats sealed with a glass-shine non-wipe top coat.',
  },
  {
    id: 'onyx-french',
    name: 'Onyx Graphic French',
    shortName: 'Onyx French',
    shape: 'Almond',
    length: 'Medium',
    finish: 'Graphic V-Tip',
    tryOnUrl: '/assets/showcase/tryon-onyx.webp',
    inspoUrl: '/assets/showcase/inspo-onyx.webp',
    prompt: 'Milky porcelain almond nails with sharp black graphic V-French tips.',
    techNote: 'Soft white builder base topped with crisp hand-painted black V-chevron French lines.',
  },
  {
    id: 'garnet-cateye',
    name: 'Garnet Velvet Cat-Eye',
    shortName: 'Garnet Cat-Eye',
    shape: 'Almond',
    length: 'Long',
    finish: 'Magnetic Velvet',
    tryOnUrl: '/assets/showcase/tryon-garnet.webp',
    inspoUrl: '/assets/showcase/inspo-garnet.webp',
    prompt: 'Deep cherry-espresso magnetic velvet cat-eye glaze on sculpted almond nails.',
    techNote: 'Magnetic garnet jelly polarized with a diagonal light sweep under high-gloss gel top coat.',
  },
];

export interface FreeTryOnTrendLook {
  id: string;
  title: string;
  inspoUrl: string;
  sampleTryOnUrl: string;
}

export const FREE_TRYON_TREND_LOOKS: FreeTryOnTrendLook[] = [
  {
    id: 'velvet-cateye-dots',
    title: 'Velvet Cat-Eye Dots',
    inspoUrl: '/assets/showcase/inspo-trend-cateye-dots.webp',
    sampleTryOnUrl: '/assets/showcase/tryon-trend-cateye-dots.webp',
  },
  {
    id: 'jelly-plaid',
    title: 'Jelly Plaid',
    inspoUrl: '/assets/showcase/inspo-trend-jelly-plaid.webp',
    sampleTryOnUrl: '/assets/showcase/tryon-trend-jelly-plaid.webp',
  },
  {
    id: 'molten-3d-chrome',
    title: '3D Molten Chrome',
    inspoUrl: '/assets/showcase/inspo-trend-molten-chrome.webp',
    sampleTryOnUrl: '/assets/showcase/tryon-trend-molten-chrome.webp',
  },
  {
    id: 'oxblood-starburst',
    title: 'Oxblood Starburst',
    inspoUrl: '/assets/showcase/inspo-trend-oxblood-starburst.webp',
    sampleTryOnUrl: '/assets/showcase/tryon-trend-oxblood-starburst.webp',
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

  if (/\b(bare|natural|clear|remove|reset|naked|clean)\b/.test(lower)) {
    return {
      id: 'bare',
      imageUrl: BARE_HAND_URL,
      title: 'Bare hand',
      shape: 'Natural',
      length: 'Short',
      finish: 'Unpolished',
      reply: 'Cleared polish back to your clean bare hand photo.',
    };
  }

  if (/\b(black|obsidian|noir|dark|square|short|gloss)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[1];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Applied high-gloss jet black lacquer on crisp short square nails.',
    };
  }

  if (/\b(french|tip|white|milky|onyx|graphic|chevron)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[2];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Sculpted milky porcelain almond nails with sharp black V-French tips.',
    };
  }

  if (/\b(velvet|cat|garnet|espresso|amber|shimmer|magnetic)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[3];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Switched to deep garnet velvet magnetic cat-eye glaze on sculpted almond.',
    };
  }

  if (/\b(bordeaux|gold|wine|burgundy|matte|stiletto|cherry|red|rim)\b/.test(lower)) {
    const look = SHOWCASE_LOOKS[0];
    return {
      id: look.id,
      imageUrl: look.tryOnUrl,
      title: look.name,
      shape: look.shape,
      length: look.length,
      finish: look.finish,
      reply: 'Painted deep matte bordeaux stiletto nails traced with a metallic gold tip.',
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
