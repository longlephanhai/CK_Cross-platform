import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AiChatMarkdown } from '@/components/shop/ai-chat/ai-chat-markdown';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useTheme } from '@/hooks/use-theme';
import type { AdminAgentUiAction } from '@/types/ai-ops.types';
import { adminAgentPanelStyles as styles } from './admin-agent-panel.styles';

const QUICK_PROMPTS = [
  'Tình hình đơn hàng & AI Ops hôm nay?',
  'Lọc các đơn đang bị AI gắn cờ',
  'Lọc đơn hàng chờ xác nhận',
  'Liệt kê các SKU sắp hết hàng',
];

const ROUTE_LABELS: Record<string, string> = {
  '/admin': 'Tổng quan',
  '/admin/categories': 'Danh mục',
  '/admin/products': 'Sản phẩm',
  '/admin/inventory': 'Tồn kho',
  '/admin/orders': 'Đơn hàng',
  '/admin/invoices': 'Hóa đơn',
  '/admin/ai-ops': 'AI Ops',
  '/admin/users': 'Người dùng',
};

const TOOL_LABELS: Record<string, string> = {
  get_admin_ops_overview: 'Tổng quan AI Ops',
  get_daily_ops_insights: 'Báo cáo ngày',
  list_ai_ops_logs: 'Log AI Ops',
  list_orders: 'Tra cứu đơn hàng',
  get_order_detail: 'Chi tiết đơn',
  list_inventory_items: 'Kiểm tra tồn kho',
  get_sku_stock_and_movements: 'Lịch sử kho SKU',
  list_invoices: 'Tra cứu hóa đơn',
  list_products: 'Tra cứu sản phẩm',
  dashboard_navigate: 'Điều hướng UI',
  filter_orders_view: 'Lọc bảng đơn hàng',
  open_order_detail_modal: 'Mở chi tiết đơn',
  filter_ai_ops_logs_view: 'Lọc log AI Ops',
  approve_flagged_order: 'Duyệt đơn gắn cờ',
  update_order_status: 'Đổi trạng thái đơn',
  update_ai_ops_settings: 'Cấu hình Auto-Pilot',
  reindex_rag: 'Đồng bộ RAG',
  filter_inventory_view: 'Lọc bảng tồn kho',
  open_inventory_movements_modal: 'Mở lịch sử kho SKU',
  open_inventory_action_modal: 'Mở phiếu nhập/điều chỉnh',
  inbound_stock: 'Nhập kho',
  adjust_stock: 'Điều chỉnh kho',
  filter_invoices_view: 'Lọc bảng hóa đơn',
  prefill_b2b_invoice_modal: 'Điền sẵn hóa đơn B2B',
  send_invoice: 'Gửi hóa đơn',
  list_categories: 'Tra cứu danh mục',
  filter_products_view: 'Lọc bảng sản phẩm',
  open_product_modal: 'Mở form sản phẩm',
  toggle_product_status: 'Đổi trạng thái SP',
  filter_categories_view: 'Lọc bảng danh mục',
  open_category_modal: 'Mở form danh mục',
};

function formatUiActionLabel(action: AdminAgentUiAction): string {
  if (action.type === 'NAVIGATE' && action.route) {
    return `Đã mở: ${ROUTE_LABELS[action.route] ?? action.route}`;
  }
  if (action.type === 'SET_FILTERS') {
    return 'Đã cập nhật bộ lọc';
  }
  if (action.type === 'OPEN_MODAL') {
    return 'Đã mở chi tiết';
  }
  if (action.type === 'REFRESH_VIEW') {
    return 'Đã làm mới bảng';
  }
  return action.type;
}

