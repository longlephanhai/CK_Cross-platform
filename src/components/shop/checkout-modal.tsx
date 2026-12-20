import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { VnAddressFields } from '@/components/shop/vn-address-fields';
import { AppButton } from '@/components/ui/app-button';
import { AppInput } from '@/components/ui/app-input';
import { StatusBanner } from '@/components/ui/status-banner';
import { getDefaultApiBaseUrl } from '@/config/env';
import { Radii, Shadows, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addressApi } from '@/services/api/address.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { orderApi } from '@/services/api/order.api';
import { UserAddress } from '@/types/address.types';
import { CheckoutItemInput, Order, PaymentProvider, ShippingAddress, ShippingQuoteResponse } from '@/types/order.types';
import { createIdempotencyKey } from '@/utils/order-format';
import { formatMoney } from '@/utils/product-format';

const SAVED_ADDRESS_KEY = 'eshop_last_shipping_address_v1';

interface CheckoutModalProps {
  visible: boolean;
  onClose: () => void;
  totalCount: number;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
  currency: string;
  defaultEmail?: string;
  defaultName?: string;
  directItems?: CheckoutItemInput[];
  onCompleted: (order: Order) => Promise<void> | void;
  onViewOrders: () => void;
}

async function readSavedAddress(): Promise<Partial<ShippingAddress> | null> {
  try {
    const raw =
      Platform.OS === 'web'
        ? typeof localStorage !== 'undefined'
          ? localStorage.getItem(SAVED_ADDRESS_KEY)
          : null
        : await SecureStore.getItemAsync(SAVED_ADDRESS_KEY);
    return raw ? (JSON.parse(raw) as Partial<ShippingAddress>) : null;
  } catch {
    return null;
  }
}

async function writeSavedAddress(address: ShippingAddress): Promise<void> {
  try {
    const raw = JSON.stringify(address);
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(SAVED_ADDRESS_KEY, raw);
      return;
    }
    await SecureStore.setItemAsync(SAVED_ADDRESS_KEY, raw);
  } catch {
    // ignore storage errors
  }
}

function buildMobileAppReturnUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (Constants.linkingUri?.startsWith('exp://')) {
    return `${Constants.linkingUri.replace(/\/+$/, '')}${normalizedPath}`;
  }

  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;

  if (hostUri) {
    return `exp://${hostUri}/--${normalizedPath}`;
  }
  return Linking.createURL(normalizedPath);
}

export function buildStripeRedirectUrls(): { successUrl: string; cancelUrl: string } {
  const apiBaseUrl = getDefaultApiBaseUrl();
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return {
      successUrl: `${window.location.origin}/orders?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${window.location.origin}/cart`,
    };
  }
  return {
    successUrl: `${apiBaseUrl}/webhook/stripe/success?session_id={CHECKOUT_SESSION_ID}&appUrl=${encodeURIComponent(
      buildMobileAppReturnUrl('/orders'),
    )}`,
    cancelUrl: `${apiBaseUrl}/webhook/stripe/cancel?appUrl=${encodeURIComponent(
      buildMobileAppReturnUrl('/cart'),
    )}`,
  };
}

export async function openExternalCheckoutUrl(url: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const opened = window.open(url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.assign(url);
    }
    return;
  }
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    await Linking.openURL(url);
  }
}

