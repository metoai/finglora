export interface ExploreCategoryDef {
  id: string;
  label: string;
  group: 'classic' | 'editorial';
}

export const EXPLORE_CATEGORIES: ExploreCategoryDef[] = [
  { id: 'glazed', label: 'Glazed & Chrome', group: 'classic' },
  { id: 'french', label: 'French Tips', group: 'classic' },
  { id: 'coquette', label: 'Coquette & Ribbons', group: 'classic' },
  { id: 'velvet', label: 'Velvet & Aura', group: 'classic' },
  { id: 'minimal', label: 'Clean Girl Minimal', group: 'classic' },
  { id: 'cat-eye', label: 'Cat-Eye & 3D', group: 'classic' },
  { id: 'cherry-mocha', label: 'Cherry Mocha', group: 'classic' },
  { id: 'black-minimal', label: 'Noir & Black', group: 'classic' },
  { id: 'short-natural', label: 'Short & Natural', group: 'classic' },
  { id: 'almond-coffin', label: 'Sculpted Extensions', group: 'classic' },
  { id: 'quiet-luxury-soap', label: 'Quiet Luxury Soap', group: 'editorial' },
  { id: 'velvet-cat-eye', label: 'Velvet Cat-Eye', group: 'editorial' },
  { id: 'modern-micro-french', label: 'Micro French', group: 'editorial' },
  { id: 'chrome-metals', label: 'Chrome Metals', group: 'editorial' },
  { id: 'ribbed-glass-3d', label: 'Ribbed Glass 3D', group: 'editorial' },
  { id: 'aura-airbrush', label: 'Aura Airbrush', group: 'editorial' },
  { id: 'dark-romantic-glitter', label: 'Dark Romantic', group: 'editorial' },
  { id: 'tortoiseshell-print', label: 'Tortoiseshell', group: 'editorial' },
  { id: 'jelly-plaid-editorial', label: 'Jelly Plaid', group: 'editorial' },
  { id: 'celestial-botanical', label: 'Celestial Botanical', group: 'editorial' },
];

export const EXPLORE_CATEGORY_MAP = Object.fromEntries(
  EXPLORE_CATEGORIES.map((c) => [c.id, c])
) as Record<string, ExploreCategoryDef>;
