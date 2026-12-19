import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { OrderTrackingTimeline } from '@/components/shop/orders/order-tracking-timeline';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Order, OrderStatus, PaymentTransaction } from '@/types/order.types';
import {
  formatOrderDate,
  ORDER_NEXT_TRANSITIONS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';
import { adminOrderModalStyles as styles } from './admin-order-detail-modal.styles';

const CARRIERS = ['GHN', 'GHTK', 'ViettelPost', 'Standard Express'] as const;

interface AdminOrderDetailModalProps {
  order: Order | null;
  payments: PaymentTransaction[];
  loadingPayments: boolean;
  mutating: boolean;
  onClose: () => void;
  onUpdateStatus: (
    nextStatus: OrderStatus,
    shippingInfo?: { shippingCarrier?: string; trackingCode?: string },
  ) => Promise<void>;
  onRefundPayment: (payment: PaymentTransaction) => Promise<void>;
}

export function AdminOrderDetailModal({
  order,
  payments,
  loadingPayments,
  mutating,
  onClose,
  onUpdateStatus,
  onRefundPayment,
}: AdminOrderDetailModalProps) {
  const { colors } = useTheme();
  const [shippingCarrier, setShippingCarrier] = useState('GHN');
  const [trackingCode, setTrackingCode] = useState('');

  useEffect(() => {
    setShippingCarrier(order?.shippingCarrier || 'GHN');
    setTrackingCode(order?.trackingCode || '');
  }, [order?.id, order?.shippingCarrier, order?.trackingCode]);

  return (
    <Modal visible={Boolean(order)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalCard,
            Shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{order?.orderNumber}</Text>
              <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                {order ? ORDER_STATUS_LABELS[order.status] : ''}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          {order ? (
            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={styles.modalBodyContent}
              showsVerticalScrollIndicator={false}>
              <OrderTrackingTimeline order={order} />

              <View
                style={[
                  styles.block,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <Text style={[styles.blockTitle, { color: colors.text }]}>Thông tin nhận hàng</Text>
                <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                  User ID: {order.userId}
                </Text>
                <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                  {order.shippingAddress.recipientName} · {order.shippingAddress.phone}
                </Text>
                <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                  {order.shippingAddress.streetAddress}, {order.shippingAddress.ward},{' '}
                  {order.shippingAddress.district}, {order.shippingAddress.province}
                </Text>
                {order.status === 'DELIVERED' ? (
                  <Text
                    style={[
                      styles.blockText,
                      {
                        color: order.customerConfirmedAt ? colors.primary : colors.textSecondary,
                      },
                    ]}>
                    {order.customerConfirmedAt
                      ? `Khách hàng đã xác nhận nhận hàng (${formatOrderDate(
                          order.customerConfirmedAt,
                        )})`
                      : 'Đang chờ khách hàng xác nhận đã nhận hàng'}
                  </Text>
                ) : null}
              </View>

              <View
                style={[
                  styles.block,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <Text style={[styles.blockTitle, { color: colors.text }]}>
                  Sản phẩm ({order.items.length})
                </Text>
                {order.items.map((item) => (
                  <View key={item.id} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={[styles.itemName, { color: colors.text }]}>
                        {item.productName} ({item.variantName})
                      </Text>
                      <Text style={[styles.itemSku, { color: colors.textMuted }]}>
                        {item.sku} · {formatMoney(item.unitPrice, order.currency)} × {item.quantity}
                      </Text>
                    </View>
                    <Text style={[styles.itemTotal, { color: colors.text }]}>
                      {formatMoney(item.lineTotal, order.currency)}
                    </Text>
                  </View>
                ))}
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <View style={styles.itemRow}>
                  <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                    Phí vận chuyển
                  </Text>
                  <Text style={[styles.blockText, { color: colors.text }]}>
                    {order.shippingFee > 0
                      ? formatMoney(order.shippingFee, order.currency)
                      : 'Miễn phí'}
                  </Text>
                </View>
                <View style={styles.itemRow}>
                  <Text style={[styles.blockTitle, { color: colors.text }]}>Tổng cộng</Text>
                  <Text style={[styles.amountText, { color: colors.primary }]}>
                    {formatMoney(order.totalAmount, order.currency)}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.block,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <Text style={[styles.blockTitle, { color: colors.text }]}>
                  Giao dịch thanh toán
                </Text>
                {loadingPayments ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : payments.length === 0 ? (
                  <Text style={[styles.blockText, { color: colors.textMuted }]}>
                    Chưa ghi nhận giao dịch trong Payment Service.
                  </Text>
                ) : (
                  payments.map((p) => (
                    <View key={p.id} style={styles.paymentBox}>
                      <Text style={[styles.blockText, { color: colors.text }]}>
                        #{p.id} · {p.provider} · {PAYMENT_STATUS_LABELS[p.status]}
                      </Text>
                      <Text style={[styles.itemSku, { color: colors.textSecondary }]}>
                        Số tiền: {formatMoney(p.amount, p.currency)} · Đã hoàn:{' '}
                        {formatMoney(p.refundedAmount, p.currency)}
                      </Text>
                      {p.providerSessionId ? (
                        <Text style={[styles.itemSku, { color: colors.textMuted }]}>
                          Session: {p.providerSessionId}
                        </Text>
                      ) : null}
                      {p.status === 'SUCCEEDED' ? (
                        <View style={styles.refundBtnWrap}>
                          <AppButton
                            title="Hoàn tiền giao dịch này"
                            variant="danger"
                            loading={mutating}
                            onPress={() => void onRefundPayment(p)}
                          />
                        </View>
                      ) : null}
                    </View>
                  ))
                )}
              </View>

              {ORDER_NEXT_TRANSITIONS[order.status].length > 0 ? (
                <View style={styles.actionsWrap}>
                  <Text style={[styles.blockTitle, { color: colors.text }]}>
                    Chuyển trạng thái đơn hàng
                  </Text>

                  {ORDER_NEXT_TRANSITIONS[order.status].includes('SHIPPED') ? (
                    <View
                      style={[
                        styles.block,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                      ]}>
                      <Text style={[styles.itemSku, { color: colors.textSecondary }]}>
                        Thông tin bàn giao vận chuyển (khi chuyển Đang giao)
                      </Text>
                      <View style={styles.carrierRow}>
                        {CARRIERS.map((carrier) => {
                          const active = shippingCarrier === carrier;
                          return (
                            <Pressable
                              key={carrier}
                              onPress={() => setShippingCarrier(carrier)}
                              style={[
                                styles.carrierChip,
                                {
                                  backgroundColor: active ? colors.primary : colors.surface,
                                  borderColor: active ? colors.primary : colors.border,
                                },
                              ]}>
                              <Text
                                style={[
                                  styles.carrierChipText,
                                  { color: active ? colors.primaryText : colors.textSecondary },
                                ]}>
                                {carrier}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <AppInput
                        label="Mã vận đơn"
                        value={trackingCode}
                        onChangeText={setTrackingCode}
                        placeholder="Nhập mã vận đơn (tùy chọn)"
                        autoCapitalize="characters"
                      />
                    </View>
                  ) : null}

                  <View style={styles.actionBtns}>
                    {ORDER_NEXT_TRANSITIONS[order.status].map((nextStatus) => (
                      <AppButton
                        key={nextStatus}
                        title={ORDER_STATUS_LABELS[nextStatus]}
                        variant={nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
                        loading={mutating}
                        onPress={() =>
                          void onUpdateStatus(
                            nextStatus,
                            nextStatus === 'SHIPPED'
                              ? {
                                  shippingCarrier: shippingCarrier.trim() || undefined,
                                  trackingCode: trackingCode.trim() || undefined,
                                }
                              : undefined,
                          )
                        }
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
