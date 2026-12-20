import { Platform, StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const floatingAiChatStyles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    right: Spacing.lg,
    zIndex: 40,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md + 2,
    height: 46,
    borderRadius: Radii.full,
    borderWidth: 1,
    ...(Platform.OS === 'web'
      ? {
          boxShadow: '0 8px 24px rgba(37, 99, 235, 0.28)',
        }
      : {
          shadowColor: '#1D4ED8',
          shadowOpacity: 0.28,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }),
  },
  fabText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
