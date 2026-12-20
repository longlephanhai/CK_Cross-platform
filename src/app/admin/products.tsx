import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { AdminConfirmDeleteModal } from '@/components/admin/confirm-delete-modal';
import { ProductFormModal } from '@/components/admin/product-form-modal';
import { AdminProductListItem } from '@/components/admin/products/product-list-item';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Shadows } from '@/constants/theme';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { productApi } from '@/services/api/product.api';
import { adminProductsStyles as styles } from '@/styles/admin-products.styles';
import { Category } from '@/types/category.types';
import {
  CreateProductRequest,
  Product,
  ProductQueryParams,
  ProductSortOption,
  ProductStatusFilter,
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

export default function AdminProductsScreen() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { setScreenState, registerUiActionHandler } = useAdminAgent();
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
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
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

  useEffect(() => {
    setScreenState('/admin/products', {
      activeFilters: {
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
        sortBy,
      },
      selectedEntity:
        formVisible && editingProduct
          ? { type: 'product', id: editingProduct.id, label: editingProduct.name }
          : undefined,
    });
  }, [debouncedSearch, editingProduct, formVisible, selectedCategoryId, setScreenState, sortBy, statusFilter]);

  useEffect(() => {
    return registerUiActionHandler('/admin/products', async (action) => {
      if (action.type === 'SET_FILTERS' && action.filters) {
        const clear = Boolean(action.filters.clear);
        const nextSearch = clear ? '' : String(action.filters.search ?? '');
        const nextStatus = clear
          ? 'all'
          : ((action.filters.status as ProductStatusFilter | undefined) ?? 'all');
        const nextCatId =
          clear || action.filters.categoryId == null
            ? null
            : Number(action.filters.categoryId) || null;
        const nextSort = clear
          ? 'newest'
          : ((action.filters.sortBy as ProductSortOption | undefined) ?? 'newest');
        setSearch(nextSearch);
        setDebouncedSearch(nextSearch.trim());
        setStatusFilter(nextStatus);
        setSelectedCategoryId(nextCatId);
        setCategoryFilterOpen(false);
        setSortBy(nextSort);
        setPage(1);
        return;
      }

      if (action.type === 'OPEN_MODAL' && action.modal === 'product_form' && action.payload) {
        if (action.payload.mode === 'edit' && action.payload.productId) {
          const id = Number(action.payload.productId);
          try {
            const detail = await productApi.getById(id);
            setEditingProduct(detail);
            setFormVisible(true);
          } catch (error) {
            setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
          }
        } else {
          setEditingProduct(null);
          setFormVisible(true);
        }
        return;
      }

      if (action.type === 'REFRESH_VIEW') {
        await loadData(true);
      }
    });
  }, [loadData, registerUiActionHandler]);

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
    setSelectedIds(allVisibleSelected ? [] : products.map((item) => item.id));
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
          {products.map((product) => (
            <AdminProductListItem
              key={product.id}
              product={product}
              isSelected={selectedIdSet.has(product.id)}
              onToggleSelect={handleToggleSelect}
              onEdit={(item) => void handleOpenEdit(item)}
              onDelete={setDeletingProduct}
            />
          ))}
        </View>
      )}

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

      <ProductFormModal
        visible={formVisible}
        editingProduct={editingProduct}
        categories={categories}
        onClose={() => setFormVisible(false)}
        onSubmit={handleSubmitForm}
      />

      <AdminConfirmDeleteModal
        visible={Boolean(deletingProduct)}
        title="Xác nhận xóa sản phẩm"
        description={`Bạn có chắc muốn xóa sản phẩm "${deletingProduct?.name}" không?`}
        confirmLabel="Xóa sản phẩm"
        loading={deleteLoading}
        onCancel={() => setDeletingProduct(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <AdminConfirmDeleteModal
        visible={bulkDeleteConfirmVisible}
        title="Xác nhận xóa hàng loạt"
        description={`Bạn có chắc muốn xóa ${selectedIds.length} sản phẩm đã chọn không?`}
        confirmLabel={`Xóa (${selectedIds.length})`}
        loading={bulkLoading}
        onCancel={() => setBulkDeleteConfirmVisible(false)}
        onConfirm={() => void handleConfirmBulkDelete()}
      />
    </View>
  );
}
