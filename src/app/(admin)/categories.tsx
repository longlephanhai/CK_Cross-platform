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
import { Category, CreateCategoryRequest } from '@/types/category.types';

export default function AdminCategoriesScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= Layout.desktopBreakpoint;

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [formVisible, setFormVisible] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCategories = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const list = await categoryApi.getList();
      setCategories(list);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q)),
    );
  }, [categories, search]);

  const activeCount = useMemo(
    () => categories.filter((c) => c.isActive).length,
    [categories],
  );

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
      setDeletingCategory(null);
      await loadCategories(true);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
      setDeletingCategory(null);
    } finally {
      setDeleteLoading(false);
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
              placeholder="Tìm danh mục theo tên hoặc slug..."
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

        <View style={styles.statsRow}>
          <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.statText, { color: colors.textSecondary }]}>
              Tổng: {categories.length}
            </Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: colors.successSoft }]}>
            <Text style={[styles.statText, { color: colors.success }]}>
              Hoạt động: {activeCount}
            </Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.statText, { color: colors.textSecondary }]}>
              Tạm ẩn: {categories.length - activeCount}
            </Text>
          </View>
        </View>
      </View>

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
      ) : filteredCategories.length === 0 ? (
        <View
          style={[
            styles.stateCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="folder-open-outline" size={36} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {search ? 'Không tìm thấy danh mục phù hợp' : 'Chưa có danh mục nào'}
          </Text>
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            {search
              ? 'Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc.'
              : 'Nhấn "+ Thêm danh mục" để tạo danh mục đầu tiên.'}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {filteredCategories.map((cat) => (
            <View
              key={cat.id}
              style={[
                styles.itemCard,
                Shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.itemMain}>
                {cat.imageUrl ? (
                  <Image source={{ uri: cat.imageUrl }} style={styles.thumb} />
                ) : (
                  <View
                    style={[
                      styles.thumbPlaceholder,
                      { backgroundColor: colors.primarySoft },
                    ]}>
                    <Ionicons name="folder-outline" size={20} color={colors.primary} />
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
                    {cat.children && cat.children.length > 0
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
          ))}
        </View>
      )}

      {/* Create / Edit Modal */}
      <CategoryFormModal
        visible={formVisible}
        editingCategory={editingCategory}
        categories={categories}
        onClose={() => setFormVisible(false)}
        onSubmit={handleSubmitForm}
      />

      {/* Delete Confirmation Modal */}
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
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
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
