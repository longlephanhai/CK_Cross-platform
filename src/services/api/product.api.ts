import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  CreateProductRequest,
  PaginatedProducts,
  Product,
  ProductQueryParams,
  UpdateProductRequest,
} from '@/types/product.types';

function buildProductQuery(params?: ProductQueryParams): Record<string, string | number | boolean> {
  const query: Record<string, string | number | boolean> = {};
  if (params?.page) query.page = params.page;
  if (params?.limit) query.limit = params.limit;
  if (params?.search?.trim()) query.search = params.search.trim();
  if (params?.categoryId && params.categoryId > 0) query.categoryId = params.categoryId;
  if (params?.brand?.trim()) query.brand = params.brand.trim();
  if (params?.minPrice !== undefined) query.minPrice = params.minPrice;
  if (params?.maxPrice !== undefined) query.maxPrice = params.maxPrice;
  if (typeof params?.isActive === 'boolean') query.isActive = params.isActive;
  if (params?.sort) query.sort = params.sort;
  return query;
}

async function fetchPage(params?: ProductQueryParams): Promise<PaginatedProducts> {
  const response = await apiClient.get<ApiResponse<PaginatedProducts>>('/product', {
    params: buildProductQuery(params),
  });

  return (
    response.data?.data ?? {
      items: [],
      total: 0,
      page: params?.page ?? 1,
      limit: params?.limit ?? 10,
      totalPages: 0,
    }
  );
}

export const productApi = {
  async getList(params?: ProductQueryParams): Promise<PaginatedProducts> {
    const uniqueCategoryIds = Array.from(
      new Set((params?.categoryIds ?? []).filter((id) => Number.isInteger(id) && id > 0)),
    );

    // Multi-category scope (e.g. parent category + all child subcategories)
    if (uniqueCategoryIds.length > 1) {
      const page = Math.max(1, params?.page ?? 1);
      const limit = Math.max(1, params?.limit ?? 12);
      const baseParams: ProductQueryParams = {
        ...params,
        categoryId: undefined,
        categoryIds: undefined,
        page: 1,
        limit: 100,
      };

      const firstPage = await fetchPage(baseParams);
      let allItems = [...firstPage.items];

      if (firstPage.totalPages > 1) {
        const restPages = Array.from(
          { length: firstPage.totalPages - 1 },
          (_, idx) => idx + 2,
        );
        const restResults = await Promise.all(
          restPages.map((p) => fetchPage({ ...baseParams, page: p })),
        );
        for (const res of restResults) {
          allItems = allItems.concat(res.items);
        }
      }

      const categorySet = new Set(uniqueCategoryIds);
      const filtered = allItems.filter(
        (item) => item.categoryId != null && categorySet.has(item.categoryId),
      );
      const total = filtered.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const start = (page - 1) * limit;

      return {
        items: filtered.slice(start, start + limit),
        total,
        page,
        limit,
        totalPages,
      };
    }

    if (uniqueCategoryIds.length === 1) {
      return fetchPage({
        ...params,
        categoryId: uniqueCategoryIds[0],
        categoryIds: undefined,
      });
    }

    return fetchPage(params);
  },

  async getById(id: number): Promise<Product> {
    const response = await apiClient.get<ApiResponse<Product>>(`/product/${id}`);
    if (!response.data?.data) {
      throw new Error('Không tìm thấy sản phẩm.');
    }
    return response.data.data;
  },

  async create(payload: CreateProductRequest): Promise<Product> {
    const response = await apiClient.post<ApiResponse<Product>>('/product', payload);
    if (!response.data?.data) {
      throw new Error('Không thể tạo sản phẩm.');
    }
    return response.data.data;
  },

  async update(id: number, payload: UpdateProductRequest): Promise<Product> {
    const response = await apiClient.patch<ApiResponse<Product>>(`/product/${id}`, payload);
    if (!response.data?.data) {
      throw new Error('Không thể cập nhật sản phẩm.');
    }
    return response.data.data;
  },

  async remove(id: number): Promise<{ deleted: boolean; id: number }> {
    const response = await apiClient.delete<ApiResponse<{ deleted: boolean; id: number }>>(
      `/product/${id}`,
    );
    return response.data?.data ?? { deleted: true, id };
  },
};
