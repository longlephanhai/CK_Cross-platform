import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { ShopMenuDrawer } from '@/components/shop/shop-menu-drawer';
import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useShop } from '@/contexts/shop-context';
import { useTheme } from '@/hooks/use-theme';
import { Category } from '@/types/category.types';

interface ShopMobileHeaderProps {
  searchValue: string;
  onSearchChange: (text: string) => void;
  onSubmitSearch?: () => void;
  searchPlaceholder?: string;
  categories?: Category[];
  onSelectCategory?: (categoryId: number | null) => void;
  elevated?: boolean;
  showSearchBar?: boolean;
}

export function ShopMobileHeader({
  searchValue,
  onSearchChange,
  onSubmitSearch,
  searchPlaceholder = 'Tìm sản phẩm, thương hiệu, SKU...',
  categories = [],
  onSelectCategory,
  elevated = false,
  showSearchBar = true,
}: ShopMobileHeaderProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const { cartCount, notifications, unreadNotificationsCount, markAllNotificationsRead } =
    useShop();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const openNotifications = () => {
    setNotifOpen(true);
    markAllNotificationsRead();
  };

  return (
    <View
      style={[
        styles.wrapper,
        elevated && Shadows.md,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
        },
      ]}>
      {/* Minimalist Top Bar: Menu Drawer + Logo + Notification & Cart */}
      <View style={styles.topRow}>
        <View style={styles.leftGroup}>
          <TactilePressable
            onPress={() => setDrawerOpen(true)}
            minTapTarget
            pressScale={0.92}
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Mở menu điều hướng">
            <Ionicons name="menu-outline" size={22} color={colors.text} />
          </TactilePressable>

          <TactilePressable
            onPress={() => router.push('/(shop)')}
            pressScale={0.97}
            style={styles.logoWrap}
            accessibilityRole="button"
            accessibilityLabel="E-Shop Trang chủ">
            <View style={[styles.logoBadge, { backgroundColor: colors.primary }]}>
              <Ionicons name="bag-handle-outline" size={17} color={colors.primaryText} />
            </View>
            <Text style={[styles.logoText, { color: colors.text }]} numberOfLines={1}>
              E-Shop
            </Text>
          </TactilePressable>
        </View>

        <View style={styles.rightGroup}>
          <TactilePressable
            onPress={openNotifications}
            minTapTarget
            pressScale={0.92}
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Thông báo">
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
            {unreadNotificationsCount > 0 ? (
              <View style={[styles.dotBadge, { backgroundColor: colors.error }]} />
            ) : null}
          </TactilePressable>

          <TactilePressable
            onPress={() => router.push('/(shop)/cart')}
            minTapTarget
            pressScale={0.92}
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Giỏ hàng, ${cartCount} sản phẩm`}>
            <Ionicons name="cart-outline" size={20} color={colors.primary} />
            {cartCount > 0 ? (
              <View style={[styles.countBadge, { backgroundColor: colors.error }]}>
                <Text style={styles.countBadgeText}>
                  {cartCount > 99 ? '99+' : cartCount}
                </Text>
              </View>
            ) : null}
          </TactilePressable>
        </View>
      </View>

      {/* Easy-to-reach Sticky Search Bar directly under Top Bar */}
      {showSearchBar ? (
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} />
            <TextInput
              value={searchValue}
              onChangeText={onSearchChange}
              onSubmitEditing={onSubmitSearch}
              returnKeyType="search"
              placeholder={searchPlaceholder}
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {searchValue ? (
              <TactilePressable
                onPress={() => onSearchChange('')}
                minTapTarget
                pressScale={0.9}
                accessibilityRole="button"
                accessibilityLabel="Xóa từ khóa tìm kiếm">
                <Ionicons name="close-circle" size={19} color={colors.textMuted} />
              </TactilePressable>
            ) : (
              <TactilePressable
                onPress={() => router.push('/(shop)/search')}
                minTapTarget
                pressScale={0.9}
                accessibilityRole="button"
                accessibilityLabel="Mở trang tìm kiếm">
                <Ionicons name="options-outline" size={19} color={colors.primary} />
              </TactilePressable>
            )}
          </View>
        </View>
      ) : null}

      {/* Slide-in Menu Drawer */}
      <ShopMenuDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        categories={categories}
        onSelectCategory={onSelectCategory}
      />

      {/* Lightweight Notifications Sheet */}
      <Modal
        visible={notifOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setNotifOpen(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.notifSheet,
              Shadows.md,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.notifHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.notifTitle, { color: colors.text }]}>Thông báo</Text>
              <TactilePressable
                onPress={() => setNotifOpen(false)}
                minTapTarget
                accessibilityLabel="Đóng thông báo">
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TactilePressable>
            </View>
            <ScrollView style={styles.notifList} contentContainerStyle={styles.notifListContent}>
              {notifications.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.notifCard,
                    { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
                  ]}>
                  <View style={styles.notifItemTop}>
                    <Text style={[styles.notifItemTitle, { color: colors.text }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.notifTime, { color: colors.textMuted }]}>
                      {item.timeLabel}
                    </Text>
                  </View>
                  <Text style={[styles.notifMsg, { color: colors.textSecondary }]}>
                    {item.message}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm + 2,
    gap: Spacing.xs + 2,
    zIndex: 20,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    minHeight: 46,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  logoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    minHeight: 44,
    paddingRight: Spacing.xs,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    ...Typography.h3,
    fontWeight: '700',
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    flexShrink: 0,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dotBadge: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: Radii.full,
  },
  countBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 19,
    height: 19,
    borderRadius: Radii.full,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  searchRow: {
    width: '100%',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingLeft: Spacing.md,
    paddingRight: 2,
    minHeight: 44,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    ...Typography.body,
    paddingVertical: Spacing.sm,
    outlineStyle: 'none' as unknown as undefined,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  notifSheet: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '70%',
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  notifTitle: {
    ...Typography.h3,
  },
  notifList: {
    flexGrow: 0,
  },
  notifListContent: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  notifCard: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.md,
    gap: 4,
  },
  notifItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  notifItemTitle: {
    ...Typography.bodyMedium,
    fontWeight: '700',
    flex: 1,
  },
  notifTime: {
    ...Typography.caption,
  },
  notifMsg: {
    ...Typography.caption,
    lineHeight: 18,
  },
});
