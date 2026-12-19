import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Shadows } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { confirmDeleteModalStyles as styles } from './confirm-delete-modal.styles';

interface AdminConfirmDeleteModalProps {
  visible: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function AdminConfirmDeleteModal({
  visible,
  title,
  description,
  confirmLabel,
  loading = false,
  onCancel,
  onConfirm,
}: AdminConfirmDeleteModalProps) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.confirmDialog,
            Shadows.md,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <View style={[styles.warnIcon, { backgroundColor: colors.errorSoft }]}>
            <Ionicons name="trash-outline" size={24} color={colors.error} />
          </View>
          <Text style={[styles.confirmTitle, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.confirmDesc, { color: colors.textSecondary }]}>{description}</Text>
          <View style={styles.confirmActions}>
            <AppButton title="Hủy" variant="secondary" onPress={onCancel} disabled={loading} />
            <AppButton title={confirmLabel} variant="danger" onPress={onConfirm} loading={loading} />
          </View>
        </View>
      </View>
    </Modal>
  );
}
