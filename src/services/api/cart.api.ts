import { apiClient } from '@/services/api/client';
import { guestStorage } from '@/services/storage/guest-storage';
import { ApiResponse } from '@/types/auth.types';
import { CartSummary } from '@/types/cart.types';

function emptyCart(ownerType: 'user' | 'guest' = 'guest', ownerId = ''): CartSummary {
  return {
    ownerType,
    ownerId,
    items: [],
    totalCount: 0,
    subtotal: 0,
    vatAmount: 0,
    grandTotal: 0,
    currency: 'vnd',
    hasIssues: false,
  };
}

async function buildGuestHeaders(): Promise<Record<string, string>> {
  const guestId = await guestStorage.getOrCreateGuestId();
  return { 'x-guest-id': guestId };
}

export const cartApi = {
  async getCart(): Promise<CartSummary> {
    const headers = await buildGuestHeaders();
    const response = await apiClient.get<ApiResponse<CartSummary>>('/cart', { headers });
    return response.data?.data ?? emptyCart();
  },

  async addItem(sku: string, quantity: number): Promise<CartSummary> {
    const headers = await buildGuestHeaders();
    const response = await apiClient.post<ApiResponse<CartSummary>>(
      '/cart/items',
      { sku, quantity },
      { headers },
    );
    return response.data?.data ?? emptyCart();
  },

  async updateItem(sku: string, quantity: number): Promise<CartSummary> {
    const headers = await buildGuestHeaders();
    const response = await apiClient.patch<ApiResponse<CartSummary>>(
      `/cart/items/${encodeURIComponent(sku)}`,
      { quantity },
      { headers },
    );
    return response.data?.data ?? emptyCart();
  },

  async removeItem(sku: string): Promise<CartSummary> {
    const headers = await buildGuestHeaders();
    const response = await apiClient.delete<ApiResponse<CartSummary>>(
      `/cart/items/${encodeURIComponent(sku)}`,
      { headers },
    );
    return response.data?.data ?? emptyCart();
  },

  async clearCart(): Promise<CartSummary> {
    const headers = await buildGuestHeaders();
    const response = await apiClient.delete<ApiResponse<CartSummary>>('/cart', { headers });
    return response.data?.data ?? emptyCart();
  },

  async mergeCart(guestId: string): Promise<CartSummary> {
    const response = await apiClient.post<ApiResponse<CartSummary>>('/cart/merge', {
      guestId,
    });
    return response.data?.data ?? emptyCart('user');
  },
};
