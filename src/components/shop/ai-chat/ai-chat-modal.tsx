import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useShop } from '@/contexts/shop-context';
import { useTheme } from '@/hooks/use-theme';
import { aiApi } from '@/services/api/ai.api';
import { extractApiErrorMessage } from '@/services/api/client';
import { AiChatHistoryItem, AiChatMessage } from '@/types/ai.types';
import { AiChatCheckoutCard } from './ai-chat-checkout-card';
import { AiChatMarkdown } from './ai-chat-markdown';
import { AiChatProductCards } from './ai-chat-product-cards';
import { aiChatModalStyles as styles } from './ai-chat-modal.styles';

interface AiChatModalProps {
  visible: boolean;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'Tư vấn tã cho bé 7kg',
  'Phí ship & freeship thế nào?',
  'Tóm tắt giỏ hàng & đặt hàng',
  'Kiểm tra đơn hàng của tôi',
];

const TOOL_LABELS: Record<string, string> = {
  search_catalog_semantic: 'Tìm sản phẩm',
  get_product_detail: 'Chi tiết sản phẩm',
  check_live_inventory: 'Tồn kho thực tế',
  get_shop_policies: 'Chính sách shop',
  quote_shipping: 'Tính phí vận chuyển',
  get_my_orders: 'Đơn hàng của bạn',
  get_my_order_detail: 'Chi tiết đơn hàng',
  add_product_to_cart: 'Đã cập nhật giỏ hàng',
  prepare_cart_checkout: 'Kiểm tra giỏ & phí ship',
  place_order_from_cart: 'Đã tạo đơn hàng',
};

