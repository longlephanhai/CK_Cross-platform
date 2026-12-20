export interface ProductReview {
  id: number;
  productId: number;
  orderId: number;
  userId: string;
  reviewerName: string;
  variantName?: string | null;
  rating: number;
  comment?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductRatingBreakdown {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
}

export interface PaginatedProductReviewsResponse {
  items: ProductReview[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  averageRating: number;
  reviewCount: number;
  breakdown: ProductRatingBreakdown;
}

export interface CreateProductReviewRequest {
  orderId: number;
  productId: number;
  rating: number;
  comment?: string;
}

export interface ProductReviewQuery {
  page?: number;
  limit?: number;
  rating?: number;
}

export interface ProductReviewAiSummary {
  hasSummary: boolean;
  summary: string | null;
  pros: string[];
  cons: string[];
  reviewCount: number;
  source: 'ai' | 'none';
}
