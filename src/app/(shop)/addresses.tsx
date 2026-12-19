import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { VnAddressFields } from '@/components/shop/vn-address-fields';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useToast } from '@/contexts/toast-context';
import { useTheme } from '@/hooks/use-theme';
import { addressApi } from '@/services/api/address.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { UserAddress } from '@/types/address.types';

export default function ShopAddressesScreen() {
  const { colors } = useTheme();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);
  const [recipientName, setRecipientName] = useState('');
  const [phone, setPhone] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [ward, setWard] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadAddresses = useCallback(async () => {
    if (!isAuthenticated) {
      setAddresses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await addressApi.getList();
      setAddresses(list);
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void loadAddresses();
  }, [loadAddresses]);

  const openCreateModal = () => {
    setEditingAddress(null);
    setRecipientName('');
    setPhone('');
    setProvince('');
    setDistrict('');
    setWard('');
    setStreetAddress('');
    setIsDefault(addresses.length === 0);
    setFormError(null);
    setModalVisible(true);
  };

  const openEditModal = (addr: UserAddress) => {
    setEditingAddress(addr);
    setRecipientName(addr.recipientName);
    setPhone(addr.phone);
    setProvince(addr.province);
    setDistrict(addr.district);
    setWard(addr.ward);
    setStreetAddress(addr.streetAddress);
    setIsDefault(addr.isDefault);
    setFormError(null);
    setModalVisible(true);
  };

  const handleSave = async () => {
    const payload = {
      recipientName: recipientName.trim(),
      phone: phone.trim(),
      province: province.trim(),
      district: district.trim(),
      ward: ward.trim(),
      streetAddress: streetAddress.trim(),
      isDefault,
    };

    if (
      !payload.recipientName ||
      !payload.phone ||
      !payload.province ||
      !payload.district ||
      !payload.ward ||
      !payload.streetAddress
    ) {
      setFormError('Vui lòng điền đầy đủ thông tin địa chỉ.');
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingAddress) {
        await addressApi.update(editingAddress.id, payload);
        showToast('Đã cập nhật địa chỉ giao hàng.', 'success');
      } else {
        await addressApi.create(payload);
        showToast('Đã thêm địa chỉ giao hàng mới.', 'success');
      }
      setModalVisible(false);
      await loadAddresses();
    } catch (error) {
      setFormError(extractApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (addr: UserAddress) => {
    try {
      await addressApi.setDefault(addr.id);
      showToast('Đã đặt làm địa chỉ mặc định.', 'success');
      await loadAddresses();
    } catch (error) {
      showToast(extractApiErrorMessage(error), 'error');
    }
  };

  const handleDelete = async (addr: UserAddress) => {
    try {
      await addressApi.remove(addr.id);
      showToast('Đã xóa địa chỉ.', 'success');
      await loadAddresses();
    } catch (error) {
      showToast(extractApiErrorMessage(error), 'error');
    }
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.background },
        Platform.OS === 'web' && ({ overflowX: 'hidden' } as unknown as object),
      ]}
      edges={['top']}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <View style={styles.headerLeft}>
          <TactilePressable
            onPress={() => router.back()}
            minTapTarget
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel="Quay lại">
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TactilePressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Sổ địa chỉ giao hàng</Text>
        </View>

        {isAuthenticated ? (
          <TactilePressable
            onPress={openCreateModal}
            minTapTarget
            style={[styles.addBtn, { backgroundColor: colors.primarySoft }]}
            accessibilityRole="button"
            accessibilityLabel="Thêm địa chỉ mới">
            <Ionicons name="add" size={20} color={colors.primary} />
            <Text style={[styles.addBtnText, { color: colors.primary }]}>Thêm</Text>
          </TactilePressable>
        ) : null}
      </View>

      {!isAuthenticated ? (
        <View style={styles.centerBox}>
          <Ionicons name="location-outline" size={40} color={colors.primary} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Đăng nhập để quản lý địa chỉ
          </Text>
          <View style={styles.loginBtnWrap}>
            <AppButton title="Đăng nhập" onPress={() => router.push('/(auth)/login')} />
          </View>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Spacing['2xl'] + insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}>
          {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : addresses.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                Shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <Ionicons name="location-outline" size={38} color={colors.primary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                Chưa có địa chỉ nào
              </Text>
              <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                Lưu địa chỉ giao hàng giúp bạn chọn nhanh khi đặt đơn mà không cần nhập lại.
              </Text>
              <AppButton title="Thêm địa chỉ đầu tiên" onPress={openCreateModal} />
            </View>
          ) : (
            addresses.map((addr) => (
              <View
                key={addr.id}
                style={[
                  styles.addrCard,
                  Shadows.sm,
                  {
                    backgroundColor: colors.surface,
                    borderColor: addr.isDefault ? colors.primary : colors.border,
                  },
                ]}>
                <View style={styles.addrTopRow}>
                  <View style={styles.addrNameWrap}>
                    <Text style={[styles.addrName, { color: colors.text }]}>
                      {addr.recipientName} · {addr.phone}
                    </Text>
                  </View>
                  {addr.isDefault ? (
                    <View style={[styles.defaultPill, { backgroundColor: colors.primarySoft }]}>
                      <Text style={[styles.defaultPillText, { color: colors.primary }]}>
                        Mặc định
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text style={[styles.addrLine, { color: colors.textSecondary }]}>
                  {addr.streetAddress}, {addr.ward}, {addr.district}, {addr.province}
                </Text>

                <View style={[styles.addrActions, { borderTopColor: colors.border }]}>
                  {!addr.isDefault ? (
                    <Pressable onPress={() => void handleSetDefault(addr)} style={styles.actionLink}>
                      <Text style={[styles.actionLinkText, { color: colors.primary }]}>
                        Đặt mặc định
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => openEditModal(addr)} style={styles.actionLink}>
                    <Text style={[styles.actionLinkText, { color: colors.textSecondary }]}>
                      Chỉnh sửa
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => void handleDelete(addr)} style={styles.actionLink}>
                    <Text style={[styles.actionLinkText, { color: colors.error }]}>Xóa</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {editingAddress ? 'Cập nhật địa chỉ' : 'Thêm địa chỉ mới'}
              </Text>
              <Pressable
                onPress={() => setModalVisible(false)}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            <ScrollView
              style={styles.modalBody}
              contentContainerStyle={styles.modalBodyContent}
              showsVerticalScrollIndicator={false}>
              {formError ? <StatusBanner tone="error" message={formError} /> : null}

              <AppInput
                label="Người nhận *"
                value={recipientName}
                onChangeText={setRecipientName}
                placeholder="Nhập họ tên người nhận"
                autoCapitalize="words"
              />
              <AppInput
                label="Số điện thoại *"
                value={phone}
                onChangeText={setPhone}
                placeholder="Nhập số điện thoại liên hệ"
                keyboardType="phone-pad"
              />
              <VnAddressFields
                province={province}
                district={district}
                ward={ward}
                onChangeProvince={setProvince}
                onChangeDistrict={setDistrict}
                onChangeWard={setWard}
              />
              <AppInput
                label="Địa chỉ chi tiết *"
                value={streetAddress}
                onChangeText={setStreetAddress}
                placeholder="Nhập số nhà, tên đường"
                autoCapitalize="sentences"
              />

              <Pressable
                onPress={() => setIsDefault((v) => !v)}
                style={styles.defaultToggleRow}>
                <Ionicons
                  name={isDefault ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={isDefault ? colors.primary : colors.textMuted}
                />
                <Text style={[styles.defaultToggleText, { color: colors.text }]}>
                  Đặt làm địa chỉ giao hàng mặc định
                </Text>
              </Pressable>

              <AppButton
                title={editingAddress ? 'Lưu thay đổi' : 'Lưu địa chỉ'}
                loading={saving}
                onPress={() => void handleSave()}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, width: '100%' },
  header: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...Typography.h2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radii.full,
  },
  addBtnText: { fontSize: 13, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.md,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  loadingBox: { paddingVertical: Spacing['2xl'] },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  loginBtnWrap: { width: 180 },
  emptyCard: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptyDesc: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  addrCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  addrTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  addrNameWrap: { flex: 1 },
  addrName: { fontSize: 15, fontWeight: '700' },
  defaultPill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  defaultPillText: { fontSize: 11, fontWeight: '700' },
  addrLine: { fontSize: 13, lineHeight: 19 },
  addrActions: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.md,
  },
  actionLink: { paddingVertical: 4, paddingHorizontal: 4 },
  actionLinkText: { fontSize: 13, fontWeight: '600' },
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
  defaultToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  defaultToggleText: { fontSize: 14, fontWeight: '500' },
});
