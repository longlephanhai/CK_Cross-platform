import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  AdjustStockRequest,
  InboundStockRequest,
  InventoryAvailability,
  InventoryItem,
  InventoryQueryParams,
  PaginatedInventory,
  PaginatedStockMovements,
} from '@/types/inventory.types';

export const inventoryApi = {
  async getList(params?: InventoryQueryParams): Promise<PaginatedInventory> {
    const query: Record<string, string | number | boolean> = {};
    if (params?.page) query.page = params.page;
    if (params?.limit) query.limit = params.limit;
    if (params?.search?.trim()) query.search = params.search.trim();
    if (typeof params?.lowStockOnly === 'boolean') query.lowStockOnly = params.lowStockOnly;

    const response = await apiClient.get<ApiResponse<PaginatedInventory>>('/inventory', {
      params: query,
    });

    return (
      response.data?.data ?? {
        items: [],
        total: 0,
        page: params?.page ?? 1,
        limit: params?.limit ?? 20,
        totalPages: 0,
      }
    );
  },

  async getBySku(sku: string): Promise<InventoryItem> {
    const response = await apiClient.get<ApiResponse<InventoryItem>>(
      `/inventory/${encodeURIComponent(sku)}`,
    );
    if (!response.data?.data) {
      throw new Error('Không tìm thấy thông tin tồn kho cho SKU này.');
    }
    return response.data.data;
  },

  async checkAvailability(skus: string[]): Promise<InventoryAvailability[]> {
    const response = await apiClient.post<ApiResponse<InventoryAvailability[]>>(
      '/inventory/check-availability',
      { skus },
    );
    return response.data?.data ?? [];
  },

  async inbound(payload: InboundStockRequest): Promise<InventoryItem> {
    const response = await apiClient.post<ApiResponse<InventoryItem>>(
      '/inventory/inbound',
      payload,
    );
    if (!response.data?.data) {
      throw new Error('Không thể nhập kho cho SKU này.');
    }
    return response.data.data;
  },

  async adjust(payload: AdjustStockRequest): Promise<InventoryItem> {
    const response = await apiClient.post<ApiResponse<InventoryItem>>(
      '/inventory/adjust',
      payload,
    );
    if (!response.data?.data) {
      throw new Error('Không thể điều chỉnh tồn kho cho SKU này.');
    }
    return response.data.data;
  },

  async getMovements(
    sku: string,
    params?: { page?: number; limit?: number },
  ): Promise<PaginatedStockMovements> {
    const query: Record<string, number> = {};
    if (params?.page) query.page = params.page;
    if (params?.limit) query.limit = params.limit;

    const response = await apiClient.get<ApiResponse<PaginatedStockMovements>>(
      `/inventory/${encodeURIComponent(sku)}/movements`,
      { params: query },
    );

    return (
      response.data?.data ?? {
        items: [],
        total: 0,
        page: params?.page ?? 1,
        limit: params?.limit ?? 15,
        totalPages: 0,
      }
    );
  },
};
