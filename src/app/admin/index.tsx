import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';

interface QuickModuleCard {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  href: Href;
  status: string;
}

const MODULES: QuickModuleCard[] = [
  {
    title: 'Danh mục sản phẩm',
    description: 'Tạo, chỉnh sửa và tổ chức cây danh mục cho cửa hàng.',
    icon: 'folder-outline',
    href: '/admin/categories',
    status: 'Sẵn sàng',
  },
  {
    title: 'Quản lý sản phẩm',
    description: 'Thêm sản phẩm, hình ảnh, giá bán và biến thể SKU.',
    icon: 'cube-outline',
    href: '/admin/products',
    status: 'Sẵn sàng',
  },
  {
    title: 'Quản lý tồn kho',
    description: 'Nhập kho, điều chỉnh số lượng và theo dõi sổ cái biến động SKU.',
    icon: 'archive-outline',
    href: '/admin/inventory',
    status: 'Sẵn sàng',
  },
  {
    title: 'Quản lý đơn hàng',
    description: 'Theo dõi đơn đặt hàng, cập nhật trạng thái giao hàng và hoàn tiền Stripe.',
    icon: 'bag-check-outline',
    href: '/admin/orders',
    status: 'Sẵn sàng',
  },
  {
    title: 'Hóa đơn B2B',
    description: 'Tạo hóa đơn điện tử và gửi email đính kèm PDF cho khách.',
    icon: 'receipt-outline',
    href: '/admin/invoices',
    status: 'Sắp triển khai',
  },
  {
    title: 'Tài khoản quản trị',
    description: 'Tạo tài khoản nhân viên, kế toán và quản trị viên mới.',
    icon: 'people-outline',
    href: '/admin/users',
    status: 'Sẵn sàng',
  },
];

export default function AdminOverviewScreen() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const isWide = width >= Layout.desktopBreakpoint;
  const displayName =
    user?.name ||
    [user?.family_name, user?.given_name].filter(Boolean).join(' ') ||
    user?.preferred_username ||
    user?.email ||
    'Quản trị viên';

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.heroCard,
          Shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <View style={styles.heroTextWrap}>
          <Text style={[styles.heroEyebrow, { color: colors.primary }]}>
            BẢNG ĐIỀU KHIỂN QUẢN TRỊ
          </Text>
          <Text style={[styles.heroTitle, { color: colors.text }]}>
            Xin chào, {displayName}
          </Text>
          <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>
            Chọn một phân hệ bên dưới hoặc từ thanh điều hướng bên trái để bắt đầu quản lý dữ liệu.
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        {MODULES.map((mod) => {
          const isReady = mod.status === 'Sẵn sàng';
          return (
            <Pressable
              key={mod.title}
              onPress={() => router.push(mod.href)}
              style={({ pressed }) => [
                styles.moduleCard,
                Shadows.sm,
                {
                  width: isWide ? '48.8%' : '100%',
                  backgroundColor: pressed ? colors.surfaceElevated : colors.surface,
                  borderColor: colors.border,
                },
              ]}>
              <View style={styles.moduleTop}>
                <View style={[styles.moduleIcon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name={mod.icon} size={22} color={colors.primary} />
                </View>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: isReady ? colors.successSoft : colors.surfaceElevated,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: isReady ? colors.success : colors.textSecondary },
                    ]}>
                    {mod.status}
                  </Text>
                </View>
              </View>

              <Text style={[styles.moduleTitle, { color: colors.text }]}>{mod.title}</Text>
              <Text style={[styles.moduleDesc, { color: colors.textSecondary }]}>
                {mod.description}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xl,
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
  },
  heroTextWrap: {
    gap: Spacing.xs + 2,
  },
  heroEyebrow: {
    ...Typography.caption,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  heroTitle: {
    ...Typography.h1,
  },
  heroSubtitle: {
    ...Typography.body,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.lg,
  },
  moduleCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  moduleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xs,
  },
  moduleIcon: {
    width: 42,
    height: 42,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusPill: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.full,
  },
  statusPillText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  moduleTitle: {
    ...Typography.h3,
  },
  moduleDesc: {
    ...Typography.body,
  },
});
