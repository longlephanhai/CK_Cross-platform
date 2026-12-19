import { apiClient } from '@/services/api/client';
import { UserAddress, UserAddressRequest } from '@/types/address.types';
import { ApiResponse } from '@/types/auth.types';

export const addressApi = {
  async getList(): Promise<UserAddress[]> {
    const response = await apiClient.get<ApiResponse<UserAddress[]>>('/user/me/addresses');
    return response.data?.data ?? [];
  },

  async create(payload: UserAddressRequest): Promise<UserAddress> {
    const response = await apiClient.post<ApiResponse<UserAddress>>('/user/me/addresses', payload);
    if (!response.data?.data) {
      throw new Error('Không thể lưu địa chỉ mới.');
    }
    return response.data.data;
  },

  async update(id: string, payload: Partial<UserAddressRequest>): Promise<UserAddress> {
    const response = await apiClient.patch<ApiResponse<UserAddress>>(
      `/user/me/addresses/${encodeURIComponent(id)}`,
      payload,
    );
    if (!response.data?.data) {
      throw new Error('Không thể cập nhật địa chỉ.');
    }
    return response.data.data;
  },

  async setDefault(id: string): Promise<UserAddress> {
    const response = await apiClient.patch<ApiResponse<UserAddress>>(
      `/user/me/addresses/${encodeURIComponent(id)}/default`,
    );
    if (!response.data?.data) {
      throw new Error('Không thể đặt địa chỉ mặc định.');
    }
    return response.data.data;
  },

  async remove(id: string): Promise<UserAddress> {
    const response = await apiClient.delete<ApiResponse<UserAddress>>(
      `/user/me/addresses/${encodeURIComponent(id)}`,
    );
    if (!response.data?.data) {
      throw new Error('Không thể xóa địa chỉ.');
    }
    return response.data.data;
  },
};
