import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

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
  const { isAuthenticated } = useAuth();
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useShop();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const primaryCurrency = cartItems[0]?.currency ?? 'vnd';

  const handleCheckoutPress = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    setCheckoutNotice(
      `Đã ghi nhận ${cartCount} sản phẩm (${formatMoney(cartSubtotal, primaryCurrency)}). Cổng thanh toán & phát hành hóa đơn sẽ hoàn tất ở bước tiếp theo.`,
    );
  };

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

        {cartItems.length > 0 ? (
          <TactilePressable
            onPress={() => {
              clearCart();
              setCheckoutNotice(null);
            }}
            minTapTarget
            style={styles.clearBtn}
            accessibilityRole="button"
            accessibilityLabel="Xóa tất cả giỏ hàng">
            <Ionicons name="trash-outline" size={18} color={colors.error} />
            <Text style={[styles.clearText, { color: colors.error }]}>Xóa hết</Text>
          </TactilePressable>
        ) : null}
      </View>

      {cartItems.length === 0 ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.emptyContainer,
            { paddingBottom: Spacing['2xl'] + insets.bottom + 24 },
          ]}>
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
            {checkoutNotice ? <StatusBanner tone="info" message={checkoutNotice} /> : null}

            {cartItems.map((item) => (
              <View
                key={item.variantId}
                style={[
                  styles.itemCard,
                  Shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <TactilePressable
                  onPress={() => router.push(`/(shop)/product/${item.productId}`)}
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
                      onPress={() => router.push(`/(shop)/product/${item.productId}`)}
                      style={styles.itemTitlePress}>
                      <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={2}>
                        {item.productName}
                      </Text>
                    </TactilePressable>

                    <TactilePressable
                      onPress={() => removeFromCart(item.variantId)}
                      minTapTarget
                      pressScale={0.88}
                      accessibilityRole="button"
                      accessibilityLabel={`Xóa ${item.productName}`}>
                      <Ionicons name="close-outline" size={20} color={colors.textMuted} />
                    </TactilePressable>
                  </View>

                  <Text style={[styles.itemVariant, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.variantName} • SKU: {item.sku}
                  </Text>

                  <View style={styles.itemBottomRow}>
                    <Text style={[styles.itemPrice, { color: colors.primary }]}>
                      {formatMoney(item.price, item.currency)}
                    </Text>

                    {/* 44x44px Stepper Controls */}
                    <View
                      style={[
                        styles.stepper,
                        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                      ]}>
                      <TactilePressable
                        onPress={() => updateCartQuantity(item.variantId, -1)}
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
                        onPress={() => updateCartQuantity(item.variantId, 1)}
                        minTapTarget
                        pressScale={0.88}
                        style={styles.stepperBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Tăng số lượng">
                        <Ionicons name="add" size={18} color={colors.text} />
                      </TactilePressable>
                    </View>
                  </View>
                </View>
              </View>
            ))}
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
                Tạm tính ({cartCount} sản phẩm)
              </Text>
              <Text style={[styles.summaryTotal, { color: colors.primary }]} numberOfLines={1}>
                {formatMoney(cartSubtotal, primaryCurrency)}
              </Text>
            </View>
            <View style={styles.summaryBtnCol}>
              <AppButton
                title={isAuthenticated ? 'Đặt hàng' : 'Đăng nhập'}
                onPress={handleCheckoutPress}
              />
            </View>
          </View>
        </>
      )}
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
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: 4,
  },
  itemPrice: {
    ...Typography.bodyMedium,
    fontWeight: '800',
    flexShrink: 1,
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
