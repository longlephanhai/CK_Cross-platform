import { Category } from './category.types';

export type ProductSortOption = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
export type ProductStatusFilter = 'all' | 'active' | 'inactive';

export interface ProductImage {
  url: string;
  alt?: string;
  sortOrder?: number;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sku: string;
  name: string;
  attributes: Record<string, string>;
  unit: string;
  price: number;
  compareAtPrice?: number | null;
  currency: string;
  vatRate: number;
  imageUrl?: string | null;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  shortDescription?: string | null;
  description?: string | null;
  brand?: string | null;
  categoryId?: number | null;
  category?: Category | null;
  thumbnailUrl?: string | null;
  images: ProductImage[];
  specs?: Record<string, string | number | boolean> | null;
  variants: ProductVariant[];
  averageRating?: number;
  reviewCount?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedProducts {
  items: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: number;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  isActive?: boolean;
  sort?: ProductSortOption;
}

export interface ProductVariantRequest {
  id?: number;
  sku: string;
  name?: string;
  attributes?: Record<string, string>;
  unit?: string;
  price: number;
  compareAtPrice?: number;
  currency?: string;
  vatRate?: number;
  imageUrl?: string;
  isDefault?: boolean;
  isActive?: boolean;
}

export interface CreateProductRequest {
  name: string;
  slug?: string;
  shortDescription?: string;
  description?: string;
  brand?: string;
  categoryId?: number | null;
  thumbnailUrl?: string;
  images?: ProductImage[];
  specs?: Record<string, string | number | boolean>;
  isActive?: boolean;
  variants: ProductVariantRequest[];
}

export interface UpdateProductRequest {
  name?: string;
  slug?: string;
  shortDescription?: string;
  description?: string;
  brand?: string;
  categoryId?: number | null;
  thumbnailUrl?: string;
  images?: ProductImage[];
  specs?: Record<string, string | number | boolean>;
  isActive?: boolean;
  variants?: ProductVariantRequest[];
}
