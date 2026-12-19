import { StyleSheet } from 'react-native';
import { Radii, Spacing, Typography } from '@/constants/theme';

export const confirmDeleteModalStyles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  confirmDialog: {
    width: '100%',
    maxWidth: 400,
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  warnIcon: {
    width: 52,
    height: 52,
    borderRadius: Radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    ...Typography.h3,
    textAlign: 'center',
  },
  confirmDesc: {
    ...Typography.body,
    textAlign: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
});
