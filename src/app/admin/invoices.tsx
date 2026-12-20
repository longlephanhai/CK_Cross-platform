import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { openExternalCheckoutUrl } from '@/components/shop/checkout-modal';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Layout, Radii, Shadows, Spacing } from '@/constants/theme';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import { invoiceApi } from '@/services/api/invoice.api';
import { Invoice, InvoiceStatus } from '@/types/invoice.types';
import { formatOrderDate } from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';

const PAGE_LIMIT = 15;

const STATUS_TABS: Array<{ label: string; value?: InvoiceStatus }> = [
  { label: 'Tất cả' },
  { label: 'Mới tạo', value: 'created' },
  { label: 'Đã gửi', value: 'sent' },
  { label: 'Đã thanh toán', value: 'paid' },
  { label: 'Đã hoàn tiền', value: 'refunded' },
];

const INVOICE_STATUS_LABELS: Record<string, string> = {
  created: 'Mới tạo',
  sent: 'Đã gửi',
  paid: 'Đã thanh toán',
  refunded: 'Đã hoàn tiền',
};

function getInvoiceStatusLabel(status?: string): string {
  if (!status) return '';
  return INVOICE_STATUS_LABELS[status.toLowerCase()] ?? status;
}

export default function AdminInvoicesScreen() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { setScreenState, registerUiActionHandler } = useAdminAgent();
  const { width } = useWindowDimensions();
  const isWide = width >= Layout.desktopBreakpoint;

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Create B2B Invoice Modal
  const [createVisible, setCreateVisible] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemUnitPrice, setItemUnitPrice] = useState('100');
  const [itemVatRate, setItemVatRate] = useState('10');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await invoiceApi.getList({
        page,
        limit: PAGE_LIMIT,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      });
      setInvoices(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (error) {
      setFeedback({ tone: 'error', text: extractApiErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  useEffect(() => {
    setScreenState('/admin/invoices', {
      activeFilters: {
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      },
    });
  }, [debouncedSearch, setScreenState, statusFilter]);

  useEffect(() => {
    return registerUiActionHandler('/admin/invoices', async (action) => {
      if (action.type === 'SET_FILTERS' && action.filters) {
        const clear = Boolean(action.filters.clear);
        const nextStatus = clear
          ? undefined
          : (action.filters.status as InvoiceStatus | undefined);
        const nextSearch = clear ? '' : String(action.filters.search ?? '');
        setStatusFilter(nextStatus);
        setSearch(nextSearch);
        setDebouncedSearch(nextSearch.trim());
        setPage(1);
        return;
      }

      if (action.type === 'OPEN_MODAL' && action.modal === 'b2b_invoice_create' && action.payload) {
        setClientName(
          typeof action.payload.clientName === 'string' ? action.payload.clientName : '',
        );
        setClientEmail(
          typeof action.payload.clientEmail === 'string' ? action.payload.clientEmail : '',
        );
        setClientAddress(
          typeof action.payload.clientAddress === 'string' ? action.payload.clientAddress : '',
        );
        setItemName(
          typeof action.payload.itemName === 'string' ? action.payload.itemName : '',
        );
        setItemQty(
          typeof action.payload.quantity === 'number' ? String(action.payload.quantity) : '1',
        );
        setItemUnitPrice(
          typeof action.payload.unitPrice === 'number'
            ? String(action.payload.unitPrice)
            : '100',
        );
        setItemVatRate(
          typeof action.payload.vatRate === 'number' ? String(action.payload.vatRate) : '10',
        );
        setCreateError(null);
        setCreateVisible(true);
        return;
      }

      if (action.type === 'REFRESH_VIEW') {
        await loadInvoices();
      }
    });
  }, [loadInvoices, registerUiActionHandler]);

  const handleSendInvoice = async (invoice: Invoice) => {
    setSendingId(invoice.id);
    setFeedback(null);
    try {
      await invoiceApi.send(invoice.id);
      const msg = `Đã sinh PDF, link thanh toán và gửi email cho hóa đơn #${invoice.id}.`;
      setFeedback({ tone: 'success', text: msg });
      showToast(msg, 'success');
      await loadInvoices();
    } catch (error) {
      const err = extractApiErrorMessage(error);
      setFeedback({ tone: 'error', text: err });
      showToast(err, 'error');
    } finally {
      setSendingId(null);
    }
  };

  const handleCreateB2B = async () => {
    const qty = Number(itemQty);
    const unitPrice = Number(itemUnitPrice);
    const vatRate = Number(itemVatRate || '0');

    if (!clientName.trim() || !clientEmail.trim() || !clientAddress.trim() || !itemName.trim()) {
      setCreateError('Vui lòng nhập đầy đủ thông tin khách hàng và hạng mục.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      setCreateError('Số lượng và đơn giá phải lớn hơn 0.');
      return;
    }

    const totalLine = unitPrice * qty * (1 + vatRate / 100);

    setCreating(true);
    setCreateError(null);
    try {
      await invoiceApi.create({
        client: {
          name: clientName.trim(),
          email: clientEmail.trim(),
          address: clientAddress.trim(),
        },
        items: [
          {
            productId: `B2B-${Date.now()}`,
            name: itemName.trim(),
            quantity: qty,
            unitPrice,
            vatRate,
            total: Number(totalLine.toFixed(2)),
          },
        ],
      });
      setCreateVisible(false);
      setClientName('');
      setClientEmail('');
      setClientAddress('');
      setItemName('');
      showToast('Đã tạo hóa đơn B2B mới.', 'success');
      await loadInvoices();
    } catch (error) {
      setCreateError(extractApiErrorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  const formatInvoiceAmount = (inv: Invoice) => {
    const curr = (inv.currency || 'usd').toLowerCase();
    if (curr === 'vnd') {
      return formatMoney(inv.totalAmount, 'vnd');
    }
    return `$${Number(inv.totalAmount).toFixed(2)}`;
  };

  return (
    <View style={styles.container}>
      {feedback ? <StatusBanner tone={feedback.tone} message={feedback.text} /> : null}

      <View
        style={[
          styles.toolbar,
          Shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={[styles.searchRow, { flexDirection: isWide ? 'row' : 'column' }]}>
          <View
            style={[
              styles.searchInputWrap,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm theo tên khách, email hoặc mã đơn (ORD-...)"
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>

          <View style={styles.toolbarActions}>
            <Text style={[styles.countText, { color: colors.textSecondary }]}>
              Tổng: {total}
            </Text>
            <AppButton title="Tạo hóa đơn B2B" onPress={() => setCreateVisible(true)} />
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContent}>
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <Pressable
                key={tab.label}
                onPress={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                style={[
                  styles.tabChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.tabChipText,
                    { color: active ? colors.primaryText : colors.textSecondary },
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
      ) : invoices.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            Shadows.sm,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Ionicons name="receipt-outline" size={40} color={colors.primary} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Chưa có hóa đơn nào</Text>
          <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
            Hóa đơn tự động từ đơn E-Commerce đã thanh toán và hóa đơn B2B thủ công sẽ hiển thị tại đây.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {invoices.map((inv) => (
            <View
              key={inv.id}
              style={[
                styles.invCard,
                Shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.invTopRow}>
                <View style={styles.invMainInfo}>
                  <Text style={[styles.invTitle, { color: colors.text }]}>
                    {inv.orderNumber ? `E-Commerce · ${inv.orderNumber}` : `B2B · #${inv.id}`}
                  </Text>
                  <Text style={[styles.invSub, { color: colors.textSecondary }]}>
                    {inv.client?.name} ({inv.client?.email || 'Chưa có email'}) ·{' '}
                    {formatOrderDate(inv.createdAt)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor:
                        inv.status?.toLowerCase() === 'refunded'
                          ? colors.surfaceElevated
                          : colors.primarySoft,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.statusPillText,
                      {
                        color:
                          inv.status?.toLowerCase() === 'refunded'
                            ? colors.error
                            : colors.primary,
                      },
                    ]}>
                    {getInvoiceStatusLabel(inv.status)}
                  </Text>
                </View>
              </View>

              <View style={[styles.invBottomRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.amountText, { color: colors.primary }]}>
                  {formatInvoiceAmount(inv)}
                </Text>

                <View style={styles.invActions}>
                  {inv.fileUrl ? (
                    <AppButton
                      title="Xem PDF"
                      variant="outline"
                      onPress={() => void openExternalCheckoutUrl(inv.fileUrl || '')}
                    />
                  ) : null}

                  {inv.status?.toLowerCase() === 'created' ? (
                    <AppButton
                      title="Gửi hóa đơn"
                      loading={sendingId === inv.id}
                      onPress={() => void handleSendInvoice(inv)}
                    />
                  ) : null}
                </View>
              </View>
            </View>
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

      {/* Create B2B Invoice Modal */}
      <Modal
        visible={createVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Tạo hóa đơn B2B (USD)
              </Text>
              <Pressable
                onPress={() => setCreateVisible(false)}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={styles.modalBodyContent}
              showsVerticalScrollIndicator={false}>
              {createError ? <StatusBanner tone="error" message={createError} /> : null}

              <AppInput
                label="Tên khách hàng *"
                value={clientName}
                onChangeText={setClientName}
                placeholder="Nhập tên công ty / khách hàng"
                autoCapitalize="words"
              />
              <AppInput
                label="Email khách hàng *"
                value={clientEmail}
                onChangeText={setClientEmail}
                placeholder="Nhập email nhận hóa đơn"
                keyboardType="email-address"
              />
              <AppInput
                label="Địa chỉ *"
                value={clientAddress}
                onChangeText={setClientAddress}
                placeholder="Nhập địa chỉ khách hàng"
                autoCapitalize="sentences"
              />
              <AppInput
                label="Tên dịch vụ / sản phẩm *"
                value={itemName}
                onChangeText={setItemName}
                placeholder="Nhập tên hạng mục"
                autoCapitalize="sentences"
              />
              <AppInput
                label="Số lượng *"
                value={itemQty}
                onChangeText={setItemQty}
                keyboardType="number-pad"
              />
              <AppInput
                label="Đơn giá (USD) *"
                value={itemUnitPrice}
                onChangeText={setItemUnitPrice}
                keyboardType="decimal-pad"
              />
              <AppInput
                label="Thuế VAT (%)"
                value={itemVatRate}
                onChangeText={setItemVatRate}
                keyboardType="decimal-pad"
              />

              <AppButton
                title="Tạo hóa đơn"
                loading={creating}
                onPress={() => void handleCreateB2B()}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  toolbar: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  searchRow: {
    gap: Spacing.md,
    alignItems: 'stretch',
    justifyContent: 'space-between',
  },
  searchInputWrap: {
    flex: 1,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  searchInput: { flex: 1, fontSize: 14 },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  countText: { fontSize: 13, fontWeight: '600' },
  tabsContent: { gap: Spacing.xs },
  tabChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  tabChipText: { fontSize: 12, fontWeight: '600' },
  loadingBox: { paddingVertical: Spacing['2xl'] },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyDesc: { fontSize: 13, textAlign: 'center' },
  list: { gap: Spacing.sm },
  invCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  invTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  invMainInfo: { flex: 1, gap: 2 },
  invTitle: { fontSize: 15, fontWeight: '700' },
  invSub: { fontSize: 12 },
  statusPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  statusPillText: { fontSize: 12, fontWeight: '700' },
  invBottomRow: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  amountText: { fontSize: 16, fontWeight: '700' },
  invActions: { flexDirection: 'row', gap: Spacing.sm },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  pageText: { fontSize: 13, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { flexGrow: 0 },
  modalBodyContent: { padding: Spacing.lg, gap: Spacing.md },
});
