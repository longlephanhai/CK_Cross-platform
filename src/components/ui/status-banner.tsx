import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type BannerTone = 'error' | 'success' | 'info';

interface StatusBannerProps {
  message: string;
  tone?: BannerTone;
}

export function StatusBanner({ message, tone = 'error' }: StatusBannerProps) {
  const { colors } = useTheme();

  const config =
    tone === 'success'
      ? {
          bg: colors.successSoft,
          fg: colors.success,
          icon: 'checkmark-circle-outline' as const,
        }
      : tone === 'info'
        ? {
            bg: colors.primarySoft,
            fg: colors.primary,
            icon: 'information-circle-outline' as const,
          }
        : {
            bg: colors.errorSoft,
            fg: colors.error,
            icon: 'alert-circle-outline' as const,
          };

  return (
    <View style={[styles.container, { backgroundColor: config.bg, borderColor: config.fg }]}>
      <Ionicons name={config.icon} size={18} color={config.fg} style={styles.icon} />
      <Text style={[styles.text, { color: config.fg }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  icon: {
    marginTop: 1,
  },
  text: {
    flex: 1,
    ...Typography.caption,
    fontSize: 13,
    lineHeight: 18,
  },
});
