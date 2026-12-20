import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { extractApiErrorMessage } from '@/services/api/client';
import {
  AdjustStockRequest,
  InboundStockRequest,
  InventoryItem,
} from '@/types/inventory.types';

export interface SkuOption {
  sku: string;
  productName: string;
  variantName: string;
}

export type InventoryActionMode = 'inbound' | 'adjust';

export interface InventoryActionPrefill {
  sku?: string;
  quantity?: number;
  lowStockThreshold?: number;
  note?: string;
}

interface InventoryActionModalProps {
  visible: boolean;
  mode: InventoryActionMode;
  targetItem: InventoryItem | null;
  prefill?: InventoryActionPrefill | null;
  skuOptions: SkuOption[];
  onClose: () => void;
  onInbound: (payload: InboundStockRequest) => Promise<void>;
  onAdjust: (payload: AdjustStockRequest) => Promise<void>;
}

export function InventoryActionModal({
  visible,
  mode,
  targetItem,
  prefill,
  skuOptions,
  onClose,
  onInbound,
  onAdjust,
}: InventoryActionModalProps) {
  const { colors } = useTheme();
  const isInbound = mode === 'inbound';
  const skuLocked = Boolean(targetItem);

  const [sku, setSku] = useState('');
  const [quantityText, setQuantityText] = useState('');
  const [thresholdText, setThresholdText] = useState('5');
  const [referenceId, setReferenceId] = useState('');
  const [note, setNote] = useState('');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');

  const [skuError, setSkuError] = useState<string | undefined>(undefined);
  const [qtyError, setQtyError] = useState<string | undefined>(undefined);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSku(targetItem?.sku ?? prefill?.sku ?? '');
    setQuantityText(
      typeof prefill?.quantity === 'number'
        ? String(prefill.quantity)
        : isInbound
          ? '10'
          : '',
    );
    setThresholdText(
      typeof prefill?.lowStockThreshold === 'number'
        ? String(prefill.lowStockThreshold)
        : String(targetItem?.lowStockThreshold ?? 5),
    );
    setReferenceId('');
    setNote(prefill?.note ?? '');
    setPickerOpen(false);
    setPickerSearch('');
    setSkuError(undefined);
    setQtyError(undefined);
    setApiError(null);
  }, [visible, targetItem, prefill, isInbound]);

  const filteredSkuOptions = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return skuOptions.slice(0, 40);
    return skuOptions
      .filter(
        (opt) =>
          opt.sku.toLowerCase().includes(q) ||
          opt.productName.toLowerCase().includes(q) ||
          opt.variantName.toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [pickerSearch, skuOptions]);

  const parsedQty = Number(quantityText.trim());
  const previewAvailable =
    targetItem && Number.isInteger(parsedQty)
      ? isInbound
        ? targetItem.availableQty + parsedQty
        : targetItem.availableQty + parsedQty
      : null;

  const handleSave = async () => {
    setApiError(null);
    setSkuError(undefined);
    setQtyError(undefined);

    const trimmedSku = sku.trim();
    if (!trimmedSku) {
      setSkuError('Vui lòng nhập hoặc chọn mã SKU.');
      return;
    }

    if (!Number.isInteger(parsedQty)) {
      setQtyError('Vui lòng nhập số nguyên hợp lệ.');
      return;
    }

    if (isInbound && parsedQty <= 0) {
      setQtyError('Số lượng nhập kho phải lớn hơn 0.');
      return;
    }

    if (!isInbound && parsedQty === 0) {
      setQtyError('Mức điều chỉnh phải khác 0.');
      return;
    }

    if (!isInbound && targetItem && targetItem.availableQty + parsedQty < 0) {
      setQtyError(
        `Không thể giảm quá số lượng khả dụng hiện tại (${targetItem.availableQty}).`,
      );
      return;
    }

    const parsedThreshold = Number(thresholdText.trim());
    if (isInbound && thresholdText.trim() !== '' && (!Number.isInteger(parsedThreshold) || parsedThreshold < 0)) {
      setApiError('Ngưỡng cảnh báo sắp hết phải là số nguyên >= 0.');
      return;
    }

    setSubmitting(true);
    try {
      if (isInbound) {
        const payload: InboundStockRequest = {
          sku: trimmedSku,
          quantity: parsedQty,
        };
        if (referenceId.trim()) payload.referenceId = referenceId.trim();
        if (note.trim()) payload.note = note.trim();
        if (thresholdText.trim() !== '') payload.lowStockThreshold = parsedThreshold;
        await onInbound(payload);
      } else {
        const payload: AdjustStockRequest = {
          sku: trimmedSku,
          quantityDelta: parsedQty,
        };
        if (referenceId.trim()) payload.referenceId = referenceId.trim();
        if (note.trim()) payload.note = note.trim();
        await onAdjust(payload);
      }
      onClose();
    } catch (error) {
      setApiError(extractApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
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
                {isInbound ? 'Nhập kho SKU' : 'Điều chỉnh tồn kho'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {isInbound
                  ? 'Cộng thêm số lượng khả dụng và ghi nhận sổ cái INBOUND.'
                  : 'Tăng/giảm số lượng khả dụng khi kiểm kê (ADJUSTMENT).'}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled">
            {apiError ? <StatusBanner tone="error" message={apiError} /> : null}

            {targetItem ? (
              <View
                style={[
                  styles.currentBox,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <View style={styles.currentCol}>
                  <Text style={[styles.currentLabel, { color: colors.textMuted }]}>SKU</Text>
                  <Text style={[styles.currentVal, { color: colors.text }]}>{targetItem.sku}</Text>
                </View>
                <View style={styles.currentCol}>
                  <Text style={[styles.currentLabel, { color: colors.textMuted }]}>Khả dụng</Text>
                  <Text style={[styles.currentVal, { color: colors.primary }]}>
                    {targetItem.availableQty}
                  </Text>
                </View>
                <View style={styles.currentCol}>
                  <Text style={[styles.currentLabel, { color: colors.textMuted }]}>Đang giữ</Text>
                  <Text style={[styles.currentVal, { color: colors.warning }]}>
                    {targetItem.reservedQty}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.skuBlock}>
                <AppInput
                  label="Mã SKU *"
                  leftIcon="barcode-outline"
                  placeholder="Nhập hoặc chọn mã SKU"
                  value={sku}
                  onChangeText={(text) => {
                    setSku(text);
                    if (skuError) setSkuError(undefined);
                  }}
                  editable={!skuLocked}
                  error={skuError}
                />

                {skuOptions.length > 0 ? (
                  <View style={styles.pickerWrap}>
                    <Pressable
                      onPress={() => setPickerOpen((prev) => !prev)}
                      style={[
                        styles.pickerToggle,
                        {
                          backgroundColor: colors.surfaceElevated,
                          borderColor: pickerOpen ? colors.primary : colors.border,
                        },
                      ]}>
                      <Ionicons name="list-outline" size={16} color={colors.primary} />
                      <Text style={[styles.pickerToggleText, { color: colors.primary }]}>
                        {pickerOpen ? 'Ẩn danh sách SKU sản phẩm' : 'Chọn nhanh từ SKU sản phẩm'}
                      </Text>
                      <Ionicons
                        name={pickerOpen ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={colors.primary}
                      />
                    </Pressable>

                    {pickerOpen ? (
                      <View
                        style={[
                          styles.pickerDropdown,
                          { backgroundColor: colors.background, borderColor: colors.border },
                        ]}>
                        <TextInput
                          value={pickerSearch}
                          onChangeText={setPickerSearch}
                          placeholder="Tìm theo mã SKU hoặc tên sản phẩm..."
                          placeholderTextColor={colors.textMuted}
                          style={[
                            styles.pickerSearch,
                            {
                              color: colors.text,
                              borderBottomColor: colors.border,
                              backgroundColor: colors.surface,
                            },
                          ]}
                        />
                        <ScrollView style={styles.pickerList} nestedScrollEnabled>
                          {filteredSkuOptions.length === 0 ? (
                            <Text style={[styles.pickerEmpty, { color: colors.textMuted }]}>
                              Không có SKU phù hợp.
                            </Text>
                          ) : (
                            filteredSkuOptions.map((opt) => (
                              <Pressable
                                key={opt.sku}
                                onPress={() => {
                                  setSku(opt.sku);
                                  setSkuError(undefined);
                                  setPickerOpen(false);
                                }}
                                style={({ pressed }) => [
                                  styles.pickerOption,
                                  {
                                    backgroundColor:
                                      sku.trim() === opt.sku || pressed
                                        ? colors.primarySoft
                                        : 'transparent',
                                  },
                                ]}>
                                <Text style={[styles.pickerSku, { color: colors.text }]}>
                                  {opt.sku}
                                </Text>
                                <Text
                                  style={[styles.pickerMeta, { color: colors.textSecondary }]}
                                  numberOfLines={1}>
                                  {opt.productName} ({opt.variantName})
                                </Text>
                              </Pressable>
                            ))
                          )}
                        </ScrollView>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            )}

            <AppInput
              label={isInbound ? 'Số lượng nhập *' : 'Mức chênh lệch (+/-) *'}
              leftIcon={isInbound ? 'add-circle-outline' : 'swap-vertical-outline'}
              placeholder={isInbound ? 'Nhập số lượng cần nhập' : 'Nhập số âm hoặc dương'}
              value={quantityText}
              onChangeText={(text) => {
                setQuantityText(text);
                if (qtyError) setQtyError(undefined);
              }}
              keyboardType={isInbound ? 'number-pad' : 'numbers-and-punctuation'}
              error={qtyError}
              helperText={
                previewAvailable !== null
                  ? `Số khả dụng sau cập nhật dự kiến: ${Math.max(0, previewAvailable)}`
                  : isInbound
                    ? 'Số nguyên dương (> 0).'
                    : 'Nhập số âm để giảm hoặc số dương để cộng thêm.'
              }
            />

            {isInbound ? (
              <AppInput
                label="Ngưỡng cảnh báo sắp hết"
                leftIcon="alert-circle-outline"
                placeholder="Nhập ngưỡng cảnh báo"
                value={thresholdText}
                onChangeText={setThresholdText}
                keyboardType="number-pad"
              />
            ) : null}

            <AppInput
              label="Mã tham chiếu (tùy chọn)"
              leftIcon="document-text-outline"
              placeholder="Nhập mã chứng từ / tham chiếu"
              value={referenceId}
              onChangeText={setReferenceId}
              helperText="Nếu nhập trùng mã tham chiếu cho cùng SKU và loại thao tác, hệ thống sẽ tự chống ghi trùng."
            />

            <AppInput
              label="Ghi chú (tùy chọn)"
              leftIcon="create-outline"
              placeholder={isInbound ? 'Nhập ghi chú nhập kho' : 'Nhập lý do điều chỉnh'}
              value={note}
              onChangeText={setNote}
            />
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <View style={styles.footerBtn}>
              <AppButton title="Hủy" variant="secondary" onPress={onClose} disabled={submitting} />
            </View>
            <View style={styles.footerBtn}>
              <AppButton
                title={isInbound ? 'Xác nhận nhập kho' : 'Lưu điều chỉnh'}
                onPress={handleSave}
                loading={submitting}
              />
            </View>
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
    maxWidth: 540,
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
  body: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  currentBox: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  currentCol: {
    flex: 1,
    gap: 2,
  },
  currentLabel: {
    ...Typography.caption,
    fontWeight: '600',
  },
  currentVal: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  skuBlock: {
    gap: Spacing.xs + 2,
  },
  pickerWrap: {
    gap: Spacing.xs + 2,
  },
  pickerToggle: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
  },
  pickerToggleText: {
    ...Typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  pickerDropdown: {
    borderWidth: 1,
    borderRadius: Radii.md,
    overflow: 'hidden',
    maxHeight: 200,
  },
  pickerSearch: {
    ...Typography.caption,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    outlineStyle: 'none' as unknown as undefined,
  },
  pickerList: {
    maxHeight: 155,
  },
  pickerEmpty: {
    ...Typography.caption,
    padding: Spacing.md,
    textAlign: 'center',
  },
  pickerOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: 2,
  },
  pickerSku: {
    ...Typography.caption,
    fontWeight: '700',
  },
  pickerMeta: {
    ...Typography.caption,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
  },
  footerBtn: {
    flex: 1,
  },
});
