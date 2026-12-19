import axios, { AxiosError } from 'axios';

import { getDefaultApiBaseUrl } from '@/config/env';
import { ApiResponse } from '@/types/auth.types';

let currentAccessToken: string | null = null;
const apiBaseUrl: string = getDefaultApiBaseUrl();
let onUnauthorizedCallback: (() => void) | null = null;

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function setApiAccessToken(token: string | null) {
  currentAccessToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorizedCallback = handler;
}

apiClient.interceptors.request.use((config) => {
  if (currentAccessToken) {
    config.headers.Authorization = `Bearer ${currentAccessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<unknown>>) => {
    if (error.response?.status === 401 && currentAccessToken && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    return Promise.reject(error);
  },
);

export function extractApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiResponse<unknown> & { message?: string | string[] }>;
    const payload = axiosErr.response?.data;

    if (payload) {
      if (Array.isArray(payload.message) && payload.message.length > 0) {
        return payload.message.join('\n');
      }
      if (typeof payload.message === 'string' && payload.message.trim().length > 0) {
        return payload.message;
      }
    }

    if (axiosErr.code === 'ECONNABORTED') {
      return 'Kết nối tới máy chủ bị quá thời gian (timeout).';
    }
    if (!axiosErr.response) {
      return 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.';
    }
    return `Lỗi máy chủ (${axiosErr.response.status}).`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Đã xảy ra lỗi không xác định.';
}
