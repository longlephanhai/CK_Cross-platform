import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import {
  InventoryActionModal,
  InventoryActionMode,
  InventoryActionPrefill,
  SkuOption,
} from '@/components/admin/inventory-action-modal';
import { InventoryMovementsModal } from '@/components/admin/inventory-movements-modal';
import { AppButton } from '@/components/ui/app-button';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { inventoryApi } from '@/services/api/inventory.api';
import { productApi } from '@/services/api/product.api';
import {
  AdjustStockRequest,
  InboundStockRequest,
  InventoryItem,
} from '@/types/inventory.types';

const PAGE_LIMIT = 15;

export default function AdminInventoryScreen() {
  const { colors } = useTheme();
  const { setScreenState, registerUiActionHandler } = useAdminAgent();
  const { width } = useWindowDimensions();
  const isWide = width >= Layout.desktopBreakpoint;

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);

  const [skuOptions, setSkuOptions] = useState<SkuOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [actionModalVisible, setActionModalVisible] = useState(false);
  const [actionMode, setActionMode] = useState<InventoryActionMode>('inbound');
  const [actionTarget, setActionTarget] = useState<InventoryItem | null>(null);
  const [actionPrefill, setActionPrefill] = useState<InventoryActionPrefill | null>(null);

  const [movementsItem, setMovementsItem] = useState<InventoryItem | null>(null);
  const itemsRef = useRef<InventoryItem[]>([]);
  itemsRef.current = items;

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const loadInventory = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const [invRes, prodRes] = await Promise.all([
          inventoryApi.getList({
            page,
            limit: PAGE_LIMIT,
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
            ...(lowStockOnly ? { lowStockOnly: true } : {}),
          }),
          productApi.getList({ page: 1, limit: 100 }).catch(() => null),
        ]);

        setItems(invRes.items);
        setTotal(invRes.total);
        setTotalPages(invRes.totalPages);

        if (prodRes) {
          const collected: SkuOption[] = [];
          const seen = new Set<string>();
          for (const product of prodRes.items) {
            for (const variant of product.variants ?? []) {
              if (!seen.has(variant.sku)) {
                seen.add(variant.sku);
                collected.push({
                  sku: variant.sku,
                  productName: product.name,
                  variantName: variant.name,
                });
              }
            }
          }
          setSkuOptions(collected);
        }
      } catch (error) {
        setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, lowStockOnly, page],
  );

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  useEffect(() => {
    const activeSku = movementsItem?.sku ?? actionTarget?.sku ?? actionPrefill?.sku;
    setScreenState('/admin/inventory', {
      activeFilters: {
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(lowStockOnly ? { lowStockOnly: true } : {}),
      },
      selectedEntity: activeSku ? { type: 'sku', id: activeSku, label: activeSku } : undefined,
    });
  }, [actionPrefill?.sku, actionTarget?.sku, debouncedSearch, lowStockOnly, movementsItem?.sku, setScreenState]);

  useEffect(() => {
    return registerUiActionHandler('/admin/inventory', async (action) => {
      if (action.type === 'SET_FILTERS' && action.filters) {
        const clear = Boolean(action.filters.clear);
        const nextSearch = clear ? '' : String(action.filters.search ?? '');
        const nextLowStock = clear ? false : Boolean(action.filters.lowStockOnly);
        setSearch(nextSearch);
        setDebouncedSearch(nextSearch.trim());
        setLowStockOnly(nextLowStock);
        setPage(1);
        return;
      }

      if (action.type === 'OPEN_MODAL' && action.payload) {
        if (action.modal === 'inventory_movements') {
          const sku = typeof action.payload.sku === 'string' ? action.payload.sku.trim() : '';
          if (!sku) return;
          let target = itemsRef.current.find((i) => i.sku === sku);
          if (!target) {
            target = await inventoryApi.getBySku(sku).catch(() => undefined);
          }
          if (target) {
            setMovementsItem(target);
          }
          return;
        }

        if (action.modal === 'inventory_action') {
          const mode: InventoryActionMode =
            action.payload.mode === 'adjust' ? 'adjust' : 'inbound';
          const sku = typeof action.payload.sku === 'string' ? action.payload.sku.trim() : '';
          const matched = sku
            ? itemsRef.current.find((i) => i.sku === sku) ??
              (await inventoryApi.getBySku(sku).catch(() => null))
            : null;
          setActionMode(mode);
          setActionTarget(matched);
          setActionPrefill({
            ...(sku ? { sku } : {}),
            ...(typeof action.payload.quantity === 'number'
              ? { quantity: action.payload.quantity }
              : {}),
            ...(typeof action.payload.lowStockThreshold === 'number'
              ? { lowStockThreshold: action.payload.lowStockThreshold }
              : {}),
            ...(typeof action.payload.note === 'string' ? { note: action.payload.note } : {}),
          });
          setActionModalVisible(true);
          return;
        }
      }

      if (action.type === 'REFRESH_VIEW') {
        await loadInventory(true);
      }
    });
  }, [loadInventory, registerUiActionHandler]);

  const skuMetaMap = useMemo(() => {
    const map = new Map<string, SkuOption>();
    for (const opt of skuOptions) {
      map.set(opt.sku, opt);
    }
    return map;
  }, [skuOptions]);

  const untrackedSkuCount = useMemo(() => {
    const trackedSet = new Set(items.map((i) => i.sku));
    return skuOptions.filter((opt) => !trackedSet.has(opt.sku)).length;
  }, [items, skuOptions]);

  const openInboundModal = (target: InventoryItem | null = null) => {
    setActionMode('inbound');
    setActionTarget(target);
    setActionPrefill(null);
    setActionModalVisible(true);
  };

  const openAdjustModal = (target: InventoryItem) => {
    setActionMode('adjust');
    setActionTarget(target);
    setActionPrefill(null);
    setActionModalVisible(true);
  };

  const handleInbound = async (payload: InboundStockRequest) => {
    const updated = await inventoryApi.inbound(payload);
    setFeedback({
      tone: 'success',
      text: `Đã nhập +${payload.quantity} cho SKU "${updated.sku}" (khả dụng: ${updated.availableQty}).`,
    });
    await loadInventory(true);
  };

  const handleAdjust = async (payload: AdjustStockRequest) => {
    const updated = await inventoryApi.adjust(payload);
    const sign = payload.quantityDelta > 0 ? `+${payload.quantityDelta}` : String(payload.quantityDelta);
    setFeedback({
      tone: 'success',
      text: `Đã điều chỉnh ${sign} cho SKU "${updated.sku}" (khả dụng: ${updated.availableQty}).`,
    });
    await loadInventory(true);
  };

  const getStockBadge = (item: InventoryItem) => {
    if (item.availableQty <= 0) {
      return { label: 'Hết hàng', bg: colors.errorSoft, fg: colors.error };
    }
    if (item.isLowStock) {
      return { label: 'Sắp hết', bg: colors.warningSoft, fg: colors.warning };
    }
    return { label: 'Còn hàng', bg: colors.successSoft, fg: colors.success };
  };

  return (
    <View style={styles.container}>
      {/* Stats Strip */}
      <View style={styles.statsRow}>
        <View
          style={[
            styles.statCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            {lowStockOnly ? 'SKU sắp hết / hết' : 'Tổng SKU trong kho'}
          </Text>
          <Text style={[styles.statValue, { color: colors.text }]}>{total}</Text>
        </View>

        <View
          style={[
            styles.statCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            SKU sản phẩm đã tải
          </Text>
          <Text style={[styles.statValue, { color: colors.primary }]}>
            {skuOptions.length}
          </Text>
        </View>

        <View
          style={[
            styles.statCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            Chưa nhập kho (trang này)
          </Text>
          <Text style={[styles.statValue, { color: colors.warning }]}>
            {untrackedSkuCount}
          </Text>
        </View>
      </View>

      {/* Toolbar */}
      <View
        style={[
          styles.toolbarCard,
          Shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={[styles.toolbarRow, !isWide && styles.toolbarColumn]}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm theo mã SKU..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.toolbarActions}>
            <AppButton
              title={refreshing ? 'Đang tải...' : 'Làm mới'}
              variant="secondary"
              onPress={() => void loadInventory(true)}
              disabled={refreshing}
            />
            <AppButton title="+ Nhập kho" onPress={() => openInboundModal(null)} />
          </View>
        </View>

        <View style={styles.filterRow}>
          <Pressable
            onPress={() => {
              setLowStockOnly(false);
              setPage(1);
            }}
            style={[
              styles.filterChip,
              {
                backgroundColor: !lowStockOnly ? colors.primarySoft : colors.surfaceElevated,
                borderColor: !lowStockOnly ? colors.primary : colors.border,
              },
            ]}>
            <Text
              style={[
                styles.filterChipText,
                { color: !lowStockOnly ? colors.primary : colors.textSecondary },
              ]}>
              Tất cả SKU
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              setLowStockOnly(true);
              setPage(1);
            }}
            style={[
              styles.filterChip,
              {
                backgroundColor: lowStockOnly ? colors.warningSoft : colors.surfaceElevated,
                borderColor: lowStockOnly ? colors.warning : colors.border,
              },
            ]}>
            <Ionicons
              name="alert-circle-outline"
              size={15}
              color={lowStockOnly ? colors.warning : colors.textSecondary}
            />
            <Text
              style={[
                styles.filterChipText,
                { color: lowStockOnly ? colors.warning : colors.textSecondary },
              ]}>
              Sắp hết / Hết hàng
            </Text>
          </Pressable>

          {debouncedSearch || lowStockOnly ? (
            <Pressable
              onPress={() => {
                setSearch('');
                setDebouncedSearch('');
                setLowStockOnly(false);
                setPage(1);
              }}
              style={[
                styles.filterChip,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}>
              <Text style={[styles.filterChipText, { color: colors.text }]}>Xóa bộ lọc</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {feedback ? <StatusBanner tone={feedback.tone} message={feedback.text} /> : null}

      {/* Content */}
      {loading ? (
        <View
          style={[
            styles.stateCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            Đang tải dữ liệu tồn kho...
          </Text>
        </View>
      ) : items.length === 0 ? (
        <View
          style={[
            styles.stateCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="archive-outline" size={38} color={colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {debouncedSearch || lowStockOnly
              ? 'Không tìm thấy SKU phù hợp'
              : 'Chưa có dữ liệu tồn kho nào'}
          </Text>
          <Text style={[styles.stateText, { color: colors.textSecondary }]}>
            Bấm "+ Nhập kho" để chọn SKU sản phẩm và cập nhật số lượng ban đầu.
          </Text>
          <AppButton title="+ Nhập kho ngay" onPress={() => openInboundModal(null)} />
        </View>
      ) : isWide ? (
        <View
          style={[
            styles.tableCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View
            style={[
              styles.tableHeader,
              { backgroundColor: colors.surfaceElevated, borderBottomColor: colors.border },
            ]}>
            <Text style={[styles.th, styles.colSku, { color: colors.textSecondary }]}>
              SKU & Sản phẩm
            </Text>
            <Text style={[styles.th, styles.colStatus, { color: colors.textSecondary }]}>
              Trạng thái
            </Text>
            <Text style={[styles.th, styles.colQty, { color: colors.textSecondary }]}>
              Khả dụng
            </Text>
            <Text style={[styles.th, styles.colQty, { color: colors.textSecondary }]}>
              Đang giữ
            </Text>
            <Text style={[styles.th, styles.colQty, { color: colors.textSecondary }]}>
              Tổng kho
            </Text>
            <Text style={[styles.th, styles.colActions, { color: colors.textSecondary }]}>
              Thao tác
            </Text>
          </View>

          {items.map((item, idx) => {
            const badge = getStockBadge(item);
            const meta = skuMetaMap.get(item.sku);
            return (
              <View
                key={item.id}
                style={[
                  styles.tableRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                ]}>
                <View style={styles.colSku}>
                  <Text style={[styles.skuTitle, { color: colors.text }]}>{item.sku}</Text>
                  <Text style={[styles.skuSub, { color: colors.textSecondary }]} numberOfLines={1}>
                    {meta
                      ? `${meta.productName} • ${meta.variantName}`
                      : `Ngưỡng cảnh báo: ${item.lowStockThreshold}`}
                  </Text>
                </View>

                <View style={styles.colStatus}>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.qtyCell, styles.colQty, { color: colors.primary }]}>
                  {item.availableQty}
                </Text>
                <Text style={[styles.qtyCell, styles.colQty, { color: colors.warning }]}>
                  {item.reservedQty}
                </Text>
                <Text style={[styles.qtyCell, styles.colQty, { color: colors.text }]}>
                  {item.totalOnHand}
                </Text>

                <View style={[styles.colActions, styles.rowActions]}>
                  <Pressable
                    onPress={() => openInboundModal(item)}
                    style={[
                      styles.rowBtn,
                      { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}>
                    <Text style={[styles.rowBtnText, { color: colors.primary }]}>+ Nhập</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openAdjustModal(item)}
                    style={[
                      styles.rowBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}>
                    <Text style={[styles.rowBtnText, { color: colors.text }]}>Điều chỉnh</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setMovementsItem(item)}
                    style={[
                      styles.rowBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}>
                    <Text style={[styles.rowBtnText, { color: colors.textSecondary }]}>
                      Lịch sử
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.mobileList}>
          {items.map((item) => {
            const badge = getStockBadge(item);
            const meta = skuMetaMap.get(item.sku);
            return (
              <View
                key={item.id}
                style={[
                  styles.mobileCard,
                  Shadows.sm,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <View style={styles.mobileTop}>
                  <View style={styles.mobileTitleWrap}>
                    <Text style={[styles.skuTitle, { color: colors.text }]} numberOfLines={1}>
                      {item.sku}
                    </Text>
                    <Text
                      style={[styles.skuSub, { color: colors.textSecondary }]}
                      numberOfLines={1}>
                      {meta
                        ? `${meta.productName} • ${meta.variantName}`
                        : `Ngưỡng cảnh báo: ${item.lowStockThreshold}`}
                    </Text>
                  </View>

                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
                      {badge.label}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.mobileMetrics,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                      Khả dụng
                    </Text>
                    <Text style={[styles.metricVal, { color: colors.primary }]}>
                      {item.availableQty}
                    </Text>
                  </View>
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                      Đang giữ
                    </Text>
                    <Text style={[styles.metricVal, { color: colors.warning }]}>
                      {item.reservedQty}
                    </Text>
                  </View>
                  <View style={styles.metricCol}>
                    <Text style={[styles.metricLabel, { color: colors.textMuted }]}>
                      Tổng kho
                    </Text>
                    <Text style={[styles.metricVal, { color: colors.text }]}>
                      {item.totalOnHand}
                    </Text>
                  </View>
                </View>

                <View style={styles.mobileActions}>
                  <Pressable
                    onPress={() => openInboundModal(item)}
                    style={[
                      styles.mobileBtn,
                      { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                    ]}>
                    <Text style={[styles.rowBtnText, { color: colors.primary }]}>+ Nhập</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openAdjustModal(item)}
                    style={[
                      styles.mobileBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}>
                    <Text style={[styles.rowBtnText, { color: colors.text }]}>Điều chỉnh</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setMovementsItem(item)}
                    style={[
                      styles.mobileBtn,
                      { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                    ]}>
                    <Text style={[styles.rowBtnText, { color: colors.textSecondary }]}>
                      Lịch sử
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <View
          style={[
            styles.paginationCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <AppButton
            title="Trước"
            variant="secondary"
            onPress={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
          />
          <Text style={[styles.pageInfo, { color: colors.textSecondary }]}>
            Trang {page} / {totalPages}
          </Text>
          <AppButton
            title="Sau"
            variant="secondary"
            onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
          />
        </View>
      ) : null}

      <InventoryActionModal
        visible={actionModalVisible}
        mode={actionMode}
        targetItem={actionTarget}
        prefill={actionPrefill}
        skuOptions={skuOptions}
        onClose={() => {
          setActionModalVisible(false);
          setActionPrefill(null);
        }}
        onInbound={handleInbound}
        onAdjust={handleAdjust}
      />

      <InventoryMovementsModal
        visible={Boolean(movementsItem)}
        item={movementsItem}
        onClose={() => setMovementsItem(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  statCard: {
    flex: 1,
    minWidth: 150,
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: 4,
  },
  statLabel: {
    ...Typography.caption,
    fontWeight: '600',
  },
  statValue: {
    ...Typography.h2,
    fontWeight: '800',
  },
  toolbarCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  toolbarColumn: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    minHeight: 44,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    paddingVertical: Spacing.sm,
    outlineStyle: 'none' as unknown as undefined,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  filterChip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
  },
  filterChipText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  stateCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing['2xl'],
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyTitle: {
    ...Typography.h3,
    textAlign: 'center',
  },
  stateText: {
    ...Typography.body,
    textAlign: 'center',
  },
  tableCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  th: {
    ...Typography.caption,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  colSku: {
    flex: 2.2,
    minWidth: 0,
    gap: 2,
  },
  colStatus: {
    flex: 1,
    alignItems: 'flex-start',
  },
  colQty: {
    flex: 0.8,
    textAlign: 'right',
  },
  colActions: {
    flex: 2.1,
    justifyContent: 'flex-end',
  },
  skuTitle: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  skuSub: {
    ...Typography.caption,
  },
  statusBadge: {
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  qtyCell: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  rowBtn: {
    minHeight: 38,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBtnText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  mobileList: {
    gap: Spacing.md,
  },
  mobileCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  mobileTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  mobileTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  mobileMetrics: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  metricCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricLabel: {
    ...Typography.caption,
  },
  metricVal: {
    ...Typography.h3,
    fontWeight: '800',
  },
  mobileActions: {
    flexDirection: 'row',
    gap: Spacing.xs + 2,
  },
  mobileBtn: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginationCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  pageInfo: {
    ...Typography.bodyMedium,
  },
});
