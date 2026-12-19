import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { CategoryFormModal } from '@/components/admin/category-form-modal';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { categoryApi } from '@/services/api/category.api';
import { extractApiErrorMessage } from '@/services/api/client';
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
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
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
    if (!isHierarchyDropdownActive) {
      return categories;
    }

    const byId = new Map(categories.map((c) => [c.id, c]));

    const isAncestorCollapsed = (cat: Category): boolean => {
      let currentParentId = cat.parentId;
      const visited = new Set<number>([cat.id]);
      while (currentParentId && byId.has(currentParentId) && !visited.has(currentParentId)) {
        visited.add(currentParentId);
        if (!expandedParentSet.has(currentParentId)) {
          return true;
        }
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
    if (allExpanded) {
      setExpandedParentIds([]);
      return;
    }
    setExpandedParentIds(expandableParentIds);
  };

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
    setSelectedIds(displayedCategories.map((c) => c.id));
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

        {/* Filter & Sort Controls */}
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
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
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

      {/* Bulk Action Bar */}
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
              Đã chọn <Text style={{ color: colors.primary, fontWeight: '700' }}>{selectedIds.length}</Text>{' '}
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

      {/* List */}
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
            const isSelected = selectedIdSet.has(cat.id);
            const isIndentedChild =
              sortBy === 'hierarchy' &&
              Boolean(cat.parentId && visibleIdSet.has(cat.parentId));
            const childCount = childrenCountMap.get(cat.id) ?? 0;
            const isExpandable = isHierarchyDropdownActive && childCount > 0;
            const isExpanded = expandedParentSet.has(cat.id);

            return (
              <View
                key={cat.id}
                style={[
                  styles.itemCard,
                  Shadows.sm,
                  isIndentedChild && isWide && styles.childIndentWide,
                  isIndentedChild && !isWide && styles.childIndentCompact,
                  {
                    backgroundColor: isSelected ? colors.primarySoft : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}>
                <View style={styles.itemMain}>
                  <Pressable
                    onPress={() => handleToggleSelect(cat.id)}
                    hitSlop={8}
                    style={styles.checkboxBtn}>
                    <Ionicons
                      name={isSelected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={isSelected ? colors.primary : colors.textMuted}
                    />
                  </Pressable>

                  {isExpandable ? (
                    <Pressable
                      onPress={() => handleToggleExpandParent(cat.id)}
                      hitSlop={8}
                      style={({ pressed }) => [
                        styles.expandChevronBtn,
                        {
                          backgroundColor:
                            isExpanded || pressed
                              ? colors.primarySoft
                              : colors.surfaceElevated,
                          borderColor: isExpanded ? colors.primary : colors.border,
                        },
                      ]}>
                      <Ionicons
                        name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                        size={16}
                        color={isExpanded ? colors.primary : colors.textSecondary}
                      />
                    </Pressable>
                  ) : null}

                  {cat.imageUrl ? (
                    <Image source={{ uri: cat.imageUrl }} style={styles.thumb} />
                  ) : (
                    <View
                      style={[
                        styles.thumbPlaceholder,
                        { backgroundColor: colors.primarySoft },
                      ]}>
                      <Ionicons
                        name={isIndentedChild ? 'return-down-forward-outline' : 'folder-outline'}
                        size={20}
                        color={colors.primary}
                      />
                    </View>
                  )}

                  <View style={styles.itemInfo}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.itemName, { color: colors.text }]}>{cat.name}</Text>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: cat.isActive
                              ? colors.successSoft
                              : colors.surfaceElevated,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.badgeText,
                            { color: cat.isActive ? colors.success : colors.textSecondary },
                          ]}>
                          {cat.isActive ? 'Hoạt động' : 'Tạm ẩn'}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.itemSlug, { color: colors.textSecondary }]}>
                      /{cat.slug}
                      {cat.parent ? `  •  Thuộc: ${cat.parent.name}` : ''}
                      {childCount > 0
                        ? `  •  ${childCount} danh mục con`
                        : cat.children && cat.children.length > 0
                          ? `  •  ${cat.children.length} danh mục con`
                          : ''}
                    </Text>

                    {cat.description ? (
                      <Text
                        style={[styles.itemDesc, { color: colors.textSecondary }]}
                        numberOfLines={2}>
                        {cat.description}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.itemActions}>
                  {isExpandable ? (
                    <Pressable
                      onPress={() => handleToggleExpandParent(cat.id)}
                      style={({ pressed }) => [
                        styles.iconBtn,
                        {
                          backgroundColor:
                            isExpanded || pressed
                              ? colors.primarySoft
                              : colors.surfaceElevated,
                          borderColor: isExpanded ? colors.primary : colors.border,
                        },
                      ]}>
                      <Ionicons
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={isExpanded ? colors.primary : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.iconBtnText,
                          { color: isExpanded ? colors.primary : colors.textSecondary },
                        ]}>
                        {isExpanded ? 'Thu gọn' : `Mở rộng (${childCount})`}
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => handleOpenEdit(cat)}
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
                    onPress={() => setDeletingCategory(cat)}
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

      {/* Create / Edit Modal */}
      <CategoryFormModal
        visible={formVisible}
        editingCategory={editingCategory}
        categories={allCategories}
        onClose={() => setFormVisible(false)}
        onSubmit={handleSubmitForm}
      />

      {/* Single Delete Confirmation Modal */}
      <Modal
        visible={Boolean(deletingCategory)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeletingCategory(null)}>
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
              Xác nhận xóa danh mục
            </Text>
            <Text style={[styles.confirmDesc, { color: colors.textSecondary }]}>
              Bạn có chắc muốn xóa danh mục "{deletingCategory?.name}" không?
            </Text>
            <View style={styles.confirmActions}>
              <AppButton
                title="Hủy"
                variant="secondary"
                onPress={() => setDeletingCategory(null)}
                disabled={deleteLoading}
              />
              <AppButton
                title="Xóa danh mục"
                variant="danger"
                onPress={handleConfirmDelete}
                loading={deleteLoading}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Bulk Delete Confirmation Modal */}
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
              Bạn có chắc muốn xóa {selectedIds.length} danh mục đã chọn không?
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
  filterChipText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  statsFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.md,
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
  childIndentWide: {
    marginLeft: Spacing.xl,
  },
  childIndentCompact: {
    marginLeft: Spacing.md,
  },
  itemMain: {
    flex: 1,
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  checkboxBtn: {
    paddingTop: 12,
  },
  expandChevronBtn: {
    width: 28,
    height: 28,
    marginTop: 10,
    borderWidth: 1,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
  },
  thumbPlaceholder: {
    width: 48,
    height: 48,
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
  itemSlug: {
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