export function AdminAgentPanel() {
  const { colors } = useTheme();
  const {
    closeAgent,
    messages,
    sending,
    confirmingActionId,
    uiContext,
    sendMessage,
    confirmPendingAction,
    dismissPendingAction,
    clearMessages,
  } = useAdminAgent();
  const [inputText, setInputText] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
    return () => clearTimeout(timer);
  }, [messages.length, sending]);

  const handleSubmit = (preset?: string) => {
    const text = (preset ?? inputText).trim();
    if (!text || sending) return;
    if (!preset) {
      setInputText('');
    }
    void sendMessage(text);
  };

  const currentRouteLabel =
    (uiContext.currentRoute && ROUTE_LABELS[uiContext.currentRoute]) ||
    uiContext.currentRoute ||
    'Admin';

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.surface }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <View style={[styles.agentAvatar, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="sparkles" size={17} color={colors.primary} />
          </View>
          <View style={styles.headerTitleWrap}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              Admin Agent
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
              Giám sát & điều khiển Dashboard
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          {messages.length > 0 ? (
            <Pressable
              onPress={clearMessages}
              accessibilityLabel="Xóa lịch sử trò chuyện"
              style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}>
              <Ionicons name="trash-outline" size={16} color={colors.textSecondary} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={closeAgent}
            accessibilityLabel="Đóng Admin Agent"
            style={[styles.iconBtn, { backgroundColor: colors.surfaceElevated }]}>
            <Ionicons name="close" size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <View
        style={[
          styles.contextBar,
          { backgroundColor: colors.surfaceElevated, borderBottomColor: colors.border },
        ]}>
        <Ionicons name="eye-outline" size={13} color={colors.primary} />
        <Text style={[styles.contextText, { color: colors.textSecondary }]} numberOfLines={1}>
          Ngữ cảnh: {currentRouteLabel}
          {uiContext.selectedEntity?.label ? ` · ${uiContext.selectedEntity.label}` : ''}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.messagesScroll}
        contentContainerStyle={styles.messagesContent}
        keyboardShouldPersistTaps="handled">
        {messages.length === 0 ? (
          <View
            style={[
              styles.welcomeBox,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}>
            <Text style={[styles.welcomeTitle, { color: colors.text }]}>
              Xin chào! Tôi có thể giúp gì cho vận hành hôm nay?
            </Text>
            <Text style={[styles.welcomeText, { color: colors.textSecondary }]}>
              Hỏi số liệu đơn hàng, tồn kho sắp hết, hóa đơn, AI Ops hoặc ra lệnh chuyển màn hình
              quản trị ngay bên trái.
            </Text>
            <View style={styles.chipsWrap}>
              {QUICK_PROMPTS.map((prompt) => (
                <Pressable
                  key={prompt}
                  onPress={() => handleSubmit(prompt)}
                  style={[
                    styles.chip,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}>
                  <Text style={[styles.chipText, { color: colors.primary }]}>{prompt}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <View key={msg.id} style={styles.messageBlock}>
              <View style={isUser ? styles.bubbleRowUser : styles.bubbleRowAssistant}>
                <View
                  style={[
                    styles.bubble,
                    isUser
                      ? { backgroundColor: colors.primary, borderColor: colors.primary }
                      : msg.isError
                        ? { backgroundColor: colors.errorSoft, borderColor: colors.error }
                        : { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  {isUser || msg.isError ? (
                    <Text
                      style={[
                        styles.bubbleText,
                        { color: isUser ? colors.primaryText : colors.error },
                      ]}>
                      {msg.content}
                    </Text>
                  ) : (
                    <AiChatMarkdown content={msg.content} colors={colors} />
                  )}

                  {!isUser && msg.pendingAction ? (
                    <View
                      style={[
                        styles.actionCard,
                        { backgroundColor: colors.surface, borderColor: colors.warning },
                      ]}>
                      <View style={styles.actionCardHeader}>
                        <Ionicons name="shield-checkmark-outline" size={15} color={colors.warning} />
                        <Text style={[styles.actionCardTitle, { color: colors.text }]}>
                          {msg.pendingAction.title}
                        </Text>
                      </View>
                      <Text style={[styles.actionCardSummary, { color: colors.textSecondary }]}>
                        {msg.pendingAction.summary}
                      </Text>
                      {msg.actionState === 'confirmed' ? (
                        <View style={[styles.badge, { backgroundColor: colors.successSoft, alignSelf: 'flex-start' }]}>
                          <Ionicons name="checkmark-circle" size={12} color={colors.success} />
                          <Text style={[styles.badgeText, { color: colors.success }]}>
                            Đã xác nhận thực thi
                          </Text>
                        </View>
                      ) : msg.actionState === 'cancelled' ? (
                        <View style={[styles.badge, { backgroundColor: colors.surfaceElevated, alignSelf: 'flex-start' }]}>
                          <Ionicons name="close-circle-outline" size={12} color={colors.textMuted} />
                          <Text style={[styles.badgeText, { color: colors.textMuted }]}>
                            Đã hủy thao tác
                          </Text>
                        </View>
                      ) : (
                        <>
                          <Text style={[styles.actionCardPrompt, { color: colors.warning }]}>
                            {msg.pendingAction.confirmPrompt}
                          </Text>
                          <View style={styles.actionCardBtns}>
                            <Pressable
                              disabled={Boolean(confirmingActionId) || sending}
                              onPress={() => void confirmPendingAction(msg.id, msg.pendingAction!)}
                              style={[
                                styles.actionBtn,
                                {
                                  backgroundColor: colors.primary,
                                  borderColor: colors.primary,
                                  opacity: confirmingActionId ? 0.7 : 1,
                                },
                              ]}>
                              {confirmingActionId === msg.pendingAction.actionId ? (
                                <ActivityIndicator size="small" color={colors.primaryText} />
                              ) : (
                                <Ionicons name="checkmark" size={14} color={colors.primaryText} />
                              )}
                              <Text style={[styles.actionBtnText, { color: colors.primaryText }]}>
                                Xác nhận thực thi
                              </Text>
                            </Pressable>
                            <Pressable
                              disabled={Boolean(confirmingActionId)}
                              onPress={() => dismissPendingAction(msg.id)}
                              style={[
                                styles.actionBtn,
                                {
                                  backgroundColor: colors.surfaceElevated,
                                  borderColor: colors.border,
                                },
                              ]}>
                              <Text style={[styles.actionBtnText, { color: colors.textSecondary }]}>
                                Hủy
                              </Text>
                            </Pressable>
                          </View>
                        </>
                      )}
                    </View>
                  ) : null}

                  {!isUser &&
                  ((msg.toolsUsed && msg.toolsUsed.length > 0) ||
                    (msg.uiActions && msg.uiActions.length > 0)) ? (
                    <View style={styles.badgesRow}>
                      {(msg.toolsUsed ?? []).map((tool) => (
                        <View
                          key={`tool-${tool}`}
                          style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
                          <Ionicons name="checkmark-circle-outline" size={11} color={colors.primary} />
                          <Text style={[styles.badgeText, { color: colors.primary }]}>
                            {TOOL_LABELS[tool] ?? tool}
                          </Text>
                        </View>
                      ))}
                      {(msg.uiActions ?? []).map((action, idx) => (
                        <View
                          key={`action-${idx}-${action.type}`}
                          style={[styles.badge, { backgroundColor: colors.successSoft }]}>
                          <Ionicons name="navigate-outline" size={11} color={colors.success} />
                          <Text style={[styles.badgeText, { color: colors.success }]}>
                            {formatUiActionLabel(action)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          );
        })}

        {sending ? (
          <View
            style={[
              styles.typingRow,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[styles.typingText, { color: colors.textSecondary }]}>
              Agent đang kiểm tra dữ liệu...
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View
        style={[
          styles.composerWrap,
          { backgroundColor: colors.surface, borderTopColor: colors.border },
        ]}>
        <TextInput
          value={inputText}
          onChangeText={setInputText}
          placeholder="Hỏi số liệu hoặc lệnh mở trang..."
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={2000}
          editable={!sending}
          onKeyPress={(e) => {
            if (Platform.OS === 'web') {
              const nativeEvent = e.nativeEvent as { key?: string; shiftKey?: boolean };
              if (nativeEvent.key === 'Enter' && !nativeEvent.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }
          }}
          style={[
            styles.input,
            {
              color: colors.text,
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
          ]}
        />
        <Pressable
          onPress={() => handleSubmit()}
          disabled={sending || !inputText.trim()}
          accessibilityLabel="Gửi lệnh cho Admin Agent"
          style={[
            styles.sendBtn,
            {
              backgroundColor: sending || !inputText.trim() ? colors.border : colors.primary,
            },
          ]}>
          <Ionicons name="send" size={16} color={colors.primaryText} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
