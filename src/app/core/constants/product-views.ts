export const PRODUCT_VIEW_ANGLES = ['pres', 'side', 'top'] as const;

export type ProductViewAngle = (typeof PRODUCT_VIEW_ANGLES)[number];

export const PRODUCT_VIEW_LABELS: Record<ProductViewAngle, string> = {
  pres: 'Front (pres)',
  side: 'Side',
  top: 'Top',
};

export const PRODUCT_METAL_KEYS = ['gold', 'wtgold', 'rsgold'] as const;

export type ProductMetalKey = (typeof PRODUCT_METAL_KEYS)[number];

export const PRODUCT_METAL_LABELS: Record<ProductMetalKey, string> = {
  gold: 'Yellow gold',
  wtgold: 'White gold',
  rsgold: 'Rose gold',
};

export type ProductViewsByMetal = Partial<
  Record<ProductMetalKey, Partial<Record<ProductViewAngle, string>>>
>;

/** 9 slots: 3 metals × pres / side / top */
export type ProductViewFilesMap = Record<
  ProductMetalKey,
  Record<ProductViewAngle, File | null>
>;

export function emptyViewFilesMap(): ProductViewFilesMap {
  return {
    gold: { pres: null, side: null, top: null },
    wtgold: { pres: null, side: null, top: null },
    rsgold: { pres: null, side: null, top: null },
  };
}

export function viewFormField(metal: ProductMetalKey, angle: ProductViewAngle): string {
  return `view_${metal}_${angle}`;
}

export function viewSlotKey(metal: ProductMetalKey, angle: ProductViewAngle): string {
  return `${metal}:${angle}`;
}

export function parseViewSlotKey(key: string): { metal: ProductMetalKey; angle: ProductViewAngle } {
  const [metal, angle] = key.split(':') as [ProductMetalKey, ProductViewAngle];
  return { metal, angle };
}