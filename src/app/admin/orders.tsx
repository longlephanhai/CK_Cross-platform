import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { AdminOrderDetailModal } from '@/components/admin/orders/admin-order-detail-modal';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Shadows } from '@/constants/theme';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { orderApi } from '@/services/api/order.api';
import { paymentApi } from '@/services/api/payment.api';
import { adminOrdersStyles as styles } from '@/styles/admin-orders.styles';
import { Order, OrderStatus, PaymentTransaction } from '@/types/order.types';
import {
  formatOrderDate,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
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
  const { setScreenState, registerUiActionHandler } = useAdminAgent();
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

  const ordersRef = useRef<Order[]>([]);
  const selectedOrderRef = useRef<Order | null>(null);
  ordersRef.current = orders;
  selectedOrderRef.current = selectedOrder;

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

  const openOrderDetail = useCallback(async (order: Order) => {
    setSelectedOrder(order);
    setPayments([]);
    setLoadingPayments(true);
    try {
      setPayments(await paymentApi.getByOrderId(order.id));
    } catch {
      setPayments([]);
    } finally {
      setLoadingPayments(false);
    }
  }, []);

  useEffect(() => {
    setScreenState('/admin/orders', {
      activeFilters: {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      },
      selectedEntity: selectedOrder
        ? { type: 'order', id: selectedOrder.id, label: selectedOrder.orderNumber }
        : undefined,
    });
  }, [debouncedSearch, selectedOrder, setScreenState, statusFilter]);

  useEffect(() => {
    return registerUiActionHandler('/admin/orders', async (action) => {
      if (action.type === 'SET_FILTERS' && action.filters) {
        const clear = Boolean(action.filters.clear);
        const nextStatus = clear ? undefined : (action.filters.status as OrderStatus | undefined);
        const nextSearch = clear ? '' : String(action.filters.search ?? '');
        setStatusFilter(nextStatus);
        setSearch(nextSearch);
        setDebouncedSearch(nextSearch.trim());
        setPage(1);
        return;
      }

      if (action.type === 'OPEN_MODAL' && action.modal === 'order_detail' && action.payload) {
        const orderId = Number(action.payload.orderId);
        const orderNumber =
          typeof action.payload.orderNumber === 'string' ? action.payload.orderNumber : '';
        let target = ordersRef.current.find((item) => item.id === orderId);
        if (!target) {
          const res = await orderApi.adminGetAll({
            page: 1,
            limit: PAGE_LIMIT,
            search: orderNumber || String(orderId),
          });
          target = res.items.find((item) => item.id === orderId) ?? res.items[0];
        }
        if (target) {
          await openOrderDetail(target);
        }
        return;
      }

      if (action.type === 'REFRESH_VIEW') {
        await loadOrders();
        const currentSelected = selectedOrderRef.current;
        if (currentSelected) {
          const res = await orderApi
            .adminGetAll({ page: 1, limit: PAGE_LIMIT, search: currentSelected.orderNumber })
            .catch(() => null);
          const refreshed = res?.items.find((item) => item.id === currentSelected.id);
          if (refreshed) {
            setSelectedOrder(refreshed);
            setPayments(await paymentApi.getByOrderId(refreshed.id).catch(() => []));
          }
        }
      }
    });
  }, [loadOrders, openOrderDetail, registerUiActionHandler]);

  const handleUpdateStatus = async (
    nextStatus: OrderStatus,
    shippingInfo?: { shippingCarrier?: string; trackingCode?: string },
  ) => {
    if (!selectedOrder) return;
    setMutating(true);
    setFeedback(null);
    try {
      const updated = await orderApi.updateStatus(selectedOrder.id, nextStatus, shippingInfo);
      setSelectedOrder(updated);
      setFeedback({
        tone: 'success',
        text: `Đã chuyển đơn ${updated.orderNumber} sang "${ORDER_STATUS_LABELS[updated.status]}".`,
      });
      setPayments(await paymentApi.getByOrderId(updated.id).catch(() => []));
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

      <AdminOrderDetailModal
        order={selectedOrder}
        payments={payments}
        loadingPayments={loadingPayments}
        mutating={mutating}
        onClose={() => setSelectedOrder(null)}
        onUpdateStatus={handleUpdateStatus}
        onRefundPayment={handleRefundPayment}
      />
    </View>
  );
}
