export type AiChatRole = 'user' | 'assistant';

export interface AiChatHistoryItem {
  role: AiChatRole;
  content: string;
}

export interface AiSuggestedProduct {
  productId: number;
  name: string;
  slug: string;
  brand?: string | null;
  categoryName?: string | null;
  shortDescription?: string | null;
  thumbnailUrl?: string | null;
  minPrice: number;
  currency: string;
  skus: string[];
  availableQty?: number;
  inStock?: boolean;
  averageRating: number;
  reviewCount: number;
  matchType?: 'vector' | 'keyword';
}

export interface AiCheckoutAddressSummary {
  id: string;
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  streetAddress: string;
}

export interface AiCheckoutSummary {
  itemCount: number;
  subtotal: number;
  vatAmount: number;
  shippingFee: number;
  grandTotal: number;
  currency: string;
  hasIssues: boolean;
  isAuthenticated: boolean;
  defaultAddress?: AiCheckoutAddressSummary | null;
}

export interface AiCheckoutOrderResult {
  orderId: number;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  totalAmount: number;
  shippingFee: number;
  currency: string;
  checkoutUrl?: string | null;
}

export interface AiChatResponse {
  reply: string;
  suggestedProducts: AiSuggestedProduct[];
  toolsUsed: string[];
  cartUpdated?: boolean;
  checkoutSummary?: AiCheckoutSummary;
  checkoutOrder?: AiCheckoutOrderResult;
  modelUsed?: string;
}

export interface AiChatMessage {
  id: string;
  role: AiChatRole;
  content: string;
  createdAt: string;
  suggestedProducts?: AiSuggestedProduct[];
  toolsUsed?: string[];
  cartUpdated?: boolean;
  checkoutSummary?: AiCheckoutSummary;
  checkoutOrder?: AiCheckoutOrderResult;
  isError?: boolean;
}

export interface AiRagReindexResponse {
  productsIndexed: number;
  policiesIndexed: number;
  usedEmbeddings: boolean;
}
