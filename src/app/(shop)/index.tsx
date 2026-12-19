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
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { productApi } from '@/services/api/product.api';
import { Category } from '@/types/category.types';
import { Product, ProductSortOption, ProductVariant } from '@/types/product.types';

const PAGE_LIMIT = 12;

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
  { value: 'name_asc', label: 'Tên A → Z' },
];

function formatMoney(amount: number, currency = 'vnd'): string {
  if (currency.toLowerCase() === 'usd') {
    return `$${(amount / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `${amount.toLocaleString('vi-VN')} ₫`;
}

function getDefaultVariant(variants: ProductVariant[]): ProductVariant | null {
  if (!variants || variants.length === 0) return null;
  return variants.find((v) => v.isDefault && v.isActive) ?? variants.find((v) => v.isDefault) ?? variants[0];
}

export default function ShopHomeScreen() {
  const { colors } = useTheme();
  const { isAuthenticated, isStaffOrAdmin, profile, user } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ categoryId?: string }>();
  const { width } = useWindowDimensions();

  const columns = width >= Layout.desktopBreakpoint ? 4 : width >= 620 ? 3 : 2;
  const cardBasis = `${100 / columns}%` as const;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    }
  }, [params.categoryId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadShopData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [productRes, categoryList] = await Promise.all([
        productApi.getList({
          page,
          limit: PAGE_LIMIT,
          isActive: true,
          sort: sortBy,
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
          ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
        }),
        categoryApi.getList({ isActive: true, sort: 'hierarchy' }),
      ]);
      setProducts(productRes.items);
      setTotal(productRes.total);
      setTotalPages(productRes.totalPages);
      setCategories(categoryList);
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

  const displayName =
    [profile?.lastName, profile?.firstName].filter(Boolean).join(' ') ||
    user?.name ||
    user?.email ||
    'Tài khoản';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Top Bar */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <View style={styles.headerTopRow}>
          <View style={styles.brandWrap}>
            <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
              <Ionicons name="bag-handle-outline" size={18} color={colors.primaryText} />
            </View>
            <View>
              <Text style={[styles.brandTitle, { color: colors.text }]}>E-Shop</Text>
              <Text style={[styles.brandSub, { color: colors.textSecondary }]}>
                Mua sắm đa ngành hàng
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            {isStaffOrAdmin ? (
              <Pressable
                onPress={() => router.push('/admin')}
                style={[
                  styles.headerPill,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <Ionicons name="shield-outline" size={15} color={colors.text} />
                <Text style={[styles.headerPillText, { color: colors.text }]}>Admin</Text>
              </Pressable>
            ) : null}

            {isAuthenticated ? (
              <Pressable
                onPress={() => router.push('/(shop)/profile')}
                style={[
                  styles.headerPill,
                  { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                ]}>
                <Ionicons name="person-circle-outline" size={16} color={colors.primary} />
                <Text
                  style={[styles.headerPillText, { color: colors.primary }]}
                  numberOfLines={1}>
                  {displayName}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => router.push('/(auth)/login')}
                style={[
                  styles.headerPill,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}>
                <Ionicons name="log-in-outline" size={16} color={colors.primaryText} />
                <Text style={[styles.headerPillText, { color: colors.primaryText }]}>
                  Đăng nhập
                </Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Search Input */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm sản phẩm, thương hiệu hoặc mã SKU..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {search ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Category Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}>
          <Pressable
            onPress={() => {
              setSelectedCategoryId(null);
              setPage(1);
            }}
            style={[
              styles.catChip,
              {
                backgroundColor:
                  selectedCategoryId === null ? colors.primary : colors.surface,
                borderColor: selectedCategoryId === null ? colors.primary : colors.border,
              },
            ]}>
            <Text
              style={[
                styles.catChipText,
                { color: selectedCategoryId === null ? colors.primaryText : colors.text },
              ]}>
              Tất cả
            </Text>
          </Pressable>

          {selectedCategory && selectedCategory.parentId ? (
            <Pressable
              onPress={() => {
                setSelectedCategoryId(null);
                setPage(1);
              }}
              style={[
                styles.catChip,
                { backgroundColor: colors.primary, borderColor: colors.primary },
              ]}>
              <Text style={[styles.catChipText, { color: colors.primaryText }]}>
                {selectedCategory.name} ×
              </Text>
            </Pressable>
          ) : null}

          {rootCategories.map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => {
                  setSelectedCategoryId(active ? null : cat.id);
                  setPage(1);
                }}
                style={[
                  styles.catChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.catChipText,
                    { color: active ? colors.primaryText : colors.text },
                  ]}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Sort & Count Row */}
        <View style={styles.sortRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}>
            {SORT_OPTIONS.map((opt) => {
              const active = sortBy === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    setSortBy(opt.value);
                    setPage(1);
                  }}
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
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={[styles.countText, { color: colors.textSecondary }]}>
            {total} sản phẩm
          </Text>
        </View>

        {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

        {/* Product Grid */}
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
          <View style={styles.grid}>
            {products.map((product) => {
              const variant = getDefaultVariant(product.variants ?? []);
              const thumb =
                product.thumbnailUrl || product.images?.[0]?.url || variant?.imageUrl;
              const hasDiscount = Boolean(
                variant?.compareAtPrice && variant.compareAtPrice > variant.price,
              );
              const discountPct =
                hasDiscount && variant?.compareAtPrice
                  ? Math.round(
                      ((variant.compareAtPrice - variant.price) / variant.compareAtPrice) * 100,
                    )
                  : 0;

              return (
                <View key={product.id} style={[styles.gridItem, { width: cardBasis }]}>
                  <Pressable
                    onPress={() => router.push(`/(shop)/product/${product.id}`)}
                    style={({ pressed }) => [
                      styles.productCard,
                      Shadows.sm,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        opacity: pressed ? 0.92 : 1,
                      },
                    ]}>
                    <View
                      style={[
                        styles.imageWrap,
                        { backgroundColor: colors.surfaceElevated },
                      ]}>
                      {thumb ? (
                        <Image
                          source={{ uri: thumb }}
                          style={styles.productImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <Ionicons name="cube-outline" size={34} color={colors.primary} />
                      )}
                      {discountPct > 0 ? (
                        <View
                          style={[styles.discountBadge, { backgroundColor: colors.error }]}>
                          <Text style={styles.discountText}>-{discountPct}%</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.productBody}>
                      <Text
                        style={[styles.productMeta, { color: colors.textMuted }]}
                        numberOfLines={1}>
                        {product.brand || product.category?.name || 'Sản phẩm'}
                      </Text>

                      <Text
                        style={[styles.productName, { color: colors.text }]}
                        numberOfLines={2}>
                        {product.name}
                      </Text>

                      {variant ? (
                        <View style={styles.priceBlock}>
                          <Text style={[styles.priceText, { color: colors.primary }]}>
                            {formatMoney(variant.price, variant.currency)}
                          </Text>
                          {hasDiscount && variant.compareAtPrice ? (
                            <Text
                              style={[styles.compareText, { color: colors.textMuted }]}>
                              {formatMoney(variant.compareAtPrice, variant.currency)}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}

                      {(product.variants?.length ?? 0) > 1 ? (
                        <Text style={[styles.variantHint, { color: colors.textSecondary }]}>
                          {product.variants.length} phiên bản
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                </View>
              );
            })}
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
  },
  header: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.sm + 2,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  brandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    ...Typography.h3,
  },
  brandSub: {
    ...Typography.caption,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  headerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    maxWidth: 160,
  },
  headerPillText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 42,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    paddingVertical: Spacing.xs + 2,
    outlineStyle: 'none' as unknown as undefined,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
    paddingBottom: Spacing['2xl'],
    maxWidth: Layout.contentMaxWidth,
    width: '100%',
    alignSelf: 'center',
  },
  chipsScroll: {
    gap: Spacing.xs + 2,
    paddingVertical: 2,
  },
  catChip: {
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
  },
  catChipText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sortChip: {
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs + 1,
  },
  sortChipText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  countText: {
    ...Typography.caption,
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
    marginHorizontal: -Spacing.xs,
  },
  gridItem: {
    padding: Spacing.xs,
  },
  productCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  imageWrap: {
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  discountBadge: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    borderRadius: Radii.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  productBody: {
    padding: Spacing.md,
    gap: 4,
  },
  productMeta: {
    ...Typography.caption,
    fontWeight: '600',
  },
  productName: {
    ...Typography.bodyMedium,
    minHeight: 42,
  },
  priceBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
    marginTop: 2,
  },
  priceText: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  compareText: {
    ...Typography.caption,
    textDecorationLine: 'line-through',
  },
  variantHint: {
    ...Typography.caption,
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
