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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProductCard } from '@/components/shop/product-card';
import { ShopMobileHeader } from '@/components/shop/shop-mobile-header';
import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Layout, Radii, Spacing, Typography } from '@/constants/theme';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { inventoryApi } from '@/services/api/inventory.api';
import { productApi } from '@/services/api/product.api';
import { Category } from '@/types/category.types';
import { InventoryAvailability } from '@/types/inventory.types';
import { Product, ProductSortOption } from '@/types/product.types';

const QUICK_KEYWORDS = ['Laptop', 'Tai nghe', 'Bàn phím', 'Chuột', 'Màn hình', 'Phụ kiện'];

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá tăng dần' },
  { value: 'price_desc', label: 'Giá giảm dần' },
  { value: 'name_asc', label: 'Tên A–Z' },
];

export default function ShopSearchScreen() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ q?: string }>();

  const columns = width >= Layout.desktopBreakpoint ? 4 : width >= 620 ? 3 : 2;
  const horizontalGap = Spacing.sm;
  const cardBasis = `${100 / columns}%` as const;

  const [query, setQuery] = useState(params.q ?? '');
  const [debouncedQuery, setDebouncedQuery] = useState(params.q ?? '');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, InventoryAvailability>>(
    {},
  );
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (typeof params.q === 'string') {
      setQuery(params.q);
      setDebouncedQuery(params.q);
    }
  }, [params.q]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === debouncedQuery) return;
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, debouncedQuery]);

  useEffect(() => {
    let active = true;
    async function loadCategories() {
      try {
        const catRes = await categoryApi.getList({ isActive: true, sort: 'hierarchy' });
        if (active) {
          setCategories(catRes);
        }
      } catch {
        // Non-blocking
      }
    }
    void loadCategories();
    return () => {
      active = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const prodRes = await productApi.getList({
        page: 1,
        limit: 20,
        isActive: true,
        sort: sortBy,
        ...(debouncedQuery ? { search: debouncedQuery } : {}),
        ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
      });
      setProducts(prodRes.items);
      setTotal(prodRes.total);

      const skus = Array.from(
        new Set(prodRes.items.flatMap((p) => (p.variants ?? []).map((v) => v.sku).filter(Boolean))),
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
  }, [debouncedQuery, selectedCategoryId, sortBy]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
        Platform.OS === 'web' && ({ overflowX: 'hidden' } as unknown as object),
      ]}
      edges={['top']}>
      <ShopMobileHeader
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder="Nhập tên sản phẩm, thương hiệu, SKU..."
        categories={categories}
        onSelectCategory={(catId) => setSelectedCategoryId(catId)}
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
        {/* Quick Suggested Keywords */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Từ khóa gợi ý</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}>
            {QUICK_KEYWORDS.map((kw) => {
              const active = query.trim().toLowerCase() === kw.toLowerCase();
              return (
                <TactilePressable
                  key={kw}
                  onPress={() => setQuery(active ? '' : kw)}
                  pressScale={0.95}
                  style={[
                    styles.keywordChip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Ionicons
                    name="trending-up-outline"
                    size={14}
                    color={active ? colors.primaryText : colors.primary}
                  />
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? colors.primaryText : colors.text },
                    ]}>
                    {kw}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Category Filter Strip */}
        {rootCategories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}>
            <TactilePressable
              onPress={() => setSelectedCategoryId(null)}
              pressScale={0.95}
              style={[
                styles.filterChip,
                {
                  backgroundColor:
                    selectedCategoryId === null ? colors.primarySoft : colors.surface,
                  borderColor:
                    selectedCategoryId === null ? colors.primary : colors.border,
                },
              ]}>
              <Text
                style={[
                  styles.chipText,
                  { color: selectedCategoryId === null ? colors.primary : colors.text },
                ]}>
                Tất cả ngành hàng
              </Text>
            </TactilePressable>

            {rootCategories.map((cat) => {
              const active = activeRootCategoryId === cat.id;
              return (
                <TactilePressable
                  key={cat.id}
                  onPress={() => {
                    if (selectedCategory?.parentId === cat.id) {
                      setSelectedCategoryId(cat.id);
                    } else {
                      setSelectedCategoryId(active ? null : cat.id);
                    }
                  }}
                  pressScale={0.95}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? colors.primary : colors.text },
                    ]}>
                    {cat.name}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        ) : null}

        {subCategories.length > 0 && activeRootCategoryId ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}>
            <TactilePressable
              onPress={() => setSelectedCategoryId(activeRootCategoryId)}
              pressScale={0.95}
              style={[
                styles.filterChip,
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
                  styles.chipText,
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
                  onPress={() =>
                    setSelectedCategoryId(active ? activeRootCategoryId : sub.id)
                  }
                  pressScale={0.95}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? colors.primaryText : colors.text },
                    ]}>
                    {sub.name}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Sort & Result Count */}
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
                  onPress={() => setSortBy(opt.value)}
                  pressScale={0.95}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: active ? colors.primaryText : colors.textSecondary },
                    ]}>
                    {opt.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.countText, { color: colors.textSecondary }]}>
            {total} kết quả
          </Text>
        </View>

        {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.centerText, { color: colors.textSecondary }]}>
              Đang tìm kiếm sản phẩm...
            </Text>
          </View>
        ) : products.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <Ionicons name="search-outline" size={38} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Không tìm thấy kết quả phù hợp
            </Text>
            <Text style={[styles.centerText, { color: colors.textSecondary }]}>
              Thử từ khóa ngắn gọn hơn hoặc bỏ bộ lọc danh mục hiện tại.
            </Text>
            <TactilePressable
              onPress={() => {
                setQuery('');
                setDebouncedQuery('');
                setSelectedCategoryId(null);
              }}
              style={[
                styles.resetBtn,
                { backgroundColor: colors.primarySoft, borderColor: colors.primary },
              ]}>
              <Text style={[styles.resetBtnText, { color: colors.primary }]}>
                Đặt lại bộ lọc
              </Text>
            </TactilePressable>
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
    gap: Spacing.xs + 2,
  },
  sectionTitle: {
    ...Typography.label,
  },
  chipsScroll: {
    gap: Spacing.xs + 2,
    paddingVertical: 2,
  },
  keywordChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
  },
  filterChip: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minWidth: 0,
  },
  sortScroll: {
    flex: 1,
    minWidth: 0,
  },
  sortChip: {
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
  },
  chipText: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '600',
  },
  countText: {
    ...Typography.caption,
    fontWeight: '700',
    flexShrink: 0,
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
  resetBtn: {
    minHeight: 44,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    ...Typography.button,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItem: {
    minWidth: 0,
  },
});
