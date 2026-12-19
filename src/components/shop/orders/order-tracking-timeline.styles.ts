import { StyleSheet } from 'react-native';
import { Radii, Spacing } from '@/constants/theme';

export const timelineStyles = StyleSheet.create({
  detailBlock: {
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  blockTitle: { fontSize: 13, fontWeight: '700', marginBottom: 4 },
  timelineList: { gap: Spacing.sm, marginTop: 4 },
  timelineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  timelineDotCol: { alignItems: 'center', width: 16, paddingTop: 4 },
  timelineDot: { width: 10, height: 10, borderRadius: 5 },
  timelineLine: { width: 2, height: 22, marginTop: 2 },
  timelineTextCol: { flex: 1 },
  timelineLabel: { fontSize: 13 },
  timelineTime: { fontSize: 11, marginTop: 1 },
  trackingCard: {
    marginTop: Spacing.xs,
    borderTopWidth: 1,
    paddingTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  trackingInfo: { flex: 1, gap: 2 },
  trackingCodeText: { fontSize: 13, fontWeight: '700' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radii.full,
  },
  copyBtnText: { fontSize: 11, fontWeight: '700' },
});
