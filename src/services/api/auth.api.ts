import { apiClient } from '@/services/api/client';
import { ApiResponse, CreateUserRequest, LoginRequest, LoginResponse } from '@/types/auth.types';

export const authApi = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<ApiResponse<LoginResponse>>('/authorizer/login', payload);
    const data = response.data?.data;
    if (!data?.accessToken) {
      throw new Error('Đăng nhập không thành công, vui lòng thử lại.');
    }
    return data;
  },

  async createUser(payload: CreateUserRequest): Promise<string> {
    const response = await apiClient.post<ApiResponse<string>>('/user', payload);
    return response.data?.data ?? response.data?.message ?? 'OK';
  },
};
