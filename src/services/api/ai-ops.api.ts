import { apiClient } from '@/services/api/client';
import type {
  AdminAgentChatResponse,
  AdminAgentHistoryItem,
  AdminAgentPendingAction,
  AdminAgentUiContext,
  AiOpsDailyInsights,
  AiOpsLogQuery,
  AiOpsOverview,
  AiOpsSetting,
  ApproveFlaggedOrderResult,
  PaginatedAiOpsLogs,
  UpdateAiOpsSettingsPayload,
} from '@/types/ai-ops.types';
import { ApiResponse } from '@/types/auth.types';

export const aiOpsApi = {
  async getOverview(): Promise<AiOpsOverview> {
    const response = await apiClient.get<ApiResponse<AiOpsOverview>>('/admin/ai-ops/overview');
    if (!response.data?.data) {
      throw new Error('Không thể tải tổng quan AI Auto-Pilot.');
    }
    return response.data.data;
  },

  async getLogs(query: AiOpsLogQuery = {}): Promise<PaginatedAiOpsLogs> {
    const response = await apiClient.get<ApiResponse<PaginatedAiOpsLogs>>('/admin/ai-ops/logs', {
      params: query,
    });
    return (
      response.data?.data ?? {
        items: [],
        total: 0,
        page: query.page ?? 1,
        limit: query.limit ?? 20,
        totalPages: 1,
      }
    );
  },

  async updateSettings(payload: UpdateAiOpsSettingsPayload): Promise<AiOpsSetting> {
    const response = await apiClient.patch<ApiResponse<AiOpsSetting>>(
      '/admin/ai-ops/settings',
      payload,
    );
    if (!response.data?.data) {
      throw new Error('Không thể cập nhật cấu hình Auto-Pilot.');
    }
    return response.data.data;
  },

  async approveFlaggedOrder(orderId: number): Promise<ApproveFlaggedOrderResult> {
    const response = await apiClient.post<ApiResponse<ApproveFlaggedOrderResult>>(
      `/admin/ai-ops/logs/${orderId}/approve`,
    );
    if (!response.data?.data) {
      throw new Error('Không thể duyệt đơn hàng.');
    }
    return response.data.data;
  },

  async getDailyInsights(): Promise<AiOpsDailyInsights> {
    const response = await apiClient.get<ApiResponse<AiOpsDailyInsights>>(
      '/admin/ai-ops/daily-insights',
      { timeout: 30000 },
    );
    if (!response.data?.data) {
      throw new Error('Không thể tạo báo cáo vận hành AI.');
    }
    return response.data.data;
  },

  async chat(
    message: string,
    history: AdminAgentHistoryItem[] = [],
    uiContext?: AdminAgentUiContext,
  ): Promise<AdminAgentChatResponse> {
    const response = await apiClient.post<ApiResponse<AdminAgentChatResponse>>(
      '/admin/ai-ops/chat',
      {
        message,
        history: history.slice(-10),
        ...(uiContext ? { uiContext } : {}),
      },
      { timeout: 45000 },
    );
    if (!response.data?.data) {
      throw new Error('Admin Agent không phản hồi.');
    }
    return response.data.data;
  },

  async confirmAgentAction(
    pendingAction: Pick<AdminAgentPendingAction, 'toolName' | 'payload'>,
    uiContext?: AdminAgentUiContext,
  ): Promise<AdminAgentChatResponse> {
    const response = await apiClient.post<ApiResponse<AdminAgentChatResponse>>(
      '/admin/ai-ops/chat/confirm',
      {
        toolName: pendingAction.toolName,
        payload: pendingAction.payload,
        ...(uiContext ? { uiContext } : {}),
      },
      { timeout: 30000 },
    );
    if (!response.data?.data) {
      throw new Error('Không thể thực thi thao tác đã xác nhận.');
    }
    return response.data.data;
  },
};

