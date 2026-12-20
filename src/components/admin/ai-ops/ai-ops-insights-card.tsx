import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { AiOpsDailyInsights } from '@/types/ai-ops.types';
import { formatOrderDate } from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';
import { aiOpsInsightsCardStyles as styles } from './ai-ops-insights-card.styles';

interface AiOpsInsightsCardProps {
  insights: AiOpsDailyInsights | null;
  loading: boolean;
  onGenerate: () => Promise<void>;
}

export function AiOpsInsightsCard({
  insights,
  loading,
  onGenerate,
}: AiOpsInsightsCardProps) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <View
      style={[
        styles.card,
        Shadows.sm,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.titleRow}>
            <Ionicons name="analytics-outline" size={18} color={colors.primary} />
            <Text style={[styles.title, { color: colors.text }]}>
              Báo cáo vận hành & Gợi ý nhập kho AI
            </Text>
          </View>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {insights
              ? `Cập nhật lúc ${formatOrderDate(insights.generatedAt)}`
              : 'Tổng hợp doanh thu 14 ngày gần nhất và đối chiếu tồn kho để cảnh báo SKU cần nhập thêm.'}
          </Text>
        </View>

        <AppButton
          title={insights ? 'Phân tích lại' : 'Phân tích báo cáo AI'}
          loading={loading}
          onPress={() => void onGenerate()}
        />
      </View>

      {insights ? (
        <>
          <View style={styles.statsRow}>
            <View style={[styles.statBox, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                Hôm nay ({insights.todayOrdersCount} đơn)
              </Text>
              <Text style={[styles.statValue, { color: colors.primary }]}>
                {formatMoney(insights.todayRevenue, insights.currency)}
              </Text>
            </View>
            <View style={[styles.statBox, { backgroundColor: colors.surfaceElevated }]}>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                14 ngày ({insights.last14DaysOrdersCount} đơn)
              </Text>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {formatMoney(insights.last14DaysRevenue, insights.currency)}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.summaryBox,
              { backgroundColor: colors.primarySoft, borderColor: colors.border },
            ]}>
            <Text style={[styles.summaryText, { color: colors.text }]}>
              {insights.executiveSummary}
            </Text>

            {insights.actionItems.length > 0 ? (
              <>
                <Text style={[styles.actionsTitle, { color: colors.primary }]}>
                  Đề xuất ưu tiên hôm nay
                </Text>
                {insights.actionItems.map((item, idx) => (
                  <View key={`act-${idx}`} style={styles.bulletRow}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={14}
                      color={colors.primary}
                      style={{ marginTop: 2 }}
                    />
                    <Text style={[styles.bulletText, { color: colors.text }]}>{item}</Text>
                  </View>
                ))}
              </>
            ) : null}
          </View>

          {insights.restockSuggestions.length > 0 ? (
            <View style={styles.restockSection}>
              <View style={styles.restockHeader}>
                <Text style={[styles.actionsTitle, { color: colors.text }]}>
                  SKU cần nhập kho ({insights.restockSuggestions.length})
                </Text>
                <AppButton
                  title="Mở Tồn kho"
                  variant="outline"
                  onPress={() => router.push('/admin/inventory' as Href)}
                />
              </View>

              {insights.restockSuggestions.map((item) => (
                <View
                  key={item.sku}
                  style={[
                    styles.restockRow,
                    {
                      backgroundColor: colors.surfaceElevated,
                      borderColor: item.availableQty === 0 ? colors.error : colors.border,
                    },
                  ]}>
                  <View style={styles.restockTop}>
                    <Text style={[styles.skuText, { color: colors.text }]}>
                      {item.productName} ({item.sku})
                    </Text>
                    <View
                      style={[
                        styles.suggestBadge,
                        {
                          backgroundColor:
                            item.availableQty === 0 ? colors.errorSoft : colors.warningSoft,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.suggestBadgeText,
                          {
                            color: item.availableQty === 0 ? colors.error : colors.warning,
                          },
                        ]}>
                        Nhập +{item.suggestedRestockQty}
                      </Text>
                    </View>
                  </View>

                  <Text style={[styles.restockMeta, { color: colors.textSecondary }]}>
                    {item.reason} · Bán 14 ngày: {item.soldLast14Days} · Khả dụng:{' '}
                    {item.availableQty}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
