import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Category } from '@/types/category.types';
import { categoryItemStyles as styles } from './category-list-item.styles';

interface AdminCategoryListItemProps {
  category: Category;
  isSelected: boolean;
  isIndentedChild: boolean;
  isWide: boolean;
  childCount: number;
  isExpandable: boolean;
  isExpanded: boolean;
  onToggleSelect: (id: number) => void;
  onToggleExpand: (id: number) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

export function AdminCategoryListItem({
  category,
  isSelected,
  isIndentedChild,
  isWide,
  childCount,
  isExpandable,
  isExpanded,
  onToggleSelect,
  onToggleExpand,
  onEdit,
  onDelete,
}: AdminCategoryListItemProps) {
  const { colors } = useTheme();

  return (
    <View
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
          onPress={() => onToggleSelect(category.id)}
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
            onPress={() => onToggleExpand(category.id)}
            hitSlop={8}
            style={({ pressed }) => [
              styles.expandChevronBtn,
              {
                backgroundColor:
                  isExpanded || pressed ? colors.primarySoft : colors.surfaceElevated,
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

        {category.imageUrl ? (
          <Image source={{ uri: category.imageUrl }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumbPlaceholder, { backgroundColor: colors.primarySoft }]}>
            <Ionicons
              name={isIndentedChild ? 'return-down-forward-outline' : 'folder-outline'}
              size={20}
              color={colors.primary}
            />
          </View>
        )}

        <View style={styles.itemInfo}>
          <View style={styles.titleRow}>
            <Text style={[styles.itemName, { color: colors.text }]}>{category.name}</Text>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: category.isActive
                    ? colors.successSoft
                    : colors.surfaceElevated,
                },
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  { color: category.isActive ? colors.success : colors.textSecondary },
                ]}>
                {category.isActive ? 'Hoạt động' : 'Tạm ẩn'}
              </Text>
            </View>
          </View>

          <Text style={[styles.itemSlug, { color: colors.textSecondary }]}>
            /{category.slug}
            {category.parent ? `  •  Thuộc: ${category.parent.name}` : ''}
            {childCount > 0
              ? `  •  ${childCount} danh mục con`
              : category.children && category.children.length > 0
                ? `  •  ${category.children.length} danh mục con`
                : ''}
          </Text>

          {category.description ? (
            <Text style={[styles.itemDesc, { color: colors.textSecondary }]} numberOfLines={2}>
              {category.description}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.itemActions}>
        {isExpandable ? (
          <Pressable
            onPress={() => onToggleExpand(category.id)}
            style={({ pressed }) => [
              styles.iconBtn,
              {
                backgroundColor:
                  isExpanded || pressed ? colors.primarySoft : colors.surfaceElevated,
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
          onPress={() => onEdit(category)}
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
          onPress={() => onDelete(category)}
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
}
