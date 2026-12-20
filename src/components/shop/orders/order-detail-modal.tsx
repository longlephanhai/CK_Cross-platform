import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Invoice } from '@/types/invoice.types';
import { Order } from '@/types/order.types';
import {
  isStripeSessionExpired,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';
import { orderModalStyles as styles } from './order-detail-modal.styles';
import { OrderTrackingTimeline } from './order-tracking-timeline';

const QUICK_CANCEL_REASONS = [
  'Đổi ý không mua nữa',
  'Muốn thay đổi địa chỉ giao hàng',
  'Đặt nhầm sản phẩm / số lượng',
];

interface OrderDetailModalProps {
  order: Order | null;
  invoice: Invoice | null;
  loadingInvoice: boolean;
  errorMsg: string | null;
  cancelling: boolean;
  confirmingDelivery: boolean;
  reordering: boolean;
  syncingPayment?: boolean;
  onClose: () => void;
  onOpenUrl: (url: string) => void;
  onPayOrder: (order: Order) => void | Promise<void>;
  onOpenProduct: (productId: number) => void;
  onCancelOrder: (reason?: string) => Promise<void>;
  onConfirmDelivery: (order: Order) => Promise<void>;
  onReorder: (order: Order) => Promise<void>;
  onOpenReview: (order: Order) => void;
  onCopyTracking: (code: string) => void;
}

export function OrderDetailModal({
  order,
  invoice,
  loadingInvoice,
  errorMsg,
  cancelling,
  confirmingDelivery,
  reordering,
  syncingPayment = false,
  onClose,
  onOpenUrl,
  onPayOrder,
  onOpenProduct,
  onCancelOrder,
  onConfirmDelivery,
  onReorder,
  onOpenReview,
  onCopyTracking,
}: OrderDetailModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [cancelExpanded, setCancelExpanded] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    setCancelExpanded(false);
    setCancelReason('');
  }, [order?.id]);

  const showFooter = Boolean(
    order &&
      ((order.status === 'PENDING_PAYMENT' &&
        order.paymentMethod === 'STRIPE' &&
        order.checkoutUrl) ||
        ((order.status === 'DELIVERED' || order.status === 'SHIPPED') &&
          !order.customerConfirmedAt) ||
        order.status === 'DELIVERED' ||
        order.status === 'CANCELLED' ||
        order.status === 'REFUNDED'),
  );

  return (
    <Modal
      visible={Boolean(order)}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalCard,
            Shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <View style={styles.modalHeaderTextWrap}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {order?.orderNumber}
              </Text>
              <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                {order ? ORDER_STATUS_LABELS[order.status] : ''}
                {order ? ` · ${PAYMENT_METHOD_LABELS[order.paymentMethod]}` : ''}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          {order ? (
            <>
              <ScrollView
                style={styles.modalBody}
                contentContainerStyle={styles.modalBodyContent}
                showsVerticalScrollIndicator={false}>
                {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

                {order.status === 'DELIVERED' && !order.customerConfirmedAt ? (
                  <StatusBanner
                    tone="info"
                    message="Đơn vị vận chuyển đã báo giao hàng thành công. Vui lòng kiểm tra hàng và bấm xác nhận bên dưới."
                  />
                ) : null}

                {order.status === 'REFUNDED' ? (
                  <StatusBanner
                    tone="info"
                    message={`Đơn hàng đã được hoàn tiền (${formatMoney(
                      order.totalAmount,
                      order.currency,
                    )}) về phương thức thanh toán ban đầu.`}
                  />
                ) : null}

                <OrderTrackingTimeline order={order} onCopyTracking={onCopyTracking} />

                <View
                  style={[
                    styles.detailBlock,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.blockTitle, { color: colors.text }]}>
                    Địa chỉ nhận hàng
                  </Text>
                  <Text style={[styles.blockText, { color: colors.text, fontWeight: '600' }]}>
                    {order.shippingAddress.recipientName} · {order.shippingAddress.phone}
                  </Text>
                  <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                    {order.shippingAddress.streetAddress}, {order.shippingAddress.ward},{' '}
                    {order.shippingAddress.district}, {order.shippingAddress.province}
                  </Text>
                  {order.note ? (
                    <Text style={[styles.blockText, { color: colors.textMuted }]}>
                      Ghi chú: {order.note}
                    </Text>
                  ) : null}
                  {order.cancelReason ? (
                    <Text style={[styles.blockText, { color: colors.error }]}>
                      Lý do hủy: {order.cancelReason}
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.detailBlock,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.blockTitle, { color: colors.text }]}>
                    Sản phẩm ({order.items.length})
                  </Text>
                  {order.items.map((item) => (
                    <Pressable
                      key={item.id}
                      disabled={!item.productId}
                      onPress={() => item.productId && onOpenProduct(item.productId)}
                      style={styles.detailItemRow}>
                      {item.imageUrl ? (
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={[
                            styles.modalThumb,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                          ]}
                          contentFit="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.modalThumbFallback,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                          ]}>
                          <Ionicons name="cube-outline" size={18} color={colors.textMuted} />
                        </View>
                      )}

                      <View style={styles.detailItemInfo}>
                        <Text style={[styles.detailItemName, { color: colors.text }]}>
                          {item.productName} ({item.variantName})
                        </Text>
                        <Text style={[styles.detailItemSku, { color: colors.textMuted }]}>
                          {item.sku} · {formatMoney(item.unitPrice, order.currency)} ×{' '}
                          {item.quantity}
                        </Text>
                      </View>
                      <Text style={[styles.detailItemTotal, { color: colors.text }]}>
                        {formatMoney(item.lineTotal, order.currency)}
                      </Text>
                    </Pressable>
                  ))}

                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.priceRow}>
                    <Text style={[styles.blockText, { color: colors.textSecondary }]}>Tạm tính</Text>
                    <Text style={[styles.blockText, { color: colors.text }]}>
                      {formatMoney(order.subtotal, order.currency)}
                    </Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={[styles.blockText, { color: colors.textSecondary }]}>VAT</Text>
                    <Text style={[styles.blockText, { color: colors.text }]}>
                      {formatMoney(order.vatAmount, order.currency)}
                    </Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                      Phí vận chuyển
                    </Text>
                    <Text
                      style={[
                        styles.blockText,
                        { color: order.shippingFee === 0 ? colors.primary : colors.text },
                      ]}>
                      {order.shippingFee > 0
                        ? formatMoney(order.shippingFee, order.currency)
                        : 'Miễn phí'}
                    </Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={[styles.totalLabelBold, { color: colors.text }]}>Tổng cộng</Text>
                    <Text style={[styles.totalPrice, { color: colors.primary }]}>
                      {formatMoney(order.totalAmount, order.currency)}
                    </Text>
                  </View>
                </View>

                {invoice?.fileUrl ? (
                  <AppButton
                    title={
                      invoice.status?.toLowerCase() === 'refunded'
                        ? 'Xem / Tải hóa đơn PDF (Đã hoàn tiền)'
                        : 'Xem / Tải hóa đơn PDF'
                    }
                    variant="outline"
                    onPress={() => onOpenUrl(invoice.fileUrl || '')}
                  />
                ) : loadingInvoice ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : null}

                {order.status === 'DELIVERED' &&
                order.items.some((item) => Boolean(item.productId)) ? (
                  <AppButton
                    title="Đánh giá sản phẩm"
                    variant="outline"
                    onPress={() => onOpenReview(order)}
                  />
                ) : null}

                {order.status === 'PENDING_PAYMENT' || order.status === 'CONFIRMED' ? (
                  !cancelExpanded ? (
                    <AppButton
                      title={
                        order.status === 'CONFIRMED' && order.paymentMethod === 'STRIPE'
                          ? 'Hủy đơn & Hoàn tiền Stripe'
                          : 'Hủy đơn hàng'
                      }
                      variant="outline"
                      onPress={() => setCancelExpanded(true)}
                    />
                  ) : (
                    <View
                      style={[
                        styles.detailBlock,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.error },
                      ]}>
                      <Text style={[styles.blockTitle, { color: colors.error }]}>
                        Xác nhận hủy đơn hàng
                      </Text>
                      <View style={styles.reasonChips}>
                        {QUICK_CANCEL_REASONS.map((reason) => {
                          const selected = cancelReason === reason;
                          return (
                            <Pressable
                              key={reason}
                              onPress={() => setCancelReason(reason)}
                              style={[
                                styles.reasonChip,
                                {
                                  backgroundColor: selected ? colors.primarySoft : colors.surface,
                                  borderColor: selected ? colors.primary : colors.border,
                                },
                              ]}>
                              <Text
                                style={[
                                  styles.reasonChipText,
                                  { color: selected ? colors.primary : colors.textSecondary },
                                ]}>
                                {reason}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <AppInput
                        label="Lý do khác (tùy chọn)"
                        value={cancelReason}
                        onChangeText={setCancelReason}
                        placeholder="Nhập lý do hủy đơn"
                      />
                      <View style={styles.cancelConfirmRow}>
                        <View style={styles.halfBtn}>
                          <AppButton
                            title="Giữ lại đơn"
                            variant="outline"
                            onPress={() => setCancelExpanded(false)}
                          />
                        </View>
                        <View style={styles.halfBtn}>
                          <AppButton
                            title={
                              order.status === 'CONFIRMED' && order.paymentMethod === 'STRIPE'
                                ? 'Xác nhận hoàn tiền'
                                : 'Xác nhận hủy'
                            }
                            variant="danger"
                            loading={cancelling}
                            onPress={() => void onCancelOrder(cancelReason.trim() || undefined)}
                          />
                        </View>
                      </View>
                    </View>
                  )
                ) : null}
              </ScrollView>

              {showFooter ? (
                <View
                  style={[
                    styles.modalFooter,
                    {
                      backgroundColor: colors.surface,
                      borderTopColor: colors.border,
                      paddingBottom: Math.max(Spacing.md, insets.bottom),
                    },
                  ]}>
                  {order.status === 'PENDING_PAYMENT' &&
                  order.paymentMethod === 'STRIPE' &&
                  order.checkoutUrl ? (
                    <AppButton
                      title={
                        isStripeSessionExpired(order.expiresAt)
                          ? 'Kiểm tra trạng thái thanh toán'
                          : 'Thanh toán ngay qua Stripe'
                      }
                      loading={syncingPayment}
                      onPress={() => void onPayOrder(order)}
                    />
                  ) : (order.status === 'DELIVERED' || order.status === 'SHIPPED') &&
                    !order.customerConfirmedAt ? (
                    <AppButton
                      title="Xác nhận đã nhận được hàng"
                      loading={confirmingDelivery}
                      onPress={() => void onConfirmDelivery(order)}
                    />
                  ) : (
                    <AppButton
                      title="Mua lại đơn hàng này"
                      loading={reordering}
                      onPress={() => void onReorder(order)}
                    />
                  )}
                </View>
              ) : null}
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
