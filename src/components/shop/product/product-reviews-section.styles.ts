import { StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const productReviewsStyles = StyleSheet.create({
  sectionCard: {
    borderWidth: 1,
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  summaryBox: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  scoreCol: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 88,
    gap: 4,
  },
  scoreBig: {
    fontSize: 28,
    fontWeight: '800',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  countText: {
    fontSize: 12,
  },
  barsCol: {
    flex: 1,
    gap: 5,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  barStarLabel: {
    fontSize: 11,
    fontWeight: '600',
    width: 24,
  },
  barTrack: {
    flex: 1,
    height: 7,
    borderRadius: Radii.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: Radii.full,
  },
  barCount: {
    fontSize: 11,
    width: 24,
    textAlign: 'right',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  filterChip: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    paddingVertical: Spacing.md,
  },
  list: {
    gap: Spacing.sm,
  },
  reviewCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: 6,
  },
  reviewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  reviewerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    flex: 1,
  },
  reviewerName: {
    fontSize: 13,
    fontWeight: '700',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: '700',
  },
  reviewMeta: {
    fontSize: 11,
  },
  reviewComment: {
    fontSize: 13,
    lineHeight: 19,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pageLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
