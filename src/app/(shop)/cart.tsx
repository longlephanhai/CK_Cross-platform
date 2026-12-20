import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckoutModal } from '@/components/shop/checkout-modal';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useShop } from '@/contexts/shop-context';
import { useTheme } from '@/hooks/use-theme';
import { formatMoney } from '@/utils/product-format';

export default function ShopCartScreen() {
  const { colors } = useTheme();
  const { isAuthenticated, profile, user } = useAuth();
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    cartVatAmount,
    cartGrandTotal,
    cartCurrency,
    cartHasIssues,
    cartLoading,
    cartMutating,
    cartError,
    refreshCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useShop();
  const router = useRouter();
  const { openCheckout } = useLocalSearchParams<{ openCheckout?: string }>();
  const insets = useSafeAreaInsets();

  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checkoutModalVisible, setCheckoutModalVisible] = useState(false);

  useEffect(() => {
    if (openCheckout !== '1' || cartLoading || cartCount === 0) return;
    if (!isAuthenticated) {
      router.replace('/(shop)/cart' as never);
      router.push('/(auth)/login');
      return;
    }
    if (!cartHasIssues) {
      setActionError(null);
      setCheckoutNotice(null);
      setCheckoutModalVisible(true);
    }
    router.replace('/(shop)/cart' as never);
  }, [openCheckout, cartLoading, cartCount, isAuthenticated, cartHasIssues, router]);

  const defaultEmail = profile?.email || user?.email || '';
  const defaultName =
    [profile?.lastName, profile?.firstName].filter(Boolean).join(' ') || user?.name || '';

  const handleCheckoutPress = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    if (cartHasIssues) {
      setActionError(
        'Vui lòng điều chỉnh hoặc xóa các sản phẩm hết hàng / vượt tồn kho trước khi đặt hàng.',
      );
      return;
    }
    setActionError(null);
    setCheckoutNotice(null);
    setCheckoutModalVisible(true);
  };

  const handleStep = async (sku: string, nextQuantity: number) => {
    setActionError(null);
    const res = await updateCartQuantity(sku, nextQuantity);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  const handleRemove = async (sku: string) => {
    setActionError(null);
    const res = await removeFromCart(sku);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  const handleClear = async () => {
    setActionError(null);
    setCheckoutNotice(null);
    const res = await clearCart();
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  const activeError = actionError || cartError;

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
        Platform.OS === 'web' && ({ overflowX: 'hidden' } as unknown as object),
      ]}
      edges={['top']}>
      {/* Compact Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <View style={styles.headerLeft}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Giỏ hàng</Text>
          {cartCount > 0 ? (
            <View style={[styles.countPill, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.countPillText, { color: colors.primary }]}>
                {cartCount} món
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.headerActions}>
          <TactilePressable
            onPress={() => void refreshCart()}
            disabled={cartLoading}
            minTapTarget
            style={styles.refreshBtn}
            accessibilityRole="button"
            accessibilityLabel="Làm mới giỏ hàng">
            <Ionicons name="refresh-outline" size={19} color={colors.textSecondary} />
          </TactilePressable>

          {cartItems.length > 0 ? (
            <TactilePressable
              onPress={() => void handleClear()}
              disabled={cartMutating}
              minTapTarget
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel="Xóa tất cả giỏ hàng">
              <Ionicons name="trash-outline" size={18} color={colors.error} />
              <Text style={[styles.clearText, { color: colors.error }]}>Xóa hết</Text>
            </TactilePressable>
          ) : null}
        </View>
      </View>

      {cartLoading && cartItems.length === 0 ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.centerText, { color: colors.textSecondary }]}>
            Đang đồng bộ giỏ hàng...
          </Text>
        </View>
      ) : cartItems.length === 0 ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.emptyContainer,
            { paddingBottom: Spacing['2xl'] + insets.bottom + 24 },
          ]}>
          {activeError ? <StatusBanner tone="error" message={activeError} /> : null}
          <View
            style={[
              styles.emptyCard,
              Shadows.sm,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.emptyIconCircle, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="bag-handle-outline" size={40} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Giỏ hàng đang trống
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
              Hãy khám phá các sản phẩm nổi bật hoặc tìm kiếm món đồ bạn yêu thích.
            </Text>
            <View style={styles.emptyBtnWrap}>
              <AppButton title="Khám phá cửa hàng" onPress={() => router.push('/(shop)')} />
            </View>
          </View>
        </ScrollView>
      ) : (
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Spacing['2xl'] + 16 },
            ]}
            showsVerticalScrollIndicator={false}>
            {activeError ? <StatusBanner tone="error" message={activeError} /> : null}
            {cartHasIssues ? (
              <StatusBanner
                tone="info"
                message="Một số sản phẩm trong giỏ đã hết hàng hoặc vượt số lượng tồn kho hiện tại. Vui lòng điều chỉnh trước khi đặt."
              />
            ) : null}
            {checkoutNotice ? <StatusBanner tone="info" message={checkoutNotice} /> : null}

            {cartItems.map((item) => {
              const disableIncrement =
                cartMutating || item.outOfStock || item.quantity >= item.availableQty;

              return (
                <View
                  key={item.sku}
                  style={[
                    styles.itemCard,
                    Shadows.sm,
                    {
                      backgroundColor: colors.surface,
                      borderColor:
                        item.outOfStock || item.exceedsStock ? colors.error : colors.border,
                    },
                  ]}>
                  <TactilePressable
                    onPress={() => {
                      if (item.productId) {
                        router.push(`/(shop)/product/${item.productId}`);
                      }
                    }}
                    style={[styles.itemThumbWrap, { backgroundColor: colors.surfaceElevated }]}>
                    {item.imageUrl ? (
                      <Image source={{ uri: item.imageUrl }} style={styles.itemThumb} />
                    ) : (
                      <Ionicons name="cube-outline" size={28} color={colors.primary} />
                    )}
                  </TactilePressable>

                  <View style={styles.itemBody}>
                    <View style={styles.itemTopRow}>
                      <TactilePressable
                        onPress={() => {
                          if (item.productId) {
                            router.push(`/(shop)/product/${item.productId}`);
                          }
                        }}
                        style={styles.itemTitlePress}>
                        <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={2}>
                          {item.productName}
                        </Text>
                      </TactilePressable>

                      <TactilePressable
                        onPress={() => void handleRemove(item.sku)}
                        disabled={cartMutating}
                        minTapTarget
                        pressScale={0.88}
                        accessibilityRole="button"
                        accessibilityLabel={`Xóa ${item.productName}`}>
                        <Ionicons name="close-outline" size={20} color={colors.textMuted} />
                      </TactilePressable>
                    </View>

                    <Text
                      style={[styles.itemVariant, { color: colors.textSecondary }]}
                      numberOfLines={1}>
                      {item.variantName} • SKU: {item.sku}
                    </Text>

                    {/* Live Inventory & Price Warnings */}
                    <View style={styles.badgesRow}>
                      {item.outOfStock ? (
                        <View style={[styles.warnPill, { backgroundColor: colors.errorSoft }]}>
                          <Text style={[styles.warnPillText, { color: colors.error }]}>
                            {item.isActive ? 'Hết hàng' : 'Ngừng kinh doanh'}
                          </Text>
                        </View>
                      ) : item.exceedsStock ? (
                        <View style={[styles.warnPill, { backgroundColor: colors.warningSoft }]}>
                          <Text style={[styles.warnPillText, { color: colors.warning }]}>
                            Chỉ còn {item.availableQty} trong kho
                          </Text>
                        </View>
                      ) : (
                        <Text style={[styles.stockHint, { color: colors.textMuted }]}>
                          Còn {item.availableQty} {item.unit}
                        </Text>
                      )}

                      {item.priceChanged ? (
                        <View style={[styles.warnPill, { backgroundColor: colors.primarySoft }]}>
                          <Text style={[styles.warnPillText, { color: colors.primary }]}>
                            Giá mới (trước: {formatMoney(item.unitPriceSnapshot, item.currency)})
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.itemBottomRow}>
                      <View style={styles.priceCol}>
                        <Text style={[styles.itemPrice, { color: colors.primary }]}>
                          {formatMoney(item.unitPrice, item.currency)}
                        </Text>
                        {item.quantity > 1 ? (
                          <Text style={[styles.lineSub, { color: colors.textSecondary }]}>
                            Thành tiền: {formatMoney(item.lineSubtotal, item.currency)}
                          </Text>
                        ) : null}
                      </View>

                      {/* 44x44px Stepper Controls */}
                      <View
                        style={[
                          styles.stepper,
                          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                        ]}>
                        <TactilePressable
                          onPress={() => void handleStep(item.sku, item.quantity - 1)}
                          disabled={cartMutating}
                          minTapTarget
                          pressScale={0.88}
                          style={styles.stepperBtn}
                          accessibilityRole="button"
                          accessibilityLabel="Giảm số lượng">
                          <Ionicons name="remove" size={18} color={colors.text} />
                        </TactilePressable>

                        <Text style={[styles.qtyText, { color: colors.text }]}>
                          {item.quantity}
                        </Text>

                        <TactilePressable
                          onPress={() => void handleStep(item.sku, item.quantity + 1)}
                          disabled={disableIncrement}
                          minTapTarget
                          pressScale={0.88}
                          style={[styles.stepperBtn, disableIncrement && { opacity: 0.35 }]}
                          accessibilityRole="button"
                          accessibilityLabel="Tăng số lượng">
                          <Ionicons name="add" size={18} color={colors.text} />
                        </TactilePressable>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>

          {/* Checkout Summary Bar above Bottom Tabs */}
          <View
            style={[
              styles.summaryBar,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                paddingBottom: Spacing.md,
              },
            ]}>
            <View style={styles.summaryPriceCol}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                {cartVatAmount > 0
                  ? `Tạm tính ${formatMoney(cartSubtotal, cartCurrency)} + VAT ${formatMoney(cartVatAmount, cartCurrency)}`
                  : `Tổng cộng (${cartCount} sản phẩm)`}
              </Text>
              <Text style={[styles.summaryTotal, { color: colors.primary }]} numberOfLines={1}>
                {formatMoney(cartGrandTotal, cartCurrency)}
              </Text>
            </View>
            <View style={styles.summaryBtnCol}>
              <AppButton
                title={isAuthenticated ? 'Đặt hàng' : 'Đăng nhập'}
                onPress={handleCheckoutPress}
                disabled={cartMutating || (isAuthenticated && cartHasIssues)}
              />
            </View>
          </View>
        </>
      )}

      <CheckoutModal
        visible={checkoutModalVisible}
        onClose={() => setCheckoutModalVisible(false)}
        totalCount={cartCount}
        subtotal={cartSubtotal}
        vatAmount={cartVatAmount}
        grandTotal={cartGrandTotal}
        currency={cartCurrency}
        defaultEmail={defaultEmail}
        defaultName={defaultName}
        onCompleted={async (order) => {
          setCheckoutNotice(
            `Đơn hàng ${order.orderNumber} đã được tạo (${formatMoney(order.totalAmount, order.currency)}).`,
          );
          await refreshCart();
        }}
        onViewOrders={() => router.push('/(shop)/orders')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: Spacing.lg,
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
    gap: Spacing.sm,
  },
  headerTitle: {
    ...Typography.h2,
  },
  countPill: {
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
  },
  countPillText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  refreshBtn: {
    width: 44,
    height: 44,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
  },
  clearText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  centerText: {
    ...Typography.body,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
    maxWidth: Layout.contentMaxWidth,
    width: '100%',
    alignSelf: 'center',
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...Typography.h2,
    textAlign: 'center',
  },
  emptyDesc: {
    ...Typography.body,
    textAlign: 'center',
  },
  emptyBtnWrap: {
    width: '100%',
    marginTop: Spacing.xs,
  },
  itemCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.sm + 2,
    flexDirection: 'row',
    gap: Spacing.sm + 2,
    minWidth: 0,
  },
  itemThumbWrap: {
    width: 86,
    height: 86,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  itemThumb: {
    width: '100%',
    height: '100%',
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    gap: 4,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
    minWidth: 0,
  },
  itemTitlePress: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  itemTitle: {
    ...Typography.bodyMedium,
    fontWeight: '600',
  },
  itemVariant: {
    ...Typography.caption,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  warnPill: {
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  warnPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  stockHint: {
    fontSize: 11,
    fontWeight: '500',
  },
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: 4,
  },
  priceCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  itemPrice: {
    ...Typography.bodyMedium,
    fontWeight: '800',
  },
  lineSub: {
    fontSize: 11,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 44,
    height: 44,
  },
  qtyText: {
    minWidth: 26,
    textAlign: 'center',
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  summaryBar: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  summaryPriceCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  summaryLabel: {
    ...Typography.caption,
  },
  summaryTotal: {
    ...Typography.h3,
    fontWeight: '800',
  },
  summaryBtnCol: {
    minWidth: 136,
    flexShrink: 0,
  },
});
