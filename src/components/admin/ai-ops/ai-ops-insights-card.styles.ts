import { StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const aiOpsInsightsCardStyles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.md,
    gap: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleWrap: {
    flex: 1,
    minWidth: 200,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statBox: {
    flex: 1,
    minWidth: 170,
    borderRadius: Radii.md,
    padding: Spacing.sm + 2,
    gap: 2,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  statValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  summaryBox: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.sm + 2,
    gap: Spacing.xs,
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 19,
  },
  actionsTitle: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  bulletText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  restockSection: {
    gap: Spacing.xs,
  },
  restockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  restockRow: {
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: Spacing.sm + 2,
    gap: 4,
  },
  restockTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  skuText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  suggestBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.full,
  },
  suggestBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  restockMeta: {
    fontSize: 12,
    lineHeight: 17,
  },
});
