import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { Order } from '@/types/order.types';
import { formatOrderDate } from '@/utils/order-format';
import { timelineStyles as styles } from './order-tracking-timeline.styles';

interface OrderTrackingTimelineProps {
  order: Order;
  onCopyTracking?: (code: string) => void;
}

export function OrderTrackingTimeline({
  order,
  onCopyTracking,
}: OrderTrackingTimelineProps) {
  const { colors } = useTheme();
  const isTerminalCancel = order.status === 'CANCELLED' || order.status === 'REFUNDED';

  const steps: Array<{ label: string; time?: string | null; active: boolean; isError?: boolean }> =
    isTerminalCancel
      ? [
          { label: 'Đặt hàng thành công', time: order.createdAt, active: true },
          ...(order.confirmedAt
            ? [{ label: 'Đã xác nhận / Thanh toán', time: order.confirmedAt, active: true }]
            : []),
          {
            label: order.status === 'REFUNDED' ? 'Đã hủy & Hoàn tiền' : 'Đơn hàng đã hủy',
            time: order.cancelledAt || order.updatedAt,
            active: true,
            isError: true,
          },
        ]
      : [
          { label: 'Đặt hàng thành công', time: order.createdAt, active: true },
          {
            label: 'Đã xác nhận / Thanh toán',
            time: order.confirmedAt,
            active: order.status !== 'PENDING_PAYMENT',
          },
          {
            label: 'Đang đóng gói chuẩn bị hàng',
            active: ['PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status),
          },
          {
            label: 'Đã bàn giao vận chuyển',
            time: order.shippedAt,
            active: ['SHIPPED', 'DELIVERED'].includes(order.status),
          },
          {
            label: 'Giao hàng thành công',
            time: order.deliveredAt,
            active: order.status === 'DELIVERED',
          },
          {
            label: 'Khách xác nhận đã nhận hàng',
            time: order.customerConfirmedAt,
            active: Boolean(order.customerConfirmedAt),
          },
        ];

  const handleCopy = () => {
    const code = order.trackingCode;
    if (!code) return;
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).catch(() => undefined);
    }
    onCopyTracking?.(code);
  };

  return (
    <View
      style={[
        styles.detailBlock,
        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
      ]}>
      <Text style={[styles.blockTitle, { color: colors.text }]}>Hành trình đơn hàng</Text>

      <View style={styles.timelineList}>
        {steps.map((step, index) => {
          const dotColor = step.isError
            ? colors.error
            : step.active
              ? colors.primary
              : colors.border;
          return (
            <View key={step.label} style={styles.timelineRow}>
              <View style={styles.timelineDotCol}>
                <View style={[styles.timelineDot, { backgroundColor: dotColor }]} />
                {index < steps.length - 1 ? (
                  <View
                    style={[
                      styles.timelineLine,
                      { backgroundColor: step.active ? colors.primarySoft : colors.border },
                    ]}
                  />
                ) : null}
              </View>
              <View style={styles.timelineTextCol}>
                <Text
                  style={[
                    styles.timelineLabel,
                    {
                      color: step.isError
                        ? colors.error
                        : step.active
                          ? colors.text
                          : colors.textMuted,
                      fontWeight: step.active ? '700' : '500',
                    },
                  ]}>
                  {step.label}
                </Text>
                {step.time ? (
                  <Text style={[styles.timelineTime, { color: colors.textSecondary }]}>
                    {formatOrderDate(step.time)}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {order.trackingCode || order.shippingCarrier ? (
        <View style={[styles.trackingCard, { borderTopColor: colors.border }]}>
          <View style={styles.trackingInfo}>
            <Text style={[styles.timelineTime, { color: colors.textSecondary }]}>
              Đơn vị: {order.shippingCarrier || 'Standard Express'}
            </Text>
            {order.trackingCode ? (
              <Text selectable style={[styles.trackingCodeText, { color: colors.primary }]}>
                Mã vận đơn: {order.trackingCode}
              </Text>
            ) : null}
          </View>
          {order.trackingCode && onCopyTracking ? (
            <Pressable
              onPress={handleCopy}
              style={[styles.copyBtn, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="copy-outline" size={13} color={colors.primary} />
              <Text style={[styles.copyBtnText, { color: colors.primary }]}>Sao chép</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
