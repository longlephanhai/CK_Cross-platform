import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { AdminCategoryListItem } from '@/components/admin/categories/category-list-item';
import { CategoryFormModal } from '@/components/admin/category-form-modal';
import { AdminConfirmDeleteModal } from '@/components/admin/confirm-delete-modal';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Shadows } from '@/constants/theme';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { adminCategoriesStyles as styles } from '@/styles/admin-categories.styles';
import {
  Category,
  CategoryLevelFilter,
  CategoryQueryParams,
  CategorySortOption,
  CategoryStatusFilter,
  CreateCategoryRequest,
} from '@/types/category.types';

const SORT_OPTIONS: Array<{ value: CategorySortOption; label: string }> = [
  { value: 'hierarchy', label: 'Phân cấp (Cha → Con)' },
  { value: 'name_asc', label: 'Tên A → Z' },
  { value: 'name_desc', label: 'Tên Z → A' },
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
];

const LEVEL_OPTIONS: Array<{ value: CategoryLevelFilter; label: string }> = [
  { value: 'all', label: 'Tất cả cấp' },
  { value: 'root', label: 'Danh mục gốc' },
  { value: 'child', label: 'Danh mục con' },
];

const STATUS_OPTIONS: Array<{ value: CategoryStatusFilter; label: string }> = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'active', label: 'Hoạt động' },
  { value: 'inactive', label: 'Tạm ẩn' },
];

