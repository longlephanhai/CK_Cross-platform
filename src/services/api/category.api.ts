import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  BulkDeleteCategoriesResult,
  BulkUpdateCategoryStatusResult,
  Category,
  CategoryQueryParams,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@/types/category.types';

export const categoryApi = {
  async getList(params?: CategoryQueryParams): Promise<Category[]> {
    const query: Record<string, string | number | boolean> = {};
    if (params?.search?.trim()) query.search = params.search.trim();
    if (typeof params?.isActive === 'boolean') query.isActive = params.isActive;
    if (params?.level && params.level !== 'all') query.level = params.level;
    if (params?.parentId && params.parentId > 0) query.parentId = params.parentId;
    if (params?.sort) query.sort = params.sort;

    const response = await apiClient.get<ApiResponse<Category[]>>('/category', {
      params: query,
    });
    return response.data?.data ?? [];
  },

  async getById(id: number): Promise<Category> {
    const response = await apiClient.get<ApiResponse<Category>>(`/category/${id}`);
    if (!response.data?.data) {
      throw new Error('Không tìm thấy danh mục.');
    }
    return response.data.data;
  },

  async create(payload: CreateCategoryRequest): Promise<Category> {
    const response = await apiClient.post<ApiResponse<Category>>('/category', payload);
    if (!response.data?.data) {
      throw new Error('Không thể tạo danh mục.');
    }
    return response.data.data;
  },

  async update(id: number, payload: UpdateCategoryRequest): Promise<Category> {
    const response = await apiClient.patch<ApiResponse<Category>>(`/category/${id}`, payload);
    if (!response.data?.data) {
      throw new Error('Không thể cập nhật danh mục.');
    }
    return response.data.data;
  },

  async remove(id: number): Promise<{ deleted: boolean; id: number }> {
    const response = await apiClient.delete<ApiResponse<{ deleted: boolean; id: number }>>(
      `/category/${id}`,
    );
    return response.data?.data ?? { deleted: true, id };
  },

  async bulkUpdateStatus(
    ids: number[],
    isActive: boolean,
  ): Promise<BulkUpdateCategoryStatusResult> {
    const response = await apiClient.patch<ApiResponse<BulkUpdateCategoryStatusResult>>(
      '/category/bulk-status',
      { ids, isActive },
    );
    return response.data?.data ?? { updated: true, count: ids.length, ids, isActive };
  },

  async bulkDelete(ids: number[]): Promise<BulkDeleteCategoriesResult> {
    const response = await apiClient.post<ApiResponse<BulkDeleteCategoriesResult>>(
      '/category/bulk-delete',
      { ids },
    );
    return response.data?.data ?? { deleted: true, count: ids.length, ids };
  },
};
