import { Ionicons } from '@expo/vector-icons';
import { Href, usePathname, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { AdminAgentPanel } from '@/components/admin/agent/admin-agent-panel';
import { Layout, Radii, Spacing, Typography } from '@/constants/theme';
import { useAdminAgent } from '@/contexts/admin-agent-context';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';

interface NavItem {
  label: string;
  href: Href;
  matchPath: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Tổng quan', href: '/admin', matchPath: '/admin', icon: 'grid-outline' },
  {
    label: 'Danh mục',
    href: '/admin/categories',
    matchPath: '/admin/categories',
    icon: 'folder-outline',
  },
  {
    label: 'Sản phẩm',
    href: '/admin/products',
    matchPath: '/admin/products',
    icon: 'cube-outline',
  },
  {
    label: 'Tồn kho',
    href: '/admin/inventory',
    matchPath: '/admin/inventory',
    icon: 'archive-outline',
  },
  {
    label: 'Đơn hàng',
    href: '/admin/orders',
    matchPath: '/admin/orders',
    icon: 'bag-check-outline',
  },
  {
    label: 'Hóa đơn',
    href: '/admin/invoices',
    matchPath: '/admin/invoices',
    icon: 'receipt-outline',
  },
  {
    label: 'AI Ops',
    href: '/admin/ai-ops' as Href,
    matchPath: '/admin/ai-ops',
    icon: 'sparkles-outline',
  },
  {
    label: 'Người dùng',
    href: '/admin/users',
    matchPath: '/admin/users',
    icon: 'people-outline',
  },
];

function getPageTitle(pathname: string): string {
  const found = NAV_ITEMS.find((item) => item.matchPath === pathname);
  return found ? found.label : 'Quản trị hệ thống';
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { colors } = useTheme();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <View style={[styles.sidebarInner, { backgroundColor: colors.sidebarBg }]}>
      <View style={[styles.brandBox, { borderBottomColor: colors.sidebarBorder }]}>
        <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
          <Ionicons name="layers-outline" size={20} color={colors.primaryText} />
        </View>
        <View style={styles.brandTextWrap}>
          <Text style={[styles.brandTitle, { color: colors.sidebarTextActive }]}>
            Admin Portal
          </Text>
          <Text style={[styles.brandSubtitle, { color: colors.sidebarText }]}>
            Quản lý bán hàng
          </Text>
        </View>
      </View>

      <ScrollView style={styles.navList} contentContainerStyle={styles.navListContent}>
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.matchPath;
          return (
            <Pressable
              key={item.matchPath}
              onPress={() => {
                router.push(item.href);
                onNavigate?.();
              }}
              style={({ pressed }) => [
                styles.navItem,
                {
                  backgroundColor: active
                    ? colors.sidebarItemActive
                    : pressed
                      ? colors.sidebarBorder
                      : 'transparent',
                },
              ]}>
              <Ionicons
                name={item.icon}
                size={18}
                color={active ? colors.sidebarTextActive : colors.sidebarText}
              />
              <Text
                style={[
                  styles.navLabel,
                  {
                    color: active ? colors.sidebarTextActive : colors.sidebarText,
                    fontWeight: active ? '600' : '500',
                  },
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();
  const { isOpen: agentOpen, toggleAgent, closeAgent } = useAdminAgent();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isDesktop = width >= Layout.desktopBreakpoint;
  const pageTitle = getPageTitle(pathname);
  const displayName =
    user?.name ||
    [user?.family_name, user?.given_name].filter(Boolean).join(' ') ||
    user?.preferred_username ||
    user?.email ||
    'Admin';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {isDesktop ? (
        <View style={[styles.desktopSidebar, { borderRightColor: colors.border }]}>
          <SidebarContent />
        </View>
      ) : null}

      <View style={styles.mainColumn}>
        <View
          style={[
            styles.topbar,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}>
          <View style={styles.topbarLeft}>
            {!isDesktop ? (
              <Pressable
                onPress={() => setDrawerOpen(true)}
                hitSlop={8}
                style={[
                  styles.menuBtn,
                  { borderColor: colors.border, backgroundColor: colors.surfaceElevated },
                ]}>
                <Ionicons name="menu-outline" size={20} color={colors.text} />
              </Pressable>
            ) : null}
            <Text style={[styles.pageTitle, { color: colors.text }]}>{pageTitle}</Text>
          </View>

          <View style={styles.topbarRight}>
            <Pressable
              onPress={toggleAgent}
              accessibilityLabel="Mở Admin Agent"
              style={({ pressed }) => [
                styles.agentBtn,
                {
                  backgroundColor: agentOpen
                    ? colors.primary
                    : pressed
                      ? colors.primarySoft
                      : colors.surfaceElevated,
                  borderColor: agentOpen ? colors.primary : colors.border,
                },
              ]}>
              <Ionicons
                name="sparkles-outline"
                size={16}
                color={agentOpen ? colors.primaryText : colors.primary}
              />
              <Text
                style={[
                  styles.agentBtnText,
                  { color: agentOpen ? colors.primaryText : colors.primary },
                ]}>
                Admin Agent
              </Text>
            </Pressable>

            <View style={styles.userBadge}>
              <View style={[styles.userAvatar, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="person-outline" size={16} color={colors.primary} />
              </View>
              {isDesktop ? (
                <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
                  {displayName}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={signOut}
              style={({ pressed }) => [
                styles.logoutBtn,
                {
                  backgroundColor: pressed ? colors.errorSoft : colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}>
              <Ionicons name="log-out-outline" size={16} color={colors.error} />
              <Text style={[styles.logoutText, { color: colors.error }]}>Đăng xuất</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.contentScroll}
          contentContainerStyle={styles.contentContainer}
          keyboardShouldPersistTaps="handled">
          <View style={styles.contentInner}>{children}</View>
        </ScrollView>
      </View>

      {isDesktop && agentOpen ? (
        <View style={[styles.desktopAgentPane, { borderLeftColor: colors.border }]}>
          <AdminAgentPanel />
        </View>
      ) : null}

      <Modal
        visible={!isDesktop && agentOpen}
        animationType="slide"
        onRequestClose={closeAgent}>
        <SafeAreaView style={[styles.mobileAgentWrap, { backgroundColor: colors.surface }]}>
          <AdminAgentPanel />
        </SafeAreaView>
      </Modal>

      <Modal
        visible={!isDesktop && drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.drawerBox}>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </View>
          <Pressable style={styles.backdropDismiss} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  desktopSidebar: {
    width: Layout.sidebarWidth,
    borderRightWidth: 1,
  },
  sidebarInner: {
    flex: 1,
  },
  brandBox: {
    height: Layout.topbarHeight,
    paddingHorizontal: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderBottomWidth: 1,
  },
  brandIcon: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextWrap: {
    flex: 1,
  },
  brandTitle: {
    ...Typography.h3,
    fontSize: 15,
  },
  brandSubtitle: {
    ...Typography.caption,
  },
  navList: {
    flex: 1,
  },
  navListContent: {
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 3,
    borderRadius: Radii.md,
  },
  navLabel: {
    ...Typography.bodyMedium,
  },
  mainColumn: {
    flex: 1,
  },
  topbar: {
    height: Layout.topbarHeight,
    paddingHorizontal: Spacing.xl,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  topbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  menuBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    ...Typography.h2,
  },
  topbarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  userAvatar: {
    width: 32,
    height: 32,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    ...Typography.bodyMedium,
    maxWidth: 180,
  },
  agentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  agentBtnText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  desktopAgentPane: {
    width: 390,
    borderLeftWidth: 1,
  },
  mobileAgentWrap: {
    flex: 1,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.sm,
    borderWidth: 1,
  },
  logoutText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  contentScroll: {
    flex: 1,
  },
  contentContainer: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
  contentInner: {
    width: '100%',
    maxWidth: Layout.contentMaxWidth,
    gap: Spacing.xl,
  },
  modalBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  drawerBox: {
    width: Layout.sidebarWidth,
    height: '100%',
  },
  backdropDismiss: {
    flex: 1,
  },
});
