import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProductCard } from '@/components/shop/product-card';
import { ShopMobileHeader } from '@/components/shop/shop-mobile-header';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { inventoryApi } from '@/services/api/inventory.api';
import { productApi } from '@/services/api/product.api';
import { Category } from '@/types/category.types';
import { InventoryAvailability } from '@/types/inventory.types';
import { Product, ProductSortOption } from '@/types/product.types';
import { getDefaultVariant, getDiscountPercent } from '@/utils/product-format';

const PAGE_LIMIT = 12;

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
  { value: 'name_asc', label: 'Tên A → Z' },
];

const CATEGORY_ICONS: Array<keyof typeof Ionicons.glyphMap> = [
  'laptop-outline',
  'headset-outline',
  'phone-portrait-outline',
  'watch-outline',
  'home-outline',
  'shirt-outline',
  'sparkles-outline',
  'cube-outline',
];

const WEB_SNAP_SCROLL_STYLE =
  Platform.OS === 'web'
    ? ({
        scrollSnapType: 'x mandatory',
        WebkitOverflowScrolling: 'touch',
      } as unknown as ViewStyle)
    : undefined;

const WEB_SNAP_ITEM_STYLE =
  Platform.OS === 'web'
    ? ({
        scrollSnapAlign: 'start',
      } as unknown as ViewStyle)
    : undefined;

