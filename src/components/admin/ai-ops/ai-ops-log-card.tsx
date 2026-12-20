import React from 'react';
import { Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { AiOpsDecision, AiOpsLog } from '@/types/ai-ops.types';
import { formatOrderDate } from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';
import { aiOpsLogCardStyles as styles } from './ai-ops-log-card.styles';

interface AiOpsLogCardProps {
  log: AiOpsLog;
  approving: boolean;
  onApprove: (orderId: number) => Promise<void>;
}

const DECISION_LABELS: Record<AiOpsDecision, string> = {
  AUTO_APPROVED: 'AI đã tự duyệt',
  FLAGGED: 'Cần Admin duyệt',
  MANUALLY_RESOLVED: 'Admin đã xử lý',
  SKIPPED: 'Bỏ qua (Tắt Auto-Pilot)',
};

export function AiOpsLogCard({ log, approving, onApprove }: AiOpsLogCardProps) {
  const { colors } = useTheme();

  const getBadgeStyle = (decision: AiOpsDecision) => {
    switch (decision) {
      case 'AUTO_APPROVED':
        return { bg: colors.successSoft, text: colors.success };
      case 'FLAGGED':
        return { bg: colors.warningSoft, text: colors.warning };
      case 'MANUALLY_RESOLVED':
        return { bg: colors.primarySoft, text: colors.primary };
      default:
        return { bg: colors.surfaceElevated, text: colors.textSecondary };
    }
  };

  const badge = getBadgeStyle(log.decision);

  return (
    <View
      style={[
        styles.card,
        Shadows.sm,
        {
          backgroundColor: colors.surface,
          borderColor: log.decision === 'FLAGGED' ? colors.warning : colors.border,
        },
      ]}>
      <View style={styles.topRow}>
        <View style={styles.mainInfo}>
          <Text style={[styles.orderNumber, { color: colors.text }]}>{log.orderNumber}</Text>
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            Khách: {log.userId} · {log.paymentMethod} ·{' '}
            {formatMoney(log.orderTotal, log.currency)}
          </Text>
        </View>

        <View style={styles.badgeRow}>
          {log.riskScore > 0 ? (
            <View style={[styles.pill, { backgroundColor: colors.errorSoft }]}>
              <Text style={[styles.pillText, { color: colors.error }]}>
                Rủi ro {log.riskScore}/100
              </Text>
            </View>
          ) : null}
          <View style={[styles.pill, { backgroundColor: badge.bg }]}>
            <Text style={[styles.pillText, { color: badge.text }]}>
              {DECISION_LABELS[log.decision]}
            </Text>
          </View>
        </View>
      </View>

      <Text style={[styles.summary, { color: colors.text }]}>{log.summary}</Text>

      {log.reasons?.length > 0 ? (
        <View style={[styles.reasonsBox, { backgroundColor: colors.surfaceElevated }]}>
          {log.reasons.map((reason, idx) => (
            <Text
              key={`${log.id}-reason-${idx}`}
              style={[styles.reasonText, { color: colors.textSecondary }]}>
              • {reason}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={[styles.bottomRow, { borderTopColor: colors.border }]}>
        <Text style={[styles.dateText, { color: colors.textMuted }]}>
          Đánh giá: {formatOrderDate(log.createdAt)}
        </Text>

        {log.decision === 'FLAGGED' ? (
          <View style={styles.actions}>
            <AppButton
              title="Duyệt đóng gói"
              loading={approving}
              onPress={() => void onApprove(log.orderId)}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

