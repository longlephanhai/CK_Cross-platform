import { StyleSheet } from 'react-native';
import { Radii, Spacing, Typography } from '@/constants/theme';

export const productItemStyles = StyleSheet.create({
  itemCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  itemMain: {
    flex: 1,
    minWidth: 240,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  checkboxBtn: {
    paddingTop: 14,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
  },
  thumbPlaceholder: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  itemName: {
    ...Typography.h3,
  },
  badge: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  badgeText: {
    ...Typography.caption,
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  priceText: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  comparePrice: {
    ...Typography.caption,
    textDecorationLine: 'line-through',
  },
  metaInline: {
    ...Typography.caption,
  },
  itemMeta: {
    ...Typography.caption,
  },
  itemDesc: {
    ...Typography.body,
    marginTop: 2,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    borderWidth: 1,
    borderRadius: Radii.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  iconBtnText: {
    ...Typography.caption,
    fontWeight: '600',
  },
});