export default function AdminCategoriesScreen() {
  const { colors } = useTheme();
  const { setScreenState, registerUiActionHandler } = useAdminAgent();
  const { width } = useWindowDimensions();
  const isWide = width >= Layout.desktopBreakpoint;

  const [categories, setCategories] = useState<Category[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CategoryStatusFilter>('all');
  const [levelFilter, setLevelFilter] = useState<CategoryLevelFilter>('all');
  const [sortBy, setSortBy] = useState<CategorySortOption>('hierarchy');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [expandedParentIds, setExpandedParentIds] = useState<number[]>([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkDeleteConfirmVisible, setBulkDeleteConfirmVisible] = useState(false);

  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [formVisible, setFormVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const queryParams = useMemo<CategoryQueryParams>(() => {
    const params: CategoryQueryParams = {
      sort: sortBy,
      level: levelFilter,
    };
    if (debouncedSearch) params.search = debouncedSearch;
    if (statusFilter === 'active') params.isActive = true;
    if (statusFilter === 'inactive') params.isActive = false;
    return params;
  }, [debouncedSearch, levelFilter, sortBy, statusFilter]);

  const hasActiveFilter = Boolean(
    debouncedSearch || statusFilter !== 'all' || levelFilter !== 'all',
  );

  const loadCategories = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [filteredList, fullList] = await Promise.all([
          categoryApi.getList(queryParams),
          hasActiveFilter ? categoryApi.getList() : Promise.resolve(null),
        ]);
        setCategories(filteredList);
        setAllCategories(fullList ?? filteredList);
        setSelectedIds((prev) => {
          const validIds = new Set(filteredList.map((item) => item.id));
          return prev.filter((id) => validIds.has(id));
        });
      } catch (error) {
        setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [hasActiveFilter, queryParams],
  );

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    setScreenState('/admin/categories', {
      activeFilters: {
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
        ...(levelFilter !== 'all' ? { level: levelFilter } : {}),
        sortBy,
      },
      selectedEntity:
        formVisible && editingCategory
          ? { type: 'category', id: editingCategory.id, label: editingCategory.name }
          : undefined,
    });
  }, [debouncedSearch, editingCategory, formVisible, levelFilter, setScreenState, sortBy, statusFilter]);

  useEffect(() => {
    return registerUiActionHandler('/admin/categories', async (action) => {
      if (action.type === 'SET_FILTERS' && action.filters) {
        const clear = Boolean(action.filters.clear);
        const nextSearch = clear ? '' : String(action.filters.search ?? '');
        const nextStatus = clear
          ? 'all'
          : ((action.filters.status as CategoryStatusFilter | undefined) ?? 'all');
        const nextLevel = clear
          ? 'all'
          : ((action.filters.level as CategoryLevelFilter | undefined) ?? 'all');
        const nextSort = clear
          ? 'hierarchy'
          : ((action.filters.sortBy as CategorySortOption | undefined) ?? 'hierarchy');
        setSearch(nextSearch);
        setDebouncedSearch(nextSearch.trim());
        setStatusFilter(nextStatus);
        setLevelFilter(nextLevel);
        setSortBy(nextSort);
        return;
      }

      if (action.type === 'OPEN_MODAL' && action.modal === 'category_form' && action.payload) {
        if (action.payload.mode === 'edit' && action.payload.categoryId) {
          const id = Number(action.payload.categoryId);
          try {
            const detail = await categoryApi.getById(id);
            setEditingCategory(detail);
            setFormVisible(true);
          } catch (error) {
            setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
          }
        } else {
          setEditingCategory(null);
          setFormVisible(true);
        }
        return;
      }

      if (action.type === 'REFRESH_VIEW') {
        await loadCategories(true);
      }
    });
  }, [loadCategories, registerUiActionHandler]);

  const activeCount = useMemo(
    () => allCategories.filter((c) => c.isActive).length,
    [allCategories],
  );

  const visibleIdSet = useMemo(() => new Set(categories.map((c) => c.id)), [categories]);

  const childrenCountMap = useMemo(() => {
    const counts = new Map<number, number>();
    for (const cat of categories) {
      if (cat.parentId && visibleIdSet.has(cat.parentId)) {
        counts.set(cat.parentId, (counts.get(cat.parentId) ?? 0) + 1);
      }
    }
    return counts;
  }, [categories, visibleIdSet]);

  const expandableParentIds = useMemo(
    () => Array.from(childrenCountMap.keys()),
    [childrenCountMap],
  );

  const isHierarchyDropdownActive =
    sortBy === 'hierarchy' && !debouncedSearch && levelFilter !== 'child';

  const expandedParentSet = useMemo(() => new Set(expandedParentIds), [expandedParentIds]);

  const displayedCategories = useMemo(() => {
    if (!isHierarchyDropdownActive) return categories;
    const byId = new Map(categories.map((c) => [c.id, c]));

    const isAncestorCollapsed = (cat: Category): boolean => {
      let currentParentId = cat.parentId;
      const visited = new Set<number>([cat.id]);
      while (currentParentId && byId.has(currentParentId) && !visited.has(currentParentId)) {
        visited.add(currentParentId);
        if (!expandedParentSet.has(currentParentId)) return true;
        currentParentId = byId.get(currentParentId)?.parentId;
      }
      return false;
    };

    return categories.filter((cat) => !isAncestorCollapsed(cat));
  }, [categories, expandedParentSet, isHierarchyDropdownActive]);

  const allExpanded =
    expandableParentIds.length > 0 &&
    expandableParentIds.every((id) => expandedParentSet.has(id));

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const allVisibleSelected =
    displayedCategories.length > 0 &&
    displayedCategories.every((c) => selectedIdSet.has(c.id));

  const handleToggleExpandParent = (parentId: number) => {
    setExpandedParentIds((prev) =>
      prev.includes(parentId) ? prev.filter((id) => id !== parentId) : [...prev, parentId],
    );
  };

  const handleToggleExpandAll = () => {
    setExpandedParentIds(allExpanded ? [] : expandableParentIds);
  };

  const handleToggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleToggleSelectAll = () => {
    setSelectedIds(allVisibleSelected ? [] : displayedCategories.map((c) => c.id));
  };

  const handleResetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatusFilter('all');
    setLevelFilter('all');
    setSortBy('hierarchy');
  };

  const handleOpenCreate = () => {
    setEditingCategory(null);
    setFormVisible(true);
  };

  const handleOpenEdit = (category: Category) => {
    setEditingCategory(category);
    setFormVisible(true);
  };

  const handleSubmitForm = async (payload: CreateCategoryRequest, editingId?: number) => {
    if (editingId !== undefined) {
      await categoryApi.update(editingId, payload);
      setFeedback({ tone: 'success', text: 'Đã cập nhật danh mục thành công.' });
    } else {
      await categoryApi.create(payload);
      setFeedback({ tone: 'success', text: 'Đã tạo danh mục mới thành công.' });
    }
    await loadCategories(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setDeleteLoading(true);
    setFeedback(null);
    try {
      await categoryApi.remove(deletingCategory.id);
      setFeedback({
        tone: 'success',
        text: `Đã xóa danh mục "${deletingCategory.name}".`,
      });
      setSelectedIds((prev) => prev.filter((id) => id !== deletingCategory.id));
      setDeletingCategory(null);
      await loadCategories(true);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
      setDeletingCategory(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleBulkUpdateStatus = async (isActive: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkLoading(true);
    setFeedback(null);
    try {
      const res = await categoryApi.bulkUpdateStatus(selectedIds, isActive);
      setFeedback({
        tone: 'success',
        text: `Đã ${isActive ? 'kích hoạt' : 'tạm ẩn'} ${res.count} danh mục đã chọn.`,
      });
      setSelectedIds([]);
      await loadCategories(true);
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
      const res = await categoryApi.bulkDelete(selectedIds);
      setFeedback({
        tone: 'success',
        text: `Đã xóa ${res.count} danh mục đã chọn.`,
      });
      setSelectedIds([]);
      setBulkDeleteConfirmVisible(false);
      await loadCategories(true);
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
              placeholder="Tìm danh mục theo tên, slug hoặc mô tả..."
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
              onPress={() => loadCategories(true)}
              disabled={refreshing}
            />
            <AppButton title="+ Thêm danh mục" onPress={handleOpenCreate} />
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
                    onPress={() => setSortBy(opt.value)}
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
              {LEVEL_OPTIONS.map((opt) => {
                const active = levelFilter === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setLevelFilter(opt.value)}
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

              {STATUS_OPTIONS.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setStatusFilter(opt.value)}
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

              {hasActiveFilter || sortBy !== 'hierarchy' ? (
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
        </View>

        <View style={styles.statsFooter}>
          <View style={styles.statsRow}>
            <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.statText, { color: colors.textSecondary }]}>
                Tổng: {allCategories.length}
              </Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: colors.successSoft }]}>
              <Text style={[styles.statText, { color: colors.success }]}>
                Hoạt động: {activeCount}
              </Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.statText, { color: colors.textSecondary }]}>
                Tạm ẩn: {allCategories.length - activeCount}
              </Text>
            </View>
            {hasActiveFilter ? (
              <View style={[styles.statPill, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.statText, { color: colors.primary }]}>
                  Đang hiển thị: {categories.length}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.footerActions}>
            {isHierarchyDropdownActive && expandableParentIds.length > 0 ? (
              <Pressable onPress={handleToggleExpandAll} style={styles.selectAllBtn} hitSlop={6}>
                <Ionicons
                  name={allExpanded ? 'chevron-up-circle-outline' : 'chevron-down-circle-outline'}
                  size={19}
                  color={colors.primary}
                />
                <Text style={[styles.selectAllText, { color: colors.primary }]}>
                  {allExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
                </Text>
              </Pressable>
            ) : null}

            {displayedCategories.length > 0 ? (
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
                    ? `Bỏ chọn tất cả (${displayedCategories.length})`
                    : `Chọn tất cả (${displayedCategories.length})`}
                </Text>
              </Pressable>
            ) : null}
          </View>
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
              danh mục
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
            Đang tải danh sách danh mục...
          </Text>
        </View>
      ) : displayedCategories.length === 0 ? (
        <View
          style={[
            styles.stateCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="folder-open-outline" size={36} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {hasActiveFilter ? 'Không tìm thấy danh mục phù hợp' : 'Chưa có danh mục nào'}
          </Text>
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            {hasActiveFilter
              ? 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc hiện tại.'
              : 'Nhấn "+ Thêm danh mục" để tạo danh mục đầu tiên.'}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {displayedCategories.map((cat) => {
            const childCount = childrenCountMap.get(cat.id) ?? 0;
            return (
              <AdminCategoryListItem
                key={cat.id}
                category={cat}
                isSelected={selectedIdSet.has(cat.id)}
                isIndentedChild={
                  sortBy === 'hierarchy' && Boolean(cat.parentId && visibleIdSet.has(cat.parentId))
                }
                isWide={isWide}
                childCount={childCount}
                isExpandable={isHierarchyDropdownActive && childCount > 0}
                isExpanded={expandedParentSet.has(cat.id)}
                onToggleSelect={handleToggleSelect}
                onToggleExpand={handleToggleExpandParent}
                onEdit={handleOpenEdit}
                onDelete={setDeletingCategory}
              />
            );
          })}
        </View>
      )}

      <CategoryFormModal
        visible={formVisible}
        editingCategory={editingCategory}
        categories={allCategories}
        onClose={() => setFormVisible(false)}
        onSubmit={handleSubmitForm}
      />

      <AdminConfirmDeleteModal
        visible={Boolean(deletingCategory)}
        title="Xác nhận xóa danh mục"
        description={`Bạn có chắc muốn xóa danh mục "${deletingCategory?.name}" không?`}
        confirmLabel="Xóa danh mục"
        loading={deleteLoading}
        onCancel={() => setDeletingCategory(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <AdminConfirmDeleteModal
        visible={bulkDeleteConfirmVisible}
        title="Xác nhận xóa hàng loạt"
        description={`Bạn có chắc muốn xóa ${selectedIds.length} danh mục đã chọn không?`}
        confirmLabel={`Xóa (${selectedIds.length})`}
        loading={bulkLoading}
        onCancel={() => setBulkDeleteConfirmVisible(false)}
        onConfirm={() => void handleConfirmBulkDelete()}
      />
    </View>
  );
}
