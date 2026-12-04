import { NizamCategoryId } from '../constants/catalog-categories';
import { ProductViewsByMetal } from '../constants/product-views';

export interface CatalogItem {
  id: string;
  name: string;
  sku: string;
  category: NizamCategoryId | '';
  shortDescription: string;
  description: string;
  priceInr: number | null;
  weightGrams: number | null;
  metal: string;
  purity: string;
  published: boolean;
  featured: boolean;
  imageUrl: string;
  views?: ProductViewsByMetal;
  additionalImages: string[];
  fileName: string;
  mimeType: string;
  uploadedAt: string;
}

export interface CatalogItemInput {
  name: string;
  sku: string;
  category: NizamCategoryId | '';
  shortDescription: string;
  description: string;
  priceInr: number | null;
  weightGrams: number | null;
  metal: string;
  purity: string;
  published: boolean;
  featured: boolean;
}