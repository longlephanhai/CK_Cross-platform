import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  CreateInvoiceRequest,
  Invoice,
  InvoiceQuery,
  PaginatedInvoicesResponse,
} from '@/types/invoice.types';

export const invoiceApi = {
  async getList(query: InvoiceQuery = {}): Promise<PaginatedInvoicesResponse> {
    const response = await apiClient.get<ApiResponse<PaginatedInvoicesResponse>>('/invoice', {
      params: query,
    });
    return (
      response.data?.data ?? {
        items: [],
        total: 0,
        page: query.page ?? 1,
        limit: query.limit ?? 20,
        totalPages: 1,
      }
    );
  },

  async getByOrderId(orderId: number | string): Promise<Invoice | null> {
    try {
      const response = await apiClient.get<ApiResponse<Invoice>>(
        `/invoice/order/${encodeURIComponent(String(orderId))}`,
      );
      return response.data?.data ?? null;
    } catch {
      return null;
    }
  },

  async getById(id: string): Promise<Invoice> {
    const response = await apiClient.get<ApiResponse<Invoice>>(`/invoice/${encodeURIComponent(id)}`);
    if (!response.data?.data) {
      throw new Error('Không tìm thấy hóa đơn.');
    }
    return response.data.data;
  },

  async create(payload: CreateInvoiceRequest): Promise<Invoice> {
    const response = await apiClient.post<ApiResponse<Invoice>>('/invoice', payload);
    if (!response.data?.data) {
      throw new Error('Không thể tạo hóa đơn.');
    }
    return response.data.data;
  },

  async send(id: string): Promise<string> {
    const response = await apiClient.post<ApiResponse<string>>(
      `/invoice/${encodeURIComponent(id)}/send`,
    );
    return response.data?.data ?? 'OK';
  },
};
