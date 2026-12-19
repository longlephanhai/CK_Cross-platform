import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  GestureResponderEvent,
  Image,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useShop } from '@/contexts/shop-context';
import { useTheme } from '@/hooks/use-theme';
import { Product } from '@/types/product.types';
import {
  formatMoney,
  getDefaultVariant,
  getDiscountPercent,
  getProductThumbnail,
} from '@/utils/product-format';

interface ProductCardProps {
  product: Product;
  onPress: () => void;
  onAddedToCart?: (product: Product) => void;
  onAddToCartError?: (message: string, product: Product) => void;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export function ProductCard({
  product,
  onPress,
  onAddedToCart,
  onAddToCartError,
  style,
  compact = false,
}: ProductCardProps) {
  const { colors } = useTheme();
  const { addToCart, isFavorite, toggleFavorite } = useShop();
  const [adding, setAdding] = useState(false);

  const variant = getDefaultVariant(product.variants ?? []);
  const thumb = getProductThumbnail(product, variant);
  const discountPct = getDiscountPercent(variant);
  const hasDiscount = discountPct > 0 && Boolean(variant?.compareAtPrice);
  const favorited = isFavorite(product.id);

  const handleToggleFavorite = (e?: GestureResponderEvent) => {
    e?.stopPropagation?.();
    toggleFavorite(product.id);
  };

  const handleQuickAdd = async (e?: GestureResponderEvent) => {
    e?.stopPropagation?.();
    if (adding) return;
    if (!variant) {
      onPress();
      return;
    }
    setAdding(true);
    try {
      const result = await addToCart(product, variant, 1);
      if (result.ok) {
        onAddedToCart?.(product);
      } else if (result.error) {
        onAddToCartError?.(result.error, product);
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <TactilePressable
      onPress={onPress}
      pressScale={0.975}
      pressOpacity={0.92}
      style={[
        styles.card,
        Shadows.sm,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
        style,
      ]}
      accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
      accessibilityLabel={product.name}>
      {/* Square 1:1 Image Container */}
      <View style={[styles.imageWrap, { backgroundColor: colors.surfaceElevated }]}>
        {thumb ? (
          <Image source={{ uri: thumb }} style={styles.productImage} resizeMode="cover" />
        ) : (
          <Ionicons name="cube-outline" size={34} color={colors.primary} />
        )}

        {discountPct > 0 ? (
          <View style={[styles.discountBadge, { backgroundColor: colors.error }]}>
            <Text style={styles.discountText}>-{discountPct}%</Text>
          </View>
        ) : null}

        {/* 44x44px Favorite Tap Target */}
        <TactilePressable
          onPress={handleToggleFavorite}
          minTapTarget
          pressScale={0.88}
          style={styles.favoriteTapArea}
          accessibilityRole="button"
          accessibilityLabel={favorited ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}>
          <View
            style={[
              styles.favoriteCircle,
              {
                backgroundColor: colors.surface,
                borderColor: favorited ? colors.error : colors.border,
              },
            ]}>
            <Ionicons
              name={favorited ? 'heart' : 'heart-outline'}
              size={18}
              color={favorited ? colors.error : colors.textSecondary}
            />
          </View>
        </TactilePressable>
      </View>

      {/* Body */}
      <View style={[styles.body, compact && styles.bodyCompact]}>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
          {product.brand || product.category?.name || 'Sản phẩm'}
        </Text>

        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
          {product.name}
        </Text>

        <View style={styles.footerRow}>
          <View style={styles.priceCol}>
            {variant ? (
              <>
                <View style={styles.priceHighlightRow}>
                  <Text
                    style={[styles.price, { color: colors.primary }]}
                    numberOfLines={1}>
                    {formatMoney(variant.price, variant.currency)}
                  </Text>
                </View>

                <View style={styles.compareRow}>
                  {hasDiscount && variant.compareAtPrice ? (
                    <Text
                      style={[styles.comparePrice, { color: colors.textMuted }]}
                      numberOfLines={1}>
                      {formatMoney(variant.compareAtPrice, variant.currency)}
                    </Text>
                  ) : (
                    <Text style={[styles.variantHint, { color: colors.textSecondary }]} numberOfLines={1}>
                      {(product.variants?.length ?? 0) > 1
                        ? `${product.variants.length} phiên bản`
                        : variant.unit || 'Chính hãng'}
                    </Text>
                  )}
                </View>
              </>
            ) : (
              <Text style={[styles.variantHint, { color: colors.textMuted }]}>Liên hệ</Text>
            )}
          </View>

          {/* 44x44px Quick Add-to-Cart Tap Target */}
          <TactilePressable
            onPress={(e) => void handleQuickAdd(e)}
            disabled={adding}
            minTapTarget
            pressScale={0.9}
            style={[
              styles.addCartBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
                opacity: adding ? 0.7 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Thêm ${product.name} vào giỏ hàng`}>
            {adding ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="bag-add-outline" size={19} color={colors.primary} />
            )}
          </TactilePressable>
        </View>
      </View>
    </TactilePressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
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
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  discountText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  favoriteTapArea: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteCircle: {
    width: 32,
    height: 32,
    borderRadius: Radii.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 2px 6px rgba(15,23,42,0.12)' } as unknown as ViewStyle)
      : {}),
  },
  body: {
    padding: Spacing.sm + 2,
    gap: 4,
    flex: 1,
    justifyContent: 'space-between',
  },
  bodyCompact: {
    padding: Spacing.sm,
  },
  meta: {
    ...Typography.caption,
    fontSize: 11,
    fontWeight: '600',
  },
  name: {
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '600',
    minHeight: 38,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.xs,
    marginTop: 4,
    minWidth: 0,
  },
  priceCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  priceHighlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  price: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
  },
  compareRow: {
    minHeight: 16,
    justifyContent: 'center',
  },
  comparePrice: {
    fontSize: 11,
    lineHeight: 15,
    textDecorationLine: 'line-through',
  },
  variantHint: {
    fontSize: 11,
    lineHeight: 15,
  },
  addCartBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
