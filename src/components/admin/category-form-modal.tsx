import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { Category, CreateCategoryRequest } from '@/types/category.types';

interface CategoryFormModalProps {
  visible: boolean;
  editingCategory: Category | null;
  categories: Category[];
  onClose: () => void;
  onSubmit: (payload: CreateCategoryRequest, editingId?: number) => Promise<void>;
}

export function CategoryFormModal({
  visible,
  editingCategory,
  categories,
  onClose,
  onSubmit,
}: CategoryFormModalProps) {
  const { colors } = useTheme();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [parentDropdownOpen, setParentDropdownOpen] = useState(false);
  const [parentSearch, setParentSearch] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (editingCategory) {
      setName(editingCategory.name);
      setSlug(editingCategory.slug ?? '');
      setDescription(editingCategory.description ?? '');
      setImageUrl(editingCategory.imageUrl ?? '');
      setParentId(editingCategory.parentId ?? null);
      setIsActive(editingCategory.isActive);
    } else {
      setName('');
      setSlug('');
      setDescription('');
      setImageUrl('');
      setParentId(null);
      setIsActive(true);
    }
    setParentDropdownOpen(false);
    setParentSearch('');
    setNameError(undefined);
    setApiError(null);
  }, [visible, editingCategory]);

  const parentCandidates = useMemo(() => {
    if (!editingCategory) return categories;

    const excludedIds = new Set<number>([editingCategory.id]);
    let added = true;
    while (added) {
      added = false;
      for (const cat of categories) {
        if (cat.parentId && excludedIds.has(cat.parentId) && !excludedIds.has(cat.id)) {
          excludedIds.add(cat.id);
          added = true;
        }
      }
    }

    return categories.filter((c) => !excludedIds.has(c.id));
  }, [categories, editingCategory]);

  const filteredParentCandidates = useMemo(() => {
    const q = parentSearch.trim().toLowerCase();
    if (!q) return parentCandidates;
    return parentCandidates.filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q),
    );
  }, [parentCandidates, parentSearch]);

  const selectedParent = useMemo(
    () => categories.find((c) => c.id === parentId) ?? null,
    [categories, parentId],
  );

  const handleSave = async () => {
    setApiError(null);
    if (!name.trim()) {
      setNameError('Vui lòng nhập tên danh mục.');
      return;
    }

    const payload: CreateCategoryRequest = {
      name: name.trim(),
      parentId,
      isActive,
    };

    if (slug.trim()) payload.slug = slug.trim();
    if (description.trim()) payload.description = description.trim();
    if (imageUrl.trim()) payload.imageUrl = imageUrl.trim();

    setSubmitting(true);
    try {
      await onSubmit(payload, editingCategory?.id);
      onClose();
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialog,
            Shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.dialogHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.dialogTitle, { color: colors.text }]}>
              {editingCategory ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.formScroll}
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled">
            {apiError ? <StatusBanner tone="error" message={apiError} /> : null}

            <AppInput
              label="Tên danh mục *"
              placeholder="Nhập tên danh mục"
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (nameError) setNameError(undefined);
              }}
              autoCapitalize="sentences"
              error={nameError}
            />

            <AppInput
              label="Slug (đường dẫn)"
              placeholder="Nhập slug đường dẫn"
              helperText="Để trống nếu muốn hệ thống tự tạo từ tên danh mục."
              value={slug}
              onChangeText={setSlug}
            />

            <AppInput
              label="Mô tả"
              placeholder="Nhập mô tả ngắn về danh mục"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              autoCapitalize="sentences"
              style={styles.multilineInput}
            />

            <AppInput
              label="URL hình ảnh"
              placeholder="Nhập URL hình ảnh"
              value={imageUrl}
              onChangeText={setImageUrl}
              keyboardType="url"
            />

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>Danh mục cha</Text>
              <Pressable
                onPress={() => setParentDropdownOpen((prev) => !prev)}
                style={[
                  styles.dropdownTrigger,
                  {
                    backgroundColor: colors.background,
                    borderColor: parentDropdownOpen ? colors.borderFocused : colors.border,
                  },
                ]}>
                <View style={styles.dropdownTriggerContent}>
                  <Ionicons
                    name={selectedParent ? 'folder-open-outline' : 'git-network-outline'}
                    size={18}
                    color={selectedParent ? colors.primary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.dropdownTriggerText,
                      { color: colors.text },
                    ]}
                    numberOfLines={1}>
                    {selectedParent ? selectedParent.name : 'Không có (Danh mục gốc)'}
                  </Text>
                </View>
                <Ionicons
                  name={parentDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>

              {parentDropdownOpen ? (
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
                      value={parentSearch}
                      onChangeText={setParentSearch}
                      placeholder="Tìm danh mục cha..."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.dropdownSearchInput, { color: colors.text }]}
                    />
                    {parentSearch ? (
                      <Pressable onPress={() => setParentSearch('')} hitSlop={6}>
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
                        setParentId(null);
                        setParentDropdownOpen(false);
                      }}
                      style={[
                        styles.dropdownOption,
                        parentId === null && { backgroundColor: colors.primarySoft },
                      ]}>
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          {
                            color: parentId === null ? colors.primary : colors.text,
                            fontWeight: parentId === null ? '600' : '400',
                          },
                        ]}>
                        Không có (Danh mục gốc)
                      </Text>
                      {parentId === null ? (
                        <Ionicons name="checkmark" size={16} color={colors.primary} />
                      ) : null}
                    </Pressable>

                    {filteredParentCandidates.map((cat) => {
                      const selected = parentId === cat.id;
                      return (
                        <Pressable
                          key={cat.id}
                          onPress={() => {
                            setParentId(cat.id);
                            setParentDropdownOpen(false);
                          }}
                          style={[
                            styles.dropdownOption,
                            selected && { backgroundColor: colors.primarySoft },
                          ]}>
                          <View style={styles.dropdownOptionInfo}>
                            <Text
                              style={[
                                styles.dropdownOptionText,
                                {
                                  color: selected ? colors.primary : colors.text,
                                  fontWeight: selected ? '600' : '400',
                                },
                              ]}>
                              {cat.name}
                            </Text>
                            {cat.parent ? (
                              <Text style={[styles.dropdownOptionMeta, { color: colors.textMuted }]}>
                                Thuộc: {cat.parent.name}
                              </Text>
                            ) : null}
                          </View>
                          {selected ? (
                            <Ionicons name="checkmark" size={16} color={colors.primary} />
                          ) : null}
                        </Pressable>
                      );
                    })}

                    {filteredParentCandidates.length === 0 ? (
                      <Text style={[styles.dropdownEmpty, { color: colors.textMuted }]}>
                        Không tìm thấy danh mục phù hợp
                      </Text>
                    ) : null}
                  </ScrollView>
                </View>
              ) : null}
            </View>

            <View
              style={[
                styles.switchRow,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}>
              <View style={styles.switchTextWrap}>
                <Text style={[styles.switchTitle, { color: colors.text }]}>
                  Trạng thái hoạt động
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Bật để hiển thị danh mục trên hệ thống
                </Text>
              </View>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.primaryText}
              />
            </View>
          </ScrollView>

          <View style={[styles.dialogFooter, { borderTopColor: colors.border }]}>
            <AppButton title="Hủy" variant="secondary" onPress={onClose} />
            <AppButton
              title={editingCategory ? 'Lưu thay đổi' : 'Tạo danh mục'}
              onPress={handleSave}
              loading={submitting}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    borderWidth: 1,
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  dialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
  },
  dialogTitle: {
    ...Typography.h2,
  },
  formScroll: {
    flexGrow: 0,
  },
  formContent: {
    padding: Spacing.xl,
    gap: Spacing.lg,
  },
  multilineInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  fieldGroup: {
    gap: Spacing.sm,
  },
  fieldLabel: {
    ...Typography.label,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 44,
    gap: Spacing.sm,
  },
  dropdownTriggerContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dropdownTriggerText: {
    ...Typography.body,
    flex: 1,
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
    maxHeight: 200,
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
  dropdownOptionInfo: {
    flex: 1,
    gap: 2,
  },
  dropdownOptionText: {
    ...Typography.body,
  },
  dropdownOptionMeta: {
    ...Typography.caption,
  },
  dropdownEmpty: {
    ...Typography.caption,
    textAlign: 'center',
    paddingVertical: Spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    ...Typography.bodyMedium,
  },
  switchDesc: {
    ...Typography.caption,
  },
  dialogFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
  },
});
