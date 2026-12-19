import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  CreateProductRequest,
  PaginatedProducts,
  Product,
  ProductQueryParams,
  UpdateProductRequest,
} from '@/types/product.types';

export const productApi = {
  async getList(params?: ProductQueryParams): Promise<PaginatedProducts> {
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

    const response = await apiClient.get<ApiResponse<PaginatedProducts>>('/product', {
      params: query,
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
