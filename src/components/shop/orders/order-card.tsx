import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Order, OrderStatus } from '@/types/order.types';
import {
  formatOrderDate,
  isStripeSessionExpired,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';
import { orderCardStyles as styles } from './order-card.styles';

function formatExpiryRemaining(expiresAt?: string | null): string | null {
  if (!expiresAt) return null;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs <= 0) return 'Phiên thanh toán đã hết hạn';
  const mins = Math.ceil(diffMs / 60_000);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `Còn ${hrs} giờ ${mins % 60} phút để thanh toán`;
  }
  return `Còn ${mins} phút để thanh toán`;
}

interface OrderCardProps {
  order: Order;
  confirming: boolean;
  reordering: boolean;
  paying?: boolean;
  onOpenDetail: (order: Order) => void;
  onPayNow: (order: Order) => void;
  onConfirmDelivery: (order: Order) => void;
  onReorder: (order: Order) => void;
}

export function OrderCard({
  order,
  confirming,
  reordering,
  paying = false,
  onOpenDetail,
  onPayNow,
  onConfirmDelivery,
  onReorder,
}: OrderCardProps) {
  const { colors } = useTheme();

  const getStatusBadgeStyle = (status: OrderStatus) => {
    switch (status) {
      case 'CONFIRMED':
      case 'DELIVERED':
        return { bg: colors.primarySoft, text: colors.primary };
      case 'PENDING_PAYMENT':
        return { bg: 'rgba(217, 119, 6, 0.14)', text: '#B45309' };
      case 'CANCELLED':
      case 'REFUNDED':
        return { bg: 'rgba(220, 38, 38, 0.1)', text: colors.error };
      default:
        return { bg: colors.surfaceElevated, text: colors.textSecondary };
    }
  };

  const badge = getStatusBadgeStyle(order.status);
  const firstItem = order.items?.[0];
  const totalQty = (order.items ?? []).reduce((sum, i) => sum + i.quantity, 0);
  const extraItemCount = Math.max(0, (order.items?.length ?? 0) - 1);
  const expiryText =
    order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'STRIPE'
      ? formatExpiryRemaining(order.expiresAt)
      : null;
  const needsDeliveryConfirm =
    (order.status === 'DELIVERED' || order.status === 'SHIPPED') && !order.customerConfirmedAt;
  const canReorder =
    order.status === 'DELIVERED' ||
    order.status === 'CANCELLED' ||
    order.status === 'REFUNDED';

  return (
    <View
      style={[
        styles.orderCard,
        Shadows.sm,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <Pressable onPress={() => onOpenDetail(order)} style={styles.cardBody}>
        <View style={styles.orderTopRow}>
          <View style={styles.orderTitleGroup}>
            <Text style={[styles.orderNum, { color: colors.text }]}>{order.orderNumber}</Text>
            <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>
              {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {formatOrderDate(order.createdAt)}
            </Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
            <Text style={[styles.statusBadgeText, { color: badge.text }]}>
              {ORDER_STATUS_LABELS[order.status]}
            </Text>
          </View>
        </View>

        {firstItem ? (
          <View style={styles.previewRow}>
            {firstItem.imageUrl ? (
              <Image
                source={{ uri: firstItem.imageUrl }}
                style={[
                  styles.thumb,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}
                contentFit="cover"
              />
            ) : (
              <View
                style={[
                  styles.thumbFallback,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <Ionicons name="cube-outline" size={22} color={colors.textMuted} />
              </View>
            )}

            <View style={styles.previewTextWrap}>
              <Text style={[styles.previewTitle, { color: colors.text }]} numberOfLines={1}>
                {firstItem.productName}
              </Text>
              <Text style={[styles.previewSub, { color: colors.textSecondary }]} numberOfLines={1}>
                {firstItem.variantName} · ×{firstItem.quantity} ·{' '}
                {formatMoney(firstItem.lineTotal, order.currency)}
              </Text>
              {extraItemCount > 0 ? (
                <Text style={[styles.itemMore, { color: colors.primary }]}>
                  +{extraItemCount} sản phẩm khác
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {expiryText ? (
          <View style={[styles.hintStrip, { backgroundColor: 'rgba(217, 119, 6, 0.1)' }]}>
            <Ionicons name="time-outline" size={14} color="#B45309" />
            <Text style={[styles.hintStripText, { color: '#B45309' }]}>{expiryText}</Text>
          </View>
        ) : null}

        {order.status === 'SHIPPED' && order.trackingCode ? (
          <View style={[styles.hintStrip, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="bicycle-outline" size={14} color={colors.primary} />
            <Text numberOfLines={1} style={[styles.hintStripText, { color: colors.primary }]}>
              {order.shippingCarrier || 'Vận chuyển'} · {order.trackingCode}
            </Text>
          </View>
        ) : null}

        {order.status === 'DELIVERED' && !order.customerConfirmedAt ? (
          <View style={[styles.hintStrip, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="checkmark-circle-outline" size={14} color={colors.primary} />
            <Text style={[styles.hintStripText, { color: colors.primary }]}>
              Đơn đã giao tới bạn — vui lòng xác nhận đã nhận hàng
            </Text>
          </View>
        ) : null}
      </Pressable>

      <View style={[styles.orderFooter, { borderTopColor: colors.border }]}>
        <View>
          <Text style={[styles.totalMeta, { color: colors.textSecondary }]}>
            {totalQty} sản phẩm
          </Text>
          <Text style={[styles.totalPrice, { color: colors.primary }]}>
            {formatMoney(order.totalAmount, order.currency)}
          </Text>
        </View>

        <View style={styles.cardActions}>
          {order.status === 'PENDING_PAYMENT' &&
          order.paymentMethod === 'STRIPE' &&
          order.checkoutUrl ? (
            (() => {
              const sessionExpired = isStripeSessionExpired(order.expiresAt);
              return (
                <Pressable
                  disabled={paying}
                  onPress={() => onPayNow(order)}
                  style={[
                    styles.quickBtn,
                    sessionExpired
                      ? {
                          backgroundColor: colors.surfaceElevated,
                          borderWidth: 1,
                          borderColor: colors.border,
                        }
                      : { backgroundColor: colors.primary },
                  ]}>
                  <Text
                    style={[
                      styles.quickBtnText,
                      { color: sessionExpired ? colors.text : colors.primaryText },
                    ]}>
                    {paying
                      ? 'Đang kiểm tra...'
                      : sessionExpired
                        ? 'Kiểm tra thanh toán'
                        : 'Thanh toán ngay'}
                  </Text>
                </Pressable>
              );
            })()
          ) : needsDeliveryConfirm ? (
            <Pressable
              disabled={confirming}
              onPress={() => onConfirmDelivery(order)}
              style={[styles.quickBtn, { backgroundColor: colors.primary }]}>
              <Text style={[styles.quickBtnText, { color: colors.primaryText }]}>
                {confirming ? 'Đang xử lý...' : 'Đã nhận hàng'}
              </Text>
            </Pressable>
          ) : canReorder ? (
            <Pressable
              disabled={reordering}
              onPress={() => onReorder(order)}
              style={[
                styles.quickBtnOutline,
                { borderColor: colors.primary, backgroundColor: colors.primarySoft },
              ]}>
              <Text style={[styles.quickBtnText, { color: colors.primary }]}>
                {reordering ? 'Đang thêm...' : 'Mua lại'}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => onOpenDetail(order)}
              style={[
                styles.quickBtnOutline,
                { borderColor: colors.border, backgroundColor: colors.surfaceElevated },
              ]}>
              <Text style={[styles.quickBtnText, { color: colors.text }]}>Xem chi tiết</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}
