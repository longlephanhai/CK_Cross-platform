import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/ui/app-button';
import { Layout, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';

function getRoleLabel(roles: string[]): string {
  if (roles.includes('administrator')) return 'Quản trị viên';
  if (roles.includes('accountant')) return 'Nhân viên / Kế toán';
  if (roles.includes('customer')) return 'Khách hàng';
  return 'Thành viên';
}

export default function ShopProfileScreen() {
  const { colors } = useTheme();
  const { isAuthenticated, isStaffOrAdmin, profile, user, signOut } = useAuth();
  const router = useRouter();

  const fullName =
    [profile?.lastName, profile?.firstName].filter(Boolean).join(' ') ||
    user?.name ||
    [user?.family_name, user?.given_name].filter(Boolean).join(' ') ||
    user?.preferred_username ||
    'Người dùng';

  const email = profile?.email || user?.email || '';
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top']}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Tài khoản</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {!isAuthenticated ? (
          <View
            style={[
              styles.card,
              Shadows.sm,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}>
            <View style={[styles.avatarCircle, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="person-outline" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.text }]}>
              Bạn đang xem với tư cách Khách
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Đăng nhập hoặc tạo tài khoản khách hàng để lưu giỏ hàng, đặt đơn và theo dõi
              hóa đơn.
            </Text>
            <View style={styles.btnStack}>
              <AppButton title="Đăng nhập" onPress={() => router.push('/(auth)/login')} />
              <AppButton
                title="Đăng ký tài khoản mới"
                variant="outline"
                onPress={() => router.push('/(auth)/register')}
              />
            </View>
          </View>
        ) : (
          <View style={styles.profileStack}>
            <View
              style={[
                styles.card,
                Shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
                <Text style={[styles.avatarText, { color: colors.primaryText }]}>
                  {initials || 'U'}
                </Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]}>{fullName}</Text>
              {email ? (
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{email}</Text>
              ) : null}

              <View style={[styles.roleBadge, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.roleBadgeText, { color: colors.primary }]}>
                  {getRoleLabel(profile?.roles ?? [])}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.infoCard,
                Shadows.sm,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}>
              <View style={styles.infoRow}>
                <Ionicons name="bag-check-outline" size={20} color={colors.textSecondary} />
                <View style={styles.infoTextWrap}>
                  <Text style={[styles.infoTitle, { color: colors.text }]}>Đơn hàng của tôi</Text>
                  <Text style={[styles.infoDesc, { color: colors.textSecondary }]}>
                    Sẽ mở khóa sau khi hoàn thiện luồng Giỏ hàng & Thanh toán.
                  </Text>
                </View>
              </View>

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={20} color={colors.textSecondary} />
                <View style={styles.infoTextWrap}>
                  <Text style={[styles.infoTitle, { color: colors.text }]}>
                    Sổ địa chỉ giao hàng
                  </Text>
                  <Text style={[styles.infoDesc, { color: colors.textSecondary }]}>
                    Quản lý địa chỉ nhận hàng khi đặt đơn.
                  </Text>
                </View>
              </View>
            </View>

            {isStaffOrAdmin ? (
              <AppButton
                title="Mở Admin Portal"
                variant="outline"
                onPress={() => router.replace('/admin')}
              />
            ) : null}

            <AppButton title="Đăng xuất" variant="danger" onPress={() => void signOut()} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    ...Typography.h2,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing['2xl'],
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  profileStack: {
    gap: Spacing.md,
  },
  card: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  avatarText: {
    ...Typography.h2,
  },
  title: {
    ...Typography.h2,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.body,
    textAlign: 'center',
  },
  roleBadge: {
    marginTop: Spacing.xs,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 1,
  },
  roleBadgeText: {
    ...Typography.caption,
    fontWeight: '700',
  },
  btnStack: {
    width: '100%',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  infoTextWrap: {
    flex: 1,
    gap: 2,
  },
  infoTitle: {
    ...Typography.bodyMedium,
    fontWeight: '600',
  },
  infoDesc: {
    ...Typography.caption,
  },
  divider: {
    height: 1,
  },
});
