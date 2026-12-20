import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AiOpsInsightsCard } from '@/components/admin/ai-ops/ai-ops-insights-card';
import { AiOpsLogCard } from '@/components/admin/ai-ops/ai-ops-log-card';
import { AiOpsSettingsCard } from '@/components/admin/ai-ops/ai-ops-settings-card';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Shadows } from '@/constants/theme';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useTheme } from '@/hooks/use-theme';
import { aiOpsApi } from '@/services/api/ai-ops.api';
import { aiApi } from '@/services/api/ai.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { adminAiOpsStyles as styles } from '@/styles/admin-ai-ops.styles';
import type {
  AiOpsDailyInsights,
  AiOpsDecision,
  AiOpsLog,
  AiOpsOverview,
  UpdateAiOpsSettingsPayload,
} from '@/types/ai-ops.types';

const PAGE_LIMIT = 15;

const DECISION_TABS: Array<{ label: string; value?: AiOpsDecision }> = [
  { label: 'Tất cả' },
  { label: 'Cần duyệt (Gắn cờ)', value: 'FLAGGED' },
  { label: 'AI đã tự duyệt', value: 'AUTO_APPROVED' },
  { label: 'Admin đã xử lý', value: 'MANUALLY_RESOLVED' },
  { label: 'Bỏ qua', value: 'SKIPPED' },
];

