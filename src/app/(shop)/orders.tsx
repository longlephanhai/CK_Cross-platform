import { Ionicons } from '@expo/vector-icons';
import { Href, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { openExternalCheckoutUrl } from '@/components/shop/checkout-modal';
import { OrderCard } from '@/components/shop/orders/order-card';
import { OrderDetailModal } from '@/components/shop/orders/order-detail-modal';
import { ReviewOrderModal } from '@/components/shop/orders/review-order-modal';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Shadows, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useShop } from '@/contexts/shop-context';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { cartApi } from '@/services/api/cart.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { invoiceApi } from '@/services/api/invoice.api';
import { orderApi } from '@/services/api/order.api';
import { shopOrdersStyles as styles } from '@/styles/shop-orders.styles';
import { Invoice } from '@/types/invoice.types';
import { Order, OrderStatus } from '@/types/order.types';
import { isStripeSessionExpired } from '@/utils/order-format';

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
  const { refreshCart } = useShop();
  const { showToast } = useToast();
  const router = useRouter();
  const { session_id: returnSessionId } = useLocalSearchParams<{ session_id?: string }>();
  const insets = useSafeAreaInsets();
  const syncingBatchRef = useRef(false);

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

  const [cancelling, setCancelling] = useState(false);
  const [confirmingOrderId, setConfirmingOrderId] = useState<number | null>(null);
  const [reorderingOrderId, setReorderingOrderId] = useState<number | null>(null);
  const [syncingOrderId, setSyncingOrderId] = useState<number | null>(null);
  const [reviewingOrder, setReviewingOrder] = useState<Order | null>(null);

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
    if (!order || !['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status)) {
      setOrderInvoice(null);
      return;
    }
    setLoadingInvoice(true);
    try {
      setOrderInvoice(await invoiceApi.getByOrderId(order.id));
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

      if (isPullRefresh) setRefreshing(true);
      else setLoading(true);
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

        const pendingStripe = res.items
          .filter(
            (item) =>
              item.status === 'PENDING_PAYMENT' &&
              item.paymentMethod === 'STRIPE' &&
              Boolean(item.paymentId || item.paymentSessionId),
          )
          .slice(0, 5);

        if (pendingStripe.length > 0 && !syncingBatchRef.current) {
          syncingBatchRef.current = true;
          void Promise.allSettled(pendingStripe.map((item) => orderApi.syncPayment(item.id)))
            .then((results) => {
              const syncedMap = new Map<number, Order>();
              for (const result of results) {
                if (result.status === 'fulfilled') {
                  syncedMap.set(result.value.id, result.value);
                }
              }
              const hasChanges = Array.from(syncedMap.values()).some((synced) => {
                const orig = res.items.find((o) => o.id === synced.id);
                return orig && orig.status !== synced.status;
              });
              if (hasChanges) {
                setOrders((prev) => prev.map((item) => syncedMap.get(item.id) ?? item));
                setSelectedOrder((prev) => (prev ? (syncedMap.get(prev.id) ?? prev) : prev));
              }
            })
            .finally(() => {
              syncingBatchRef.current = false;
            });
        }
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
    if (returnSessionId) {
      router.replace('/(shop)/orders' as Href);
    }
  }, [returnSessionId, router]);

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
      if (nextState === 'active') void loadOrders();
    });
    return () => sub.remove();
  }, [loadOrders]);

  const handleCancelOrder = async (reason?: string) => {
    if (!selectedOrder) return;
    const wasConfirmedStripe =
      selectedOrder.status === 'CONFIRMED' && selectedOrder.paymentMethod === 'STRIPE';
    setCancelling(true);
    setModalError(null);
    try {
      const updated = await orderApi.cancelOrder(selectedOrder.id, reason);
      setSelectedOrder(updated);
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
      if (selectedOrder?.id === order.id) setSelectedOrder(updated);
      showToast(`Đã xác nhận nhận hàng cho đơn ${updated.orderNumber}.`, 'success');
      await loadOrders();
    } catch (error) {
      const msg = extractApiErrorMessage(error);
      if (selectedOrder?.id === order.id) setModalError(msg);
      else setErrorMsg(msg);
    } finally {
      setConfirmingOrderId(null);
    }
  };

  const handleReorder = async (order: Order) => {
    if (!order.items?.length) return;
    setReorderingOrderId(order.id);
    setModalError(null);
    try {
      let addedCount = 0;
      for (const item of order.items) {
        try {
          await cartApi.addItem(item.sku, item.quantity);
          addedCount += 1;
        } catch {
          // Skip unavailable SKUs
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

  const handlePayNow = async (order: Order) => {
    setSyncingOrderId(order.id);
    setModalError(null);
    setErrorMsg(null);
    try {
      const synced = await orderApi.syncPayment(order.id);
      if (selectedOrder?.id === order.id) setSelectedOrder(synced);
      await loadOrders();

      if (synced.status === 'CONFIRMED') {
        showToast(`Đơn hàng ${synced.orderNumber} đã thanh toán thành công trên Stripe!`, 'success');
        return;
      }

      if (synced.status === 'CANCELLED' || isStripeSessionExpired(synced.expiresAt)) {
        const msg = `Phiên thanh toán Stripe của đơn ${synced.orderNumber} đã hết hạn.`;
        if (selectedOrder?.id === order.id) setModalError(msg);
        else showToast(msg, 'info');
        return;
      }

      if (synced.checkoutUrl) {
        await openExternalCheckoutUrl(synced.checkoutUrl);
      }
    } catch (error) {
      const msg = extractApiErrorMessage(error);
      if (selectedOrder?.id === order.id) setModalError(msg);
      else showToast(msg, 'error');
    } finally {
      setSyncingOrderId(null);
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
              const handlePayNow = async (order: Order) => {
    setSyncingOrderId(order.id);
    setModalError(null);
    setErrorMsg(null);
    try {
      const synced = await orderApi.syncPayment(order.id);
      if (selectedOrder?.id === order.id) setSelectedOrder(synced);
      await loadOrders();

      if (synced.status === 'CONFIRMED') {
        showToast(`Đơn hàng ${synced.orderNumber} đã thanh toán thành công trên Stripe!`, 'success');
        return;
      }

      if (synced.status === 'CANCELLED' || isStripeSessionExpired(synced.expiresAt)) {
        const msg = `Phiên thanh toán Stripe của đơn ${synced.orderNumber} đã hết hạn.`;
        if (selectedOrder?.id === order.id) setModalError(msg);
        else showToast(msg, 'info');
        return;
      }

      if (synced.checkoutUrl) {
        await openExternalCheckoutUrl(synced.checkoutUrl);
      }
    } catch (error) {
      const msg = extractApiErrorMessage(error);
      if (selectedOrder?.id === order.id) setModalError(msg);
      else showToast(msg, 'error');
    } finally {
      setSyncingOrderId(null);
    }
  };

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
              orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  confirming={confirmingOrderId === order.id}
                  reordering={reorderingOrderId === order.id}
                  paying={syncingOrderId === order.id}
                  onOpenDetail={(item) => {
                    setSelectedOrder(item);
                    setModalError(null);
                  }}
                  onPayNow={(item) => void handlePayNow(item)}
                  onConfirmDelivery={(item) => void handleConfirmDelivery(item)}
                  onReorder={(item) => void handleReorder(item)}
                />
              ))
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

      <OrderDetailModal
        order={selectedOrder}
        invoice={orderInvoice}
        loadingInvoice={loadingInvoice}
        errorMsg={modalError}
        cancelling={cancelling}
        confirmingDelivery={confirmingOrderId === selectedOrder?.id}
        reordering={reorderingOrderId === selectedOrder?.id}
        syncingPayment={syncingOrderId === selectedOrder?.id}
        onClose={() => setSelectedOrder(null)}
        onOpenUrl={(url) => void openExternalCheckoutUrl(url)}
        onPayOrder={(item) => handlePayNow(item)}
        onOpenProduct={(productId) => {
          setSelectedOrder(null);
          router.push(`/(shop)/product/${productId}` as Href);
        }}
        onCancelOrder={handleCancelOrder}
        onConfirmDelivery={handleConfirmDelivery}
        onReorder={handleReorder}
        onOpenReview={(item) => {
          setSelectedOrder(null);
          setReviewingOrder(item);
        }}
        onCopyTracking={(code) => showToast(`Đã sao chép mã vận đơn: ${code}`, 'info')}
      />

      <ReviewOrderModal
        order={reviewingOrder}
        onClose={() => setReviewingOrder(null)}
        onSubmitted={() => void loadOrders()}
      />
    </SafeAreaView>
  );
}
