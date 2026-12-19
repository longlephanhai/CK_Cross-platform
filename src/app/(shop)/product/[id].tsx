import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

import { ProductReviewsSection } from '@/components/shop/product/product-reviews-section';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useShop } from '@/contexts/shop-context';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { inventoryApi } from '@/services/api/inventory.api';
import { productApi } from '@/services/api/product.api';
import { InventoryAvailability } from '@/types/inventory.types';
import { Product, ProductVariant } from '@/types/product.types';
import { formatMoney } from '@/utils/product-format';

export default function ProductDetailScreen() {
  const { colors } = useTheme();
  const { addToCart, cartCount, isFavorite, toggleFavorite } = useShop();
  const { showToast } = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [product, setProduct] = useState<Product | null>(null);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, InventoryAvailability>>(
    {},
  );
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [activeImageUrl, setActiveImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [addingToCart, setAddingToCart] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cartNoticeError, setCartNoticeError] = useState<string | null>(null);

  const loadProduct = useCallback(async () => {
    const productId = Number(id);
    if (!Number.isInteger(productId) || productId <= 0) {
      setErrorMsg('Sản phẩm không hợp lệ.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setNotice(null);
    setCartNoticeError(null);
    try {
      const detail = await productApi.getById(productId);
      setProduct(detail);
      const activeVariants = (detail.variants ?? []).filter((v) => v.isActive);
      const pool = activeVariants.length > 0 ? activeVariants : detail.variants ?? [];
      const defaultVar = pool.find((v) => v.isDefault) ?? pool[0] ?? null;
      setSelectedVariantId(defaultVar?.id ?? null);
      setActiveImageUrl(
        detail.thumbnailUrl || detail.images?.[0]?.url || defaultVar?.imageUrl || null,
      );

      const skus = (detail.variants ?? []).map((v) => v.sku).filter(Boolean);
      if (skus.length > 0) {
        try {
          const availList = await inventoryApi.checkAvailability(skus);
          const nextMap: Record<string, InventoryAvailability> = {};
          for (const entry of availList) {
            nextMap[entry.sku] = entry;
          }
          setAvailabilityMap(nextMap);
        } catch {
          setAvailabilityMap({});
        }
      } else {
        setAvailabilityMap({});
      }
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const variants = useMemo(() => {
    const list = product?.variants ?? [];
    const active = list.filter((v) => v.isActive);
    return active.length > 0 ? active : list;
  }, [product]);

  const selectedVariant = useMemo<ProductVariant | null>(
    () => variants.find((v) => v.id === selectedVariantId) ?? variants[0] ?? null,
    [variants, selectedVariantId],
  );

  const galleryImages = useMemo(() => {
    const urls = new Set<string>();
    if (product?.thumbnailUrl) urls.add(product.thumbnailUrl);
    for (const img of product?.images ?? []) {
      if (img.url) urls.add(img.url);
    }
    if (selectedVariant?.imageUrl) urls.add(selectedVariant.imageUrl);
    return Array.from(urls);
  }, [product, selectedVariant]);

  const specEntries = useMemo(
    () => (product?.specs ? Object.entries(product.specs) : []),
    [product],
  );

  const discountPct = useMemo(() => {
    if (
      !selectedVariant?.compareAtPrice ||
      selectedVariant.compareAtPrice <= selectedVariant.price
    ) {
      return 0;
    }
    return Math.round(
      ((selectedVariant.compareAtPrice - selectedVariant.price) /
        selectedVariant.compareAtPrice) *
        100,
    );
  }, [selectedVariant]);

  const handleSelectVariant = (variant: ProductVariant) => {
    setSelectedVariantId(variant.id);
    if (variant.imageUrl) {
      setActiveImageUrl(variant.imageUrl);
    }
    setNotice(null);
    setCartNoticeError(null);
  };

  const selectedAvailability = selectedVariant
    ? availabilityMap[selectedVariant.sku] ?? null
    : null;
  const isSelectedOutOfStock = Boolean(
    selectedAvailability && !selectedAvailability.inStock,
  );

  const handleAddToCartPress = async () => {
    if (!product || !selectedVariant || addingToCart) return;
    setNotice(null);
    setCartNoticeError(null);
    setAddingToCart(true);
    try {
      const res = await addToCart(product, selectedVariant, 1);
      if (res.ok) {
        const msg = `Đã thêm "${product.name} (${selectedVariant.name})" vào giỏ hàng.`;
        setNotice(msg);
        showToast(msg, 'success');
      } else {
        const err = res.error ?? 'Không thể thêm sản phẩm vào giỏ hàng.';
        setCartNoticeError(err);
        showToast(err, 'error');
      }
    } finally {
      setAddingToCart(false);
    }
  };

  const favorited = product ? isFavorite(product.id) : false;

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
        Platform.OS === 'web' && ({ overflowX: 'hidden' } as unknown as object),
      ]}
      edges={['top']}>
      {/* Minimalist Top Navigation with >= 44x44px tap targets */}
      <View
        style={[
          styles.topBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <TactilePressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(shop)'))}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Quay lại">
          <Ionicons name="arrow-back" size={20} color={colors.text} />
          <Text style={[styles.backText, { color: colors.text }]}>Quay lại</Text>
        </TactilePressable>

        <View style={styles.topActions}>
          {product ? (
            <TactilePressable
              onPress={() => toggleFavorite(product.id)}
              minTapTarget
              pressScale={0.9}
              style={[
                styles.iconActionBtn,
                {
                  backgroundColor: favorited ? colors.errorSoft : colors.surfaceElevated,
                  borderColor: favorited ? colors.error : colors.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={favorited ? 'Bỏ yêu thích' : 'Yêu thích'}>
              <Ionicons
                name={favorited ? 'heart' : 'heart-outline'}
                size={20}
                color={favorited ? colors.error : colors.text}
              />
            </TactilePressable>
          ) : null}

          <TactilePressable
            onPress={() => router.push('/(shop)/cart')}
            minTapTarget
            pressScale={0.9}
            style={[
              styles.iconActionBtn,
              { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Xem giỏ hàng, ${cartCount} sản phẩm`}>
            <Ionicons name="cart-outline" size={20} color={colors.primary} />
            {cartCount > 0 ? (
              <View style={[styles.cartBadge, { backgroundColor: colors.error }]}>
                <Text style={styles.cartBadgeText}>
                  {cartCount > 99 ? '99+' : cartCount}
                </Text>
              </View>
            ) : null}
          </TactilePressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.centerText, { color: colors.textSecondary }]}>
            Đang tải chi tiết sản phẩm...
          </Text>
        </View>
      ) : errorMsg || !product ? (
        <View style={styles.errorWrap}>
          <StatusBanner tone="error" message={errorMsg || 'Không tìm thấy sản phẩm.'} />
          <AppButton
            title="Về cửa hàng"
            variant="secondary"
            onPress={() => router.replace('/(shop)')}
          />
        </View>
      ) : (
        <>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            {/* Hero Image */}
            <View
              style={[
                styles.heroImageCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              {activeImageUrl ? (
                <Image
                  source={{ uri: activeImageUrl }}
                  style={styles.heroImage}
                  resizeMode="contain"
                />
              ) : (
                <View
                  style={[
                    styles.heroPlaceholder,
                    { backgroundColor: colors.surfaceElevated },
                  ]}>
                  <Ionicons name="cube-outline" size={64} color={colors.primary} />
                </View>
              )}

              {galleryImages.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbStrip}>
                  {galleryImages.map((url) => {
                    const active = activeImageUrl === url;
                    return (
                      <TactilePressable
                        key={url}
                        onPress={() => setActiveImageUrl(url)}
                        pressScale={0.94}
                        style={[
                          styles.thumbBtn,
                          {
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}>
                        <Image source={{ uri: url }} style={styles.thumbImg} />
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>

            {/* Main Info & Price */}
            <View
              style={[
                styles.sectionCard,
                Shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.tagRow}>
                {product.category ? (
                  <View style={[styles.tagPill, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[styles.tagText, { color: colors.primary }]}>
                      {product.category.name}
                    </Text>
                  </View>
                ) : null}
                {product.brand ? (
                  <View
                    style={[styles.tagPill, { backgroundColor: colors.surfaceElevated }]}>
                    <Text style={[styles.tagText, { color: colors.textSecondary }]}>
                      {product.brand}
                    </Text>
                  </View>
                ) : null}
              </View>

              <Text style={[styles.productTitle, { color: colors.text }]}>{product.name}</Text>

              {(product.reviewCount ?? 0) > 0 ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="star" size={14} color="#F59E0B" />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    {Number(product.averageRating ?? 0).toFixed(1)}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    ({product.reviewCount} đánh giá)
                  </Text>
                </View>
              ) : null}

              {product.shortDescription ? (
                <Text style={[styles.shortDesc, { color: colors.textSecondary }]}>
                  {product.shortDescription}
                </Text>
              ) : null}

              {selectedVariant ? (
                <View style={styles.priceContainer}>
                  <View style={styles.priceRow}>
                    <Text style={[styles.mainPrice, { color: colors.primary }]}>
                      {formatMoney(selectedVariant.price, selectedVariant.currency)}
                    </Text>
                    {selectedVariant.compareAtPrice &&
                    selectedVariant.compareAtPrice > selectedVariant.price ? (
                      <Text style={[styles.strikePrice, { color: colors.textMuted }]}>
                        {formatMoney(
                          selectedVariant.compareAtPrice,
                          selectedVariant.currency,
                        )}
                      </Text>
                    ) : null}
                    {discountPct > 0 ? (
                      <View style={[styles.discountPill, { backgroundColor: colors.errorSoft }]}>
                        <Text style={[styles.discountPillText, { color: colors.error }]}>
                          -{discountPct}%
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.skuText, { color: colors.textSecondary }]}>
                    SKU: {selectedVariant.sku} • Đơn vị: {selectedVariant.unit} • VAT:{' '}
                    {selectedVariant.vatRate}%
                  </Text>
                  {selectedAvailability ? (
                    <View style={styles.stockRow}>
                      <View
                        style={[
                          styles.stockPill,
                          {
                            backgroundColor: !selectedAvailability.inStock
                              ? colors.errorSoft
                              : selectedAvailability.isLowStock
                                ? colors.warningSoft
                                : colors.successSoft,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.stockPillText,
                            {
                              color: !selectedAvailability.inStock
                                ? colors.error
                                : selectedAvailability.isLowStock
                                  ? colors.warning
                                  : colors.success,
                            },
                          ]}>
                          {!selectedAvailability.inStock
                            ? 'Hết hàng'
                            : selectedAvailability.isLowStock
                              ? `Sắp hết (còn ${selectedAvailability.availableQty} ${selectedVariant.unit})`
                              : `Còn ${selectedAvailability.availableQty} ${selectedVariant.unit}`}
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            {/* Variants */}
            {variants.length > 0 ? (
              <View
                style={[
                  styles.sectionCard,
                  Shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Chọn phiên bản ({variants.length})
                </Text>
                <View style={styles.variantsWrap}>
                  {variants.map((variant) => {
                    const active = selectedVariant?.id === variant.id;
                    const attrSummary = Object.entries(variant.attributes ?? {})
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(' • ');
                    return (
                      <TactilePressable
                        key={variant.id}
                        onPress={() => handleSelectVariant(variant)}
                        pressScale={0.98}
                        style={[
                          styles.variantChip,
                          {
                            backgroundColor: active
                              ? colors.primarySoft
                              : colors.surfaceElevated,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.variantChipTitle,
                            { color: active ? colors.primary : colors.text },
                          ]}>
                          {variant.name}
                        </Text>
                        <Text
                          style={[
                            styles.variantChipPrice,
                            { color: active ? colors.primary : colors.textSecondary },
                          ]}>
                          {formatMoney(variant.price, variant.currency)}
                          {attrSummary ? ` • ${attrSummary}` : ''}
                          {availabilityMap[variant.sku]
                            ? availabilityMap[variant.sku].inStock
                              ? ` • Còn ${availabilityMap[variant.sku].availableQty}`
                              : ' • Hết hàng'
                            : ''}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Specs */}
            {specEntries.length > 0 ? (
              <View
                style={[
                  styles.sectionCard,
                  Shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Thông số kỹ thuật
                </Text>
                <View style={[styles.specsTable, { borderColor: colors.border }]}>
                  {specEntries.map(([key, value], index) => (
                    <View
                      key={key}
                      style={[
                        styles.specRow,
                        index > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                      ]}>
                      <Text style={[styles.specKey, { color: colors.textSecondary }]}>
                        {key}
                      </Text>
                      <Text style={[styles.specVal, { color: colors.text }]}>
                        {String(value)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {/* Full Description */}
            {product.description ? (
              <View
                style={[
                  styles.sectionCard,
                  Shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Mô tả sản phẩm
                </Text>
                <Text style={[styles.fullDesc, { color: colors.textSecondary }]}>
                  {product.description}
                </Text>
              </View>
            ) : null}

            <ProductReviewsSection
              productId={product.id}
              initialAvg={Number(product.averageRating ?? 0)}
              initialCount={Number(product.reviewCount ?? 0)}
            />

            {cartNoticeError ? <StatusBanner tone="error" message={cartNoticeError} /> : null}

            {notice ? (
              <View style={styles.noticeWrap}>
                <StatusBanner tone="success" message={notice} />
                <AppButton
                  title={`Xem giỏ hàng (${cartCount})`}
                  variant="outline"
                  onPress={() => router.push('/(shop)/cart')}
                />
              </View>
            ) : null}
          </ScrollView>

          {/* Bottom CTA respecting SafeArea Bottom */}
          <View
            style={[
              styles.bottomBar,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
                paddingBottom: Math.max(insets.bottom, Spacing.md),
              },
            ]}>
            <View style={styles.bottomPriceWrap}>
              <Text style={[styles.bottomLabel, { color: colors.textSecondary }]}>
                Giá tạm tính
              </Text>
              <Text
                style={[styles.bottomPrice, { color: colors.primary }]}
                numberOfLines={1}>
                {selectedVariant
                  ? formatMoney(selectedVariant.price, selectedVariant.currency)
                  : '--'}
              </Text>
            </View>
            <View style={styles.bottomBtnWrap}>
              <AppButton
                title={isSelectedOutOfStock ? 'Hết hàng' : 'Thêm vào giỏ hàng'}
                onPress={() => void handleAddToCartPress()}
                loading={addingToCart}
                disabled={!selectedVariant || isSelectedOutOfStock}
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
  topBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  backBtn: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingRight: Spacing.sm,
  },
  backText: {
    ...Typography.bodyMedium,
    fontWeight: '600',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  iconActionBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: Radii.full,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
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
  errorWrap: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
    paddingBottom: Spacing['2xl'],
    maxWidth: 820,
    width: '100%',
    alignSelf: 'center',
  },
  heroImageCard: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: 260,
  },
  heroPlaceholder: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbStrip: {
    padding: Spacing.sm,
    gap: Spacing.sm,
  },
  thumbBtn: {
    width: 56,
    height: 56,
    borderWidth: 2,
    borderRadius: Radii.sm,
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  sectionCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  tagPill: {
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 3,
  },
  tagText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  productTitle: {
    ...Typography.h2,
  },
  shortDesc: {
    ...Typography.body,
  },
  priceContainer: {
    gap: 4,
    marginTop: Spacing.xs,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  mainPrice: {
    ...Typography.h2,
  },
  strikePrice: {
    ...Typography.body,
    textDecorationLine: 'line-through',
  },
  discountPill: {
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
  },
  discountPillText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  skuText: {
    ...Typography.caption,
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  stockPill: {
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 3,
  },
  stockPillText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  sectionTitle: {
    ...Typography.h3,
  },
  variantsWrap: {
    gap: Spacing.sm,
  },
  variantChip: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: 2,
  },
  variantChipTitle: {
    ...Typography.bodyMedium,
    fontWeight: '600',
  },
  variantChipPrice: {
    ...Typography.caption,
  },
  specsTable: {
    borderWidth: 1,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.md,
  },
  specKey: {
    ...Typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  specVal: {
    ...Typography.body,
    flex: 1.4,
    textAlign: 'right',
  },
  fullDesc: {
    ...Typography.body,
    lineHeight: 22,
  },
  noticeWrap: {
    gap: Spacing.sm,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
  },
  bottomPriceWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  bottomLabel: {
    ...Typography.caption,
  },
  bottomPrice: {
    ...Typography.h3,
    fontWeight: '800',
  },
  bottomBtnWrap: {
    flexShrink: 0,
    minWidth: 168,
  },
});
