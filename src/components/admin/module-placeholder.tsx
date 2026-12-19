import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface ModulePlaceholderProps {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
}

export function ModulePlaceholder({ title, description, icon }: ModulePlaceholderProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        Shadows.sm,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}>
      <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
        <Ionicons name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.description, { color: colors.textSecondary }]}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    minHeight: 260,
  },
  iconBox: {
    width: 60,
    height: 60,
    borderRadius: Radii.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.h2,
    textAlign: 'center',
  },
  description: {
    ...Typography.body,
    textAlign: 'center',
    maxWidth: 440,
  },
});
