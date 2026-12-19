import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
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
    setNameError(undefined);
    setApiError(null);
  }, [visible, editingCategory]);

  const parentCandidates = useMemo(() => {
    if (!editingCategory) return categories;
    return categories.filter((c) => c.id !== editingCategory.id);
  }, [categories, editingCategory]);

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
              placeholder="Ví dụ: Thiết bị điện tử"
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
              placeholder="thiet-bi-dien-tu"
              helperText="Để trống nếu muốn hệ thống tự tạo từ tên danh mục."
              value={slug}
              onChangeText={setSlug}
            />

            <AppInput
              label="Mô tả"
              placeholder="Mô tả ngắn về danh mục"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
              autoCapitalize="sentences"
              style={styles.multilineInput}
            />

            <AppInput
              label="URL hình ảnh"
              placeholder="https://example.com/category.png"
              value={imageUrl}
              onChangeText={setImageUrl}
              keyboardType="url"
            />

            <View style={styles.fieldGroup}>
              <Text style={[styles.fieldLabel, { color: colors.text }]}>Danh mục cha</Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => setParentId(null)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        parentId === null ? colors.primarySoft : colors.surfaceElevated,
                      borderColor: parentId === null ? colors.primary : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipText,
                      { color: parentId === null ? colors.primary : colors.textSecondary },
                    ]}>
                    Không có (Danh mục gốc)
                  </Text>
                </Pressable>

                {parentCandidates.map((cat) => {
                  const selected = parentId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => setParentId(cat.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected
                            ? colors.primarySoft
                            : colors.surfaceElevated,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.chipText,
                          { color: selected ? colors.primary : colors.textSecondary },
                        ]}>
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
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
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
  },
  chipText: {
    ...Typography.caption,
    fontWeight: '600',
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