export function AiChatModal({ visible, onClose }: AiChatModalProps) {
  const { colors } = useTheme();
  const { refreshCart } = useShop();
  const router = useRouter();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
    return () => clearTimeout(timer);
  }, [visible, messages.length, sending]);

  const sendMessage = useCallback(
    async (rawText?: string) => {
      const text = (rawText ?? inputText).trim();
      if (!text || sending) return;

      if (!rawText) {
        setInputText('');
      }

      const history: AiChatHistoryItem[] = messages
        .filter((item) => !item.isError)
        .slice(-10)
        .map((item) => ({
          role: item.role,
          content: item.content,
        }));

      const userMessage: AiChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setSending(true);

      try {
        const result = await aiApi.chat(text, history);
        if (result.cartUpdated) {
          void refreshCart();
        }

        const assistantMessage: AiChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
          createdAt: new Date().toISOString(),
          suggestedProducts: result.suggestedProducts ?? [],
          toolsUsed: result.toolsUsed ?? [],
          cartUpdated: result.cartUpdated,
          checkoutSummary: result.checkoutSummary,
          checkoutOrder: result.checkoutOrder,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } catch (error) {
        const errMessage = extractApiErrorMessage(error);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: errMessage,
            createdAt: new Date().toISOString(),
            isError: true,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [inputText, messages, refreshCart, sending],
  );

  const handlePressProduct = useCallback(
    (productId: number) => {
      onClose();
      router.push(`/(shop)/product/${productId}` as never);
    },
    [onClose, router],
  );

  const handleGoToCheckout = useCallback(
    (autoOpenModal: boolean) => {
      onClose();
      router.push(
        (autoOpenModal ? '/(shop)/cart?openCheckout=1' : '/(shop)/cart') as never,
      );
    },
    [onClose, router],
  );

  const handleGoToOrders = useCallback(() => {
    onClose();
    router.push('/(shop)/orders' as never);
  }, [onClose, router]);

  const handleClearChat = useCallback(() => {
    if (sending) return;
    setMessages([]);
  }, [sending]);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={Platform.OS === 'web'}
      onRequestClose={onClose}>
      <View
        style={[
          styles.backdrop,
          {
            backgroundColor:
              Platform.OS === 'web' ? 'rgba(15, 23, 42, 0.5)' : colors.background,
          },
        ]}>
        <SafeAreaView
          edges={['top', 'bottom']}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}>
          <View
            style={[
              styles.header,
              { backgroundColor: colors.surface, borderBottomColor: colors.border },
            ]}>
            <View style={styles.headerLeft}>
              <View style={[styles.botAvatar, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="sparkles" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                  Trợ lý mua sắm AI
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              {messages.length > 0 && (
                <Pressable
                  onPress={handleClearChat}
                  accessibilityLabel="Xóa đoạn chat"
                  style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}>
                  <Ionicons name="trash-outline" size={17} color={colors.textSecondary} />
                </Pressable>
              )}
              <Pressable
                onPress={onClose}
                accessibilityLabel="Đóng trợ lý AI"
                style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
              ref={scrollRef}
              style={styles.messagesScroll}
              contentContainerStyle={styles.messagesContent}
              keyboardShouldPersistTaps="handled">
              <View
                style={[
                  styles.welcomeBox,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}>
                <Text style={[styles.welcomeTitle, { color: colors.text }]}>
                  Xin chào! Mình có thể giúp gì cho bạn?
                </Text>
                <Text style={[styles.welcomeText, { color: colors.textSecondary }]}>
                  Mình kết nối trực tiếp kho sản phẩm, tồn kho thực tế, phí vận chuyển và đơn hàng
                  của bạn để tư vấn chính xác, không bịa thông tin.
                </Text>
                <View style={styles.chipsWrap}>
                  {QUICK_PROMPTS.map((prompt) => (
                    <Pressable
                      key={prompt}
                      disabled={sending}
                      onPress={() => void sendMessage(prompt)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: colors.primarySoft,
                          borderColor: colors.border,
                        },
                      ]}>
                      <Text style={[styles.chipText, { color: colors.primary }]}>{prompt}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const toolBadges = (msg.toolsUsed ?? [])
                  .map((tool) => TOOL_LABELS[tool] ?? tool)
                  .filter(Boolean);

                return (
                  <View key={msg.id} style={styles.messageBlock}>
                    <View style={isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant}>
                      <View
                        style={[
                          styles.bubble,
                          isUser
                            ? {
                                backgroundColor: colors.primary,
                                borderColor: colors.primary,
                              }
                            : {
                                backgroundColor: msg.isError
                                  ? colors.errorSoft
                                  : colors.surface,
                                borderColor: msg.isError ? colors.error : colors.border,
                              },
                        ]}>
                        {isUser || msg.isError ? (
                          <Text
                            selectable
                            style={[
                              styles.bubbleText,
                              {
                                color: isUser ? colors.primaryText : colors.error,
                              },
                            ]}>
                            {msg.content}
                          </Text>
                        ) : (
                          <AiChatMarkdown content={msg.content} colors={colors} />
                        )}

                        {!isUser && toolBadges.length > 0 && (
                          <View style={styles.toolsRow}>
                            {toolBadges.map((label) => (
                              <View
                                key={`${msg.id}-${label}`}
                                style={[
                                  styles.toolBadge,
                                  { backgroundColor: colors.surfaceElevated },
                                ]}>
                                <Ionicons
                                  name="checkmark-circle"
                                  size={11}
                                  color={colors.success}
                                />
                                <Text
                                  style={[styles.toolBadgeText, { color: colors.textSecondary }]}>
                                  {label}
                                </Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    </View>

                    {!isUser && (msg.suggestedProducts?.length ?? 0) > 0 && (
                      <AiChatProductCards
                        products={msg.suggestedProducts ?? []}
                        onPressProduct={handlePressProduct}
                      />
                    )}

                    {!isUser && (msg.checkoutSummary || msg.checkoutOrder) && (
                      <AiChatCheckoutCard
                        checkoutSummary={msg.checkoutSummary}
                        checkoutOrder={msg.checkoutOrder}
                        onGoToCheckout={handleGoToCheckout}
                        onGoToOrders={handleGoToOrders}
                      />
                    )}
                  </View>
                );
              })}

              {sending && (
                <View
                  style={[
                    styles.typingRow,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[styles.typingText, { color: colors.textSecondary }]}>
                    Đang thinking...
                  </Text>
                </View>
              )}
            </ScrollView>

            <View
              style={[
                styles.composerWrap,
                { backgroundColor: colors.surface, borderTopColor: colors.border },
              ]}>
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                placeholder="Hỏi về sản phẩm, tồn kho, phí ship, đơn hàng..."
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={1000}
                editable={!sending}
                onSubmitEditing={() => {
                  if (Platform.OS === 'web') {
                    void sendMessage();
                  }
                }}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              <Pressable
                disabled={sending || inputText.trim().length === 0}
                onPress={() => void sendMessage()}
                accessibilityLabel="Gửi tin nhắn"
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor:
                      sending || inputText.trim().length === 0
                        ? colors.surfaceElevated
                        : colors.primary,
                  },
                ]}>
                <Ionicons
                  name="send"
                  size={18}
                  color={
                    sending || inputText.trim().length === 0
                      ? colors.textMuted
                      : colors.primaryText
                  }
                />
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
