import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { reviewApi } from '@/services/api/review.api';
import type {
  PaginatedProductReviewsResponse,
  ProductReviewAiSummary as ProductReviewAiSummaryData,
} from '@/types/review.types';
import { formatOrderDate } from '@/utils/order-format';
import { ProductReviewAiSummary } from './product-review-ai-summary';
import { productReviewsStyles as styles } from './product-reviews-section.styles';

const STAR_LEVELS = [5, 4, 3, 2, 1] as const;

interface ProductReviewsSectionProps {
  productId: number;
  initialAvg?: number;
  initialCount?: number;
}

export function ProductReviewsSection({
  productId,
  initialAvg = 0,
  initialCount = 0,
}: ProductReviewsSectionProps) {
  const { colors } = useTheme();
  const [ratingFilter, setRatingFilter] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [aiSummary, setAiSummary] = useState<ProductReviewAiSummaryData | null>(null);
  const [data, setData] = useState<PaginatedProductReviewsResponse>({
    items: [],
    total: initialCount,
    page: 1,
    limit: 5,
    totalPages: 1,
    averageRating: initialAvg,
    reviewCount: initialCount,
    breakdown: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reviewApi.getByProduct(productId, {
        page,
        limit: 5,
        ...(ratingFilter ? { rating: ratingFilter } : {}),
      });
      setData(res);
    } catch {
      // Keep previous summary on transient error
    } finally {
      setLoading(false);
    }
  }, [productId, page, ratingFilter]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (data.reviewCount < 2) {
      setAiSummary(null);
      return;
    }
    let active = true;
    void reviewApi
      .getAiSummary(productId)
      .then((res) => {
        if (active) setAiSummary(res);
      })
      .catch(() => {
        if (active) setAiSummary(null);
      });
    return () => {
      active = false;
    };
  }, [productId, data.reviewCount]);

  const avgDisplay = data.reviewCount > 0 ? data.averageRating.toFixed(1) : '0.0';

  return (
    <View
      style={[
        styles.sectionCard,
        Shadows.sm,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <View style={styles.headerRow}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Đánh giá sản phẩm ({data.reviewCount})
        </Text>
      </View>

      <View
        style={[
          styles.summaryBox,
          { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        ]}>
        <View style={styles.scoreCol}>
          <Text style={[styles.scoreBig, { color: colors.primary }]}>{avgDisplay}</Text>
          <View style={styles.starsRow}>
            {STAR_LEVELS.slice()
              .reverse()
              .map((star) => (
                <Ionicons
                  key={star}
                  name={
                    data.averageRating >= star
                      ? 'star'
                      : data.averageRating >= star - 0.5
                        ? 'star-half'
                        : 'star-outline'
                  }
                  size={14}
                  color="#F59E0B"
                />
              ))}
          </View>
          <Text style={[styles.countText, { color: colors.textSecondary }]}>
            {data.reviewCount} lượt đánh giá
          </Text>
        </View>

        <View style={styles.barsCol}>
          {STAR_LEVELS.map((star) => {
            const count = data.breakdown[star] ?? 0;
            const pct = data.reviewCount > 0 ? Math.round((count / data.reviewCount) * 100) : 0;
            return (
              <View key={star} style={styles.barRow}>
                <Text style={[styles.barStarLabel, { color: colors.textSecondary }]}>{star}★</Text>
                <View style={[styles.barTrack, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${pct}%`, backgroundColor: '#F59E0B' },
                    ]}
                  />
                </View>
                <Text style={[styles.barCount, { color: colors.textMuted }]}>{count}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <ProductReviewAiSummary data={aiSummary} />

      {data.reviewCount > 0 ? (
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => {
              setRatingFilter(undefined);
              setPage(1);
            }}
            style={[
              styles.filterChip,
              {
                backgroundColor: !ratingFilter ? colors.primary : colors.surfaceElevated,
                borderColor: !ratingFilter ? colors.primary : colors.border,
              },
            ]}>
            <Text
              style={[
                styles.filterChipText,
                { color: !ratingFilter ? colors.primaryText : colors.textSecondary },
              ]}>
              Tất cả ({data.reviewCount})
            </Text>
          </Pressable>

          {STAR_LEVELS.map((star) => {
            const active = ratingFilter === star;
            const count = data.breakdown[star] ?? 0;
            return (
              <Pressable
                key={star}
                onPress={() => {
                  setRatingFilter(star);
                  setPage(1);
                }}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? colors.primaryText : colors.textSecondary },
                  ]}>
                  {star} ★ ({count})
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : data.items.length === 0 ? (
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
          {ratingFilter
            ? `Chưa có đánh giá ${ratingFilter} sao nào cho sản phẩm này.`
            : 'Chưa có đánh giá nào. Hãy mua và xác nhận nhận hàng để chia sẻ cảm nhận đầu tiên!'}
        </Text>
      ) : (
        <View style={styles.list}>
          {data.items.map((review) => (
            <View
              key={review.id}
              style={[
                styles.reviewCard,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}>
              <View style={styles.reviewTopRow}>
                <View style={styles.reviewerWrap}>
                  <Text style={[styles.reviewerName, { color: colors.text }]}>
                    {review.reviewerName}
                  </Text>
                  <View style={[styles.verifiedBadge, { backgroundColor: colors.successSoft }]}>
                    <Ionicons name="checkmark-circle" size={11} color={colors.success} />
                    <Text style={[styles.verifiedText, { color: colors.success }]}>
                      Đã mua hàng
                    </Text>
                  </View>
                </View>

                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={review.rating >= star ? 'star' : 'star-outline'}
                      size={13}
                      color="#F59E0B"
                    />
                  ))}
                </View>
              </View>

              <Text style={[styles.reviewMeta, { color: colors.textMuted }]}>
                {review.variantName ? `${review.variantName} · ` : ''}
                {formatOrderDate(review.createdAt)}
              </Text>

              {review.comment ? (
                <Text style={[styles.reviewComment, { color: colors.text }]}>
                  {review.comment}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      )}

      {data.totalPages > 1 ? (
        <View style={styles.paginationRow}>
          <AppButton
            title="Trước"
            variant="outline"
            disabled={page <= 1 || loading}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
          />
          <Text style={[styles.pageLabel, { color: colors.textSecondary }]}>
            {page} / {data.totalPages}
          </Text>
          <AppButton
            title="Sau"
            variant="outline"
            disabled={page >= data.totalPages || loading}
            onPress={() => setPage((p) => p + 1)}
          />
        </View>
      ) : null}
    </View>
  );
}
