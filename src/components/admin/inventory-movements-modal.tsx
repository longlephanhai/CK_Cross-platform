import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { inventoryApi } from '@/services/api/inventory.api';
import {
  InventoryItem,
  StockMovement,
  StockMovementType,
} from '@/types/inventory.types';

interface InventoryMovementsModalProps {
  visible: boolean;
  item: InventoryItem | null;
  onClose: () => void;
}

const PAGE_LIMIT = 15;

function getMovementBadgeMeta(type: StockMovementType) {
  switch (type) {
    case 'INBOUND':
      return { label: 'Nhập kho', tone: 'success' as const };
    case 'RESERVE':
      return { label: 'Giữ hàng', tone: 'warning' as const };
    case 'RELEASE':
      return { label: 'Nhả kho', tone: 'info' as const };
    case 'DEDUCT':
      return { label: 'Xuất bán', tone: 'error' as const };
    case 'ADJUSTMENT':
    default:
      return { label: 'Điều chỉnh', tone: 'neutral' as const };
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function InventoryMovementsModal({
  visible,
  item,
  onClose,
}: InventoryMovementsModalProps) {
  const { colors } = useTheme();

  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMovements = useCallback(
    async (sku: string, targetPage: number) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await inventoryApi.getMovements(sku, {
          page: targetPage,
          limit: PAGE_LIMIT,
        });
        setMovements(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      } catch (error) {
        setErrorMsg(extractApiErrorMessage(error));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!visible || !item) return;
    setPage(1);
    void loadMovements(item.sku, 1);
  }, [visible, item, loadMovements]);

  const handleChangePage = (nextPage: number) => {
    if (!item) return;
    setPage(nextPage);
    void loadMovements(item.sku, nextPage);
  };

  const resolveBadgeColors = (tone: ReturnType<typeof getMovementBadgeMeta>['tone']) => {
    if (tone === 'success') return { bg: colors.successSoft, fg: colors.success };
    if (tone === 'warning') return { bg: colors.warningSoft, fg: colors.warning };
    if (tone === 'error') return { bg: colors.errorSoft, fg: colors.error };
    if (tone === 'info') return { bg: colors.primarySoft, fg: colors.primary };
    return { bg: colors.surfaceElevated, fg: colors.textSecondary };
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
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerTextWrap}>
              <Text style={[styles.title, { color: colors.text }]}>
                Sổ cái biến động kho
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                SKU: {item?.sku ?? '--'} • {total} bản ghi
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          {item ? (
            <View
              style={[
                styles.summaryStrip,
                { backgroundColor: colors.surfaceElevated, borderBottomColor: colors.border },
              ]}>
              <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
                Khả dụng: <Text style={{ color: colors.primary, fontWeight: '700' }}>{item.availableQty}</Text>
              </Text>
              <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
                Đang giữ: <Text style={{ color: colors.warning, fontWeight: '700' }}>{item.reservedQty}</Text>
              </Text>
              <Text style={[styles.summaryText, { color: colors.textSecondary }]}>
                Tổng thực tế: <Text style={{ color: colors.text, fontWeight: '700' }}>{item.totalOnHand}</Text>
              </Text>
            </View>
          ) : null}

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

            {loading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.centerText, { color: colors.textSecondary }]}>
                  Đang tải lịch sử biến động...
                </Text>
              </View>
            ) : movements.length === 0 ? (
              <View style={styles.centerBox}>
                <Ionicons name="document-text-outline" size={34} color={colors.textMuted} />
                <Text style={[styles.centerText, { color: colors.textSecondary }]}>
                  Chưa có biến động kho nào cho SKU này.
                </Text>
              </View>
            ) : (
              movements.map((mv) => {
                const badge = getMovementBadgeMeta(mv.type);
                const badgeColors = resolveBadgeColors(badge.tone);
                const signedQty =
                  mv.type === 'INBOUND' || mv.type === 'RELEASE'
                    ? `+${mv.quantity}`
                    : mv.type === 'RESERVE' || mv.type === 'DEDUCT'
                      ? `-${mv.quantity}`
                      : mv.quantity > 0
                        ? `+${mv.quantity}`
                        : String(mv.quantity);

                return (
                  <View
                    key={mv.id}
                    style={[
                      styles.movementCard,
                      { backgroundColor: colors.background, borderColor: colors.border },
                    ]}>
                    <View style={styles.mvTopRow}>
                      <View style={[styles.typeBadge, { backgroundColor: badgeColors.bg }]}>
                        <Text style={[styles.typeBadgeText, { color: badgeColors.fg }]}>
                          {badge.label} ({mv.type})
                        </Text>
                      </View>
                      <Text style={[styles.qtyText, { color: badgeColors.fg }]}>{signedQty}</Text>
                    </View>

                    <View style={styles.mvMetaRow}>
                      <Text style={[styles.mvMeta, { color: colors.textSecondary }]}>
                        Sau giao dịch: Khả dụng {mv.balanceAfterAvailable} • Đang giữ{' '}
                        {mv.balanceAfterReserved}
                      </Text>
                    </View>

                    {mv.referenceId || mv.note ? (
                      <View style={styles.mvExtra}>
                        {mv.referenceId ? (
                          <Text style={[styles.mvRef, { color: colors.text }]}>
                            Mã tham chiếu: {mv.referenceId}
                          </Text>
                        ) : null}
                        {mv.note ? (
                          <Text style={[styles.mvNote, { color: colors.textSecondary }]}>
                            Ghi chú: {mv.note}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}

                    <Text style={[styles.mvTime, { color: colors.textMuted }]}>
                      {formatDateTime(mv.createdAt)}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            {totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <AppButton
                  title="Trước"
                  variant="secondary"
                  onPress={() => handleChangePage(Math.max(1, page - 1))}
                  disabled={page <= 1 || loading}
                />
                <Text style={[styles.pageInfo, { color: colors.textSecondary }]}>
                  Trang {page} / {totalPages}
                </Text>
                <AppButton
                  title="Sau"
                  variant="secondary"
                  onPress={() => handleChangePage(Math.min(totalPages, page + 1))}
                  disabled={page >= totalPages || loading}
                />
              </View>
            ) : (
              <AppButton title="Đóng" variant="secondary" onPress={onClose} />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 620,
    maxHeight: '90%',
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...Typography.h3,
  },
  subtitle: {
    ...Typography.caption,
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
    borderBottomWidth: 1,
  },
  summaryText: {
    ...Typography.caption,
  },
  body: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
  },
  centerBox: {
    paddingVertical: Spacing['2xl'],
    alignItems: 'center',
    gap: Spacing.md,
  },
  centerText: {
    ...Typography.body,
    textAlign: 'center',
  },
  movementCard: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.xs + 2,
  },
  mvTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  typeBadge: {
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  qtyText: {
    ...Typography.h3,
    fontWeight: '800',
  },
  mvMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  mvMeta: {
    ...Typography.caption,
    fontWeight: '600',
  },
  mvExtra: {
    gap: 2,
  },
  mvRef: {
    ...Typography.caption,
    fontWeight: '600',
  },
  mvNote: {
    ...Typography.caption,
  },
  mvTime: {
    ...Typography.caption,
    fontSize: 11,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  pageInfo: {
    ...Typography.bodyMedium,
  },
});
