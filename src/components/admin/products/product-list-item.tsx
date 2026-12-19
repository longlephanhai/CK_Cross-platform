import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Product, ProductVariant } from '@/types/product.types';
import { productItemStyles as styles } from './product-list-item.styles';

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

interface AdminProductListItemProps {
  product: Product;
  isSelected: boolean;
  onToggleSelect: (id: number) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export function AdminProductListItem({
  product,
  isSelected,
  onToggleSelect,
  onEdit,
  onDelete,
}: AdminProductListItemProps) {
  const { colors } = useTheme();
  const defaultVariant = getDefaultVariant(product.variants ?? []);
  const variantCount = product.variants?.length ?? 0;
  const thumb = product.thumbnailUrl || product.images?.[0]?.url || defaultVariant?.imageUrl;

  return (
    <View
      style={[
        styles.itemCard,
        Shadows.sm,
        {
          backgroundColor: isSelected ? colors.primarySoft : colors.surface,
          borderColor: isSelected ? colors.primary : colors.border,
        },
      ]}>
      <View style={styles.itemMain}>
        <Pressable onPress={() => onToggleSelect(product.id)} hitSlop={8} style={styles.checkboxBtn}>
          <Ionicons
            name={isSelected ? 'checkbox' : 'square-outline'}
            size={22}
            color={isSelected ? colors.primary : colors.textMuted}
          />
        </Pressable>

        {thumb ? (
          <Image source={{ uri: thumb }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumbPlaceholder, { backgroundColor: colors.primarySoft }]}>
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
              <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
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
                    {formatMoney(defaultVariant.compareAtPrice, defaultVariant.currency)}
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
            <Text style={[styles.itemDesc, { color: colors.textSecondary }]} numberOfLines={2}>
              {product.shortDescription}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.itemActions}>
        <Pressable
          onPress={() => onEdit(product)}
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
          onPress={() => onDelete(product)}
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
