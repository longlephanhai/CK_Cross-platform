import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { ProductFormModal } from '@/components/admin/product-form-modal';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { productApi } from '@/services/api/product.api';
import { Category } from '@/types/category.types';
import {
  CreateProductRequest,
  Product,
  ProductQueryParams,
  ProductSortOption,
  ProductStatusFilter,
  ProductVariant,
} from '@/types/product.types';

const PAGE_LIMIT = 10;

const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'name_asc', label: 'Tên A → Z' },
  { value: 'price_asc', label: 'Giá tăng dần' },
  { value: 'price_desc', label: 'Giá giảm dần' },
];

const STATUS_OPTIONS: Array<{ value: ProductStatusFilter; label: string }> = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'active', label: 'Hoạt động' },
  { value: 'inactive', label: 'Tạm ẩn' },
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
  return variants.find((v) => v.isDefault) ?? variants[0];
}

export default function AdminProductsScreen() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= Layout.desktopBreakpoint;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [categoryFilterOpen, setCategoryFilterOpen] = useState(false);
  const [categoryFilterSearch, setCategoryFilterSearch] = useState('');
  const [sortBy, setSortBy] = useState<ProductSortOption>('newest');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkDeleteConfirmVisible, setBulkDeleteConfirmVisible] = useState(false);

  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [formVisible, setFormVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const queryParams = useMemo<ProductQueryParams>(() => {
    const params: ProductQueryParams = {
      page,
      limit: PAGE_LIMIT,
      sort: sortBy,
    };
    if (debouncedSearch) params.search = debouncedSearch;
    if (selectedCategoryId && selectedCategoryId > 0) params.categoryId = selectedCategoryId;
    if (statusFilter === 'active') params.isActive = true;
    if (statusFilter === 'inactive') params.isActive = false;
    return params;
  }, [debouncedSearch, page, selectedCategoryId, sortBy, statusFilter]);

  const hasActiveFilter = Boolean(
    debouncedSearch || statusFilter !== 'all' || selectedCategoryId !== null,
  );

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const [productRes, categoryList] = await Promise.all([
          productApi.getList(queryParams),
          categoryApi.getList({ sort: 'hierarchy' }),
        ]);
        setProducts(productRes.items);
        setTotal(productRes.total);
        setTotalPages(productRes.totalPages);
        setCategories(categoryList);
        setSelectedIds((prev) => {
          const validIds = new Set(productRes.items.map((item) => item.id));
          return prev.filter((id) => validIds.has(id));
        });
      } catch (error) {
        setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [queryParams],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedCategoryFilter = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId],
  );

  const filteredCategoryOptions = useMemo(() => {
    const q = categoryFilterSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q),
    );
  }, [categories, categoryFilterSearch]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allVisibleSelected =
    products.length > 0 && products.every((item) => selectedIdSet.has(item.id));

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds(products.map((item) => item.id));
  };

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setSelectedCategoryId(null);
    setCategoryFilterOpen(false);
    setSortBy('newest');
    setPage(1);
  };

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setFormVisible(true);
  };

  const handleOpenEdit = async (product: Product) => {
    setFeedback(null);
    try {
      const detail = await productApi.getById(product.id);
      setEditingProduct(detail);
      setFormVisible(true);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
    }
  };

  const handleSubmitForm = async (payload: CreateProductRequest, editingId?: number) => {
    if (editingId !== undefined) {
      await productApi.update(editingId, payload);
      setFeedback({ tone: 'success', text: 'Đã cập nhật sản phẩm thành công.' });
      showToast('Đã cập nhật sản phẩm thành công.', 'success');
    } else {
      await productApi.create(payload);
      setFeedback({ tone: 'success', text: 'Đã tạo sản phẩm mới thành công.' });
      showToast('Đã tạo sản phẩm mới thành công.', 'success');
    }
    await loadData(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleteLoading(true);
    setFeedback(null);
    try {
      await productApi.remove(deletingProduct.id);
      const text = `Đã xóa sản phẩm "${deletingProduct.name}".`;
      setFeedback({ tone: 'success', text });
      showToast(text, 'success');
      setSelectedIds((prev) => prev.filter((id) => id !== deletingProduct.id));
      setDeletingProduct(null);
      await loadData(true);
    } catch (error) {
      const err = extractApiErrorMessage(error);
      setFeedback({ tone: 'error', text: err });
      showToast(err, 'error');
      setDeletingProduct(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleBulkUpdateStatus = async (isActive: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkLoading(true);
    setFeedback(null);
    try {
      await Promise.all(selectedIds.map((id) => productApi.update(id, { isActive })));
      setFeedback({
        tone: 'success',
        text: `Đã ${isActive ? 'kích hoạt' : 'tạm ẩn'} ${selectedIds.length} sản phẩm đã chọn.`,
      });
      setSelectedIds([]);
      await loadData(true);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setBulkLoading(false);
    }
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBulkLoading(true);
    setFeedback(null);
    try {
      await Promise.all(selectedIds.map((id) => productApi.remove(id)));
      setFeedback({
        tone: 'success',
        text: `Đã xóa ${selectedIds.length} sản phẩm đã chọn.`,
      });
      setSelectedIds([]);
      setBulkDeleteConfirmVisible(false);
      await loadData(true);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
      setBulkDeleteConfirmVisible(false);
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Toolbar */}
      <View
        style={[
          styles.toolbarCard,
          Shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={[styles.toolbarRow, !isWide && styles.toolbarColumn]}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm sản phẩm theo tên, thương hiệu hoặc mã SKU..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.toolbarActions}>
            <AppButton
              title={refreshing ? 'Đang tải...' : 'Làm mới'}
              variant="secondary"
              onPress={() => loadData(true)}
              disabled={refreshing}
            />
            <AppButton title="+ Thêm sản phẩm" onPress={handleOpenCreate} />
          </View>
        </View>

        {/* Sort & Filters */}
        <View style={styles.controlsSection}>
          <View style={styles.controlGroup}>
            <Text style={[styles.controlLabel, { color: colors.textSecondary }]}>Sắp xếp:</Text>
            <View style={styles.chipsRow}>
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
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.surfaceElevated,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.primary : colors.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.controlGroup}>
            <Text style={[styles.controlLabel, { color: colors.textSecondary }]}>Lọc:</Text>
            <View style={styles.chipsRow}>
              {STATUS_OPTIONS.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      setStatusFilter(opt.value);
                      setPage(1);
                    }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.primarySoft : colors.surfaceElevated,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.primary : colors.textSecondary },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() => setCategoryFilterOpen((prev) => !prev)}
                style={[
                  styles.filterChip,
                  styles.categoryFilterTrigger,
                  {
                    backgroundColor:
                      selectedCategoryId !== null ? colors.primarySoft : colors.surfaceElevated,
                    borderColor:
                      selectedCategoryId !== null || categoryFilterOpen
                        ? colors.primary
                        : colors.border,
                  },
                ]}>
                <Ionicons
                  name="folder-outline"
                  size={14}
                  color={selectedCategoryId !== null ? colors.primary : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    { color: selectedCategoryId !== null ? colors.primary : colors.textSecondary },
                  ]}>
                  {selectedCategoryFilter
                    ? `Danh mục: ${selectedCategoryFilter.name}`
                    : 'Tất cả danh mục'}
                </Text>
                <Ionicons
                  name={categoryFilterOpen ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={selectedCategoryId !== null ? colors.primary : colors.textSecondary}
                />
              </Pressable>

              {hasActiveFilter || sortBy !== 'newest' ? (
                <Pressable
                  onPress={handleResetFilters}
                  style={[
                    styles.filterChip,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.filterChipText, { color: colors.text }]}>Đặt lại</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {categoryFilterOpen ? (
            <View
              style={[
                styles.dropdownMenu,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}>
              <View
                style={[
                  styles.dropdownSearchBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Ionicons name="search-outline" size={16} color={colors.textMuted} />
                <TextInput
                  value={categoryFilterSearch}
                  onChangeText={setCategoryFilterSearch}
                  placeholder="Tìm danh mục để lọc..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.dropdownSearchInput, { color: colors.text }]}
                />
                {categoryFilterSearch ? (
                  <Pressable onPress={() => setCategoryFilterSearch('')} hitSlop={6}>
                    <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                style={styles.dropdownList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled">
                <Pressable
                  onPress={() => {
                    setSelectedCategoryId(null);
                    setCategoryFilterOpen(false);
                    setPage(1);
                  }}
                  style={[
                    styles.dropdownOption,
                    selectedCategoryId === null && { backgroundColor: colors.primarySoft },
                  ]}>
                  <Text
                    style={[
                      styles.dropdownOptionText,
                      {
                        color: selectedCategoryId === null ? colors.primary : colors.text,
                        fontWeight: selectedCategoryId === null ? '600' : '400',
                      },
                    ]}>
                    Tất cả danh mục
                  </Text>
                  {selectedCategoryId === null ? (
                    <Ionicons name="checkmark" size={16} color={colors.primary} />
                  ) : null}
                </Pressable>

                {filteredCategoryOptions.map((cat) => {
                  const selected = selectedCategoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => {
                        setSelectedCategoryId(cat.id);
                        setCategoryFilterOpen(false);
                        setPage(1);
                      }}
                      style={[
                        styles.dropdownOption,
                        selected && { backgroundColor: colors.primarySoft },
                      ]}>
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          {
                            color: selected ? colors.primary : colors.text,
                            fontWeight: selected ? '600' : '400',
                          },
                        ]}>
                        {cat.parent ? `${cat.parent.name} → ${cat.name}` : cat.name}
                      </Text>
                      {selected ? (
                        <Ionicons name="checkmark" size={16} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </View>

        <View style={styles.statsFooter}>
          <View style={styles.statsRow}>
            <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.statText, { color: colors.textSecondary }]}>
                Tổng: {total} sản phẩm
              </Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.statText, { color: colors.primary }]}>
                Trang: {totalPages > 0 ? page : 0} / {totalPages}
              </Text>
            </View>
          </View>

          {products.length > 0 ? (
            <Pressable onPress={handleToggleSelectAll} style={styles.selectAllBtn} hitSlop={6}>
              <Ionicons
                name={allVisibleSelected ? 'checkbox' : 'square-outline'}
                size={20}
                color={allVisibleSelected ? colors.primary : colors.textSecondary}
              />
              <Text
                style={[
                  styles.selectAllText,
                  { color: allVisibleSelected ? colors.primary : colors.textSecondary },
                ]}>
                {allVisibleSelected
                  ? `Bỏ chọn trang này (${products.length})`
                  : `Chọn trang này (${products.length})`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Bulk Bar */}
      {selectedIds.length > 0 ? (
        <View
          style={[
            styles.bulkBar,
            Shadows.sm,
            { backgroundColor: colors.primarySoft, borderColor: colors.primary },
          ]}>
          <View style={styles.bulkInfo}>
            <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
            <Text style={[styles.bulkText, { color: colors.text }]}>
              Đã chọn{' '}
              <Text style={{ color: colors.primary, fontWeight: '700' }}>
                {selectedIds.length}
              </Text>{' '}
              sản phẩm
            </Text>
            <Pressable onPress={() => setSelectedIds([])} hitSlop={6}>
              <Text style={[styles.clearSelectionText, { color: colors.primary }]}>Bỏ chọn</Text>
            </Pressable>
          </View>

          <View style={styles.bulkActions}>
            <AppButton
              title="Hiện"
              variant="secondary"
              onPress={() => handleBulkUpdateStatus(true)}
              disabled={bulkLoading}
            />
            <AppButton
              title="Tạm ẩn"
              variant="secondary"
              onPress={() => handleBulkUpdateStatus(false)}
              disabled={bulkLoading}
            />
            <AppButton
              title={`Xóa (${selectedIds.length})`}
              variant="danger"
              onPress={() => setBulkDeleteConfirmVisible(true)}
              disabled={bulkLoading}
            />
          </View>
        </View>
      ) : null}

      {feedback ? <StatusBanner tone={feedback.tone} message={feedback.text} /> : null}

      {/* Product List */}
      {loading ? (
        <View
          style={[
            styles.stateCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            Đang tải danh sách sản phẩm...
          </Text>
        </View>
      ) : products.length === 0 ? (
        <View
          style={[
            styles.stateCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="cube-outline" size={36} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {hasActiveFilter ? 'Không tìm thấy sản phẩm phù hợp' : 'Chưa có sản phẩm nào'}
          </Text>
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            {hasActiveFilter
              ? 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc hiện tại.'
              : 'Nhấn "+ Thêm sản phẩm" để tạo sản phẩm đầu tiên.'}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {products.map((product) => {
            const isSelected = selectedIdSet.has(product.id);
            const defaultVariant = getDefaultVariant(product.variants ?? []);
            const variantCount = product.variants?.length ?? 0;
            const thumb = product.thumbnailUrl || product.images?.[0]?.url || defaultVariant?.imageUrl;

            return (
              <View
                key={product.id}
                style={[
                  styles.itemCard,
                  Shadows.sm,
                  {
                    backgroundColor: isSelected ? colors.primarySoft : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}>
                <View style={styles.itemMain}>
                  <Pressable
                    onPress={() => handleToggleSelect(product.id)}
                    hitSlop={8}
                    style={styles.checkboxBtn}>
                    <Ionicons
                      name={isSelected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={isSelected ? colors.primary : colors.textMuted}
                    />
                  </Pressable>

                  {thumb ? (
                    <Image source={{ uri: thumb }} style={styles.thumb} />
                  ) : (
                    <View
                      style={[
                        styles.thumbPlaceholder,
                        { backgroundColor: colors.primarySoft },
                      ]}>
                      <Ionicons name="cube-outline" size={22} color={colors.primary} />
                    </View>
                  )}

                  <View style={styles.itemInfo}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.itemName, { color: colors.text }]}>{product.name}</Text>

                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: product.isActive
                              ? colors.successSoft
                              : colors.surfaceElevated,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.badgeText,
                            { color: product.isActive ? colors.success : colors.textSecondary },
                          ]}>
                          {product.isActive ? 'Hoạt động' : 'Tạm ẩn'}
                        </Text>
                      </View>

                      {product.category ? (
                        <View
                          style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
                          <Text style={[styles.badgeText, { color: colors.primary }]}>
                            {product.category.name}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.priceRow}>
                      {defaultVariant ? (
                        <>
                          <Text style={[styles.priceText, { color: colors.primary }]}>
                            {formatMoney(defaultVariant.price, defaultVariant.currency)}
                          </Text>
                          {defaultVariant.compareAtPrice &&
                          defaultVariant.compareAtPrice > defaultVariant.price ? (
                            <Text style={[styles.comparePrice, { color: colors.textMuted }]}>
                              {formatMoney(
                                defaultVariant.compareAtPrice,
                                defaultVariant.currency,
                              )}
                            </Text>
                          ) : null}
                          <Text style={[styles.metaInline, { color: colors.textSecondary }]}>
                            • {defaultVariant.unit} • VAT {defaultVariant.vatRate}%
                          </Text>
                        </>
                      ) : null}
                    </View>

                    <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                      /{product.slug}
                      {product.brand ? `  •  Thương hiệu: ${product.brand}` : ''}
                      {defaultVariant ? `  •  SKU: ${defaultVariant.sku}` : ''}
                      {variantCount > 1 ? ` (+${variantCount - 1} biến thể)` : ''}
                    </Text>

                    {product.shortDescription ? (
                      <Text
                        style={[styles.itemDesc, { color: colors.textSecondary }]}
                        numberOfLines={2}>
                        {product.shortDescription}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.itemActions}>
                  <Pressable
                    onPress={() => handleOpenEdit(product)}
                    style={({ pressed }) => [
                      styles.iconBtn,
                      {
                        backgroundColor: pressed ? colors.primarySoft : colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Ionicons name="create-outline" size={16} color={colors.primary} />
                    <Text style={[styles.iconBtnText, { color: colors.primary }]}>Sửa</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setDeletingProduct(product)}
                    style={({ pressed }) => [
                      styles.iconBtn,
                      {
                        backgroundColor: pressed ? colors.errorSoft : colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Ionicons name="trash-outline" size={16} color={colors.error} />
                    <Text style={[styles.iconBtnText, { color: colors.error }]}>Xóa</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <View
          style={[
            styles.paginationCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <AppButton
            title="Trang trước"
            variant="secondary"
            onPress={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
          />
          <Text style={[styles.paginationText, { color: colors.textSecondary }]}>
            Trang {page} / {totalPages} ({total} sản phẩm)
          </Text>
          <AppButton
            title="Trang sau"
            variant="secondary"
            onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
          />
        </View>
      ) : null}

      {/* Create / Edit Modal */}
      <ProductFormModal
        visible={formVisible}
        editingProduct={editingProduct}
        categories={categories}
        onClose={() => setFormVisible(false)}
        onSubmit={handleSubmitForm}
      />

      {/* Single Delete Confirmation */}
      <Modal
        visible={Boolean(deletingProduct)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeletingProduct(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.confirmDialog,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.warnIcon, { backgroundColor: colors.errorSoft }]}>
              <Ionicons name="trash-outline" size={24} color={colors.error} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.text }]}>
              Xác nhận xóa sản phẩm
            </Text>
            <Text style={[styles.confirmDesc, { color: colors.textSecondary }]}>
              Bạn có chắc muốn xóa sản phẩm &quot;{deletingProduct?.name}&quot; không?
            </Text>
            <View style={styles.confirmActions}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setDeletingProduct(null)}
                disabled={deleteLoading}
              />
              <AppButton
                title="Xóa sản phẩm"
                variant="danger"
                onPress={handleConfirmDelete}
                loading={deleteLoading}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Bulk Delete Confirmation */}
      <Modal
        visible={bulkDeleteConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBulkDeleteConfirmVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.confirmDialog,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.warnIcon, { backgroundColor: colors.errorSoft }]}>
              <Ionicons name="trash-outline" size={24} color={colors.error} />
            </View>
            <Text style={[styles.confirmTitle, { color: colors.text }]}>
              Xác nhận xóa hàng loạt
            </Text>
            <Text style={[styles.confirmDesc, { color: colors.textSecondary }]}>
              Bạn có chắc muốn xóa {selectedIds.length} sản phẩm đã chọn không?
            </Text>
            <View style={styles.confirmActions}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setBulkDeleteConfirmVisible(false)}
                disabled={bulkLoading}
              />
              <AppButton
                title={`Xóa (${selectedIds.length})`}
                variant="danger"
                onPress={handleConfirmBulkDelete}
                loading={bulkLoading}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.lg,
  },
  toolbarCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  toolbarColumn: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 44,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    paddingVertical: Spacing.sm,
    outlineStyle: 'none' as unknown as undefined,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  controlsSection: {
    gap: Spacing.sm,
  },
  controlGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  controlLabel: {
    ...Typography.caption,
    fontWeight: '600',
    minWidth: 56,
  },
  chipsRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 1,
  },
  categoryFilterTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  filterChipText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  dropdownMenu: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.sm,
    gap: Spacing.sm,
  },
  dropdownSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm + 2,
    minHeight: 38,
    gap: Spacing.xs + 2,
  },
  dropdownSearchInput: {
    flex: 1,
    ...Typography.body,
    paddingVertical: Spacing.xs,
    outlineStyle: 'none' as unknown as undefined,
  },
  dropdownList: {
    maxHeight: 190,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
    gap: Spacing.sm,
  },
  dropdownOptionText: {
    ...Typography.body,
  },
  statsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statPill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 1,
    borderRadius: Radii.full,
  },
  statText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  selectAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingVertical: Spacing.xs,
  },
  selectAllText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  bulkBar: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  bulkInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  bulkText: {
    ...Typography.body,
  },
  clearSelectionText: {
    ...Typography.caption,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  bulkActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  stateCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  emptyTitle: {
    ...Typography.h3,
    textAlign: 'center',
  },
  stateText: {
    ...Typography.body,
    textAlign: 'center',
  },
  list: {
    gap: Spacing.md,
  },
  itemCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  itemMain: {
    flex: 1,
    minWidth: 240,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  checkboxBtn: {
    paddingTop: 14,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
  },
  thumbPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  itemName: {
    ...Typography.h3,
  },
  badge: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  badgeText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  priceText: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  comparePrice: {
    ...Typography.caption,
    textDecorationLine: 'line-through',
  },
  metaInline: {
    ...Typography.caption,
  },
  itemMeta: {
    ...Typography.caption,
  },
  itemDesc: {
    ...Typography.body,
    marginTop: 2,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  iconBtnText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  paginationCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  paginationText: {
    ...Typography.bodyMedium,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  confirmDialog: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  warnIcon: {
    width: 52,
    height: 52,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    ...Typography.h3,
    textAlign: 'center',
  },
  confirmDesc: {
    ...Typography.body,
    textAlign: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
});
