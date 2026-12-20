import { apiClient } from '@/services/api/client';
import { ApiResponse } from '@/types/auth.types';
import {
  CreateProductReviewRequest,
  PaginatedProductReviewsResponse,
  ProductReview,
  ProductReviewAiSummary,
  ProductReviewQuery,
} from '@/types/review.types';

export const reviewApi = {
  async getByProduct(
    productId: number,
    query: ProductReviewQuery = {},
  ): Promise<PaginatedProductReviewsResponse> {
    const response = await apiClient.get<ApiResponse<PaginatedProductReviewsResponse>>(
      `/product/${productId}/reviews`,
      { params: query },
    );
    return (
      response.data?.data ?? {
        items: [],
        total: 0,
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        totalPages: 1,
        averageRating: 0,
        reviewCount: 0,
        breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      }
    );
  },

  async getByMyOrder(orderId: number): Promise<ProductReview[]> {
    const response = await apiClient.get<ApiResponse<ProductReview[]>>(
      `/reviews/my-order/${orderId}`,
    );
    return response.data?.data ?? [];
  },

  async create(payload: CreateProductReviewRequest): Promise<ProductReview> {
    const response = await apiClient.post<ApiResponse<ProductReview>>('/reviews', payload);
    if (!response.data?.data) {
      throw new Error('Không thể gửi đánh giá sản phẩm.');
    }
    return response.data.data;
  },

  async remove(reviewId: number): Promise<{ deleted: boolean; id: number }> {
    const response = await apiClient.delete<ApiResponse<{ deleted: boolean; id: number }>>(
      `/reviews/${reviewId}`,
    );
    return response.data?.data ?? { deleted: true, id: reviewId };
  },

  async getAiSummary(productId: number): Promise<ProductReviewAiSummary> {
    const response = await apiClient.get<ApiResponse<ProductReviewAiSummary>>(
      `/product/${productId}/reviews/ai-summary`,
    );
    return (
      response.data?.data ?? {
        hasSummary: false,
        summary: null,
        pros: [],
        cons: [],
        reviewCount: 0,
        source: 'none',
      }
    );
  },
};
