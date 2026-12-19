export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentProvider = 'STRIPE' | 'COD';

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED' | 'REFUNDED';

export interface ShippingAddress {
  recipientName: string;
  phone: string;
  province: string;
  district: string;
  ward: string;
  streetAddress: string;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId?: number | null;
  variantId?: number | null;
  sku: string;
  productName: string;
  variantName: string;
  imageUrl?: string | null;
  unit: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  lineSubtotal: number;
  lineVat: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  paymentMethod: PaymentProvider;
  paymentId?: number | null;
  paymentSessionId?: string | null;
  checkoutUrl?: string | null;
  currency: string;
  subtotal: number;
  vatAmount: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  clientEmail?: string | null;
  shippingAddress: ShippingAddress;
  shippingCarrier?: string | null;
  trackingCode?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  customerConfirmedAt?: string | null;
  note?: string | null;
  expiresAt?: string | null;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  items: OrderItem[];
  createdAt?: string;
  updatedAt?: string;
  idempotentReplay?: boolean;
}

export interface PaginatedOrdersResponse {
  items: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CheckoutItemInput {
  sku: string;
  quantity: number;
}

export interface CheckoutOrderRequest {
  shippingAddress?: ShippingAddress;
  addressId?: string;
  paymentMethod?: PaymentProvider;
  items?: CheckoutItemInput[];
  clientEmail?: string;
  note?: string;
  successUrl?: string;
  cancelUrl?: string;
}

export interface OrderQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  search?: string;
}

export interface PaymentTransaction {
  id: number;
  orderId?: string | null;
  invoiceId?: string | null;
  userId?: string | null;
  provider: PaymentProvider;
  amount: number;
  refundedAmount: number;
  currency: string;
  status: PaymentStatus;
  providerSessionId?: string | null;
  providerPaymentIntentId?: string | null;
  checkoutUrl?: string | null;
  clientEmail?: string | null;
  expiresAt?: string | null;
  paidAt?: string | null;
  refundedAt?: string | null;
  failureReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface RefundPaymentRequest {
  amount?: number;
  reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer';
}

export interface ShippingQuoteRequest {
  province?: string;
  subtotal: number;
  currency?: string;
}

export interface ShippingQuoteResponse {
  shippingFee: number;
  freeShippingThreshold: number;
  remainingForFreeShipping: number;
  isFreeShipping: boolean;
  zoneLabel: string;
  currency: string;
}
