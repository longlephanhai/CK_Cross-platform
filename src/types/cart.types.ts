export type CartOwnerType = 'user' | 'guest';

export interface CartItem {
  sku: string;
  productId?: number | null;
  variantId?: number | null;
  productName: string;
  variantName: string;
  imageUrl?: string | null;
  unit: string;
  attributes: Record<string, string>;
  quantity: number;
  unitPrice: number;
  unitPriceSnapshot: number;
  currency: string;
  vatRate: number;
  lineSubtotal: number;
  lineVat: number;
  availableQty: number;
  inStock: boolean;
  outOfStock: boolean;
  exceedsStock: boolean;
  priceChanged: boolean;
  isActive: boolean;
  addedAt: string;
  updatedAt: string;
}

export interface CartSummary {
  ownerType: CartOwnerType;
  ownerId: string;
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
  currency: string;
  hasIssues: boolean;
}