export default function AdminAiOpsScreen() {
  const { colors } = useTheme();
  const { setScreenState, registerUiActionHandler } = useAdminAgent();

  const [overview, setOverview] = useState<AiOpsOverview | null>(null);
  const [logs, setLogs] = useState<AiOpsLog[]>([]);
  const [decisionFilter, setDecisionFilter] = useState<AiOpsDecision | undefined>(undefined);
  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [reindexing, setReindexing] = useState(false);
  const [insights, setInsights] = useState<AiOpsDailyInsights | null>(null);
  const [generatingInsights, setGeneratingInsights] = useState(false);
  const [approvingOrderId, setApprovingOrderId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText, debouncedSearch]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [overviewRes, logsRes] = await Promise.all([
        aiOpsApi.getOverview(),
        aiOpsApi.getLogs({
          page,
          limit: PAGE_LIMIT,
          ...(decisionFilter ? { decision: decisionFilter } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
        }),
      ]);
      setOverview(overviewRes);
      if (overviewRes.settings.lastDailyInsights) {
        setInsights((prev) => prev ?? overviewRes.settings.lastDailyInsights ?? null);
      }
      setLogs(logsRes.items);
      setTotalPages(logsRes.totalPages);
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [page, decisionFilter, debouncedSearch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setScreenState('/admin/ai-ops', {
      activeFilters: {
        ...(decisionFilter ? { decision: decisionFilter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      },
    });
  }, [debouncedSearch, decisionFilter, setScreenState]);

  useEffect(() => {
    return registerUiActionHandler('/admin/ai-ops', async (action) => {
      if (action.type === 'SET_FILTERS' && action.filters) {
        const clear = Boolean(action.filters.clear);
        const nextDecision = clear
          ? undefined
          : (action.filters.decision as AiOpsDecision | undefined);
        const nextSearch = clear ? '' : String(action.filters.search ?? '');
        setDecisionFilter(nextDecision);
        setSearchText(nextSearch);
        setDebouncedSearch(nextSearch.trim());
        setPage(1);
        return;
      }

      if (action.type === 'REFRESH_VIEW') {
        await loadData();
      }
    });
  }, [loadData, registerUiActionHandler]);

  const handleSaveSettings = async (payload: UpdateAiOpsSettingsPayload) => {
    setSavingSettings(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const updated = await aiOpsApi.updateSettings(payload);
      setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
      setSuccessMsg('Đã lưu cấu hình AI Auto-Pilot.');
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleReindexRag = async () => {
    setReindexing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await aiApi.reindexRag();
      setSuccessMsg(
        `Đã đồng bộ lại ${res.productsIndexed} sản phẩm và ${res.policiesIndexed} chính sách (${
          res.usedEmbeddings ? 'có vector embedding' : 'chế độ từ khóa'
        }).`,
      );
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setReindexing(false);
    }
  };

  const handleGenerateInsights = async () => {
    setGeneratingInsights(true);
    setErrorMsg(null);
    try {
      const res = await aiOpsApi.getDailyInsights();
      setInsights(res);
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setGeneratingInsights(false);
    }
  };

  const handleApproveFlagged = async (orderId: number) => {
    setApprovingOrderId(orderId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await aiOpsApi.approveFlaggedOrder(orderId);
      setSuccessMsg(`Đã duyệt đơn ${res.order.orderNumber} sang Đang đóng gói.`);
      await loadData();
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setApprovingOrderId(null);
    }
  };

  return (
    <View style={styles.container}>
      {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}
      {successMsg ? <StatusBanner tone="success" message={successMsg} /> : null}

      <View style={styles.kpiGrid}>
        <View
          style={[
            styles.kpiCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
            AI tự duyệt hôm nay
          </Text>
          <Text style={[styles.kpiValue, { color: colors.success }]}>
            {overview?.todayAutoApprovedCount ?? 0}
          </Text>
          <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
            Tổng tích lũy: {overview?.totalAutoApprovedCount ?? 0} đơn
          </Text>
        </View>

        <View
          style={[
            styles.kpiCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
            Đang gắn cờ chờ duyệt
          </Text>
          <Text style={[styles.kpiValue, { color: colors.warning }]}>
            {overview?.totalFlaggedOpenCount ?? 0}
          </Text>
          <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
            Hôm nay gắn cờ: {overview?.todayFlaggedCount ?? 0} đơn
          </Text>
        </View>

        <View
          style={[
            styles.kpiCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>
            Trạng thái Auto-Pilot
          </Text>
          <Text
            style={[
              styles.kpiValue,
              {
                color: overview?.settings?.autoApproveEnabled
                  ? colors.primary
                  : colors.textMuted,
              },
            ]}>
            {overview?.settings?.autoApproveEnabled ? 'Đang bật' : 'Đang tắt'}
          </Text>
          <Text style={[styles.kpiSub, { color: colors.textMuted }]}>
            Tự duyệt đơn CONFIRMED sạch
          </Text>
        </View>
      </View>

      <AiOpsInsightsCard
        insights={insights}
        loading={generatingInsights}
        onGenerate={handleGenerateInsights}
      />

      <AiOpsSettingsCard
        settings={overview?.settings ?? null}
        saving={savingSettings}
        reindexing={reindexing}
        onSaveSettings={handleSaveSettings}
        onReindexRag={handleReindexRag}
      />

      <View
        style={[
          styles.toolbar,
          Shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchInputWrap,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Tìm theo mã đơn (ORD-...) hoặc User ID"
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>

          <AppButton
            title="Làm mới"
            variant="outline"
            disabled={loading}
            onPress={() => void loadData()}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}>
          {DECISION_TABS.map((tab) => {
            const active = decisionFilter === tab.value;
            return (
              <Pressable
                key={tab.label}
                onPress={() => {
                  setDecisionFilter(tab.value);
                  setPage(1);
                }}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: active ? colors.primarySoft : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.tabChipText,
                    { color: active ? colors.primary : colors.textSecondary },
                  ]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : logs.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="sparkles-outline" size={32} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Chưa có nhật ký AI Auto-Pilot
          </Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            Khi có đơn hàng mới được xác nhận (COD hoặc Stripe), hệ thống sẽ tự đánh giá và ghi
            nhận tại đây.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {logs.map((log) => (
            <AiOpsLogCard
              key={log.id}
              log={log}
              approving={approvingOrderId === log.orderId}
              onApprove={handleApproveFlagged}
            />
          ))}

          {totalPages > 1 ? (
            <View style={styles.paginationRow}>
              <AppButton
                title="Trang trước"
                variant="outline"
                disabled={page <= 1 || loading}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              />
              <Text style={[styles.pageText, { color: colors.textSecondary }]}>
                {page} / {totalPages}
              </Text>
              <AppButton
                title="Trang sau"
                variant="outline"
                disabled={page >= totalPages || loading}
                onPress={() => setPage((p) => p + 1)}
              />
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}
