import { StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const aiChatProductCardsStyles = StyleSheet.create({
  scrollContent: {
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xs,
    gap: Spacing.sm,
  },
  card: {
    width: 176,
    borderRadius: Radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 102,
  },
  imagePlaceholder: {
    width: '100%',
    height: 102,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: Spacing.sm,
    gap: 4,
  },
  brandText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  nameText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    minHeight: 32,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 2,
  },
  stockBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.full,
  },
  stockText: {
    fontSize: 10,
    fontWeight: '700',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
