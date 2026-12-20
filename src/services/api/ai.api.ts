import { buildStripeRedirectUrls } from '@/components/shop/checkout-modal';
import { apiClient } from '@/services/api/client';
import { guestStorage } from '@/services/storage/guest-storage';
import {
  AiChatHistoryItem,
  AiChatResponse,
  AiRagReindexResponse,
} from '@/types/ai.types';
import { ApiResponse } from '@/types/auth.types';

export const aiApi = {
  async chat(message: string, history: AiChatHistoryItem[] = []): Promise<AiChatResponse> {
    const guestId = await guestStorage.getOrCreateGuestId();
    const { successUrl, cancelUrl } = buildStripeRedirectUrls();
    const response = await apiClient.post<ApiResponse<AiChatResponse>>(
      '/ai/chat',
      { message, history, successUrl, cancelUrl },
      {
        headers: { 'x-guest-id': guestId },
        timeout: 45000,
      },
    );

    return (
      response.data?.data ?? {
        reply: 'Không nhận được phản hồi từ trợ lý AI.',
        suggestedProducts: [],
        toolsUsed: [],
      }
    );
  },

  async reindexRag(): Promise<AiRagReindexResponse> {
    const response = await apiClient.post<ApiResponse<AiRagReindexResponse>>(
      '/ai/rag/reindex',
      {},
      { timeout: 60000 },
    );

    return (
      response.data?.data ?? {
        productsIndexed: 0,
        policiesIndexed: 0,
        usedEmbeddings: false,
      }
    );
  },
};
