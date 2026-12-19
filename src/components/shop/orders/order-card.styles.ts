import { StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const orderCardStyles = StyleSheet.create({
  orderCard: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  cardBody: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  orderTitleGroup: { flex: 1, gap: 2 },
  orderNum: { fontSize: 15, fontWeight: '700' },
  orderMeta: { fontSize: 12 },
  statusBadge: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radii.full,
  },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  thumbFallback: {
    width: 56,
    height: 56,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTextWrap: { flex: 1, gap: 3 },
  previewTitle: { fontSize: 14, fontWeight: '600' },
  previewSub: { fontSize: 12 },
  itemMore: { fontSize: 12, fontWeight: '600' },
  hintStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radii.md,
  },
  hintStripText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  orderFooter: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  totalMeta: { fontSize: 11 },
  totalPrice: { fontSize: 16, fontWeight: '700' },
  cardActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  quickBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderRadius: Radii.full,
  },
  quickBtnOutline: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  quickBtnText: { fontSize: 12, fontWeight: '700' },
});
