import { StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const productReviewAiSummaryStyles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
  },
  countText: {
    fontSize: 11,
    fontWeight: '600',
  },
  summaryText: {
    fontSize: 13,
    lineHeight: 19,
  },
  group: {
    gap: 4,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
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
});
