export type StockMovementType =
  | 'INBOUND'
  | 'RESERVE'
  | 'RELEASE'
  | 'DEDUCT'
  | 'ADJUSTMENT';

export interface InventoryItem {
  id: number;
  sku: string;
  availableQty: number;
  reservedQty: number;
  totalOnHand: number;
  lowStockThreshold: number;
  inStock: boolean;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryAvailability {
  sku: string;
  availableQty: number;
  reservedQty: number;
  totalOnHand: number;
  inStock: boolean;
  isLowStock: boolean;
  tracked: boolean;
}

export interface StockMovement {
  id: number;
  sku: string;
  type: StockMovementType;
  quantity: number;
  balanceAfterAvailable: number;
  balanceAfterReserved: number;
  referenceId?: string | null;
  note?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedInventory {
  items: InventoryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedStockMovements {
  items: StockMovement[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InventoryQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  lowStockOnly?: boolean;
}

export interface InboundStockRequest {
  sku: string;
  quantity: number;
  referenceId?: string;
  note?: string;
  lowStockThreshold?: number;
}

export interface AdjustStockRequest {
  sku: string;
  quantityDelta: number;
  referenceId?: string;
  note?: string;
}
