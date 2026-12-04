/** Storefront categories — edit labels/routes to match the Nizam Jewelers site pages. */
export const NIZAM_CATEGORIES = [
  { id: 'gold-jewelry', label: 'Gold Jewelry', pageHint: 'Gold catalogue page' },
  { id: 'diamond-jewelry', label: 'Diamond Jewelry', pageHint: 'Diamond catalogue page' },
  { id: 'silver-jewelry', label: 'Silver Jewelry', pageHint: 'Silver catalogue page' },
  { id: 'gemstone-jewelry', label: 'Gemstone Jewelry', pageHint: 'Gemstone catalogue page' },
  { id: 'bridal-wedding', label: 'Bridal & Wedding', pageHint: 'Bridal / wedding collection page' },
  { id: 'gifts-occasions', label: 'Gifts & Occasions', pageHint: 'Gifts & festive edits page' },
] as const;

export type NizamCategoryId = (typeof NIZAM_CATEGORIES)[number]['id'];

export function categoryLabel(id: NizamCategoryId | ''): string {
  if (!id) return 'Uncategorized';
  return NIZAM_CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

export const METAL_OPTIONS = [
  { value: 'gold', label: 'Gold' },
  { value: 'silver', label: 'Silver' },
  { value: 'diamond', label: 'Diamond' },
  { value: 'platinum', label: 'Platinum' },
  { value: 'mixed', label: 'Mixed / dual tone' },
] as const;

export const PURITY_OPTIONS = ['24K', '22K', '18K', '14K', '925 Silver', 'NA'] as const;