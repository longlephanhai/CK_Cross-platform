import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TactilePressable } from '@/components/ui/tactile-pressable';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useShop } from '@/contexts/shop-context';
import { useTheme } from '@/hooks/use-theme';
import { Category } from '@/types/category.types';

interface ShopMenuDrawerProps {
  visible: boolean;
  onClose: () => void;
  categories?: Category[];
  onSelectCategory?: (categoryId: number | null) => void;
}

export function ShopMenuDrawer({
  visible,
  onClose,
  categories = [],
  onSelectCategory,
}: ShopMenuDrawerProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isAuthenticated, isStaffOrAdmin, profile, user, signOut } = useAuth();
  const { cartCount, favoriteIds } = useShop();

  const displayName =
    [profile?.lastName, profile?.firstName].filter(Boolean).join(' ') ||
    user?.name ||
    user?.email ||
    'Khách mua sắm';

  const navigateTo = (href: Href) => {
    onClose();
    router.push(href);
  };

  const rootCategories = categories.filter((c) => !c.parentId).slice(0, 6);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.drawer,
            {
              backgroundColor: colors.surface,
              borderRightColor: colors.border,
              paddingTop: Math.max(insets.top, Spacing.md),
              paddingBottom: Math.max(insets.bottom, Spacing.lg),
            },
          ]}>
          {/* Drawer Header */}
          <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
            <View style={styles.brandRow}>
              <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
                <Ionicons name="bag-handle-outline" size={18} color={colors.primaryText} />
              </View>
              <View style={styles.brandMeta}>
                <Text style={[styles.brandTitle, { color: colors.text }]}>E-Shop</Text>
                <Text style={[styles.brandSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {isAuthenticated ? displayName : 'Chế độ khách'}
                </Text>
              </View>
            </View>

            <TactilePressable
              onPress={onClose}
              minTapTarget
              style={[styles.closeBtn, { backgroundColor: colors.surfaceElevated }]}
              accessibilityRole="button"
              accessibilityLabel="Đóng menu">
              <Ionicons name="close" size={20} color={colors.text} />
            </TactilePressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            {/* Primary Navigation */}
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>ĐIỀU HƯỚNG</Text>

            <DrawerItem
              icon="home-outline"
              label="Trang chủ"
              onPress={() => navigateTo('/(shop)')}
            />
            <DrawerItem
              icon="grid-outline"
              label="Tất cả danh mục"
              onPress={() => navigateTo('/(shop)/categories')}
            />
            <DrawerItem
              icon="search-outline"
              label="Tìm kiếm nâng cao"
              onPress={() => navigateTo('/(shop)/search')}
            />
            <DrawerItem
              icon="bag-handle-outline"
              label="Giỏ hàng của bạn"
              badge={cartCount > 0 ? String(cartCount) : undefined}
              onPress={() => navigateTo('/(shop)/cart')}
            />
            <DrawerItem
              icon="heart-outline"
              label="Sản phẩm đã thích"
              badge={favoriteIds.length > 0 ? String(favoriteIds.length) : undefined}
              onPress={() => navigateTo('/(shop)/profile')}
            />

            {/* Featured Categories Shortcuts */}
            {rootCategories.length > 0 ? (
              <>
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
                  NGÀNH HÀNG NHANH
                </Text>
                {rootCategories.map((cat) => (
                  <DrawerItem
                    key={cat.id}
                    icon="pricetag-outline"
                    label={cat.name}
                    onPress={() => {
                      onClose();
                      if (onSelectCategory) {
                        onSelectCategory(cat.id);
                      } else {
                        router.push({
                          pathname: '/(shop)',
                          params: { categoryId: String(cat.id) },
                        });
                      }
                    }}
                  />
                ))}
              </>
            ) : null}

            {/* Account & Portal */}
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>TÀI KHOẢN</Text>

            {isAuthenticated ? (
              <>
                <DrawerItem
                  icon="bag-check-outline"
                  label="Đơn hàng của tôi"
                  onPress={() => navigateTo('/(shop)/orders')}
                />
                <DrawerItem
                  icon="location-outline"
                  label="Sổ địa chỉ giao hàng"
                  onPress={() => navigateTo('/(shop)/addresses' as Href)}
                />
                <DrawerItem
                  icon="person-circle-outline"
                  label="Hồ sơ tài khoản"
                  onPress={() => navigateTo('/(shop)/profile')}
                />
                {isStaffOrAdmin ? (
                  <DrawerItem
                    icon="shield-checkmark-outline"
                    label="Mở Admin Portal"
                    accent
                    onPress={() => navigateTo('/admin')}
                  />
                ) : null}
                <DrawerItem
                  icon="log-out-outline"
                  label="Đăng xuất"
                  danger
                  onPress={() => {
                    onClose();
                    void signOut();
                  }}
                />
              </>
            ) : (
              <>
                <DrawerItem
                  icon="log-in-outline"
                  label="Đăng nhập"
                  accent
                  onPress={() => navigateTo('/(auth)/login')}
                />
                <DrawerItem
                  icon="person-add-outline"
                  label="Đăng ký tài khoản"
                  onPress={() => navigateTo('/(auth)/register')}
                />
              </>
            )}
          </ScrollView>
        </View>

        <Pressable style={styles.dismissArea} onPress={onClose} />
      </View>
    </Modal>
  );
}

interface DrawerItemProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  badge?: string;
  accent?: boolean;
  danger?: boolean;
  onPress: () => void;
}

function DrawerItem({
  icon,
  label,
  badge,
  accent = false,
  danger = false,
  onPress,
}: DrawerItemProps) {
  const { colors } = useTheme();
  const iconColor = danger
    ? colors.error
    : accent
      ? colors.primary
      : colors.textSecondary;
  const textColor = danger ? colors.error : accent ? colors.primary : colors.text;

  return (
    <TactilePressable
      onPress={onPress}
      pressScale={0.98}
      style={[
        styles.drawerItem,
        accent && { backgroundColor: colors.primarySoft },
        danger && { backgroundColor: colors.errorSoft },
      ]}>
      <Ionicons name={icon} size={20} color={iconColor} />
      <Text style={[styles.drawerItemText, { color: textColor }]} numberOfLines={1}>
        {label}
      </Text>
      {badge ? (
        <View style={[styles.badge, { backgroundColor: colors.primary }]}>
          <Text style={[styles.badgeText, { color: colors.primaryText }]}>{badge}</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      )}
    </TactilePressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  drawer: {
    width: '82%',
    maxWidth: 310,
    height: '100%',
    borderRightWidth: 1,
  },
  dismissArea: {
    flex: 1,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    gap: Spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    flex: 1,
    minWidth: 0,
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: Radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  brandMeta: {
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    ...Typography.h3,
  },
  brandSub: {
    ...Typography.caption,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingHorizontal: Spacing.sm,
    paddingTop: Spacing.xs,
    paddingBottom: 2,
  },
  drawerItem: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.md,
  },
  drawerItemText: {
    ...Typography.bodyMedium,
    flex: 1,
    minWidth: 0,
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: Radii.full,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    marginVertical: Spacing.sm,
  },
});
