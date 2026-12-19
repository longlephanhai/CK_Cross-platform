export type CategorySortOption = 'name_asc' | 'name_desc' | 'newest' | 'oldest' | 'hierarchy';
export type CategoryLevelFilter = 'all' | 'root' | 'child';
export type CategoryStatusFilter = 'all' | 'active' | 'inactive';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: number | null;
  parent?: Category | null;
  children?: Category[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryQueryParams {
  search?: string;
  isActive?: boolean;
  level?: CategoryLevelFilter;
  parentId?: number;
  sort?: CategorySortOption;
}

export interface CreateCategoryRequest {
  name: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  parentId?: number | null;
  isActive?: boolean;
}

export interface UpdateCategoryRequest {
  name?: string;
  slug?: string;
  description?: string;
  imageUrl?: string;
  parentId?: number | null;
  isActive?: boolean;
}

export interface BulkDeleteCategoriesResult {
  deleted: boolean;
  count: number;
  ids: number[];
}

export interface BulkUpdateCategoryStatusResult {
  updated: boolean;
  count: number;
  ids: number[];
  isActive: boolean;
}
