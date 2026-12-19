import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { Radii, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  normalizeVnText,
  VnDistrict,
  VnProvince,
  vnProvincesApi,
  VnWard,
} from '@/services/api/vn-provinces.api';

type PickerLevel = 'province' | 'district' | 'ward';

interface OptionItem {
  code: number;
  name: string;
  subtitle?: string;
}

interface VnAddressFieldsProps {
  province: string;
  district: string;
  ward: string;
  onChangeProvince: (value: string) => void;
  onChangeDistrict: (value: string) => void;
  onChangeWard: (value: string) => void;
}

export function VnAddressFields({
  province,
  district,
  ward,
  onChangeProvince,
  onChangeDistrict,
  onChangeWard,
}: VnAddressFieldsProps) {
  const { colors } = useTheme();
  const [manualMode, setManualMode] = useState(false);

  const [provinces, setProvinces] = useState<VnProvince[]>([]);
  const [districts, setDistricts] = useState<VnDistrict[]>([]);
  const [wards, setWards] = useState<VnWard[]>([]);

  const [provinceCode, setProvinceCode] = useState<number | null>(null);
  const [districtCode, setDistrictCode] = useState<number | null>(null);

  const [pickerLevel, setPickerLevel] = useState<PickerLevel | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Sync provinceCode if parent passed a prefilled province string (e.g. when editing).
  useEffect(() => {
    if (!province.trim()) {
      setProvinceCode(null);
      setDistrictCode(null);
      setDistricts([]);
      setWards([]);
      return;
    }

    if (provinces.length > 0) {
      const target = normalizeVnText(province);
      const matched = provinces.find((p) => normalizeVnText(p.name) === target);
      setProvinceCode(matched ? matched.code : null);
    }
  }, [province, provinces]);

  // Sync districtCode when districts list or district string changes.
  useEffect(() => {
    if (!district.trim()) {
      setDistrictCode(null);
      setWards([]);
      return;
    }

    if (districts.length > 0) {
      const target = normalizeVnText(district);
      const matched = districts.find((d) => normalizeVnText(d.name) === target);
      setDistrictCode(matched ? matched.code : null);
    }
  }, [district, districts]);

  const resolveProvinceCode = useCallback(async (): Promise<number | null> => {
    if (provinceCode) return provinceCode;
    if (!province.trim()) return null;

    const provList = provinces.length ? provinces : await vnProvincesApi.getProvinces();
    if (!provinces.length) setProvinces(provList);

    const target = normalizeVnText(province);
    const code = provList.find((p) => normalizeVnText(p.name) === target)?.code ?? null;
    setProvinceCode(code);
    return code;
  }, [province, provinceCode, provinces]);

  const loadLevelData = useCallback(
    async (level: PickerLevel) => {
      setLoading(true);
      setLoadError(null);
      try {
        if (level === 'province') {
          const list = await vnProvincesApi.getProvinces();
          setProvinces(list);
        } else if (level === 'district') {
          const resolvedProvinceCode = await resolveProvinceCode();
          if (!resolvedProvinceCode) {
            setDistricts([]);
            setLoadError(
              'Vui lòng chọn Tỉnh / Thành phố từ danh sách trước khi chọn Quận / Huyện.',
            );
            return;
          }
          const list = await vnProvincesApi.getDistricts(resolvedProvinceCode);
          setDistricts(list);
        } else {
          let resolvedDistrictCode = districtCode;
          if (!resolvedDistrictCode && district.trim()) {
            const resolvedProvinceCode = await resolveProvinceCode();
            let distList = districts;
            if (!distList.length && resolvedProvinceCode) {
              distList = await vnProvincesApi.getDistricts(resolvedProvinceCode);
              setDistricts(distList);
            }
            const target = normalizeVnText(district);
            resolvedDistrictCode =
              distList.find((d) => normalizeVnText(d.name) === target)?.code ?? null;
            setDistrictCode(resolvedDistrictCode);
          }

          if (!resolvedDistrictCode) {
            setWards([]);
            setLoadError(
              'Vui lòng chọn Quận / Huyện từ danh sách trước khi chọn Phường / Xã.',
            );
            return;
          }
          const list = await vnProvincesApi.getWards(resolvedDistrictCode);
          setWards(list);
        }
      } catch (error) {
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Không thể tải danh sách địa chỉ. Bạn có thể chuyển sang nhập tay.',
        );
      } finally {
        setLoading(false);
      }
    },
    [district, districtCode, districts, resolveProvinceCode],
  );

  const openPicker = (level: PickerLevel) => {
    setSearchQuery('');
    setPickerLevel(level);
    void loadLevelData(level);
  };

  const handleSelectItem = (item: OptionItem) => {
    if (pickerLevel === 'province') {
      onChangeProvince(item.name);
      onChangeDistrict('');
      onChangeWard('');
      setProvinceCode(item.code);
      setDistrictCode(null);
      setDistricts([]);
      setWards([]);
    } else if (pickerLevel === 'district') {
      onChangeDistrict(item.name);
      onChangeWard('');
      setDistrictCode(item.code);
      setWards([]);
    } else if (pickerLevel === 'ward') {
      onChangeWard(item.name);
    }
    setPickerLevel(null);
  };

  const activeItems: OptionItem[] = useMemo(() => {
    if (pickerLevel === 'province') {
      return provinces.map((p) => ({ code: p.code, name: p.name }));
    }
    if (pickerLevel === 'district') {
      return districts.map((d) => ({ code: d.code, name: d.name }));
    }
    if (pickerLevel === 'ward') {
      return wards.map((w) => ({ code: w.code, name: w.name }));
    }
    return [];
  }, [districts, pickerLevel, provinces, wards]);

  const filteredItems = useMemo(() => {
    const query = normalizeVnText(searchQuery);
    if (!query) return activeItems;
    return activeItems.filter((item) => normalizeVnText(item.name).includes(query));
  }, [activeItems, searchQuery]);

  const pickerTitle =
    pickerLevel === 'province'
      ? 'Chọn Tỉnh / Thành phố'
      : pickerLevel === 'district'
        ? 'Chọn Quận / Huyện'
        : 'Chọn Phường / Xã';

  const currentSelectedName =
    pickerLevel === 'province' ? province : pickerLevel === 'district' ? district : ward;

  return (
    <View style={styles.wrapper}>
      <View style={styles.modeRow}>
        <Text style={[styles.modeHint, { color: colors.textSecondary }]}>
          {manualMode ? 'Chế độ nhập thủ công' : 'Danh mục hành chính Việt Nam'}
        </Text>
        <Pressable
          onPress={() => setManualMode((v) => !v)}
          hitSlop={8}
          accessibilityRole="button">
          <Text style={[styles.modeToggle, { color: colors.primary }]}>
            {manualMode ? 'Chọn từ danh sách' : 'Nhập tay'}
          </Text>
        </Pressable>
      </View>

      {manualMode ? (
        <>
          <AppInput
            label="Tỉnh / Thành phố *"
            value={province}
            onChangeText={onChangeProvince}
            placeholder="Nhập tỉnh hoặc thành phố"
            autoCapitalize="words"
          />
          <AppInput
            label="Quận / Huyện *"
            value={district}
            onChangeText={onChangeDistrict}
            placeholder="Nhập quận hoặc huyện"
            autoCapitalize="words"
          />
          <AppInput
            label="Phường / Xã *"
            value={ward}
            onChangeText={onChangeWard}
            placeholder="Nhập phường hoặc xã"
            autoCapitalize="words"
          />
        </>
      ) : (
        <>
          <SelectTrigger
            label="Tỉnh / Thành phố *"
            value={province}
            placeholder="Chọn Tỉnh / Thành phố"
            onPress={() => openPicker('province')}
          />
          <SelectTrigger
            label="Quận / Huyện *"
            value={district}
            placeholder={
              province.trim() ? 'Chọn Quận / Huyện' : 'Chọn Tỉnh / Thành phố trước'
            }
            disabled={!province.trim()}
            onPress={() => openPicker('district')}
          />
          <SelectTrigger
            label="Phường / Xã *"
            value={ward}
            placeholder={district.trim() ? 'Chọn Phường / Xã' : 'Chọn Quận / Huyện trước'}
            disabled={!district.trim()}
            onPress={() => openPicker('ward')}
          />
        </>
      )}

      <Modal
        visible={pickerLevel !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerLevel(null)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>{pickerTitle}</Text>
              <Pressable
                onPress={() => setPickerLevel(null)}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            <View style={styles.searchWrap}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                ]}>
                <Ionicons name="search-outline" size={18} color={colors.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Tìm kiếm nhanh (vd: Ha Noi, Ba Dinh...)"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.searchInput, { color: colors.text }]}
                  autoCorrect={false}
                />
                {searchQuery ? (
                  <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {loadError ? (
              <View style={styles.errorState}>
                <StatusBanner tone="error" message={loadError} />
                <View style={styles.errorActions}>
                  {pickerLevel ? (
                    <Pressable
                      onPress={() => void loadLevelData(pickerLevel)}
                      style={[
                        styles.errorBtn,
                        { backgroundColor: colors.primarySoft, borderColor: colors.primary },
                      ]}>
                      <Text style={[styles.errorBtnText, { color: colors.primary }]}>
                        Thử lại
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => {
                      setPickerLevel(null);
                      setManualMode(true);
                    }}
                    style={[
                      styles.errorBtn,
                      {
                        backgroundColor: colors.surfaceElevated,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Text style={[styles.errorBtnText, { color: colors.text }]}>
                      Chuyển sang nhập tay
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : loading ? (
              <View style={styles.loadingState}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                  Đang tải dữ liệu...
                </Text>
              </View>
            ) : (
              <FlatList
                data={filteredItems}
                keyExtractor={(item) => String(item.code)}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                  <View style={styles.emptyList}>
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                      Không tìm thấy kết quả phù hợp.
                    </Text>
                    <Pressable
                      onPress={() => {
                        setPickerLevel(null);
                        setManualMode(true);
                      }}>
                      <Text style={[styles.modeToggle, { color: colors.primary }]}>
                        Nhập tay địa chỉ này
                      </Text>
                    </Pressable>
                  </View>
                }
                renderItem={({ item }) => {
                  const isSelected =
                    normalizeVnText(item.name) === normalizeVnText(currentSelectedName);
                  return (
                    <Pressable
                      onPress={() => handleSelectItem(item)}
                      style={[
                        styles.optionRow,
                        {
                          borderBottomColor: colors.border,
                          backgroundColor: isSelected ? colors.primarySoft : 'transparent',
                        },
                      ]}>
                      <Text
                        style={[
                          styles.optionText,
                          {
                            color: isSelected ? colors.primary : colors.text,
                            fontWeight: isSelected ? '700' : '500',
                          },
                        ]}>
                        {item.name}
                      </Text>
                      {isSelected ? (
                        <Ionicons name="checkmark" size={18} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                }}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SelectTrigger({
  label,
  value,
  placeholder,
  disabled,
  onPress,
}: {
  label: string;
  value: string;
  placeholder: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const hasValue = Boolean(value.trim());

  return (
    <View style={styles.fieldGroup}>
      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        style={[
          styles.selectBox,
          {
            backgroundColor: disabled ? colors.surface : colors.surfaceElevated,
            borderColor: colors.border,
            opacity: disabled ? 0.6 : 1,
          },
        ]}>
        <Text
          numberOfLines={1}
          style={[
            styles.selectValue,
            { color: hasValue ? colors.text : colors.textMuted },
          ]}>
          {hasValue ? value : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
  modeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  modeHint: {
    fontSize: 12,
    fontWeight: '600',
  },
  modeToggle: {
    fontSize: 12,
    fontWeight: '700',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  selectBox: {
    minHeight: 48,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  selectValue: {
    flex: 1,
    fontSize: 15,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalCard: {
    width: '100%',
    maxWidth: 540,
    height: '78%',
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm + 2,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  loadingText: {
    fontSize: 14,
  },
  errorState: {
    padding: Spacing.md,
    gap: Spacing.md,
  },
  errorActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  errorBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  errorBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: Spacing.xl,
  },
  optionRow: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 13,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  optionText: {
    fontSize: 15,
    flex: 1,
  },
  emptyList: {
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: 14,
  },
});
