import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { openExternalCheckoutUrl } from '@/components/shop/checkout-modal';
import { useTheme } from '@/hooks/use-theme';
import { AiCheckoutOrderResult, AiCheckoutSummary } from '@/types/ai.types';
import { formatMoney } from '@/utils/product-format';
import { aiChatCheckoutCardStyles as styles } from './ai-chat-checkout-card.styles';

interface AiChatCheckoutCardProps {
  checkoutSummary?: AiCheckoutSummary;
  checkoutOrder?: AiCheckoutOrderResult;
  onGoToCheckout: (autoOpenModal: boolean) => void;
  onGoToOrders: () => void;
}

export function AiChatCheckoutCard({
  checkoutSummary,
  checkoutOrder,
  onGoToCheckout,
  onGoToOrders,
}: AiChatCheckoutCardProps) {
  const { colors } = useTheme();

  if (checkoutOrder) {
    const isStripe = checkoutOrder.paymentMethod === 'STRIPE' && Boolean(checkoutOrder.checkoutUrl);

    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.success,
          },
        ]}>
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <Ionicons name="receipt-outline" size={16} color={colors.success} />
            <Text style={[styles.title, { color: colors.text }]}>
              Đơn hàng {checkoutOrder.orderNumber}
            </Text>
          </View>
          <View style={[styles.badge, { backgroundColor: colors.successSoft }]}>
            <Text style={[styles.badgeText, { color: colors.success }]}>
              {checkoutOrder.paymentMethod}
            </Text>
          </View>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Phí vận chuyển</Text>
          <Text style={[styles.value, { color: colors.text }]}>
            {checkoutOrder.shippingFee === 0
              ? 'Miễn phí'
              : formatMoney(checkoutOrder.shippingFee, checkoutOrder.currency)}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Tổng thanh toán</Text>
          <Text style={[styles.totalValue, { color: colors.primary }]}>
            {formatMoney(checkoutOrder.totalAmount, checkoutOrder.currency)}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          {isStripe && checkoutOrder.checkoutUrl ? (
            <Pressable
              onPress={() => void openExternalCheckoutUrl(checkoutOrder.checkoutUrl!)}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
              ]}>
              <Ionicons name="card-outline" size={16} color={colors.primaryText} />
              <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                Thanh toán qua Stripe
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={onGoToOrders}
            style={({ pressed }) => [
              isStripe ? styles.secondaryBtn : styles.primaryBtn,
              {
                backgroundColor: isStripe ? colors.surfaceElevated : colors.primary,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <Ionicons
              name="bag-check-outline"
              size={16}
              color={isStripe ? colors.text : colors.primaryText}
            />
            <Text
              style={[
                isStripe ? styles.secondaryBtnText : styles.primaryBtnText,
                { color: isStripe ? colors.text : colors.primaryText },
              ]}>
              Xem đơn hàng
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!checkoutSummary || checkoutSummary.itemCount <= 0) {
    return null;
  }

  const canAutoOpenModal = checkoutSummary.isAuthenticated && !checkoutSummary.hasIssues;
  const addr = checkoutSummary.defaultAddress;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="cart-outline" size={16} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>
            Tóm tắt giỏ hàng ({checkoutSummary.itemCount} sản phẩm)
          </Text>
        </View>
        {checkoutSummary.hasIssues && (
          <View style={[styles.badge, { backgroundColor: colors.errorSoft }]}>
            <Text style={[styles.badgeText, { color: colors.error }]}>Cần kiểm tra kho</Text>
          </View>
        )}
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>Tạm tính</Text>
        <Text style={[styles.value, { color: colors.text }]}>
          {formatMoney(checkoutSummary.subtotal, checkoutSummary.currency)}
        </Text>
      </View>

      {checkoutSummary.vatAmount > 0 && (
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Thuế VAT</Text>
          <Text style={[styles.value, { color: colors.text }]}>
            {formatMoney(checkoutSummary.vatAmount, checkoutSummary.currency)}
          </Text>
        </View>
      )}

      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textSecondary }]}>
          Phí vận chuyển{addr?.province ? ` (${addr.province})` : ''}
        </Text>
        <Text style={[styles.value, { color: colors.text }]}>
          {checkoutSummary.shippingFee === 0
            ? 'Miễn phí'
            : formatMoney(checkoutSummary.shippingFee, checkoutSummary.currency)}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.text, fontWeight: '700' }]}>Tổng dự kiến</Text>
        <Text style={[styles.totalValue, { color: colors.primary }]}>
          {formatMoney(checkoutSummary.grandTotal, checkoutSummary.currency)}
        </Text>
      </View>

      {addr && (
        <View style={[styles.addressBox, { backgroundColor: colors.surfaceElevated }]}>
          <Text style={[styles.addressTitle, { color: colors.textSecondary }]}>
            Địa chỉ mặc định
          </Text>
          <Text style={[styles.addressText, { color: colors.text }]}>
            {addr.recipientName} · {addr.phone}
          </Text>
          <Text style={[styles.addressText, { color: colors.textSecondary }]}>
            {addr.streetAddress}, {addr.ward}, {addr.district}, {addr.province}
          </Text>
        </View>
      )}

      <View style={styles.actionsRow}>
        <Pressable
          onPress={() => onGoToCheckout(canAutoOpenModal)}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Ionicons name="arrow-forward-circle-outline" size={16} color={colors.primaryText} />
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
            Đi tới đặt hàng
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