export default function ShopHomeScreen() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ categoryId?: string }>();
  const { width } = useWindowDimensions();

  const isMobileViewport = width < 620;
  const columns = width >= Layout.desktopBreakpoint ? 4 : width >= 620 ? 3 : 2;
  const cardBasis = `${100 / columns}%` as const;
  const horizontalGap = Spacing.sm;

  // Snap interval widths sized smoothly for 375px–430px viewports
  const categoryCardWidth = 108;
  const categoryCardGap = Spacing.sm;
  const carouselCardWidth = isMobileViewport
    ? Math.min(184, Math.max(156, Math.round(width * 0.44)))
    : 210;
  const carouselCardGap = Spacing.sm + 2;

  const [products, setProducts] = useState<Product[]>([]);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, InventoryAvailability>>(
    {},
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest');

  useEffect(() => {
    if (params.categoryId) {
      const parsed = Number(params.categoryId);
      if (Number.isInteger(parsed) && parsed > 0) {
        setSelectedCategoryId(parsed);
        setPage(1);
      }
      router.setParams({ categoryId: undefined });
    }
  }, [params.categoryId, router]);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    let active = true;
    async function loadCategories() {
      try {
        const categoryList = await categoryApi.getList({ isActive: true, sort: 'hierarchy' });
        if (active) {
          setCategories(categoryList);
        }
      } catch {
        // Non-blocking: product list can still load even if categories fail
      }
    }
    void loadCategories();
    return () => {
      active = false;
    };
  }, []);

  const loadShopData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const productRes = await productApi.getList({
        page,
        limit: PAGE_LIMIT,
        isActive: true,
        sort: sortBy,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
      });
      setProducts(productRes.items);
      setTotal(productRes.total);
      setTotalPages(productRes.totalPages);

      const skus = Array.from(
        new Set(productRes.items.flatMap((p) => (p.variants ?? []).map((v) => v.sku).filter(Boolean))),
      );
      if (skus.length > 0) {
        const availList = await inventoryApi.checkAvailability(skus).catch(() => []);
        const nextMap: Record<string, InventoryAvailability> = {};
        for (const row of availList) {
          nextMap[row.sku] = row;
        }
        setAvailabilityMap(nextMap);
      } else {
        setAvailabilityMap({});
      }
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, selectedCategoryId, sortBy]);

  useEffect(() => {
    void loadShopData();
  }, [loadShopData]);

  const rootCategories = useMemo(
    () => categories.filter((c) => !c.parentId),
    [categories],
  );

  const selectedCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId],
  );

  const activeRootCategoryId = selectedCategory?.parentId ?? selectedCategory?.id ?? null;

  const subCategories = useMemo(() => {
    if (!activeRootCategoryId) return [];
    return categories.filter((c) => c.parentId === activeRootCategoryId);
  }, [categories, activeRootCategoryId]);

  const isFiltering = Boolean(debouncedSearch || selectedCategoryId);

  const flashSaleProducts = useMemo(() => {
    const discounted = products.filter((item) => {
      const variant = getDefaultVariant(item.variants ?? []);
      return getDiscountPercent(variant) > 0;
    });
    return (discounted.length > 0 ? discounted : products).slice(0, 6);
  }, [products]);

  const suggestedProducts = useMemo(() => {
    const flashIds = new Set(flashSaleProducts.map((p) => p.id));
    const remaining = products.filter((p) => !flashIds.has(p.id));
    return (remaining.length >= 2 ? remaining : products).slice(0, 6);
  }, [products, flashSaleProducts]);

  const handleSelectCategory = (categoryId: number | null) => {
    setSelectedCategoryId((prev) => (prev === categoryId ? null : categoryId));
    setPage(1);
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
        Platform.OS === 'web' && ({ overflowX: 'hidden' } as unknown as ViewStyle),
      ]}
      edges={['top']}>
      {/* Minimalist Header + Sticky Search Bar */}
      <ShopMobileHeader
        searchValue={search}
        onSearchChange={setSearch}
        onSubmitSearch={() => {
          if (search.trim()) {
            router.push({ pathname: '/(shop)/search', params: { q: search.trim() } });
          }
        }}
        categories={categories}
        onSelectCategory={handleSelectCategory}
        elevated={scrolled}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Spacing['2xl'] + insets.bottom + 24 },
        ]}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 6)}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

        {/* Horizontal Snap Section 1: Featured Categories */}
        {rootCategories.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Danh mục nổi bật
              </Text>
              <TactilePressable
                onPress={() => router.push('/(shop)/categories')}
                minTapTarget
                style={styles.sectionActionBtn}
                accessibilityRole="button"
                accessibilityLabel="Xem tất cả danh mục">
                <Text style={[styles.sectionActionText, { color: colors.primary }]}>
                  Xem tất cả
                </Text>
                <Ionicons name="chevron-forward" size={14} color={colors.primary} />
              </TactilePressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={categoryCardWidth + categoryCardGap}
              snapToAlignment="start"
              style={WEB_SNAP_SCROLL_STYLE}
              contentContainerStyle={styles.snapRow}>
              <TactilePressable
                onPress={() => handleSelectCategory(null)}
                pressScale={0.96}
                style={[
                  styles.featuredCatCard,
                  WEB_SNAP_ITEM_STYLE,
                  Shadows.sm,
                  {
                    width: categoryCardWidth,
                    backgroundColor:
                      selectedCategoryId === null ? colors.primarySoft : colors.surface,
                    borderColor:
                      selectedCategoryId === null ? colors.primary : colors.border,
                  },
                ]}>
                <View
                  style={[
                    styles.featuredCatIcon,
                    {
                      backgroundColor:
                        selectedCategoryId === null
                          ? colors.primary
                          : colors.surfaceElevated,
                    },
                  ]}>
                  <Ionicons
                    name="apps-outline"
                    size={20}
                    color={
                      selectedCategoryId === null ? colors.primaryText : colors.primary
                    }
                  />
                </View>
                <Text
                  style={[
                    styles.featuredCatName,
                    {
                      color:
                        selectedCategoryId === null ? colors.primary : colors.text,
                    },
                  ]}
                  numberOfLines={2}>
                  Tất cả
                </Text>
              </TactilePressable>

              {rootCategories.map((cat, idx) => {
                const active = activeRootCategoryId === cat.id;
                const iconName = CATEGORY_ICONS[idx % CATEGORY_ICONS.length];
                return (
                  <TactilePressable
                    key={cat.id}
                    onPress={() => {
                      if (selectedCategory?.parentId === cat.id) {
                        setSelectedCategoryId(cat.id);
                        setPage(1);
                      } else {
                        handleSelectCategory(cat.id);
                      }
                    }}
                    pressScale={0.96}
                    style={[
                      styles.featuredCatCard,
                      WEB_SNAP_ITEM_STYLE,
                      Shadows.sm,
                      {
                        width: categoryCardWidth,
                        backgroundColor: active ? colors.primarySoft : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}>
                    <View
                      style={[
                        styles.featuredCatIcon,
                        {
                          backgroundColor: active
                            ? colors.primary
                            : colors.surfaceElevated,
                        },
                      ]}>
                      <Ionicons
                        name={iconName}
                        size={20}
                        color={active ? colors.primaryText : colors.primary}
                      />
                    </View>
                    <Text
                      style={[
                        styles.featuredCatName,
                        { color: active ? colors.primary : colors.text },
                      ]}
                      numberOfLines={2}>
                      {cat.name}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>

            {/* Sub-category chips when a parent category with children is selected */}
            {subCategories.length > 0 && activeRootCategoryId ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}>
                <TactilePressable
                  onPress={() => {
                    setSelectedCategoryId(activeRootCategoryId);
                    setPage(1);
                  }}
                  pressScale={0.96}
                  style={[
                    styles.subCatChip,
                    {
                      backgroundColor:
                        selectedCategoryId === activeRootCategoryId
                          ? colors.primary
                          : colors.surface,
                      borderColor:
                        selectedCategoryId === activeRootCategoryId
                          ? colors.primary
                          : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.subCatChipText,
                      {
                        color:
                          selectedCategoryId === activeRootCategoryId
                            ? colors.primaryText
                            : colors.text,
                      },
                    ]}>
                    Tất cả mục này
                  </Text>
                </TactilePressable>

                {subCategories.map((sub) => {
                  const active = selectedCategoryId === sub.id;
                  return (
                    <TactilePressable
                      key={sub.id}
                      onPress={() => {
                        setSelectedCategoryId(
                          active ? activeRootCategoryId : sub.id,
                        );
                        setPage(1);
                      }}
                      pressScale={0.96}
                      style={[
                        styles.subCatChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.subCatChipText,
                          { color: active ? colors.primaryText : colors.text },
                        ]}>
                        {sub.name}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        {/* Active Filter Pill if Child Category or Search Active */}
        {selectedCategory || debouncedSearch ? (
          <View
            style={[
              styles.activeFilterBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={styles.activeFilterInfo}>
              <Ionicons name="funnel-outline" size={16} color={colors.primary} />
              <Text style={[styles.activeFilterText, { color: colors.text }]} numberOfLines={1}>
                {selectedCategory ? `Danh mục: ${selectedCategory.name}` : ''}
                {selectedCategory && debouncedSearch ? ' • ' : ''}
                {debouncedSearch ? `Từ khóa: "${debouncedSearch}"` : ''}
              </Text>
            </View>
            <TactilePressable
              onPress={() => {
                setSelectedCategoryId(null);
                setSearch('');
                setDebouncedSearch('');
                setPage(1);
              }}
              minTapTarget
              style={[styles.clearFilterBtn, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.clearFilterText, { color: colors.primary }]}>Xóa lọc</Text>
            </TactilePressable>
          </View>
        ) : null}

        {/* Horizontal Snap Section 2: Flash Sale (visible on default discovery view) */}
        {!loading && !isFiltering && flashSaleProducts.length > 0 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <View style={styles.flashTitleRow}>
                <View style={[styles.flashBadge, { backgroundColor: colors.errorSoft }]}>
                  <Ionicons name="flash" size={15} color={colors.error} />
                  <Text style={[styles.flashBadgeText, { color: colors.error }]}>
                    FLASH SALE
                  </Text>
                </View>
                <Text style={[styles.sectionSub, { color: colors.textSecondary }]}>
                  Ưu đãi nổi bật
                </Text>
              </View>

              <TactilePressable
                onPress={() => router.push('/(shop)/search')}
                minTapTarget
                style={styles.sectionActionBtn}>
                <Text style={[styles.sectionActionText, { color: colors.primary }]}>
                  Khám phá
                </Text>
                <Ionicons name="chevron-forward" size={14} color={colors.primary} />
              </TactilePressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={carouselCardWidth + carouselCardGap}
              snapToAlignment="start"
              style={WEB_SNAP_SCROLL_STYLE}
              contentContainerStyle={styles.carouselRow}>
              {flashSaleProducts.map((product) => (
                <View
                  key={`flash-${product.id}`}
                  style={[
                    WEB_SNAP_ITEM_STYLE,
                    { width: carouselCardWidth },
                  ]}>
                  <ProductCard
                    compact
                    product={product}
                    availabilityMap={availabilityMap}
                    onPress={() => router.push(`/(shop)/product/${product.id}`)}
                    onAddedToCart={(p) => {
                      setErrorMsg(null);
                      showToast(`Đã thêm "${p.name}" vào giỏ hàng`, 'success');
                    }}
                    onAddToCartError={(msg) => showToast(msg, 'error')}
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Horizontal Snap Section 3: Suggested Products */}
        {!loading && !isFiltering && suggestedProducts.length > 1 ? (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Sản phẩm gợi ý
              </Text>
              <TactilePressable
                onPress={() => router.push('/(shop)/search')}
                minTapTarget
                style={styles.sectionActionBtn}>
                <Text style={[styles.sectionActionText, { color: colors.primary }]}>
                  Tìm thêm
                </Text>
                <Ionicons name="chevron-forward" size={14} color={colors.primary} />
              </TactilePressable>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={carouselCardWidth + carouselCardGap}
              snapToAlignment="start"
              style={WEB_SNAP_SCROLL_STYLE}
              contentContainerStyle={styles.carouselRow}>
              {suggestedProducts.map((product) => (
                <View
                  key={`suggest-${product.id}`}
                  style={[
                    WEB_SNAP_ITEM_STYLE,
                    { width: carouselCardWidth },
                  ]}>
                  <ProductCard
                    compact
                    product={product}
                    availabilityMap={availabilityMap}
                    onPress={() => router.push(`/(shop)/product/${product.id}`)}
                    onAddedToCart={(p) => {
                      setErrorMsg(null);
                      showToast(`Đã thêm "${p.name}" vào giỏ hàng`, 'success');
                    }}
                    onAddToCartError={(msg) => showToast(msg, 'error')}
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Sort & Product Catalog Header */}
        <View style={styles.catalogHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {isFiltering ? 'Kết quả sản phẩm' : 'Tất cả sản phẩm'}
          </Text>
          <Text style={[styles.countText, { color: colors.textSecondary }]}>
            {total} sản phẩm
          </Text>
        </View>

        <View style={styles.sortRow}>
          <ScrollView
            horizontal
            style={styles.sortScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}>
            {SORT_OPTIONS.map((opt) => {
              const active = sortBy === opt.value;
              return (
                <TactilePressable
                  key={opt.value}
                  onPress={() => {
                    setSortBy(opt.value);
                    setPage(1);
                  }}
                  pressScale={0.96}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.sortChipText,
                      { color: active ? colors.primary : colors.textSecondary },
                    ]}>
                    {opt.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Responsive 2-Column Mobile Product Grid */}
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.centerText, { color: colors.textSecondary }]}>
              Đang tải sản phẩm...
            </Text>
          </View>
        ) : products.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Ionicons name="cube-outline" size={38} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Không tìm thấy sản phẩm nào
            </Text>
            <Text style={[styles.centerText, { color: colors.textSecondary }]}>
              Thử chọn danh mục khác hoặc xóa từ khóa tìm kiếm.
            </Text>
            {selectedCategoryId !== null || debouncedSearch ? (
              <AppButton
                title="Xem tất cả sản phẩm"
                variant="secondary"
                onPress={() => {
                  setSelectedCategoryId(null);
                  setSearch('');
                  setDebouncedSearch('');
                  setPage(1);
                }}
              />
            ) : null}
          </View>
        ) : (
          <View style={[styles.grid, { marginHorizontal: -(horizontalGap / 2) }]}>
            {products.map((product) => (
              <View
                key={product.id}
                style={[
                  styles.gridItem,
                  { width: cardBasis, padding: horizontalGap / 2 },
                ]}>
                <ProductCard
                  product={product}
                  availabilityMap={availabilityMap}
                  onPress={() => router.push(`/(shop)/product/${product.id}`)}
                  onAddedToCart={(p) => {
                    setErrorMsg(null);
                    showToast(`Đã thêm "${p.name}" vào giỏ hàng`, 'success');
                  }}
                  onAddToCartError={(msg) => showToast(msg, 'error')}
                />
              </View>
            ))}
          </View>
        )}

        {/* Pagination */}
        {totalPages > 1 ? (
          <View
            style={[
              styles.paginationRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <AppButton
              title="Trước"
              variant="secondary"
              onPress={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
            />
            <Text style={[styles.pageInfo, { color: colors.textSecondary }]}>
              Trang {page} / {totalPages}
            </Text>
            <AppButton
              title="Sau"
              variant="secondary"
              onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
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
  sectionBlock: {
    gap: Spacing.sm,
    minWidth: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    minHeight: 44,
  },
  sectionTitle: {
    ...Typography.h3,
    fontWeight: '700',
  },
  sectionSub: {
    ...Typography.caption,
  },
  sectionActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    paddingHorizontal: Spacing.xs,
  },
  sectionActionText: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '700',
  },
  snapRow: {
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  featuredCatCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
    minHeight: 96,
  },
  featuredCatIcon: {
    width: 42,
    height: 42,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredCatName: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  subCatChip: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
  },
  subCatChipText: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '600',
  },
  flashTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  flashBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  flashBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  carouselRow: {
    gap: Spacing.sm + 2,
    paddingVertical: 2,
  },
  activeFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingLeft: Spacing.md,
    paddingRight: 4,
    paddingVertical: 4,
    minHeight: 48,
  },
  activeFilterInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    flex: 1,
    minWidth: 0,
  },
  activeFilterText: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  clearFilterBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearFilterText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  catalogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  countText: {
    ...Typography.caption,
    fontWeight: '600',
    flexShrink: 0,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  sortScroll: {
    flex: 1,
    minWidth: 0,
  },
  chipsScroll: {
    gap: Spacing.xs + 2,
    paddingVertical: 2,
  },
  sortChip: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
  },
  sortChipText: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '600',
  },
  centerBox: {
    paddingVertical: Spacing['2xl'],
    alignItems: 'center',
    gap: Spacing.md,
  },
  centerText: {
    ...Typography.body,
    textAlign: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyTitle: {
    ...Typography.h3,
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    minWidth: 0,
  },
  paginationRow: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  pageInfo: {
    ...Typography.bodyMedium,
  },
});