export function CheckoutModal({
  visible,
  onClose,
  totalCount,
  subtotal,
  vatAmount,
  grandTotal,
  currency,
  defaultEmail = '',
  defaultName = '',
  directItems,
  onCompleted,
  onViewOrders,
}: CheckoutModalProps) {
  const { colors } = useTheme();

  const [recipientName, setRecipientName] = useState(defaultName);
  const [phone, setPhone] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [ward, setWard] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [clientEmail, setClientEmail] = useState(defaultEmail);
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentProvider>('STRIPE');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [shippingQuote, setShippingQuote] = useState<ShippingQuoteResponse | null>(null);

  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const submittingRef = useRef(false);

  const activeProvince = selectedAddressId
    ? savedAddresses.find((a) => a.id === selectedAddressId)?.province
    : province;

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    void orderApi
      .quoteShipping({
        province: activeProvince?.trim() || undefined,
        subtotal,
        currency,
      })
      .then((quote) => {
        if (!cancelled) setShippingQuote(quote);
      })
      .catch(() => {
        if (!cancelled) setShippingQuote(null);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, activeProvince, subtotal, currency]);

  useEffect(() => {
    if (!visible) return;
    idempotencyKeyRef.current = createIdempotencyKey();
    setErrorMsg(null);
    setCreatedOrder(null);
    setClientEmail((prev) => prev || defaultEmail);
    setRecipientName((prev) => prev || defaultName);

    let active = true;
    void addressApi
      .getList()
      .then((list) => {
        if (!active) return;
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) ?? list[0];
          setSelectedAddressId(def.id);
        } else {
          setSelectedAddressId(null);
        }
      })
      .catch(() => {
        if (active) {
          setSavedAddresses([]);
          setSelectedAddressId(null);
        }
      });

    void readSavedAddress().then((saved) => {
      if (!active || !saved) return;
      if (saved.recipientName) setRecipientName((prev) => prev || saved.recipientName || '');
      if (saved.phone) setPhone((prev) => prev || saved.phone || '');
      if (saved.province) setProvince((prev) => prev || saved.province || '');
      if (saved.district) setDistrict((prev) => prev || saved.district || '');
      if (saved.ward) setWard((prev) => prev || saved.ward || '');
      if (saved.streetAddress) setStreetAddress((prev) => prev || saved.streetAddress || '');
    });

    return () => {
      active = false;
    };
  }, [visible, defaultEmail, defaultName]);

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const usingSavedAddress = Boolean(selectedAddressId);
    let address: ShippingAddress | undefined;

    if (!usingSavedAddress) {
      address = {
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        province: province.trim(),
        district: district.trim(),
        ward: ward.trim(),
        streetAddress: streetAddress.trim(),
      };

      if (
        !address.recipientName ||
        !address.phone ||
        !address.province ||
        !address.district ||
        !address.ward ||
        !address.streetAddress
      ) {
        setErrorMsg('Vui lòng điền đầy đủ thông tin địa chỉ nhận hàng.');
        return;
      }
    }

    submittingRef.current = true;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const redirectUrls = buildStripeRedirectUrls();

      const order = await orderApi.checkout(
        {
          ...(usingSavedAddress && selectedAddressId
            ? { addressId: selectedAddressId }
            : { shippingAddress: address }),
          paymentMethod,
          ...redirectUrls,
          ...(directItems?.length ? { items: directItems } : {}),
          ...(clientEmail.trim() ? { clientEmail: clientEmail.trim() } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
        idempotencyKeyRef.current,
      );

      if (address) {
        await writeSavedAddress(address);
        if (saveNewAddress) {
          await addressApi.create({ ...address, isDefault: savedAddresses.length === 0 }).catch(() => undefined);
        }
      }
      setCreatedOrder(order);
      await onCompleted(order);

      if (order.paymentMethod === 'STRIPE' && order.checkoutUrl) {
        await openExternalCheckoutUrl(order.checkoutUrl);
        const synced = await orderApi.syncPayment(order.id).catch(() => null);
        if (synced && synced.status !== order.status) {
          setCreatedOrder(synced);
          await onCompleted(synced);
        }
      }
    } catch (error) {
      setErrorMsg(extractApiErrorMessage(error));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            Shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>
                {createdOrder ? 'Đặt hàng thành công' : 'Xác nhận đặt hàng'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                {createdOrder
                  ? `Mã đơn: ${createdOrder.orderNumber}`
                  : `${totalCount} sản phẩm · ${formatMoney(grandTotal, currency)}`}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              accessibilityRole="button"
              accessibilityLabel="Đóng">
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}>
            {errorMsg ? <StatusBanner tone="error" message={errorMsg} /> : null}

            {createdOrder ? (
              <View style={styles.successBox}>
                <View style={[styles.successIcon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="checkmark-circle" size={44} color={colors.primary} />
                </View>

                <Text style={[styles.successTitle, { color: colors.text }]}>
                  {createdOrder.paymentMethod === 'STRIPE'
                    ? 'Đơn hàng đang chờ thanh toán Stripe'
                    : 'Đơn hàng COD đã được xác nhận'}
                </Text>

                <Text style={[styles.successDesc, { color: colors.textSecondary }]}>
                  {createdOrder.paymentMethod === 'STRIPE'
                    ? 'Nếu trang thanh toán Stripe chưa tự mở, bấm nút bên dưới để hoàn tất thanh toán trong vòng 30 phút.'
                    : 'Cảm ơn bạn đã đặt hàng. Bạn có thể theo dõi trạng thái xử lý trong mục Đơn hàng của tôi.'}
                </Text>

                <View
                  style={[
                    styles.summaryCard,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                      Mã đơn hàng
                    </Text>
                    <Text style={[styles.summaryValue, { color: colors.text }]}>
                      {createdOrder.orderNumber}
                    </Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                      Tổng thanh toán
                    </Text>
                    <Text style={[styles.summaryValue, { color: colors.primary }]}>
                      {formatMoney(createdOrder.totalAmount, createdOrder.currency)}
                    </Text>
                  </View>
                </View>

                {createdOrder.paymentMethod === 'STRIPE' && createdOrder.checkoutUrl ? (
                  <AppButton
                    title="Mở trang thanh toán Stripe"
                    onPress={() => void openExternalCheckoutUrl(createdOrder.checkoutUrl || '')}
                  />
                ) : null}

                <AppButton
                  title="Xem đơn hàng của tôi"
                  variant={createdOrder.paymentMethod === 'STRIPE' ? 'outline' : 'primary'}
                  onPress={() => {
                    onClose();
                    onViewOrders();
                  }}
                />
              </View>
            ) : (
              <>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Phương thức thanh toán
                </Text>

                <View style={styles.methodGrid}>
                  <Pressable
                    onPress={() => setPaymentMethod('STRIPE')}
                    style={[
                      styles.methodCard,
                      {
                        backgroundColor:
                          paymentMethod === 'STRIPE' ? colors.primarySoft : colors.surfaceElevated,
                        borderColor: paymentMethod === 'STRIPE' ? colors.primary : colors.border,
                      },
                    ]}>
                    <Ionicons
                      name="card-outline"
                      size={20}
                      color={paymentMethod === 'STRIPE' ? colors.primary : colors.textSecondary}
                    />
                    <View style={styles.methodTextWrap}>
                      <Text style={[styles.methodTitle, { color: colors.text }]}>
                        Thanh toán online (Stripe)
                      </Text>
                      <Text style={[styles.methodSub, { color: colors.textSecondary }]}>
                        Thẻ quốc tế / Checkout Session
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => setPaymentMethod('COD')}
                    style={[
                      styles.methodCard,
                      {
                        backgroundColor:
                          paymentMethod === 'COD' ? colors.primarySoft : colors.surfaceElevated,
                        borderColor: paymentMethod === 'COD' ? colors.primary : colors.border,
                      },
                    ]}>
                    <Ionicons
                      name="cash-outline"
                      size={20}
                      color={paymentMethod === 'COD' ? colors.primary : colors.textSecondary}
                    />
                    <View style={styles.methodTextWrap}>
                      <Text style={[styles.methodTitle, { color: colors.text }]}>
                        Thanh toán khi nhận hàng (COD)
                      </Text>
                      <Text style={[styles.methodSub, { color: colors.textSecondary }]}>
                        Xác nhận đơn ngay, trả tiền mặt khi giao
                      </Text>
                    </View>
                  </Pressable>
                </View>

                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Địa chỉ giao hàng
                </Text>

                {savedAddresses.length > 0 ? (
                  <View style={styles.methodGrid}>
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <Pressable
                          key={addr.id}
                          onPress={() => setSelectedAddressId(addr.id)}
                          style={[
                            styles.methodCard,
                            {
                              backgroundColor: active
                                ? colors.primarySoft
                                : colors.surfaceElevated,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}>
                          <Ionicons
                            name={active ? 'radio-button-on' : 'radio-button-off'}
                            size={18}
                            color={active ? colors.primary : colors.textMuted}
                          />
                          <View style={styles.methodTextWrap}>
                            <Text style={[styles.methodTitle, { color: colors.text }]}>
                              {addr.recipientName} · {addr.phone}
                              {addr.isDefault ? ' (Mặc định)' : ''}
                            </Text>
                            <Text style={[styles.methodSub, { color: colors.textSecondary }]}>
                              {addr.streetAddress}, {addr.ward}, {addr.district}, {addr.province}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}

                    <Pressable
                      onPress={() => setSelectedAddressId(null)}
                      style={[
                        styles.methodCard,
                        {
                          backgroundColor:
                            selectedAddressId === null
                              ? colors.primarySoft
                              : colors.surfaceElevated,
                          borderColor:
                            selectedAddressId === null ? colors.primary : colors.border,
                        },
                      ]}>
                      <Ionicons
                        name={selectedAddressId === null ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={selectedAddressId === null ? colors.primary : colors.textMuted}
                      />
                      <Text style={[styles.methodTitle, { color: colors.text }]}>
                        Nhập địa chỉ giao hàng mới
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {selectedAddressId === null ? (
                  <>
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
                      onPress={() => setSaveNewAddress((v) => !v)}
                      style={styles.saveAddrRow}>
                      <Ionicons
                        name={saveNewAddress ? 'checkbox' : 'square-outline'}
                        size={18}
                        color={saveNewAddress ? colors.primary : colors.textMuted}
                      />
                      <Text style={[styles.methodSub, { color: colors.text }]}>
                        Lưu vào Sổ địa chỉ giao hàng
                      </Text>
                    </Pressable>
                  </>
                ) : null}

                <AppInput
                  label="Email nhận hóa đơn"
                  value={clientEmail}
                  onChangeText={setClientEmail}
                  placeholder="Nhập email nhận hóa đơn (tùy chọn)"
                  keyboardType="email-address"
                />
                <AppInput
                  label="Ghi chú đơn hàng"
                  value={note}
                  onChangeText={setNote}
                  placeholder="Nhập ghi chú cho người giao hàng (tùy chọn)"
                  autoCapitalize="sentences"
                />

                <View
                  style={[
                    styles.summaryCard,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                      Tạm tính ({totalCount} món)
                    </Text>
                    <Text style={[styles.summaryValue, { color: colors.text }]}>
                      {formatMoney(subtotal, currency)}
                    </Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                      Thuế VAT
                    </Text>
                    <Text style={[styles.summaryValue, { color: colors.text }]}>
                      {formatMoney(vatAmount, currency)}
                    </Text>
                  </View>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                      Phí vận chuyển{shippingQuote?.zoneLabel ? ` (${shippingQuote.zoneLabel})` : ''}
                    </Text>
                    <Text
                      style={[
                        styles.summaryValue,
                        { color: shippingQuote?.isFreeShipping ? colors.primary : colors.text },
                      ]}>
                      {shippingQuote
                        ? shippingQuote.isFreeShipping
                          ? 'Miễn phí'
                          : formatMoney(shippingQuote.shippingFee, currency)
                        : 'Đang tính...'}
                    </Text>
                  </View>
                  {shippingQuote && !shippingQuote.isFreeShipping && shippingQuote.remainingForFreeShipping > 0 ? (
                    <Text style={[styles.freeshipHint, { color: colors.primary }]}>
                      Mua thêm {formatMoney(shippingQuote.remainingForFreeShipping, currency)} để được miễn phí vận chuyển
                    </Text>
                  ) : null}
                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.summaryRow}>
                    <Text style={[styles.totalLabel, { color: colors.text }]}>Tổng cộng</Text>
                    <Text style={[styles.totalValue, { color: colors.primary }]}>
                      {formatMoney(grandTotal + (shippingQuote?.shippingFee ?? 0), currency)}
                    </Text>
                  </View>
                </View>

                <AppButton
                  title={
                    paymentMethod === 'STRIPE'
                      ? 'Đặt hàng & Thanh toán Stripe'
                      : 'Xác nhận đặt hàng (COD)'
                  }
                  loading={submitting}
                  onPress={() => void handleSubmit()}
                />
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.md,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '92%',
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 0,
  },
  bodyContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: Spacing.xs,
  },
  methodGrid: {
    gap: Spacing.sm,
  },
  methodCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  methodTextWrap: {
    flex: 1,
    gap: 2,
  },
  methodTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  methodSub: {
    fontSize: 12,
  },
  saveAddrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: 2,
  },
  summaryCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  summaryLabel: {
    fontSize: 13,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  freeshipHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    marginVertical: Spacing.xs,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  successBox: {
    alignItems: 'stretch',
    gap: Spacing.md,
  },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  successDesc: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
});
