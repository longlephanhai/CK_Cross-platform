import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import type { ProductReviewAiSummary as ProductReviewAiSummaryData } from '@/types/review.types';
import { productReviewAiSummaryStyles as styles } from './product-review-ai-summary.styles';

interface ProductReviewAiSummaryProps {
  data: ProductReviewAiSummaryData | null;
}

export function ProductReviewAiSummary({ data }: ProductReviewAiSummaryProps) {
  const { colors } = useTheme();

  if (!data?.hasSummary || !data.summary) {
    return null;
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.primarySoft, borderColor: colors.border },
      ]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <Ionicons name="sparkles" size={16} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>Tóm tắt đánh giá</Text>
        </View>
        <Text style={[styles.countText, { color: colors.textSecondary }]}>
          Từ {data.reviewCount} nhận xét
        </Text>
      </View>

      <Text style={[styles.summaryText, { color: colors.text }]}>{data.summary}</Text>

      {data.pros.length > 0 ? (
        <View style={styles.group}>
          <Text style={[styles.groupTitle, { color: colors.success }]}>Điểm được khen</Text>
          {data.pros.map((item, idx) => (
            <View key={`pro-${idx}`} style={styles.bulletRow}>
              <Ionicons
                name="checkmark-circle"
                size={14}
                color={colors.success}
                style={{ marginTop: 2 }}
              />
              <Text style={[styles.bulletText, { color: colors.textSecondary }]}>{item}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {data.cons.length > 0 ? (
        <View style={styles.group}>
          <Text style={[styles.groupTitle, { color: colors.warning }]}>Điểm cần lưu ý</Text>
          {data.cons.map((item, idx) => (
            <View key={`con-${idx}`} style={styles.bulletRow}>
              <Ionicons
                name="information-circle"
                size={14}
                color={colors.warning}
                style={{ marginTop: 2 }}
              />
              <Text style={[styles.bulletText, { color: colors.textSecondary }]}>{item}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
