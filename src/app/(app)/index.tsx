import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { ScreenContainer } from '@/components/ui/screen-container';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/hooks/use-theme';

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
      <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.text }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

export default function AuthenticatedHomeScreen() {
  const { colors } = useTheme();
  const { user, signOut } = useAuth();

  const displayName =
    user?.name ||
    [user?.family_name, user?.given_name].filter(Boolean).join(' ') ||
    user?.preferred_username ||
    user?.email ||
    'Người dùng';

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: colors.primarySoft, borderColor: colors.primary },
          ]}>
          <Ionicons name="person-outline" size={26} color={colors.primary} />
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.greeting, { color: colors.textSecondary }]}>
            Xin chào
          </Text>
          <Text style={[styles.name, { color: colors.text }]}>{displayName}</Text>
        </View>
      </View>

      <View
        style={[
          styles.card,
          Shadows.sm,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Thông tin tài khoản</Text>
        <InfoRow label="Họ tên" value={displayName} />
        <InfoRow label="Email" value={user?.email || '—'} />
        <InfoRow label="Tên đăng nhập" value={user?.preferred_username || '—'} />
      </View>

      <AppButton title="Đăng xuất" variant="danger" onPress={signOut} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: Radii.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  greeting: {
    ...Typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  name: {
    ...Typography.h2,
  },
  card: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  sectionTitle: {
    ...Typography.h3,
    marginBottom: Spacing.xs,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.md,
  },
  infoLabel: {
    ...Typography.caption,
    fontSize: 13,
  },
  infoValue: {
    ...Typography.bodyMedium,
    fontSize: 13,
    flexShrink: 1,
    textAlign: 'right',
  },
});
