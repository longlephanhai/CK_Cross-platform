import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  Category,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@/types/category.types';

export const categoryApi = {
  async getList(): Promise<Category[]> {
    const response = await apiClient.get<ApiResponse<Category[]>>('/category');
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
};
