import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { useShop } from '@/contexts/shop-context';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { cartApi } from '@/services/api/cart.api';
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

const QUICK_CANCEL_REASONS = [
  'Đổi ý không mua nữa',
  'Muốn thay đổi địa chỉ giao hàng',
  'Đặt nhầm sản phẩm / số lượng',
];

function formatExpiryRemaining(expiresAt?: string | null): string | null {
  if (!expiresAt) return null;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(diffMs)) return null;
  if (diffMs <= 0) return 'Phiên thanh toán sắp hết hạn';
  const mins = Math.ceil(diffMs / 60_000);
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return `Còn ${hrs} giờ ${mins % 60} phút để thanh toán`;
  }
  return `Còn ${mins} phút để thanh toán`;
}

export default function ShopOrdersScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const { refreshCart } = useShop();
  const { showToast } = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | undefined>(undefined);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [orderInvoice, setOrderInvoice] = useState<Invoice | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  const [cancelExpanded, setCancelExpanded] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [confirmingOrderId, setConfirmingOrderId] = useState<number | null>(null);
  const [reorderingOrderId, setReorderingOrderId] = useState<number | null>(null);

  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchText, debouncedSearch]);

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

  const loadOrders = useCallback(
    async (isPullRefresh = false) => {
      if (!isAuthenticated) {
        setOrders([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        const res = await orderApi.getMyOrders({
          page,
          limit: 15,
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
        });
        setOrders(res.items);
        setTotalPages(res.totalPages);
      } catch (error) {
        setErrorMsg(extractApiErrorMessage(error));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, page, statusFilter, debouncedSearch],
  );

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

  const openOrderModal = (order: Order) => {
    setSelectedOrder(order);
    setModalError(null);
    setCancelExpanded(false);
    setCancelReason('');
  };

  const handleCancelOrder = async () => {
    if (!selectedOrder) return;
    const wasConfirmedStripe =
      selectedOrder.status === 'CONFIRMED' && selectedOrder.paymentMethod === 'STRIPE';
    setCancelling(true);
    setModalError(null);
    try {
      const updated = await orderApi.cancelOrder(
        selectedOrder.id,
        cancelReason.trim() || undefined,
      );
      setSelectedOrder(updated);
      setCancelExpanded(false);
      setCancelReason('');
      showToast(
        updated.status === 'REFUNDED' || wasConfirmedStripe
          ? `Đã hủy đơn ${updated.orderNumber} và gửi yêu cầu hoàn tiền qua Stripe.`
          : `Đã hủy đơn hàng ${updated.orderNumber}.`,
        'success',
      );
      await loadOrders();
    } catch (error) {
      setModalError(extractApiErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmDelivery = async (order: Order) => {
    setConfirmingOrderId(order.id);
    setModalError(null);
    setErrorMsg(null);
    try {
      const updated = await orderApi.confirmDelivery(order.id);
      if (selectedOrder?.id === order.id) {
        setSelectedOrder(updated);
      }
      showToast(`Đã xác nhận nhận hàng cho đơn ${updated.orderNumber}.`, 'success');
      await loadOrders();
    } catch (error) {
      const msg = extractApiErrorMessage(error);
      if (selectedOrder?.id === order.id) {
        setModalError(msg);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setConfirmingOrderId(null);
    }
  };

  const handleReorder = async (order: Order) => {
    if (!order.items?.length) return;
    setReorderingOrderId(order.id);
    setModalError(null);
    setErrorMsg(null);
    try {
      let addedCount = 0;
      for (const item of order.items) {
        try {
          await cartApi.addItem(item.sku, item.quantity);
          addedCount += 1;
        } catch {
          // Skip unavailable SKUs and continue adding remaining items
        }
      }
      await refreshCart();
      if (addedCount === 0) {
        const msg = 'Các sản phẩm trong đơn này hiện tạm hết hàng.';
        if (selectedOrder?.id === order.id) setModalError(msg);
        else showToast(msg, 'error');
        return;
      }
      setSelectedOrder(null);
      showToast(`Đã thêm ${addedCount} sản phẩm vào giỏ hàng.`, 'success');
      router.push('/(shop)/cart' as Href);
    } finally {
      setReorderingOrderId(null);
    }
  };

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
          <View
            style={[
              styles.searchBarWrap,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}>
            <View
              style={[
                styles.searchInputBox,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}>
              <Ionicons name="search-outline" size={17} color={colors.textMuted} />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Tìm kiếm theo mã đơn hàng"
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
                autoCapitalize="characters"
                autoCorrect={false}
              />
              {searchText ? (
                <Pressable onPress={() => setSearchText('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={17} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[
              styles.filterBar,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}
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
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void loadOrders(true)}
                tintColor={colors.primary}
              />
            }>
            {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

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
                  {debouncedSearch || statusFilter
                    ? 'Không tìm thấy đơn hàng phù hợp'
                    : 'Chưa có đơn hàng nào'}
                </Text>
                <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                  {debouncedSearch || statusFilter
                    ? 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem các đơn khác.'
                    : 'Các đơn hàng bạn đã đặt sẽ hiển thị tại đây để theo dõi thanh toán và giao hàng.'}
                </Text>
                {debouncedSearch || statusFilter ? (
                  <AppButton
                    title="Xem tất cả đơn hàng"
                    variant="outline"
                    onPress={() => {
                      setSearchText('');
                      setDebouncedSearch('');
                      setStatusFilter(undefined);
                      setPage(1);
                    }}
                  />
                ) : (
                  <AppButton title="Tiếp tục mua sắm" onPress={() => router.push('/(shop)')} />
                )}
              </View>
            ) : (
              orders.map((order) => {
                const badge = getStatusBadgeStyle(order.status);
                const firstItem = order.items?.[0];
                const totalQty = (order.items ?? []).reduce((sum, i) => sum + i.quantity, 0);
                const extraItemCount = Math.max(0, (order.items?.length ?? 0) - 1);
                const expiryText =
                  order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'STRIPE'
                    ? formatExpiryRemaining(order.expiresAt)
                    : null;
                const needsDeliveryConfirm =
                  (order.status === 'DELIVERED' || order.status === 'SHIPPED') &&
                  !order.customerConfirmedAt;
                const canReorder =
                  order.status === 'DELIVERED' ||
                  order.status === 'CANCELLED' ||
                  order.status === 'REFUNDED';

                return (
                  <View
                    key={order.id}
                    style={[
                      styles.orderCard,
                      Shadows.sm,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}>
                    <Pressable onPress={() => openOrderModal(order)} style={styles.cardBody}>
                      <View style={styles.orderTopRow}>
                        <View style={styles.orderTitleGroup}>
                          <Text style={[styles.orderNum, { color: colors.text }]}>
                            {order.orderNumber}
                          </Text>
                          <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>
                            {PAYMENT_METHOD_LABELS[order.paymentMethod]} ·{' '}
                            {formatOrderDate(order.createdAt)}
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
                                {
                                  backgroundColor: colors.surfaceElevated,
                                  borderColor: colors.border,
                                },
                              ]}
                              contentFit="cover"
                            />
                          ) : (
                            <View
                              style={[
                                styles.thumbFallback,
                                {
                                  backgroundColor: colors.surfaceElevated,
                                  borderColor: colors.border,
                                },
                              ]}>
                              <Ionicons name="cube-outline" size={22} color={colors.textMuted} />
                            </View>
                          )}

                          <View style={styles.previewTextWrap}>
                            <Text
                              style={[styles.previewTitle, { color: colors.text }]}
                              numberOfLines={1}>
                              {firstItem.productName}
                            </Text>
                            <Text
                              style={[styles.previewSub, { color: colors.textSecondary }]}
                              numberOfLines={1}>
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
                        <View
                          style={[
                            styles.hintStrip,
                            { backgroundColor: 'rgba(217, 119, 6, 0.1)' },
                          ]}>
                          <Ionicons name="time-outline" size={14} color="#B45309" />
                          <Text style={[styles.hintStripText, { color: '#B45309' }]}>
                            {expiryText}
                          </Text>
                        </View>
                      ) : null}

                      {order.status === 'SHIPPED' && order.trackingCode ? (
                        <View
                          style={[
                            styles.hintStrip,
                            { backgroundColor: colors.primarySoft },
                          ]}>
                          <Ionicons name="bicycle-outline" size={14} color={colors.primary} />
                          <Text
                            numberOfLines={1}
                            style={[styles.hintStripText, { color: colors.primary }]}>
                            {order.shippingCarrier || 'Vận chuyển'} · {order.trackingCode}
                          </Text>
                        </View>
                      ) : null}

                      {order.status === 'DELIVERED' && !order.customerConfirmedAt ? (
                        <View
                          style={[
                            styles.hintStrip,
                            { backgroundColor: colors.primarySoft },
                          ]}>
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={14}
                            color={colors.primary}
                          />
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
                          <Pressable
                            onPress={() =>
                              void openExternalCheckoutUrl(order.checkoutUrl || '')
                            }
                            style={[
                              styles.quickBtn,
                              { backgroundColor: colors.primary },
                            ]}>
                            <Text style={[styles.quickBtnText, { color: colors.primaryText }]}>
                              Thanh toán ngay
                            </Text>
                          </Pressable>
                        ) : needsDeliveryConfirm ? (
                          <Pressable
                            disabled={confirmingOrderId === order.id}
                            onPress={() => void handleConfirmDelivery(order)}
                            style={[
                              styles.quickBtn,
                              { backgroundColor: colors.primary },
                            ]}>
                            <Text style={[styles.quickBtnText, { color: colors.primaryText }]}>
                              {confirmingOrderId === order.id ? 'Đang xử lý...' : 'Đã nhận hàng'}
                            </Text>
                          </Pressable>
                        ) : canReorder ? (
                          <Pressable
                            disabled={reorderingOrderId === order.id}
                            onPress={() => void handleReorder(order)}
                            style={[
                              styles.quickBtnOutline,
                              { borderColor: colors.primary, backgroundColor: colors.primarySoft },
                            ]}>
                            <Text style={[styles.quickBtnText, { color: colors.primary }]}>
                              {reorderingOrderId === order.id ? 'Đang thêm...' : 'Mua lại'}
                            </Text>
                          </Pressable>
                        ) : (
                          <Pressable
                            onPress={() => openOrderModal(order)}
                            style={[
                              styles.quickBtnOutline,
                              { borderColor: colors.border, backgroundColor: colors.surfaceElevated },
                            ]}>
                            <Text style={[styles.quickBtnText, { color: colors.text }]}>
                              Xem chi tiết
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </View>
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
              <View style={styles.modalHeaderTextWrap}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {selectedOrder?.orderNumber}
                </Text>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                  {selectedOrder ? ORDER_STATUS_LABELS[selectedOrder.status] : ''}
                  {selectedOrder ? ` · ${PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => setSelectedOrder(null)}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            {selectedOrder ? (
              <>
                <ScrollView
                  style={styles.modalBody}
                  contentContainerStyle={styles.modalBodyContent}
                  showsVerticalScrollIndicator={false}>
                  {modalError ? <StatusBanner tone="error" message={modalError} /> : null}

                  {selectedOrder.status === 'DELIVERED' && !selectedOrder.customerConfirmedAt ? (
                    <StatusBanner
                      tone="info"
                      message="Đơn vị vận chuyển đã báo giao hàng thành công. Vui lòng kiểm tra hàng và bấm xác nhận bên dưới."
                    />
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

                  <OrderTrackingTimeline
                    order={selectedOrder}
                    onCopyTracking={(code) => {
                      if (
                        Platform.OS === 'web' &&
                        typeof navigator !== 'undefined' &&
                        navigator.clipboard
                      ) {
                        void navigator.clipboard.writeText(code).catch(() => undefined);
                      }
                      showToast(`Đã sao chép mã vận đơn: ${code}`, 'info');
                    }}
                  />

                  <View
                    style={[
                      styles.detailBlock,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}>
                    <Text style={[styles.blockTitle, { color: colors.text }]}>
                      Địa chỉ nhận hàng
                    </Text>
                    <Text style={[styles.blockText, { color: colors.text, fontWeight: '600' }]}>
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

                  <View
                    style={[
                      styles.detailBlock,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}>
                    <Text style={[styles.blockTitle, { color: colors.text }]}>
                      Sản phẩm ({selectedOrder.items.length})
                    </Text>
                    {selectedOrder.items.map((item) => {
                      const canOpenProduct = Boolean(item.productId);
                      return (
                        <Pressable
                          key={item.id}
                          disabled={!canOpenProduct}
                          onPress={() => {
                            if (!item.productId) return;
                            setSelectedOrder(null);
                            router.push(`/(shop)/product/${item.productId}` as Href);
                          }}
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
                              {item.sku} · {formatMoney(item.unitPrice, selectedOrder.currency)} ×{' '}
                              {item.quantity}
                            </Text>
                          </View>
                          <Text style={[styles.detailItemTotal, { color: colors.text }]}>
                            {formatMoney(item.lineTotal, selectedOrder.currency)}
                          </Text>
                        </Pressable>
                      );
                    })}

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
                          {
                            color:
                              selectedOrder.shippingFee === 0 ? colors.primary : colors.text,
                          },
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
                    !cancelExpanded ? (
                      <AppButton
                        title={
                          selectedOrder.status === 'CONFIRMED' &&
                          selectedOrder.paymentMethod === 'STRIPE'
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
                                    backgroundColor: selected
                                      ? colors.primarySoft
                                      : colors.surface,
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
                                selectedOrder.status === 'CONFIRMED' &&
                                selectedOrder.paymentMethod === 'STRIPE'
                                  ? 'Xác nhận hoàn tiền'
                                  : 'Xác nhận hủy'
                              }
                              variant="danger"
                              loading={cancelling}
                              onPress={() => void handleCancelOrder()}
                            />
                          </View>
                        </View>
                      </View>
                    )
                  ) : null}
                </ScrollView>

                {/* Sticky Primary Action Footer */}
                {(selectedOrder.status === 'PENDING_PAYMENT' &&
                  selectedOrder.paymentMethod === 'STRIPE' &&
                  selectedOrder.checkoutUrl) ||
                ((selectedOrder.status === 'DELIVERED' || selectedOrder.status === 'SHIPPED') &&
                  !selectedOrder.customerConfirmedAt) ||
                selectedOrder.status === 'DELIVERED' ||
                selectedOrder.status === 'CANCELLED' ||
                selectedOrder.status === 'REFUNDED' ? (
                  <View
                    style={[
                      styles.modalFooter,
                      {
                        backgroundColor: colors.surface,
                        borderTopColor: colors.border,
                        paddingBottom: Math.max(Spacing.md, insets.bottom),
                      },
                    ]}>
                    {selectedOrder.status === 'PENDING_PAYMENT' &&
                    selectedOrder.paymentMethod === 'STRIPE' &&
                    selectedOrder.checkoutUrl ? (
                      <AppButton
                        title="Thanh toán ngay qua Stripe"
                        onPress={() =>
                          void openExternalCheckoutUrl(selectedOrder.checkoutUrl || '')
                        }
                      />
                    ) : (selectedOrder.status === 'DELIVERED' ||
                        selectedOrder.status === 'SHIPPED') &&
                      !selectedOrder.customerConfirmedAt ? (
                      <AppButton
                        title="Xác nhận đã nhận được hàng"
                        loading={confirmingOrderId === selectedOrder.id}
                        onPress={() => void handleConfirmDelivery(selectedOrder)}
                      />
                    ) : (
                      <AppButton
                        title="Mua lại đơn hàng này"
                        loading={reorderingOrderId === selectedOrder.id}
                        onPress={() => void handleReorder(selectedOrder)}
                      />
                    )}
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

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
  searchBarWrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    borderBottomWidth: 1,
  },
  searchInputBox: {
    height: 40,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
  },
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
  emptyTitle: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  emptyDesc: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  orderCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  cardBody: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  orderTitleGroup: { flex: 1, gap: 2 },
  orderNum: { fontSize: 15, fontWeight: '700' },
  statusBadge: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  orderMeta: { fontSize: 12 },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  thumbFallback: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTextWrap: { flex: 1, gap: 3 },
  previewTitle: { fontSize: 14, fontWeight: '600' },
  previewSub: { fontSize: 12 },
  itemMore: { fontSize: 12, fontWeight: '600' },
  hintStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.md,
  },
  hintStripText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  orderFooter: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  totalMeta: { fontSize: 11 },
  totalLabelBold: { fontSize: 15, fontWeight: '700' },
  totalPrice: { fontSize: 16, fontWeight: '700' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  quickBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.full,
  },
  quickBtnOutline: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  quickBtnText: { fontSize: 12, fontWeight: '700' },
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
    gap: Spacing.sm,
  },
  modalHeaderTextWrap: { flex: 1 },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalSub: { fontSize: 12, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { flexGrow: 0 },
  modalBodyContent: { padding: Spacing.lg, gap: Spacing.md },
  modalFooter: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm + 2,
    borderTopWidth: 1,
  },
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
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 5,
  },
  modalThumb: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  modalThumbFallback: {
    width: 44,
    height: 44,
    borderRadius: Radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  reasonChips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginBottom: 4 },
  reasonChip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  reasonChipText: { fontSize: 12, fontWeight: '600' },
  cancelConfirmRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  halfBtn: { flex: 1 },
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
