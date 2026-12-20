import { StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const aiOpsLogCardStyles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  mainInfo: {
    flex: 1,
    gap: 2,
  },
  orderNumber: {
    fontSize: 15,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  pill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  summary: {
    fontSize: 13,
    lineHeight: 19,
  },
  reasonsBox: {
    borderRadius: Radii.md,
    padding: Spacing.sm,
    gap: 4,
  },
  reasonText: {
    fontSize: 12,
    lineHeight: 17,
  },
  bottomRow: {
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  dateText: {
    fontSize: 12,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
});

