import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { orderApi } from '@/services/api/order.api';
import { paymentApi } from '@/services/api/payment.api';
import { Order, OrderStatus, PaymentTransaction } from '@/types/order.types';
import {
  formatOrderDate,
  ORDER_NEXT_TRANSITIONS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';

const PAGE_LIMIT = 15;

const STATUS_TABS: Array<{ label: string; value?: OrderStatus }> = [
  { label: 'Tất cả' },
  { label: 'Chờ thanh toán', value: 'PENDING_PAYMENT' },
  { label: 'Đã xác nhận', value: 'CONFIRMED' },
  { label: 'Đang đóng gói', value: 'PROCESSING' },
  { label: 'Đang giao', value: 'SHIPPED' },
  { label: 'Đã giao', value: 'DELIVERED' },
  { label: 'Đã hủy', value: 'CANCELLED' },
  { label: 'Hoàn tiền', value: 'REFUNDED' },
];

export default function AdminOrdersScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= Layout.desktopBreakpoint;

  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [shippingCarrier, setShippingCarrier] = useState('GHN');
  const [trackingCode, setTrackingCode] = useState('');

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await orderApi.adminGetAll({
        page,
        limit: PAGE_LIMIT,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      });
      setOrders(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (order: Order) => {
    setSelectedOrder(order);
    setShippingCarrier(order.shippingCarrier || 'GHN');
    setTrackingCode(order.trackingCode || '');
    setPayments([]);
    setLoadingPayments(true);
    try {
      const list = await paymentApi.getByOrderId(order.id);
      setPayments(list);
    } catch {
      setPayments([]);
    } finally {
      setLoadingPayments(false);
    }
  };

  const handleUpdateStatus = async (nextStatus: OrderStatus) => {
    if (!selectedOrder) return;
    setMutating(true);
    setFeedback(null);
    try {
      const updated = await orderApi.updateStatus(
        selectedOrder.id,
        nextStatus,
        nextStatus === 'SHIPPED'
          ? {
              shippingCarrier: shippingCarrier.trim() || undefined,
              trackingCode: trackingCode.trim() || undefined,
            }
          : undefined,
      );
      setSelectedOrder(updated);
      setFeedback({
        tone: 'success',
        text: `Đã chuyển đơn ${updated.orderNumber} sang "${ORDER_STATUS_LABELS[updated.status]}".`,
      });
      const updatedPayments = await paymentApi.getByOrderId(updated.id).catch(() => []);
      setPayments(updatedPayments);
      await loadOrders();
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setMutating(false);
    }
  };

  const handleRefundPayment = async (payment: PaymentTransaction) => {
    if (!selectedOrder) return;
    setMutating(true);
    setFeedback(null);
    try {
      await paymentApi.refund(payment.id, { reason: 'requested_by_customer' });
      const [refreshedPayments, refreshedOrders] = await Promise.all([
        paymentApi.getByOrderId(selectedOrder.id).catch(() => []),
        orderApi.adminGetAll({ page, limit: PAGE_LIMIT, search: selectedOrder.orderNumber }),
      ]);
      setPayments(refreshedPayments);
      const matched = refreshedOrders.items.find((o) => o.id === selectedOrder.id);
      if (matched) setSelectedOrder(matched);
      setFeedback({
        tone: 'success',
        text: `Đã hoàn tiền giao dịch #${payment.id} cho đơn ${selectedOrder.orderNumber}.`,
      });
      await loadOrders();
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setMutating(false);
    }
  };

  return (
    <View style={styles.container}>
      {feedback ? <StatusBanner tone={feedback.tone} message={feedback.text} /> : null}

      <View
        style={[
          styles.toolbar,
          Shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={[styles.searchRow, { flexDirection: isWide ? 'row' : 'column' }]}>
          <View
            style={[
              styles.searchInputWrap,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm theo mã đơn (ORD-...) hoặc userId"
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>

          <View style={styles.toolbarActions}>
            <Text style={[styles.countText, { color: colors.textSecondary }]}>
              Tổng: {total} đơn
            </Text>
            <AppButton title="Làm mới" variant="outline" onPress={() => void loadOrders()} />
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}>
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <Pressable
                key={tab.label}
                onPress={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.tabChipText,
                    { color: active ? colors.primaryText : colors.textSecondary },
                  ]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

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
          <Ionicons name="bag-check-outline" size={40} color={colors.primary} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Chưa có đơn hàng nào</Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            Khi khách đặt hàng từ Storefront, toàn bộ đơn hàng và giao dịch thanh toán sẽ hiển thị ở đây.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {orders.map((order) => (
            <Pressable
              key={order.id}
              onPress={() => void openOrderDetail(order)}
              style={[
                styles.orderCard,
                Shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.orderRowTop}>
                <View style={styles.orderMainInfo}>
                  <Text style={[styles.orderNumber, { color: colors.text }]}>
                    {order.orderNumber}
                  </Text>
                  <Text style={[styles.orderSub, { color: colors.textSecondary }]}>
                    Khách: {order.shippingAddress.recipientName} ({order.shippingAddress.phone}) ·{' '}
                    {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                  </Text>
                </View>

                <View style={[styles.statusPill, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.statusPillText, { color: colors.primary }]}>
                    {ORDER_STATUS_LABELS[order.status]}
                  </Text>
                </View>
              </View>

              <View style={[styles.orderRowBottom, { borderTopColor: colors.border }]}>
                <Text style={[styles.dateText, { color: colors.textMuted }]}>
                  {formatOrderDate(order.createdAt)} · {order.items?.length ?? 0} dòng SP
                </Text>
                <Text style={[styles.amountText, { color: colors.primary }]}>
                  {formatMoney(order.totalAmount, order.currency)}
                </Text>
              </View>
            </Pressable>
          ))}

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
        </View>
      )}

      {/* Order Detail & Management Modal */}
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
                    styles.block,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.blockTitle, { color: colors.text }]}>
                    Thông tin nhận hàng
                  </Text>
                  <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                    User ID: {selectedOrder.userId}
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
                  {selectedOrder.trackingCode || selectedOrder.shippingCarrier ? (
                    <Text style={[styles.blockText, { color: colors.primary }]}>
                      Vận chuyển: {selectedOrder.shippingCarrier || 'Standard Express'} ·{' '}
                      {selectedOrder.trackingCode || 'Chưa có mã'}
                    </Text>
                  ) : null}
                  {selectedOrder.status === 'DELIVERED' ? (
                    <Text
                      style={[
                        styles.blockText,
                        {
                          color: selectedOrder.customerConfirmedAt
                            ? colors.primary
                            : colors.textSecondary,
                        },
                      ]}>
                      {selectedOrder.customerConfirmedAt
                        ? `Khách hàng đã xác nhận nhận hàng (${formatOrderDate(
                            selectedOrder.customerConfirmedAt,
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
                    Sản phẩm ({selectedOrder.items.length})
                  </Text>
                  {selectedOrder.items.map((item) => (
                    <View key={item.id} style={styles.itemRow}>
                      <View style={styles.itemInfo}>
                        <Text style={[styles.itemName, { color: colors.text }]}>
                          {item.productName} ({item.variantName})
                        </Text>
                        <Text style={[styles.itemSku, { color: colors.textMuted }]}>
                          {item.sku} · {formatMoney(item.unitPrice, selectedOrder.currency)} ×{' '}
                          {item.quantity}
                        </Text>
                      </View>
                      <Text style={[styles.itemTotal, { color: colors.text }]}>
                        {formatMoney(item.lineTotal, selectedOrder.currency)}
                      </Text>
                    </View>
                  ))}
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.itemRow}>
                    <Text style={[styles.blockText, { color: colors.textSecondary }]}>
                      Phí vận chuyển
                    </Text>
                    <Text style={[styles.blockText, { color: colors.text }]}>
                      {selectedOrder.shippingFee > 0
                        ? formatMoney(selectedOrder.shippingFee, selectedOrder.currency)
                        : 'Miễn phí'}
                    </Text>
                  </View>
                  <View style={styles.itemRow}>
                    <Text style={[styles.blockTitle, { color: colors.text }]}>Tổng cộng</Text>
                    <Text style={[styles.amountText, { color: colors.primary }]}>
                      {formatMoney(selectedOrder.totalAmount, selectedOrder.currency)}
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
                              onPress={() => void handleRefundPayment(p)}
                            />
                          </View>
                        ) : null}
                      </View>
                    ))
                  )}
                </View>

                {ORDER_NEXT_TRANSITIONS[selectedOrder.status].length > 0 ? (
                  <View style={styles.actionsWrap}>
                    <Text style={[styles.blockTitle, { color: colors.text }]}>
                      Chuyển trạng thái đơn hàng
                    </Text>

                    {ORDER_NEXT_TRANSITIONS[selectedOrder.status].includes('SHIPPED') ? (
                      <View
                        style={[
                          styles.block,
                          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                        ]}>
                        <Text style={[styles.itemSku, { color: colors.textSecondary }]}>
                          Thông tin bàn giao vận chuyển (khi chuyển Đang giao)
                        </Text>
                        <View style={styles.carrierRow}>
                          {['GHN', 'GHTK', 'ViettelPost', 'Standard Express'].map((carrier) => {
                            const active = shippingCarrier === carrier;
                            return (
                              <Pressable
                                key={carrier}
                                onPress={() => setShippingCarrier(carrier)}
                                style={[
                                  styles.carrierChip,
                                  {
                                    backgroundColor: active
                                      ? colors.primary
                                      : colors.surface,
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
                      {ORDER_NEXT_TRANSITIONS[selectedOrder.status].map((nextStatus) => (
                        <AppButton
                          key={nextStatus}
                          title={ORDER_STATUS_LABELS[nextStatus]}
                          variant={nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
                          loading={mutating}
                          onPress={() => void handleUpdateStatus(nextStatus)}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  toolbar: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  searchRow: {
    gap: Spacing.md,
    alignItems: 'stretch',
    justifyContent: 'space-between',
  },
  searchInputWrap: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  countText: { fontSize: 13, fontWeight: '600' },
  tabsContent: { gap: Spacing.xs },
  tabChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  tabChipText: { fontSize: 12, fontWeight: '600' },
  loadingBox: { paddingVertical: Spacing['2xl'] },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyDesc: { fontSize: 13, textAlign: 'center' },
  list: { gap: Spacing.sm },
  orderCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  orderRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  orderMainInfo: { flex: 1, gap: 2 },
  orderNumber: { fontSize: 15, fontWeight: '700' },
  orderSub: { fontSize: 12 },
  statusPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  statusPillText: { fontSize: 12, fontWeight: '700' },
  orderRowBottom: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: { fontSize: 12 },
  amountText: { fontSize: 15, fontWeight: '700' },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    maxWidth: 600,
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
  block: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  blockTitle: { fontSize: 13, fontWeight: '700' },
  blockText: { fontSize: 13, lineHeight: 20 },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingVertical: 4,
  },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 13, fontWeight: '600' },
  itemSku: { fontSize: 12, marginTop: 2 },
  itemTotal: { fontSize: 13, fontWeight: '600' },
  divider: { height: 1, marginVertical: Spacing.xs },
  paymentBox: { gap: 4, paddingTop: 4 },
  refundBtnWrap: { marginTop: Spacing.xs },
  actionsWrap: { gap: Spacing.sm },
  actionBtns: { gap: Spacing.sm },
  carrierRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginBottom: 4 },
  carrierChip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  carrierChipText: { fontSize: 12, fontWeight: '600' },
});
