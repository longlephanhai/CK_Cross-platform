import { Order } from '@/types/order.types';

export type AiOpsDecision =
  | 'AUTO_APPROVED'
  | 'FLAGGED'
  | 'MANUALLY_RESOLVED'
  | 'SKIPPED';

export interface AiOpsSetting {
  id: number;
  settingKey: string;
  autoApproveEnabled: boolean;
  maxAutoApproveTotal: number;
  maxOrdersPerHour: number;
  flagCodHighValue: boolean;
  codHighValueThreshold: number;
  updatedAt: string;
}

export interface UpdateAiOpsSettingsPayload {
  autoApproveEnabled?: boolean;
  maxAutoApproveTotal?: number;
  maxOrdersPerHour?: number;
  flagCodHighValue?: boolean;
  codHighValueThreshold?: number;
}

export interface AiOpsLog {
  id: number;
  orderId: number;
  orderNumber: string;
  userId: string;
  paymentMethod: string;
  orderTotal: number;
  currency: string;
  decision: AiOpsDecision;
  riskScore: number;
  reasons: string[];
  summary: string;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface AiOpsOverview {
  settings: AiOpsSetting;
  todayAutoApprovedCount: number;
  todayFlaggedCount: number;
  totalFlaggedOpenCount: number;
  totalAutoApprovedCount: number;
}

export interface AiOpsLogQuery {
  page?: number;
  limit?: number;
  decision?: AiOpsDecision;
  search?: string;
}

export interface PaginatedAiOpsLogs {
  items: AiOpsLog[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApproveFlaggedOrderResult {
  order: Order;
  log: AiOpsLog | null;
}

