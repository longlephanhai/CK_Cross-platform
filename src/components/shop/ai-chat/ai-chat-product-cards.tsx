import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { AiSuggestedProduct } from '@/types/ai.types';
import { formatMoney } from '@/utils/product-format';
import { aiChatProductCardsStyles as styles } from './ai-chat-product-cards.styles';

interface AiChatProductCardsProps {
  products: AiSuggestedProduct[];
  onPressProduct: (productId: number) => void;
}

export function AiChatProductCards({ products, onPressProduct }: AiChatProductCardsProps) {
  const { colors } = useTheme();

  if (!products || products.length === 0) {
    return null;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}>
      {products.map((item) => {
        const isInStock = item.inStock ?? (item.availableQty ?? 0) > 0;
        const stockLabel = isInStock
          ? typeof item.availableQty === 'number'
            ? `Còn ${item.availableQty}`
            : 'Còn hàng'
          : 'Hết hàng';

        return (
          <Pressable
            key={item.productId}
            onPress={() => onPressProduct(item.productId)}
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            {item.thumbnailUrl ? (
              <Image source={{ uri: item.thumbnailUrl }} style={styles.image} contentFit="cover" />
            ) : (
              <View style={[styles.imagePlaceholder, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="cube-outline" size={26} color={colors.textMuted} />
              </View>
            )}

            <View style={styles.body}>
              {!!item.brand && (
                <Text numberOfLines={1} style={[styles.brandText, { color: colors.textMuted }]}>
                  {item.brand}
                </Text>
              )}

              <Text numberOfLines={2} style={[styles.nameText, { color: colors.text }]}>
                {item.name}
              </Text>

              <Text style={[styles.priceText, { color: colors.primary }]}>
                {formatMoney(item.minPrice, item.currency)}
              </Text>

              <View style={styles.metaRow}>
                <View
                  style={[
                    styles.stockBadge,
                    { backgroundColor: isInStock ? colors.successSoft : colors.errorSoft },
                  ]}>
                  <Text
                    style={[
                      styles.stockText,
                      { color: isInStock ? colors.success : colors.error },
                    ]}>
                    {stockLabel}
                  </Text>
                </View>

                {item.reviewCount > 0 && (
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={11} color="#F59E0B" />
                    <Text style={[styles.ratingText, { color: colors.textSecondary }]}>
                      {item.averageRating.toFixed(1)}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
