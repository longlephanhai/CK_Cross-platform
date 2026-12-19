import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { openExternalCheckoutUrl } from '@/components/shop/checkout-modal';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { invoiceApi } from '@/services/api/invoice.api';
import { orderApi } from '@/services/api/order.api';
import { Invoice } from '@/types/invoice.types';
import { Order, OrderStatus } from '@/types/order.types';
import {
  formatOrderDate,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';

const STATUS_FILTERS: Array<{ label: string; value?: OrderStatus }> = [
  { label: 'Tất cả' },
  { label: 'Chờ thanh toán', value: 'PENDING_PAYMENT' },
  { label: 'Đã xác nhận', value: 'CONFIRMED' },
  { label: 'Đang đóng gói', value: 'PROCESSING' },
  { label: 'Đang giao', value: 'SHIPPED' },
  { label: 'Đã giao', value: 'DELIVERED' },
  { label: 'Đã hủy', value: 'CANCELLED' },
  { label: 'Hoàn tiền', value: 'REFUNDED' },
];

export default function ShopOrdersScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderInvoice, setOrderInvoice] = useState<Invoice | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);

  const loadOrderInvoice = useCallback(async (order: Order | null) => {
    if (!order) {
      setOrderInvoice(null);
      return;
    }
    if (
      order.status !== 'CONFIRMED' &&
      order.status !== 'PROCESSING' &&
      order.status !== 'SHIPPED' &&
      order.status !== 'DELIVERED'
    ) {
      setOrderInvoice(null);
      return;
    }
    setLoadingInvoice(true);
    try {
      const inv = await invoiceApi.getByOrderId(order.id);
      setOrderInvoice(inv);
    } finally {
      setLoadingInvoice(false);
    }
  }, []);

  useEffect(() => {
    void loadOrderInvoice(selectedOrder);
  }, [selectedOrder, loadOrderInvoice]);

  const loadOrders = useCallback(async () => {
    if (!isAuthenticated) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await orderApi.getMyOrders({
        page,
        limit: 15,
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      setOrders(res.items);
      setTotalPages(res.totalPages);
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useFocusEffect(
    useCallback(() => {
      void loadOrders();
    }, [loadOrders]),
  );

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void loadOrders();
      }
    });
    return () => sub.remove();
  }, [loadOrders]);

  const handleCancelOrder = async () => {
    if (!selectedOrder) return;
    const wasConfirmedStripe =
      selectedOrder.status === 'CONFIRMED' && selectedOrder.paymentMethod === 'STRIPE';
    setCancelling(true);
    setErrorMsg(null);
    try {
      const updated = await orderApi.cancelOrder(
        selectedOrder.id,
        cancelReason.trim() || undefined,
      );
      setSelectedOrder(updated);
      setCancelReason('');
      setFeedback(
        updated.status === 'REFUNDED' || wasConfirmedStripe
          ? `Đã hủy đơn hàng ${updated.orderNumber} và gửi yêu cầu hoàn tiền qua Stripe.`
          : `Đã hủy đơn hàng ${updated.orderNumber}.`,
      );
      await loadOrders();
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmDelivery = async () => {
    if (!selectedOrder) return;
    setConfirmingDelivery(true);
    setErrorMsg(null);
    try {
      const updated = await orderApi.confirmDelivery(selectedOrder.id);
      setSelectedOrder(updated);
      showToast(`Đã xác nhận nhận hàng cho đơn ${updated.orderNumber}.`, 'success');
      await loadOrders();
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setConfirmingDelivery(false);
    }
  };

  const getStatusBadgeStyle = (status: OrderStatus) => {
    switch (status) {
      case 'CONFIRMED':
      case 'DELIVERED':
        return { bg: colors.primarySoft, text: colors.primary };
      case 'CANCELLED':
      case 'REFUNDED':
        return { bg: colors.surfaceElevated, text: colors.error };
      default:
        return { bg: colors.surfaceElevated, text: colors.textSecondary };
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
        Platform.OS === 'web' && ({ overflowX: 'hidden' } as unknown as object),
      ]}
      edges={['top']}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <View style={styles.headerLeft}>
          <TactilePressable
            onPress={() => router.back()}
            minTapTarget
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Quay lại">
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TactilePressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Đơn hàng của tôi</Text>
        </View>

        {isAuthenticated ? (
          <TactilePressable
            onPress={() => void loadOrders()}
            disabled={loading}
            minTapTarget
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Làm mới đơn hàng">
            <Ionicons name="refresh-outline" size={20} color={colors.textSecondary} />
          </TactilePressable>
        ) : null}
      </View>

      {!isAuthenticated ? (
        <View style={styles.centerBox}>
          <Ionicons name="lock-closed-outline" size={40} color={colors.primary} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Đăng nhập để xem đơn hàng
          </Text>
          <View style={styles.loginBtnWrap}>
            <AppButton title="Đăng nhập" onPress={() => router.push('/(auth)/login')} />
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.filterBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
            contentContainerStyle={styles.filterContent}>
            {STATUS_FILTERS.map((f) => {
              const active = statusFilter === f.value;
              return (
                <Pressable
                  key={f.label}
                  onPress={() => {
                    setStatusFilter(f.value);
                    setPage(1);
                  }}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? colors.primaryText : colors.textSecondary },
                    ]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Spacing['2xl'] + insets.bottom + 24 },
            ]}
            showsVerticalScrollIndicator={false}>
            {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}
            {feedback ? <StatusBanner tone="success" message={feedback} /> : null}

            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={colors.primary} />
              </View>
            ) : orders.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  Shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Ionicons name="receipt-outline" size={38} color={colors.primary} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  Chưa có đơn hàng nào
                </Text>
                <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                  Các đơn hàng bạn đã đặt sẽ hiển thị tại đây để theo dõi trạng thái thanh toán và giao hàng.
                </Text>
                <AppButton title="Tiếp tục mua sắm" onPress={() => router.push('/(shop)')} />
              </View>
            ) : (
              orders.map((order) => {
                const badge = getStatusBadgeStyle(order.status);
                return (
                  <Pressable
                    key={order.id}
                    onPress={() => {
                      setSelectedOrder(order);
                      setCancelReason('');
                    }}
                    style={[
                      styles.orderCard,
                      Shadows.sm,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <View style={styles.orderTopRow}>
                      <Text style={[styles.orderNum, { color: colors.text }]}>
                        {order.orderNumber}
                      </Text>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                          {ORDER_STATUS_LABELS[order.status]}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>
                      {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {formatOrderDate(order.createdAt)}
                    </Text>

                    <View style={styles.itemsPreview}>
                      {(order.items ?? []).slice(0, 2).map((item) => (
                        <Text
                          key={item.id}
                          style={[styles.itemLine, { color: colors.text }]}
                          numberOfLines={1}>
                          • {item.productName} ({item.variantName}) × {item.quantity}
                        </Text>
                      ))}
                      {(order.items?.length ?? 0) > 2 ? (
                        <Text style={[styles.itemMore, { color: colors.textMuted }]}>
                          +{(order.items?.length ?? 0) - 2} sản phẩm khác
                        </Text>
                      ) : null}
                    </View>

                    <View style={[styles.orderFooter, { borderTopColor: colors.border }]}>
                      <Text style={[styles.totalLabel, { color: colors.textSecondary }]}>
                        Tổng thanh toán
                      </Text>
                      <Text style={[styles.totalPrice, { color: colors.primary }]}>
                        {formatMoney(order.totalAmount, order.currency)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })
            )}

            {totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <AppButton
                  title="Trang trước"
                  variant="outline"
                  disabled={page <= 1 || loading}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                />
                <Text style={[styles.pageText, { color: colors.textSecondary }]}>
                  {page} / {totalPages}
                </Text>
                <AppButton
                  title="Trang sau"
                  variant="outline"
                  disabled={page >= totalPages || loading}
                  onPress={() => setPage((p) => p + 1)}
                />
              </View>
            ) : null}
          </ScrollView>
        </>
      )}

      {/* Order Detail Modal */}
      <Modal
        visible={Boolean(selectedOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedOrder(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {selectedOrder?.orderNumber}
                </Text>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                  {selectedOrder ? ORDER_STATUS_LABELS[selectedOrder.status] : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => setSelectedOrder(null)}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            {selectedOrder ? (
              <ScrollView
                style={styles.modalBody}
                contentContainerStyle={styles.modalBodyContent}
                showsVerticalScrollIndicator={false}>
                <View
                  style={[
                    styles.detailBlock,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.blockTitle, { color: colors.text }]}>
                    Địa chỉ nhận hàng
                  </Text>
                  <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                    {selectedOrder.shippingAddress.recipientName} ·{' '}
                    {selectedOrder.shippingAddress.phone}
                  </Text>
                  <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                    {selectedOrder.shippingAddress.streetAddress},{' '}
                    {selectedOrder.shippingAddress.ward},{' '}
                    {selectedOrder.shippingAddress.district},{' '}
                    {selectedOrder.shippingAddress.province}
                  </Text>
                  {selectedOrder.note ? (
                    <Text style={[styles.blockText, { color: colors.textMuted }]}>
                      Ghi chú: {selectedOrder.note}
                    </Text>
                  ) : null}
                  {selectedOrder.cancelReason ? (
                    <Text style={[styles.blockText, { color: colors.error }]}>
                      Lý do hủy: {selectedOrder.cancelReason}
                    </Text>
                  ) : null}
                </View>

                <OrderTrackingTimeline
                  order={selectedOrder}
                  onCopyTracking={(code) => {
                    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                      void navigator.clipboard.writeText(code).catch(() => undefined);
                    }
                    showToast(`Mã vận đơn: ${code}`, 'info');
                  }}
                />

                <View
                  style={[
                    styles.detailBlock,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.blockTitle, { color: colors.text }]}>Sản phẩm</Text>
                  {selectedOrder.items.map((item) => (
                    <View key={item.id} style={styles.detailItemRow}>
                      <View style={styles.detailItemInfo}>
                        <Text style={[styles.detailItemName, { color: colors.text }]}>
                          {item.productName} ({item.variantName})
                        </Text>
                        <Text style={[styles.detailItemSku, { color: colors.textMuted }]}>
                          {item.sku} · {formatMoney(item.unitPrice, selectedOrder.currency)} ×{' '}
                          {item.quantity}
                        </Text>
                      </View>
                      <Text style={[styles.detailItemTotal, { color: colors.text }]}>
                        {formatMoney(item.lineTotal, selectedOrder.currency)}
                      </Text>
                    </View>
                  ))}

                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.priceRow}>
                    <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                      Tạm tính
                    </Text>
                    <Text style={[styles.blockText, { color: colors.text }]}>
                      {formatMoney(selectedOrder.subtotal, selectedOrder.currency)}
                    </Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={[styles.blockText, { color: colors.textSecondary }]}>VAT</Text>
                    <Text style={[styles.blockText, { color: colors.text }]}>
                      {formatMoney(selectedOrder.vatAmount, selectedOrder.currency)}
                    </Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                      Phí vận chuyển
                    </Text>
                    <Text
                      style={[
                        styles.blockText,
                        { color: selectedOrder.shippingFee === 0 ? colors.primary : colors.text },
                      ]}>
                      {selectedOrder.shippingFee > 0
                        ? formatMoney(selectedOrder.shippingFee, selectedOrder.currency)
                        : 'Miễn phí'}
                    </Text>
                  </View>
                  <View style={styles.priceRow}>
                    <Text style={[styles.totalLabelBold, { color: colors.text }]}>
                      Tổng cộng
                    </Text>
                    <Text style={[styles.totalPrice, { color: colors.primary }]}>
                      {formatMoney(selectedOrder.totalAmount, selectedOrder.currency)}
                    </Text>
                  </View>
                </View>

                {selectedOrder.status === 'PENDING_PAYMENT' &&
                selectedOrder.paymentMethod === 'STRIPE' &&
                selectedOrder.checkoutUrl ? (
                  <AppButton
                    title="Thanh toán ngay qua Stripe"
                    onPress={() => void openExternalCheckoutUrl(selectedOrder.checkoutUrl || '')}
                  />
                ) : null}

                {(selectedOrder.status === 'DELIVERED' || selectedOrder.status === 'SHIPPED') &&
                !selectedOrder.customerConfirmedAt ? (
                  <View style={styles.cancelBox}>
                    {selectedOrder.status === 'DELIVERED' ? (
                      <StatusBanner
                        tone="info"
                        message="Đơn vị vận chuyển đã báo giao hàng thành công. Vui lòng xác nhận khi bạn đã nhận đủ hàng."
                      />
                    ) : null}
                    <AppButton
                      title="Xác nhận đã nhận được hàng"
                      loading={confirmingDelivery}
                      onPress={() => void handleConfirmDelivery()}
                    />
                  </View>
                ) : null}

                {selectedOrder.status === 'REFUNDED' ? (
                  <StatusBanner
                    tone="info"
                    message={`Đơn hàng đã được hoàn tiền (${formatMoney(
                      selectedOrder.totalAmount,
                      selectedOrder.currency,
                    )}) về phương thức thanh toán ban đầu.`}
                  />
                ) : null}

                {orderInvoice?.fileUrl ? (
                  <AppButton
                    title={
                      orderInvoice.status?.toLowerCase() === 'refunded'
                        ? 'Xem / Tải hóa đơn PDF (Đã hoàn tiền)'
                        : 'Xem / Tải hóa đơn PDF'
                    }
                    variant="outline"
                    onPress={() => void openExternalCheckoutUrl(orderInvoice.fileUrl || '')}
                  />
                ) : loadingInvoice ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : null}

                {selectedOrder.status === 'PENDING_PAYMENT' ||
                selectedOrder.status === 'CONFIRMED' ? (
                  <View style={styles.cancelBox}>
                    <AppInput
                      label="Lý do hủy đơn (tùy chọn)"
                      value={cancelReason}
                      onChangeText={setCancelReason}
                      placeholder="Đổi ý / đổi địa chỉ..."
                    />
                    <AppButton
                      title={
                        selectedOrder.status === 'CONFIRMED' &&
                        selectedOrder.paymentMethod === 'STRIPE'
                          ? 'Hủy đơn & Hoàn tiền Stripe'
                          : 'Hủy đơn hàng'
                      }
                      variant="danger"
                      loading={cancelling}
                      onPress={() => void handleCancelOrder()}
                    />
                  </View>
                ) : null}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, width: '100%' },
  header: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { ...Typography.h2 },
  filterBar: {
    flexGrow: 0,
    borderBottomWidth: 1,
  },
  filterContent: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  scroll: { flex: 1 },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  loadingBox: { paddingVertical: Spacing['2xl'] },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  loginBtnWrap: { width: 180 },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyDesc: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  orderCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  orderNum: { fontSize: 15, fontWeight: '700' },
  statusBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  statusBadgeText: { fontSize: 12, fontWeight: '700' },
  orderMeta: { fontSize: 12 },
  itemsPreview: { gap: 3 },
  itemLine: { fontSize: 13 },
  itemMore: { fontSize: 12 },
  orderFooter: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: { fontSize: 13 },
  totalLabelBold: { fontSize: 15, fontWeight: '700' },
  totalPrice: { fontSize: 15, fontWeight: '700' },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  pageText: { fontSize: 13, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '90%',
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalSub: { fontSize: 13, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { flexGrow: 0 },
  modalBodyContent: { padding: Spacing.lg, gap: Spacing.md },
  detailBlock: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  blockTitle: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  blockText: { fontSize: 13, lineHeight: 20 },
  detailItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingVertical: 4,
  },
  detailItemInfo: { flex: 1 },
  detailItemName: { fontSize: 13, fontWeight: '600' },
  detailItemSku: { fontSize: 12, marginTop: 2 },
  detailItemTotal: { fontSize: 13, fontWeight: '600' },
  divider: { height: 1, marginVertical: Spacing.xs },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cancelBox: { gap: Spacing.sm },
  timelineList: { gap: Spacing.sm, marginTop: 4 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  timelineDotCol: { alignItems: 'center', width: 16, paddingTop: 4 },
  timelineDot: { width: 10, height: 10, borderRadius: 5 },
  timelineLine: { width: 2, height: 22, marginTop: 2 },
  timelineTextCol: { flex: 1 },
  timelineLabel: { fontSize: 13 },
  timelineTime: { fontSize: 11, marginTop: 1 },
  trackingCard: {
    marginTop: Spacing.xs,
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  trackingInfo: { flex: 1, gap: 2 },
  trackingCodeText: { fontSize: 13, fontWeight: '700' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  copyBtnText: { fontSize: 11, fontWeight: '700' },
});

function OrderTrackingTimeline({
  order,
  onCopyTracking,
}: {
  order: Order;
  onCopyTracking: (code: string) => void;
}) {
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
          {order.trackingCode ? (
            <Pressable
              onPress={() => onCopyTracking(order.trackingCode || '')}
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
