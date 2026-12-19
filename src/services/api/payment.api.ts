import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import { PaymentTransaction, RefundPaymentRequest } from '@/types/order.types';

export const paymentApi = {
  async getByOrderId(orderId: number | string): Promise<PaymentTransaction[]> {
    const response = await apiClient.get<ApiResponse<PaymentTransaction[]>>(
      `/payments/order/${encodeURIComponent(String(orderId))}`,
    );
    return response.data?.data ?? [];
  },

  async getById(id: number): Promise<PaymentTransaction> {
    const response = await apiClient.get<ApiResponse<PaymentTransaction>>(`/payments/${id}`);
    if (!response.data?.data) {
      throw new Error('Không tìm thấy giao dịch thanh toán.');
    }
    return response.data.data;
  },

  async refund(id: number, payload: RefundPaymentRequest = {}): Promise<PaymentTransaction> {
    const response = await apiClient.post<ApiResponse<PaymentTransaction>>(
      `/payments/${id}/refund`,
      payload,
    );
    if (!response.data?.data) {
      throw new Error('Không thể thực hiện hoàn tiền.');
    }
    return response.data.data;
  },
};
