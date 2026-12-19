import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { productApi } from '@/services/api/product.api';
import { Product, ProductVariant } from '@/types/product.types';

function formatMoney(amount: number, currency = 'vnd'): string {
  if (currency.toLowerCase() === 'usd') {
    return `$${(amount / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${amount.toLocaleString('vi-VN')} ₫`;
}

export default function ProductDetailScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [activeImageUrl, setActiveImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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
  };

  const handleAddToCartPress = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return;
    }
    if (!selectedVariant) return;
    setNotice(
      `Đã chọn "${product?.name} (${selectedVariant.name})" • SKU: ${selectedVariant.sku}. Module Giỏ hàng & Đặt đơn sẽ được kết nối ở bước tiếp theo.`,
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      {/* Top Navigation */}
      <View
        style={[
          styles.topBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(shop)'))}
          style={styles.backBtn}
          hitSlop={8}>
          <Ionicons name="arrow-back" size={20} color={colors.text} />
          <Text style={[styles.backText, { color: colors.text }]}>Quay lại</Text>
        </Pressable>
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
                      <Pressable
                        key={url}
                        onPress={() => setActiveImageUrl(url)}
                        style={[
                          styles.thumbBtn,
                          {
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}>
                        <Image source={{ uri: url }} style={styles.thumbImg} />
                      </Pressable>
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
                      <Pressable
                        key={variant.id}
                        onPress={() => handleSelectVariant(variant)}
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
                        </Text>
                      </Pressable>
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

            {notice ? <StatusBanner tone="info" message={notice} /> : null}
          </ScrollView>

          {/* Bottom CTA */}
          <View
            style={[
              styles.bottomBar,
              { backgroundColor: colors.surface, borderTopColor: colors.border },
            ]}>
            <View style={styles.bottomPriceWrap}>
              <Text style={[styles.bottomLabel, { color: colors.textSecondary }]}>
                Giá tạm tính
              </Text>
              <Text style={[styles.bottomPrice, { color: colors.primary }]}>
                {selectedVariant
                  ? formatMoney(selectedVariant.price, selectedVariant.currency)
                  : '--'}
              </Text>
            </View>
            <View style={styles.bottomBtnWrap}>
              <AppButton
                title={isAuthenticated ? 'Thêm vào giỏ hàng' : 'Đăng nhập để mua'}
                onPress={handleAddToCartPress}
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
  },
  topBar: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderBottomWidth: 1,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    alignSelf: 'flex-start',
  },
  backText: {
    ...Typography.bodyMedium,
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
  sectionTitle: {
    ...Typography.h3,
  },
  variantsWrap: {
    gap: Spacing.sm,
  },
  variantChip: {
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
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
  },
  bottomPriceWrap: {
    gap: 2,
  },
  bottomLabel: {
    ...Typography.caption,
  },
  bottomPrice: {
    ...Typography.h3,
  },
  bottomBtnWrap: {
    flex: 1,
    maxWidth: 240,
  },
});
