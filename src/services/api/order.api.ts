import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  CheckoutOrderRequest,
  Order,
  OrderQuery,
  OrderStatus,
  PaginatedOrdersResponse,
  ShippingQuoteRequest,
  ShippingQuoteResponse,
} from '@/types/order.types';

export const orderApi = {
  async quoteShipping(payload: ShippingQuoteRequest): Promise<ShippingQuoteResponse> {
    const response = await apiClient.post<ApiResponse<ShippingQuoteResponse>>(
      '/orders/shipping-quote',
      payload,
    );
    if (!response.data?.data) {
      throw new Error('Không thể tính phí vận chuyển.');
    }
    return response.data.data;
  },
  async checkout(payload: CheckoutOrderRequest, idempotencyKey?: string): Promise<Order> {
    const headers = idempotencyKey ? { 'idempotency-key': idempotencyKey } : undefined;
    const response = await apiClient.post<ApiResponse<Order>>('/orders/checkout', payload, {
      headers,
    });
    if (!response.data?.data) {
      throw new Error('Không nhận được thông tin đơn hàng từ máy chủ.');
    }
    return response.data.data;
  },

  async getMyOrders(query: OrderQuery = {}): Promise<PaginatedOrdersResponse> {
    const response = await apiClient.get<ApiResponse<PaginatedOrdersResponse>>('/orders', {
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

  async adminGetAll(query: OrderQuery = {}): Promise<PaginatedOrdersResponse> {
    const response = await apiClient.get<ApiResponse<PaginatedOrdersResponse>>('/orders/admin', {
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

  async getById(id: number): Promise<Order> {
    const response = await apiClient.get<ApiResponse<Order>>(`/orders/${id}`);
    if (!response.data?.data) {
      throw new Error('Không tìm thấy đơn hàng.');
    }
    return response.data.data;
  },

  async cancelOrder(id: number, reason?: string): Promise<Order> {
    const response = await apiClient.post<ApiResponse<Order>>(`/orders/${id}/cancel`, {
      ...(reason ? { reason } : {}),
    });
    if (!response.data?.data) {
      throw new Error('Không thể hủy đơn hàng.');
    }
    return response.data.data;
  },

  async confirmDelivery(id: number): Promise<Order> {
    const response = await apiClient.post<ApiResponse<Order>>(`/orders/${id}/confirm-delivery`);
    if (!response.data?.data) {
      throw new Error('Không thể xác nhận đã nhận hàng.');
    }
    return response.data.data;
  },

  async syncPayment(id: number): Promise<Order> {
    const response = await apiClient.post<ApiResponse<Order>>(`/orders/${id}/sync-payment`);
    if (!response.data?.data) {
      throw new Error('Không thể kiểm tra trạng thái thanh toán.');
    }
    return response.data.data;
  },

  async updateStatus(
    id: number,
    status: OrderStatus,
    options?: string | { reason?: string; shippingCarrier?: string; trackingCode?: string },
  ): Promise<Order> {
    const opts = typeof options === 'string' ? { reason: options } : (options ?? {});
    const response = await apiClient.patch<ApiResponse<Order>>(`/orders/${id}/status`, {
      status,
      ...(opts.reason ? { reason: opts.reason } : {}),
      ...(opts.shippingCarrier ? { shippingCarrier: opts.shippingCarrier } : {}),
      ...(opts.trackingCode ? { trackingCode: opts.trackingCode } : {}),
    });
    if (!response.data?.data) {
      throw new Error('Không thể cập nhật trạng thái đơn hàng.');
    }
    return response.data.data;
  },
};
