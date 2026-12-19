export type InvoiceStatus = 'created' | 'sent' | 'paid' | 'refunded';

export interface InvoiceClient {
  name: string;
  email: string;
  address: string;
}

export interface InvoiceItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  total: number;
}

export interface Invoice {
  id: string;
  orderId?: string;
  orderNumber?: string;
  userId?: string;
  currency?: string;
  client: InvoiceClient;
  totalAmount: number;
  vatAmount: number;
  status: InvoiceStatus;
  items: InvoiceItem[];
  fileUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginatedInvoicesResponse {
  items: Invoice[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InvoiceQuery {
  page?: number;
  limit?: number;
  status?: InvoiceStatus;
  search?: string;
}

export interface CreateInvoiceRequest {
  client: InvoiceClient;
  items: InvoiceItem[];
}
