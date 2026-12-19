import { apiClient } from '@/services/api/client';
import {
  ApiResponse,
  CreateUserRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  UserProfile,
} from '@/types/auth.types';

export const authApi = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<ApiResponse<LoginResponse>>('/authorizer/login', payload);
    const data = response.data?.data;
    if (!data?.accessToken) {
      throw new Error('Đăng nhập không thành công, vui lòng thử lại.');
    }
    return data;
  },

  async register(payload: RegisterRequest): Promise<LoginResponse> {
    const response = await apiClient.post<ApiResponse<LoginResponse>>(
      '/authorizer/register',
      payload,
    );
    const data = response.data?.data;
    if (!data?.accessToken) {
      throw new Error('Đăng ký không thành công, vui lòng thử lại.');
    }
    return data;
  },

  async getMe(): Promise<UserProfile> {
    const response = await apiClient.get<ApiResponse<UserProfile>>('/user/me');
    if (!response.data?.data) {
      throw new Error('Không thể tải thông tin tài khoản.');
    }
    return response.data.data;
  },

  async createUser(payload: CreateUserRequest): Promise<string> {
    const response = await apiClient.post<ApiResponse<string>>('/user', payload);
    return response.data?.data ?? response.data?.message ?? 'OK';
  },
};
